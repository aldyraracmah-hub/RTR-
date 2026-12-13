-- Foto sopir (URL Supabase Storage)
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS photo_url text;
