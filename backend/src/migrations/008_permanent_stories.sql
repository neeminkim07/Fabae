ALTER TABLE stories ALTER COLUMN expires_at DROP NOT NULL;
UPDATE stories SET expires_at = NULL WHERE expires_at IS NOT NULL;
ALTER TABLE stories ALTER COLUMN expires_at SET DEFAULT NULL;
