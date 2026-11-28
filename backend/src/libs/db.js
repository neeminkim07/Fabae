import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ override: process.env.NODE_ENV !== "production" });

const { Pool } = pg;
let pool;

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  hashed_password TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  avatar_id TEXT,
  bio VARCHAR(500),
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS friend_requests (
  id BIGSERIAL PRIMARY KEY,
  from_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT friend_request_not_self CHECK (from_user_id <> to_user_id),
  CONSTRAINT friend_request_unique UNIQUE (from_user_id, to_user_id)
);
CREATE INDEX IF NOT EXISTS friend_requests_to_idx ON friend_requests(to_user_id);
CREATE TABLE IF NOT EXISTS friends (
  user_a BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_a, user_b),
  CONSTRAINT friend_pair_ordered CHECK (user_a < user_b)
);
CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  type VARCHAR(10) NOT NULL CHECK (type IN ('direct', 'group')),
  group_name TEXT,
  created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  direct_user_a BIGINT REFERENCES users(id) ON DELETE CASCADE,
  direct_user_b BIGINT REFERENCES users(id) ON DELETE CASCADE,
  last_message_id BIGINT,
  last_message_content TEXT,
  last_message_sender_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  last_message_at TIMESTAMPTZ,
  seen_by BIGINT[] NOT NULL DEFAULT '{}',
  unread_counts JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS conversations_direct_pair_idx
  ON conversations(direct_user_a, direct_user_b) WHERE type = 'direct';
CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS conversation_participants_user_idx ON conversation_participants(user_id, conversation_id);
CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT,
  img_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx ON messages(conversation_id, created_at DESC, id DESC);
`;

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
  await pool.query(schema);
  console.log(`Đã kết nối PostgreSQL (${databaseInfo.name}, UTF8) và khởi tạo schema.`);
};
