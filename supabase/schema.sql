-- ============================================================================
-- PLANNING RAPOR 26/27 — SKEMA SUPABASE (PostgreSQL)
-- ============================================================================
-- CARA PAKAI: Supabase Dashboard -> SQL Editor -> New query -> tempel SELURUH
-- isi file ini -> Run. Aman dijalankan berulang (IF NOT EXISTS / OR REPLACE).
--
-- PRINSIP PENAMAAN: kolom MENGIKUTI app/db/schema.js (Express/SQLite) supaya
-- lapisan client/src/lib/db.js bekerja tanpa menyimpang dari kontrak lama.
-- Adaptasi Postgres dari SQLite:
--   app_data / guru_access / detail   -> JSONB  (Express: TEXT ber-JSON)
--   wali_kelas / is_active / login_key_used -> BOOLEAN (Express: INTEGER 0/1)
--   created_at / updated_at           -> TIMESTAMPTZ
-- 12 tabel inti (tabel _migration hanya untuk SQLite lama, tidak dipindah).
--
-- KEAMANAN: RLS berbasis school_id via fungsi app_current_school_id() yang
-- menelusuri users.auth_uid = auth.uid(). Tabel dibuat tanpa RLS akan
-- terbaca bebas oleh anon key — jadi WAJIB bagian "3. RLS" ikut dieksekusi.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0a. RESET OTOMATIS (WAJIB DI ATAS CREATE TABLE) — hanya aktif bila terdeteksi
--      SKEMA VERSI LAMA (tanda: grades.student_id / grade_entries.pertemuan_index
--      / schools tanpa login_key_created_at). Tanpa bagian ini, CREATE TABLE
--      IF NOT EXISTS hanya melewati tabel lama sehingga script gagal di tengah
--      jalan. Kalau skema sudah versi baru, TIDAK ADA yang dihapus — aman
--      dijalankan ulang kapan saja.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r RECORD;
  v_lama BOOLEAN := FALSE;
BEGIN
  SELECT (
    EXISTS (SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'grades'
              AND column_name = 'student_id')
    OR EXISTS (SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'grade_entries'
              AND column_name = 'pertemuan_index')
    OR (EXISTS (SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'schools')
        AND NOT EXISTS (SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'schools'
              AND column_name = 'login_key_created_at'))
  ) INTO v_lama;

  IF v_lama THEN
    RAISE NOTICE 'Skema versi lama terdeteksi -> membersihkan tabel lama (masih kosong)...';
    FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE format('DROP TABLE public.%I CASCADE', r.tablename);
    END LOOP;
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 1. TABEL (12) — urutan mengikuti FK
--    (SENGAJA didahulukan dari fungsi: CREATE FUNCTION bahasa SQL mengecek
--     keberadaan public.users saat dibuat — jika fungsi didahulukan, muncul
--     error 42P01 "relation public.users does not exist" karena reset di atas
--     baru saja menghapus tabel lamanya.)
-- ----------------------------------------------------------------------------

-- 1. SCHOOLS
CREATE TABLE IF NOT EXISTS public.schools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  npsn TEXT DEFAULT '',
  address TEXT DEFAULT '',
  kecamatan TEXT DEFAULT '',
  kepala_sekolah TEXT DEFAULT '',
  operator_nama TEXT DEFAULT '',
  logo_url TEXT DEFAULT '',
  login_key TEXT UNIQUE,                       -- NULL saat belum digenerate
  login_key_created_at TEXT DEFAULT '',
  login_key_used BOOLEAN DEFAULT FALSE,
  login_key_expires TIMESTAMPTZ,
  app_data JSONB NOT NULL DEFAULT '{}'::jsonb,  -- blob lama: {sekolah, tahun, ambilKelas}
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. USERS (baris = akun aplikasi; auth = Supabase Auth via auth_uid)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  auth_uid UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  password_hash TEXT,                           -- hanya fallback; login via Supabase Auth
  display_name TEXT DEFAULT '',
  role TEXT DEFAULT 'operator' CHECK (role IN ('operator', 'guru', 'kepsek')),
  guru_access JSONB NOT NULL DEFAULT '{}'::jsonb, -- {kelas:[...], jenis:'guru_mapel'|'wali_kelas'}
  last_login TIMESTAMPTZ,
  last_activity TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (school_id, username)                  -- username bebas antar-sekolah
);

