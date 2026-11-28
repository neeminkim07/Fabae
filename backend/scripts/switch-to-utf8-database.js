import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;
const targetDatabase = "moji_utf8";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing from backend/.env");
}

const adminUrl = new URL(databaseUrl);
adminUrl.pathname = "/postgres";

const client = new Client({ connectionString: adminUrl.toString() });

try {
  await client.connect();
  const existing = await client.query(
    "SELECT pg_encoding_to_char(encoding) AS encoding FROM pg_database WHERE datname = $1",
    [targetDatabase],
  );

  if (existing.rows[0] && existing.rows[0].encoding !== "UTF8") {
    throw new Error(`${targetDatabase} already exists but is not UTF8; no database was changed.`);
  }

  if (!existing.rows[0]) {
    await client.query(`CREATE DATABASE ${targetDatabase} WITH TEMPLATE template0 ENCODING 'UTF8'`);
  }
} finally {
  await client.end();
}

const appEnvPath = path.resolve(".env");
const envText = fs.readFileSync(appEnvPath, "utf8");
if (!/^\s*DATABASE_URL\s*=.*$/m.test(envText)) {
  throw new Error("DATABASE_URL was not found in backend/.env; database was created but .env was not changed.");
}

const appUrl = new URL(databaseUrl);
appUrl.pathname = `/${targetDatabase}`;
const updatedEnv = envText.replace(/^\s*DATABASE_URL\s*=.*$/m, `DATABASE_URL=${appUrl.toString()}`);
fs.writeFileSync(appEnvPath, updatedEnv, "utf8");

console.log(`Created/verified ${targetDatabase} with UTF8 encoding.`);
console.log("Updated DATABASE_URL in backend/.env. The password was not printed.");
