import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { apiGet, apiPost } from './api.js';
import { fetchMe } from './auth.js';
import { defaultData, changedSections } from './helpers.js';
import Layout from './components/Layout.jsx';
import Beranda from './pages/Beranda.jsx';
import Activity from './pages/Activity.jsx';
import Deadlines from './pages/Deadlines.jsx';
import Guru from './pages/Guru.jsx';
import Mapel from './pages/Mapel.jsx';
import PetaMapel from './pages/PetaMapel.jsx';
import Pengguna from './pages/Pengguna.jsx';
import GuruMapel from './pages/GuruMapel.jsx';
import Siswa from './pages/Siswa.jsx';
import Monitoring from './pages/Monitoring.jsx';
import Nilai from './pages/Nilai.jsx';
import GuruNilai from './pages/GuruNilai.jsx';
import Rekap from './pages/Rekap.jsx';
import Rapor from './pages/Rapor.jsx';
import UpdateApp from './pages/UpdateApp.jsx';
import ResetApp from './pages/ResetApp.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Landing from './pages/Landing.jsx';
import GuruMasuk from './pages/GuruMasuk.jsx';
import { cacheMe } from './api.js';
import { roleById } from './helpers.js';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

// Halaman yang sudah dikonversi ke React. Sisanya masih vanilla di app lama.
const REACT_PAGES = {
  beranda: Beranda,
  activity: Activity,
  deadlines: Deadlines,
  guru: Guru,
  mapel: Mapel,
  peta_mapel: PetaMapel,
  pengguna: Pengguna,
  guru_mapel: GuruMapel,
  siswa: Siswa,
  monitoring: Monitoring,
  nilai: Nilai,
  guru_nilai: GuruNilai,
  rekap: Rekap,
  cetak_rapor: Rapor,
  reset_plar: ResetApp,
  update_app: UpdateApp
};

/**
 * Ambil key link guru dari URL, atau null kalau bukan halaman itu.
 * Dua bentuk yang diterima:
 *   - /guru-masuk/<key>          (mode Express, divalidasi server lama)
 *   - /react/?guru-masuk=<key>   (mode Supabase: rute /guru-masuk/ lama
 *     divalidasi server Express ke database SQLite sehingga link
 *     Supabase selalu 404 di sana; halaman React yang memvalidasi key
 *     lewat RPC app_list_guru_by_key)
 * Navigasi React memakai state in-memory (bukan react-router), jadi path
 * dibaca langsung dari window.location hanya untuk route khusus ini.
 */