-- 3. SUBJECTS (mata pelajaran)
CREATE TABLE IF NOT EXISTS public.subjects (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  kkm INTEGER DEFAULT 70,
  kelompok TEXT DEFAULT 'A' CHECK (kelompok IN ('A', 'B', 'C')),
  guru_id TEXT DEFAULT '',                      -- id teachers (tanpa FK, '' = belum ada)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TEACHERS
CREATE TABLE IF NOT EXISTS public.teachers (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  nama TEXT NOT NULL DEFAULT '',
  nip TEXT DEFAULT '',
  wali_kelas BOOLEAN DEFAULT FALSE,
  jenis TEXT DEFAULT 'wali_kelas' CHECK (jenis IN ('wali_kelas', 'guru_mapel')),
  mapel_id TEXT DEFAULT '',                     -- '' = belum dipetakan (tanpa FK)
  jumlah_siswa INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TEACHER_KELAS (rombel per guru; turunan dari teachers)
CREATE TABLE IF NOT EXISTS public.teacher_kelas (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  kelas TEXT NOT NULL,
  UNIQUE (teacher_id, kelas)
);

-- 6. STUDENTS (siswa)
CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  nis TEXT DEFAULT '',
  nisn TEXT DEFAULT '',
  kelas TEXT DEFAULT '',
  jk TEXT DEFAULT '' CHECK (jk IN ('L', 'P', '')),
  tempat_lahir TEXT DEFAULT '',
  tgl_lahir TEXT DEFAULT '',
  agama TEXT DEFAULT '',
  alamat TEXT DEFAULT '',
  ayah TEXT DEFAULT '',
  ibu TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. GRADES (1 baris per siswa x mapel x jenis; key lama "${siswa_id}_${mapel_id}")
CREATE TABLE IF NOT EXISTS public.grades (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  siswa_id TEXT NOT NULL,                       -- nama kolom = kontrak lama
  mapel_id TEXT NOT NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('harian', 'pts', 'pas')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (school_id, siswa_id, mapel_id, jenis)
);

-- 8. GRADE_ENTRIES (nilai per pertemuan; idx = urutan array lama)
CREATE TABLE IF NOT EXISTS public.grade_entries (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  grade_id TEXT NOT NULL REFERENCES public.grades(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL DEFAULT 0,
  nilai DOUBLE PRECISION,                       -- NULL = slot kosong ('' di UI)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. GRADE_ENTRIES_BACKUP (nilai asli sebelum remedial)
CREATE TABLE IF NOT EXISTS public.grade_entries_backup (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  grade_id TEXT NOT NULL REFERENCES public.grades(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL DEFAULT 0,
  nilai DOUBLE PRECISION,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. EXTRACURRICULARS (ekstrakurikuler per sekolah, tanpa student_id —
--     mengikuti pola lama: nama siswa ditulis di kolom nilai/teks UI)
CREATE TABLE IF NOT EXISTS public.extracurriculars (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  nilai TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. DEADLINES (jenis TANPA CHECK — UI mengirim 'PH' | 'PTS' | 'PAS')
CREATE TABLE IF NOT EXISTS public.deadlines (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  semester TEXT DEFAULT '',
  tahun_ajaran TEXT DEFAULT '',
  jenis TEXT NOT NULL,
  mapel_id TEXT DEFAULT '',                      -- '' = semua mapel
  kelas TEXT DEFAULT '',
  tenggat TIMESTAMPTZ NOT NULL,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. ACTIVITY_LOG (user_id di-FK-kan supaya embed PostgREST
--     select('*, users(...)') di lib/db.js bisa bekerja; NULL = sistem)
CREATE TABLE IF NOT EXISTS public.activity_log (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ----------------------------------------------------------------------------
-- 1b. FUNGSI PEMBANTU (setelah tabel — dipakai kebijakan RLS & RPC)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_current_school_id()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT school_id FROM public.users WHERE auth_uid = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM public.users WHERE auth_uid = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_is_staff()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(public.app_current_role() IN ('operator', 'kepsek'), FALSE);
$$;


-- ----------------------------------------------------------------------------
-- 2. INDEX + updated_at OTOMATIS
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_school   ON public.users(school_id);
CREATE INDEX IF NOT EXISTS idx_users_role     ON public.users(school_id, role);
CREATE INDEX IF NOT EXISTS idx_users_authuid  ON public.users(auth_uid);
CREATE INDEX IF NOT EXISTS idx_students_school ON public.students(school_id);
CREATE INDEX IF NOT EXISTS idx_students_kelas  ON public.students(school_id, kelas);
CREATE INDEX IF NOT EXISTS idx_teachers_school ON public.teachers(school_id);
CREATE INDEX IF NOT EXISTS idx_subjects_school ON public.subjects(school_id);
CREATE INDEX IF NOT EXISTS idx_grades_school   ON public.grades(school_id);
CREATE INDEX IF NOT EXISTS idx_grades_siswa    ON public.grades(school_id, siswa_id);
CREATE INDEX IF NOT EXISTS idx_entries_grade   ON public.grade_entries(grade_id);
CREATE INDEX IF NOT EXISTS idx_entries_school  ON public.grade_entries(school_id);
CREATE INDEX IF NOT EXISTS idx_deadlines_school ON public.deadlines(school_id);
CREATE INDEX IF NOT EXISTS idx_activity_school ON public.activity_log(school_id);

CREATE OR REPLACE FUNCTION public.app_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Catatan: 'users' SENGAJA tidak ikut — tabel users tidak punya kolom
-- updated_at (paritas Express). Dulu 'users' masuk daftar ini sehingga SETIAP
-- UPDATE baris users gagal: 42703 record "new" has no field "updated_at"
-- (terbukti saat uji probe 2026-12-08: edit profil, edit/hapus user Pengguna
-- semua gagal di langkah update display_name/is_active).
DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['schools', 'students', 'teachers', 'subjects', 'grades', 'extracurriculars']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%s FOR EACH ROW EXECUTE FUNCTION public.app_set_updated_at()', t, t);
  END LOOP;
END;
$$;


-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (berbasis school_id)
-- ----------------------------------------------------------------------------
ALTER TABLE public.schools            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_kelas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grades             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_entries      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_entries_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extracurriculars   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deadlines          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log       ENABLE ROW LEVEL SECURITY;

-- schools: baca & ubah milik sekolah sendiri.
-- TANPA kebijakan INSERT (pendaftaran hanya lewat app_register/definer)
-- dan TANPA kebijakan DELETE (menghapus sekolah selalu ditolak RLS).
DROP POLICY IF EXISTS schools_select ON public.schools;
CREATE POLICY schools_select ON public.schools FOR SELECT
  USING (id = public.app_current_school_id());
DROP POLICY IF EXISTS schools_update ON public.schools;
CREATE POLICY schools_update ON public.schools FOR UPDATE
  USING (id = public.app_current_school_id())
  WITH CHECK (id = public.app_current_school_id());

-- users: baca = satu sekolah; tulis = staf (operator/kepsek).
-- Pembaruan oleh guru (mis. display_name di sbSaveProfile) dijaga trigger
-- trg_users_guard supaya role/is_active/guru_access tidak bisa diubah sendiri.
DROP POLICY IF EXISTS users_select ON public.users;
CREATE POLICY users_select ON public.users FOR SELECT
  USING (school_id = public.app_current_school_id());

DROP POLICY IF EXISTS users_insert ON public.users;
CREATE POLICY users_insert ON public.users FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS users_update ON public.users;
CREATE POLICY users_update ON public.users FOR UPDATE
  USING (school_id = public.app_current_school_id())
  WITH CHECK (school_id = public.app_current_school_id());

DROP POLICY IF EXISTS users_delete ON public.users;
CREATE POLICY users_delete ON public.users FOR DELETE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff());

-- subjects: sekolah sendiri; GURU juga boleh tulis (paritas /api/save lama)
DROP POLICY IF EXISTS subjects_all ON public.subjects;
CREATE POLICY subjects_all ON public.subjects FOR ALL
  USING (school_id = public.app_current_school_id())
  WITH CHECK (school_id = public.app_current_school_id());

-- students / teachers / extracurriculars / deadlines: STAF saja untuk tulis
DROP POLICY IF EXISTS students_select ON public.students;
CREATE POLICY students_select ON public.students FOR SELECT
  USING (school_id = public.app_current_school_id());
DROP POLICY IF EXISTS students_write ON public.students;
CREATE POLICY students_write ON public.students FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS students_update ON public.students;
CREATE POLICY students_update ON public.students FOR UPDATE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff())
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS students_delete ON public.students;
CREATE POLICY students_delete ON public.students FOR DELETE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS teachers_select ON public.teachers;
CREATE POLICY teachers_select ON public.teachers FOR SELECT
  USING (school_id = public.app_current_school_id());
DROP POLICY IF EXISTS teachers_write ON public.teachers;
CREATE POLICY teachers_write ON public.teachers FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS teachers_update ON public.teachers;
CREATE POLICY teachers_update ON public.teachers FOR UPDATE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff())
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS teachers_delete ON public.teachers;
CREATE POLICY teachers_delete ON public.teachers FOR DELETE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS ekskul_all ON public.extracurriculars;
CREATE POLICY ekskul_all ON public.extracurriculars FOR ALL
  USING (school_id = public.app_current_school_id() AND public.app_is_staff())
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS deadlines_select ON public.deadlines;
CREATE POLICY deadlines_select ON public.deadlines FOR SELECT
  USING (school_id = public.app_current_school_id());
DROP POLICY IF EXISTS deadlines_write ON public.deadlines;
CREATE POLICY deadlines_write ON public.deadlines FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS deadlines_update ON public.deadlines;
CREATE POLICY deadlines_update ON public.deadlines FOR UPDATE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff())
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS deadlines_delete ON public.deadlines;
CREATE POLICY deadlines_delete ON public.deadlines FOR DELETE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff());

-- teacher_kelas: tidak punya school_id -> ditelusuri ke teachers
DROP POLICY IF EXISTS teacher_kelas_all ON public.teacher_kelas;
CREATE POLICY teacher_kelas_all ON public.teacher_kelas FOR ALL
  USING (EXISTS (SELECT 1 FROM public.teachers t
                 WHERE t.id = teacher_id AND t.school_id = public.app_current_school_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.teachers t
                 WHERE t.id = teacher_id AND t.school_id = public.app_current_school_id()));

-- grades + entries: semua peran (GURU menulis nilai) — satu sekolah saja
DROP POLICY IF EXISTS grades_all ON public.grades;
CREATE POLICY grades_all ON public.grades FOR ALL
  USING (school_id = public.app_current_school_id())
  WITH CHECK (school_id = public.app_current_school_id());

DROP POLICY IF EXISTS entries_all ON public.grade_entries;
CREATE POLICY entries_all ON public.grade_entries FOR ALL
  USING (school_id = public.app_current_school_id())
  WITH CHECK (school_id = public.app_current_school_id());

DROP POLICY IF EXISTS entries_backup_all ON public.grade_entries_backup;
CREATE POLICY entries_backup_all ON public.grade_entries_backup FOR ALL
  USING (school_id = public.app_current_school_id())
  WITH CHECK (school_id = public.app_current_school_id());

-- activity_log: siapa pun boleh MENULIS log sekolahnya; baca terbatas staf
DROP POLICY IF EXISTS activity_select ON public.activity_log;
CREATE POLICY activity_select ON public.activity_log FOR SELECT
  USING (school_id = public.app_current_school_id() AND public.app_is_staff());
DROP POLICY IF EXISTS activity_insert ON public.activity_log;
CREATE POLICY activity_insert ON public.activity_log FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id());


-- ----------------------------------------------------------------------------
-- 4. PENJAGA BARIS users (cegah guru menaikkan perannya sendiri)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_guard_users()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NOT public.app_is_staff() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.guru_access IS DISTINCT FROM OLD.guru_access
       OR NEW.school_id IS DISTINCT FROM OLD.school_id
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.password_hash IS DISTINCT FROM OLD.password_hash THEN
      RAISE EXCEPTION 'Hanya Operator/Kepala Sekolah yang boleh mengubah peran & hak akses';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_guard ON public.users;
CREATE TRIGGER trg_users_guard BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.app_guard_users();


-- ----------------------------------------------------------------------------
-- 5. RPC: app_register — buat sekolah + akun Operator saat pendaftaran
--    SECURITY DEFINER: saat dipanggil user belum punya baris users,
--    sehingga app_current_school_id() = NULL dan RLS biasa akan menolak.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_register(
  p_username TEXT,
  p_display_name TEXT,
  p_school_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_seed TEXT;
  v_school_id TEXT;
  v_user_id TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sesi pendaftaran tidak ditemukan — coba daftar ulang';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE auth_uid = v_uid) THEN
    RAISE EXCEPTION 'Akun ini sudah terdaftar di sebuah sekolah';
  END IF;
  IF p_username IS NULL OR length(trim(p_username)) < 3 THEN
    RAISE EXCEPTION 'Username minimal 3 karakter';
  END IF;
  IF p_school_name IS NULL OR length(trim(p_school_name)) = 0 THEN
    RAISE EXCEPTION 'Nama sekolah harus diisi';
  END IF;

  -- ID 12 karakter (meniru genId() di helpers.js)
  v_seed := md5(random()::text || clock_timestamp()::text || v_uid::text);
  v_school_id := substr(v_seed, 1, 12);
  v_user_id   := substr(md5(v_seed || 'user'), 1, 12);

  INSERT INTO public.schools (id, name, app_data)
  VALUES (v_school_id, trim(p_school_name),
          jsonb_build_object(
            'sekolah', jsonb_build_object('nama', trim(p_school_name)),
            'tahun', '26/27'
          ));

  INSERT INTO public.users (id, auth_uid, school_id, username, display_name, role, last_login)
  VALUES (v_user_id, v_uid, v_school_id,
          lower(trim(p_username)), coalesce(nullif(trim(p_display_name), ''), lower(trim(p_username))),
          'operator', NOW());

  RETURN jsonb_build_object('school_id', v_school_id, 'user_id', v_user_id);
END;
$$;


-- ----------------------------------------------------------------------------
-- 6. GRANT (Supabase umumnya sudah memberi default; dicatat eksplisit)
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 7. RPC AKTIVASI AKUN GURU (link guru -> buat password sendiri -> login)
--    Guru membuka link /guru-masuk/<login_key> dari operator, memilih
--    namanya, membuat password sekali (signUp di client), lalu fungsi
--    claim di bawah menghubungkan baris public.users ke akun Auth-nya.
--    Setelah itu login username+password biasa berfungsi untuk akun guru.
-- ----------------------------------------------------------------------------

-- Daftar guru milik sekolah pemilik link (dipakai halaman aktivasi yang
-- belum login — SECURITY DEFINER agar terbaca walau RLS mengunci users).
CREATE OR REPLACE FUNCTION public.app_list_guru_by_key(p_key TEXT)
RETURNS TABLE (id TEXT, username TEXT, nama TEXT, claimed BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT u.id, u.username, u.display_name AS nama, (u.auth_uid IS NOT NULL) AS claimed
  FROM public.schools s
  JOIN public.users u ON u.school_id = s.id
  WHERE s.login_key = p_key
    AND COALESCE(s.login_key_used, FALSE) = FALSE
    AND (s.login_key_expires IS NULL OR s.login_key_expires >= NOW())
    AND CASE
          WHEN s.login_key_created_at IS NULL OR trim(s.login_key_created_at) = '' THEN TRUE
          ELSE s.login_key_created_at::timestamptz >= NOW() - interval '24 hours'
        END
    AND u.role = 'guru'
    AND u.is_active = TRUE
  ORDER BY u.display_name;
$$;

GRANT EXECUTE ON FUNCTION public.app_list_guru_by_key(TEXT) TO anon, authenticated;

-- Hubungkan baris users guru ke akun Auth yang baru dibuat guru itu
-- sendiri. Email sesi harus sama dengan username sintetisnya, dan link
-- harus masih berlaku untuk sekolah pemilik baris tersebut.
CREATE OR REPLACE FUNCTION public.app_claim_guru_account(p_username TEXT, p_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_user RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sesi aktivasi tidak ditemukan — coba daftar ulang';
  END IF;
  IF p_username IS NULL OR trim(p_username) = '' THEN
    RAISE EXCEPTION 'Username harus diisi';
  END IF;
  IF p_key IS NULL OR trim(p_key) = '' THEN
    RAISE EXCEPTION 'Link guru tidak valid';
  END IF;
  IF lower(COALESCE(auth.jwt()->>'email', '')) <> lower(trim(p_username)) || '@plar.local' THEN
    RAISE EXCEPTION 'Akun aktivasi tidak cocok dengan username guru';
  END IF;

  SELECT u.* INTO v_user
  FROM public.users u
  JOIN public.schools s ON s.id = u.school_id
  WHERE lower(u.username) = lower(trim(p_username))
    AND u.role = 'guru'
    AND u.is_active = TRUE
    AND s.login_key = p_key
    AND COALESCE(s.login_key_used, FALSE) = FALSE
    AND (s.login_key_expires IS NULL OR s.login_key_expires >= NOW())
    AND CASE
          WHEN s.login_key_created_at IS NULL OR trim(s.login_key_created_at) = '' THEN TRUE
          ELSE s.login_key_created_at::timestamptz >= NOW() - interval '24 hours'
        END;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun guru tidak ditemukan untuk link ini, atau link sudah tidak berlaku';
  END IF;

  IF v_user.auth_uid IS NOT NULL THEN
    IF v_user.auth_uid = v_uid THEN
      RETURN jsonb_build_object('ok', TRUE, 'already', TRUE, 'user_id', v_user.id);
    END IF;
    RAISE EXCEPTION 'Akun guru ini sudah diaktifkan. Silakan masuk dengan password Anda.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE auth_uid = v_uid) THEN
    RAISE EXCEPTION 'Akun ini sudah terhubung ke pengguna lain';
  END IF;

  UPDATE public.users SET auth_uid = v_uid WHERE id = v_user.id;

  RETURN jsonb_build_object('ok', TRUE, 'user_id', v_user.id, 'school_id', v_user.school_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.app_claim_guru_account(TEXT, TEXT) TO authenticated;


-- ----------------------------------------------------------------------------
-- 8. PENUGASAN (akun vs penugasan terpisah, pola e-Rapor)
--    Akun (users) hanya untuk login & peran dasar. Wali kelas dan guru mapel
--    adalah PENUGASAN, bukan atribut akun:
--      wali_kelas -> satu baris per kelas yang dibina
--      guru_mapel -> satu baris per mapel yang diampu (kelas '' = semua kelas)
--    Klien (lib/penugasan.js) menjembatani tabel ini ke bentuk data.guru lama.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.penugasan (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  jenis TEXT NOT NULL CHECK (jenis IN ('wali_kelas', 'guru_mapel')),
  kelas TEXT NOT NULL DEFAULT '',
  mapel_id TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_penugasan_school  ON public.penugasan(school_id);
CREATE INDEX IF NOT EXISTS idx_penugasan_teacher ON public.penugasan(teacher_id);
CREATE INDEX IF NOT EXISTS idx_penugasan_kelas   ON public.penugasan(school_id, kelas);

ALTER TABLE public.penugasan ENABLE ROW LEVEL SECURITY;

-- Semua anggota sekolah boleh membaca (guru menurunkan hak aksesnya sendiri);
-- hanya staf (operator/kepsek) yang boleh menulis.
DROP POLICY IF EXISTS penugasan_select ON public.penugasan;
CREATE POLICY penugasan_select ON public.penugasan FOR SELECT
  USING (school_id = public.app_current_school_id());

DROP POLICY IF EXISTS penugasan_insert ON public.penugasan;
CREATE POLICY penugasan_insert ON public.penugasan FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS penugasan_update ON public.penugasan;
CREATE POLICY penugasan_update ON public.penugasan FOR UPDATE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff())
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS penugasan_delete ON public.penugasan;
CREATE POLICY penugasan_delete ON public.penugasan FOR DELETE
  USING (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP TRIGGER IF EXISTS trg_penugasan_updated_at ON public.penugasan;
CREATE TRIGGER trg_penugasan_updated_at BEFORE UPDATE ON public.penugasan
  FOR EACH ROW EXECUTE FUNCTION public.app_set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.penugasan TO anon, authenticated;


-- ----------------------------------------------------------------------------
-- 9. KEPEMILIKAN MAPEL (satu mapel hanya milik satu guru)
--    Peta Mapel ada karena wali kelas / guru mapel menginput mapelnya.
--    Guru hanya boleh menulis mapel yang guru_id-nya dia sendiri; staf
--    (operator/kepsek) tetap mengelola semua. Menggantikan kebijakan
--    subjects_all yang membolehkan SEMUA anggota sekolah menulis bebas
--    (sehingga guru lain bisa saling menimpa mapel di kelas lain).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_current_teacher_id()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT t.id FROM public.teachers t
       JOIN public.users u ON u.id = t.user_id
      WHERE u.auth_uid = auth.uid() LIMIT 1),
    (SELECT u.guru_access->>'teacher_id' FROM public.users u
      WHERE u.auth_uid = auth.uid()
        AND u.guru_access ? 'teacher_id' LIMIT 1),
    (SELECT substr(u.username, 6) FROM public.users u
      WHERE u.auth_uid = auth.uid() AND u.username LIKE 'guru\_%' LIMIT 1)
  );
$$;
GRANT EXECUTE ON FUNCTION public.app_current_teacher_id() TO authenticated;

DROP POLICY IF EXISTS subjects_all ON public.subjects;

DROP POLICY IF EXISTS subjects_select ON public.subjects;
CREATE POLICY subjects_select ON public.subjects FOR SELECT
  USING (school_id = public.app_current_school_id());

DROP POLICY IF EXISTS subjects_staff ON public.subjects;
CREATE POLICY subjects_staff ON public.subjects FOR ALL
  USING (school_id = public.app_current_school_id() AND public.app_is_staff())
  WITH CHECK (school_id = public.app_current_school_id() AND public.app_is_staff());

DROP POLICY IF EXISTS subjects_guru_insert ON public.subjects;
CREATE POLICY subjects_guru_insert ON public.subjects FOR INSERT
  WITH CHECK (school_id = public.app_current_school_id()
              AND guru_id = public.app_current_teacher_id());

DROP POLICY IF EXISTS subjects_guru_update ON public.subjects;
CREATE POLICY subjects_guru_update ON public.subjects FOR UPDATE
  USING (school_id = public.app_current_school_id()
         AND guru_id = public.app_current_teacher_id())
  WITH CHECK (school_id = public.app_current_school_id()
              AND guru_id = public.app_current_teacher_id());

DROP POLICY IF EXISTS subjects_guru_delete ON public.subjects;
CREATE POLICY subjects_guru_delete ON public.subjects FOR DELETE
  USING (school_id = public.app_current_school_id()
         AND guru_id = public.app_current_teacher_id());


-- SELESAI. Cek cepat di SQL Editor:
--   SELECT count(*) FROM pg_policies WHERE schemaname = 'public';  -- harus >= 20
--   SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace;
