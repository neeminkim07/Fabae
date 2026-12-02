ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS image_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS messages_image_expiry_idx
  ON messages(image_expires_at)
  WHERE img_url IS NOT NULL AND image_expires_at IS NOT NULL;
