ALTER TABLE stories DROP CONSTRAINT IF EXISTS stories_audience_check;
ALTER TABLE stories ADD CONSTRAINT stories_audience_check
  CHECK (audience IN ('friends', 'private', 'everyone', 'selected'));

CREATE TABLE IF NOT EXISTS story_recipients (
  story_id BIGINT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (story_id, user_id)
);
CREATE INDEX IF NOT EXISTS story_recipients_user_idx ON story_recipients(user_id, story_id);
