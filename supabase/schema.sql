-- 1. SCHOOLS
CREATE TABLE IF NOT EXISTS public.schools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  npsn TEXT,
  address TEXT,
  kecamatan TEXT,
  kepala_sekolah TEXT,
  nip_kepsek TEXT,
  operator_nama TEXT,
  logo_url TEXT,
  bobot_nilai JSONB DEFAULT '{"harian": 50, "pts": 30, "pas": 20}'::jsonb,
  grade_threshold JSONB DEFAULT '{"A": 86, "B": 70, "C": 60}'::jsonb,
  is_data_ready BOOLEAN DEFAULT FALSE,
  login_key TEXT UNIQUE,
  login_key_expires TIMESTAMPTZ,
  app_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. USERS
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  auth_uid UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  password_hash TEXT,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('operator', 'kepsek', 'guru')),
  guru_access JSONB DEFAULT '{}'::jsonb,
  magic_key TEXT UNIQUE,
  magic_key_expires TIMESTAMPTZ,
  last_login TIMESTAMPTZ,
  last_activity TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, username)
);

-- 3. SUBJECTS
CREATE TABLE IF NOT EXISTS public.subjects (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  kkm INTEGER DEFAULT 70,
  kelompok TEXT DEFAULT 'A' CHECK (kelompok IN ('A', 'B', 'C')),
  guru_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TEACHERS
CREATE TABLE IF NOT EXISTS public.teachers (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  nama TEXT NOT NULL,
  nip TEXT,
  wali_kelas TEXT,
  jenis TEXT DEFAULT 'wali_kelas',
  mapel_id TEXT REFERENCES public.subjects(id) ON DELETE SET NULL,
  jumlah_siswa INTEGER DEFAULT 0,
  is_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TEACHER_KELAS
CREATE TABLE IF NOT EXISTS public.teacher_kelas (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  kelas TEXT NOT NULL,
  UNIQUE(teacher_id, kelas)
);

-- 6. STUDENTS
CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  nis TEXT,
  nisn TEXT,
  kelas TEXT NOT NULL,
  jk TEXT CHECK (jk IN ('L', 'P', '')),
  tempat_lahir TEXT,
  tgl_lahir TEXT,
  agama TEXT,
  alamat TEXT,
  ayah TEXT,
  ibu TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. GRADES
CREATE TABLE IF NOT EXISTS public.grades (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  jenis TEXT NOT NULL CHECK (jenis IN ('harian', 'pts', 'pas')),
  deskripsi TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, subject_id, jenis)
);

-- 8. GRADE_ENTRIES
CREATE TABLE IF NOT EXISTS public.grade_entries (
  id TEXT PRIMARY KEY,
  grade_id TEXT NOT NULL REFERENCES public.grades(id) ON DELETE CASCADE,
  pertemuan_index INTEGER NOT NULL DEFAULT 1,
  nilai NUMERIC(5,2) NOT NULL CHECK (nilai >= 0 AND nilai <= 100),
  keterangan TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. GRADE_ENTRIES_BACKUP
CREATE TABLE IF NOT EXISTS public.grade_entries_backup (
  id TEXT PRIMARY KEY,
  grade_entry_id TEXT NOT NULL REFERENCES public.grade_entries(id) ON DELETE CASCADE,
  nilai_asli NUMERIC(5,2) NOT NULL,
  backed_up_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. EXTRACURRICULARS
CREATE TABLE IF NOT EXISTS public.extracurriculars (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  nilai TEXT,
  predikat TEXT,
  keterangan TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. DEADLINES
CREATE TABLE IF NOT EXISTS public.deadlines (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  jenis TEXT NOT NULL CHECK (jenis IN ('harian', 'pts', 'pas')),
  mapel_id TEXT REFERENCES public.subjects(id) ON DELETE CASCADE,
  kelas TEXT,
  tenggat TIMESTAMPTZ NOT NULL,
  semester TEXT DEFAULT '1',
  tahun_ajaran TEXT DEFAULT '2026/2027',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. ACTIVITY_LOG
CREATE TABLE IF NOT EXISTS public.activity_log (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