function getGuruMasukKey() {
  if (typeof window === 'undefined') return null;
  const m = window.location.pathname.match(/\/guru-masuk\/([^/?#]+)/);
  if (m) return decodeURIComponent(m[1]);
  const q = new URLSearchParams(window.location.search).get('guru-masuk');
  return q ? decodeURIComponent(q) : null;
}

/**
 * Tampilan awal saat belum masuk, dibaca dari query string supaya bisa
 * di-bookmark / di-link: /react/?view=login&role=wali_kelas
 * Default: landing (halaman pilih peran).
 */
function initialAuthView() {
  if (typeof window === 'undefined') return 'landing';
  const v = new URLSearchParams(window.location.search).get('view');
  return v === 'login' || v === 'register' ? v : 'landing';
}

function initialAuthRole() {
  if (typeof window === 'undefined') return 'operator';
  const r = new URLSearchParams(window.location.search).get('role');
  return r && ['operator', 'kepsek', 'guru_mapel', 'wali_kelas'].includes(r) ? r : 'operator';
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [school, setSchool] = useState(null);
  const [data, setData] = useState(null);
  const [page, setPage] = useState('beranda');
  const [gToast, setGToast] = useState(null);
  const [saveError, setSaveError] = useState(null);

  // Tampilan saat BELUM masuk: landing (pilih peran) -> login | register.
  const [authView, setAuthView] = useState(initialAuthView);
  const [authRole, setAuthRole] = useState(initialAuthRole);

  // Route khusus: /guru-masuk/<key>. Halaman ini berdiri sendiri
  // (tanpa Layout, tanpa sesi) sehingga boot data biasa dilewati.
  const guruMasukKey = getGuruMasukKey();

  // Toast global: dipakai save() untuk melaporkan kegagalan ke user.
  const notify = useCallback((msg, type = 'error') => {
    setGToast({ msg, type });
    setTimeout(() => setGToast(null), 3500);
  }, []);

  // Mirror state terbaru supaya save() tidak pernah memakai closure basi.
  const dataRef = useRef(null);
  useEffect(() => { dataRef.current = data; }, [data]);

  useEffect(() => {
    let alive = true;
    // Halaman link guru tidak butuh data aplikasi.
    if (guruMasukKey) { setLoading(false); return; }
    (async () => {
      try {
        const me = await fetchMe();
        if (!alive) return;
        if (!me.user) {
          // Belum masuk -> tampilkan landing/login (normal, bukan error).
          setUser(null);
          return;
        }
        // Isi cache supaya lapisan data Supabase tidak perlu query ulang.
        cacheMe(me);
        setUser(me.user);
        setSchool(me.school);
        let appData = null;
        try { appData = await apiGet('/api/data'); } catch (e) { appData = null; }
        if (!alive) return;
        setData(appData && typeof appData === 'object' && !Array.isArray(appData)
          ? appData : defaultData(me.school?.name, me.user?.username));
      } catch (e) {
        if (alive) setError(e.message || String(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [guruMasukKey]);

  // Simpan perubahan. Optimistic: state dulu, server menyusul.
  // Gagal -> state di-rollback ke kondisi sebelumnya + toast error global,
  // dan return false supaya pemanggil TAK menampilkan toast sukses.
  //
  // Kirim hanya bagian yang BERUBAH: halaman mengikuti pola
  // `{ ...data, bagian: nilaiBaru }`, jadi bagian lain tetap memakai
  // referensi objek yang sama. Tanpa ini, setiap edit kecil menulis ulang
  // seluruh data sekolah (semua siswa, mapel, nilai) ke Supabase dan
  // terasa lambat. Bila payload identik dengan state sebelumnya, tidak
  // ada request sama sekali. Bila objeknya sama persis (mutasi di tempat),
  // kirim penuh demi keamanan.
  const save = useCallback(async (next) => {
    const prev = dataRef.current;
    const full = next || prev;
    setData(full);
    dataRef.current = full;
    setSaveError(null);

    let payload = full;
    if (prev && full && typeof full === 'object' && full !== prev) {
      const changed = changedSections(prev, full);
      if (changed === null) return true; // tidak ada bagian yang berubah
      payload = changed;
    }

    try {
      await apiPost('/api/save', payload);
      return true;
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      setData(prev);
      dataRef.current = prev;
      setSaveError(msg);
      notify('Gagal menyimpan: ' + msg, 'error');
      return false;
    }
  }, [notify]);

  // Route khusus link guru: berdiri sendiri, tanpa sesi & tanpa Layout.
  if (guruMasukKey) {
    return <GuruMasuk pageKey={guruMasukKey} />;
  }
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-400">Memuat...</div>;
  }
  if (error) {
    return <div className="min-h-screen flex items-center justify-center text-red-500">Gagal memuat: {error}</div>;
  }
  if (!user) {
    // Belum masuk -> alur auth React (Landing -> Login | Register).
    // Berlaku untuk KEDUA mode: Express memakai /api/login, Supabase memakai
    // Supabase Auth — komponennya sama, hanya sakelar di auth.js yang beda.
    if (authView === 'login') {
      return <Login roleId={authRole}
        onBack={() => setAuthView('landing')}
        onGoRegister={() => setAuthView('register')} />;
    }
    if (authView === 'register') {
      return <Register onBack={() => setAuthView('landing')}
        onGoLogin={() => setAuthView('login')} />;
    }
    return <Landing onPick={(p) => {
      if (p === 'register') { setAuthView('register'); return; }
      setAuthRole(p); setAuthView('login');
    }} />;
  }

  const role = user?.role || 'operator';
  const PageComponent = REACT_PAGES[page] || REACT_PAGES.beranda;
  const ctx = {
    user, school, data, setData, save, role, notify, saveError,
    username: user?.username || '',
    displayName: user?.display_name || user?.username || '',
    guruAccess: user?.guru_access || {},
    schoolName: data?.sekolah?.nama || school?.name || '',
    navigate: setPage, page
  };

  return (
    <AppContext.Provider value={ctx}>
      <Layout>
        <PageComponent />
      </Layout>
      {gToast && (
        <div className={'fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm text-white ' +
          (gToast.type === 'error' ? 'bg-red-500' : 'bg-slate-800')}>
          {gToast.msg}
        </div>
      )}
    </AppContext.Provider>
  );
}
