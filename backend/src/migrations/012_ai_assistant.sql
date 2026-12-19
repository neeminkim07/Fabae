ALTER TABLE messages ALTER COLUMN sender_id DROP NOT NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_type VARCHAR(10) NOT NULL DEFAULT 'user';
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_sender_type_check;
ALTER TABLE messages ADD CONSTRAINT messages_sender_type_check CHECK (
  (sender_type = 'user' AND sender_id IS NOT NULL) OR (sender_type = 'ai' AND sender_id IS NULL)
);

CREATE TABLE IF NOT EXISTS ai_private_messages (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(10) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ai_private_messages_user_created_idx
  ON ai_private_messages(user_id, created_at, id);
