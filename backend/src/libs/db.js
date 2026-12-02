import dotenv from "dotenv";
import pg from "pg";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ override: process.env.NODE_ENV !== "production" });

const { Pool } = pg;
let pool;

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../migrations");
const migrationLockId = 830426;

const applyMigrations = async () => {
  const client = await getPool().connect();
  let lockAcquired = false;
  try {
    await client.query("SELECT pg_advisory_lock($1::bigint)", [migrationLockId]);
    lockAcquired = true;
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(200) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    const files = fs.readdirSync(migrationsDir)
      .filter((filename) => /^\d+_[a-z0-9_-]+\.sql$/i.test(filename))
      .sort((left, right) => left.localeCompare(right, "en"));
    if (!files.length) throw new Error("Không tìm thấy file migration trong backend/src/migrations");

    for (const filename of files) {
      await client.query("BEGIN");
      try {
        const applied = await client.query("SELECT 1 FROM schema_migrations WHERE version = $1", [filename]);
        if (applied.rowCount) {
          await client.query("COMMIT");
          continue;
        }
        const sql = fs.readFileSync(path.join(migrationsDir, filename), "utf8");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [filename]);
        await client.query("COMMIT");
        console.log(`Đã áp dụng migration ${filename}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    try {
      if (lockAcquired) await client.query("SELECT pg_advisory_unlock($1::bigint)", [migrationLockId]);
    } finally {
      client.release();
    }
  }
};

export const getPool = () => {
  if (!pool) throw new Error("PostgreSQL chưa được khởi tạo; hãy gọi connectDB() trước.");
  return pool;
};

export const query = (text, values) => getPool().query(text, values);

export const withTransaction = async (callback) => {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const connectDB = async () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Thiếu DATABASE_URL trong backend/.env");
  }

  pool = new Pool({ connectionString });
  await pool.query("SELECT 1");
  const { rows: [databaseInfo] } = await pool.query(
    `SELECT current_database() AS name,
            pg_encoding_to_char(encoding) AS encoding
     FROM pg_database WHERE datname = current_database()`,
  );
  if (databaseInfo?.encoding !== "UTF8") {
    throw new Error(`Database ${databaseInfo?.name ?? "(unknown)"} uses ${databaseInfo?.encoding ?? "unknown"} encoding; UTF8 is required.`);
  }
  await applyMigrations();
  await pool.query("DELETE FROM sessions WHERE expires_at <= NOW()");
  await pool.query("DELETE FROM password_reset_tokens WHERE expires_at <= NOW() OR used_at IS NOT NULL");
  const adminUsernames = (process.env.ADMIN_USERNAMES || "")
    .split(",")
    .map((username) => username.trim().toLowerCase())
    .filter(Boolean);
  await pool.query(
    `UPDATE users SET role = CASE WHEN username = ANY($1::text[]) THEN 'admin' ELSE 'user' END
     WHERE role IS DISTINCT FROM CASE WHEN username = ANY($1::text[]) THEN 'admin' ELSE 'user' END`,
    [adminUsernames],
  );
  console.log(`Đã kết nối PostgreSQL (${databaseInfo.name}, UTF8) và chạy database migrations.`);
};
