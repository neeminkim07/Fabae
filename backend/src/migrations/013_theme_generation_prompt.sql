ALTER TABLE theme_store_items
  ADD COLUMN IF NOT EXISTS generation_prompt TEXT NOT NULL DEFAULT '';
