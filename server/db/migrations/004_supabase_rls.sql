-- Supabase membuka database lewat API publik (PostgREST) memakai "anon key".
-- Semua data RTR hanya boleh diakses lewat backend Express (koneksi Postgres langsung, role postgres melewati RLS),
-- maka RLS diaktifkan TANPA policy di semua tabel: anon key tidak bisa membaca/menulis apa pun.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
