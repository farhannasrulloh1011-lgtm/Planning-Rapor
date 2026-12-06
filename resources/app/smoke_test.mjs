// Smoke test: boot server -> login -> cek /react/ + /api/data + save.
// Jalankan: node smoke_test.mjs
import { startServer } from './server.js';
// fetch bawaan Node 18+ dipakai langsung.
const results = [];
function ok(label, cond, extra = '') {
  results.push({ label, cond, extra });
  console.log((cond ? '  OK   ' : '  FAIL ') + label + (extra ? '  [' + extra + ']' : ''));
}

const { server, port } = await startServer({
  port: 0, silent: true,
  // DB sementara: supaya test tidak mencemari instance/database.db asli.
  dbPath: '/tmp/opencode/smoke_' + Date.now() + '.db'
});
const base = 'http://127.0.0.1:' + port;
const cookieJar = {};
function saveCookie(res) {
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  sc.forEach(c => { const m = c.match(/^([^=]+)=([^;]*)/); if (m) cookieJar[m[1]] = m[2]; });
}
const cookieHeader = () => Object.entries(cookieJar).map(([k, v]) => k + '=' + v).join('; ');

try {
  // 1. /react kini TERBUKA (Fase 2): auth ditangani Landing/ Login React,
  //    bukan middleware — karena login bisa lewat Supabase Auth.
  let r = await fetch(base + '/react/', { redirect: 'manual' });
  const pubHtml = await r.text();
  ok('/react/ tanpa login -> 200 (publik, tanpa redirect)',
    r.status === 200 && /<div id="root"/.test(pubHtml),
    r.status + ' loc=' + r.headers.get('location'));

  // 2. register (membuat sekolah + akun operator + kepsek) -> langsung dapat sesi
  const uname = 'op' + Date.now().toString(36);
  r = await fetch(base + '/api/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: uname, password: 'rahasia123', school_name: 'SD SMOKE TEST' })
  });
  saveCookie(r);
  const regBody = await r.json().catch(() => ({}));
  ok('POST /api/register -> 201 + sesi', r.status === 201 && regBody.ok,
    r.status + ' ' + JSON.stringify(regBody).slice(0, 80));

  // 3. /api/me
  r = await fetch(base + '/api/me', { headers: { Cookie: cookieHeader() } });
  const me = await r.json().catch(() => ({}));
  ok('GET /api/me punya user+school', r.status === 200 && !!me.user && !!me.school,
    r.status + ' role=' + (me.user && me.user.role));

  // 4. /api/data
  r = await fetch(base + '/api/data', { headers: { Cookie: cookieHeader() } });
  const data = await r.json().catch(() => null);
  ok('GET /api/data -> objek', r.status === 200 && data && typeof data === 'object' && !Array.isArray(data),
    r.status + ' keys=' + (data ? Object.keys(data).join(',') : 'null'));

  // 5. /react/ setelah login -> 200 (HTML aplikasi React, bukan landing)
  r = await fetch(base + '/react/', { headers: { Cookie: cookieHeader() }, redirect: 'manual' });
  const html = await r.text();
  ok('GET /react/ setelah login -> 200 + HTML React', r.status === 200 && /<div id="root"/.test(html),
    r.status + ' len=' + html.length);

  // 6. asset JS dari build terbaru ada
  const m = html.match(/assets\/[^"]+\.js/);
  if (m) {
    r = await fetch(base + '/react/' + m[0], { headers: { Cookie: cookieHeader() } });
    ok('asset ' + m[0] + ' -> 200', r.status === 200, r.status);
  } else ok('asset JS ditemukan di HTML', false, 'tidak ada pola assets/*.js');

  // 7. save sukses
  r = await fetch(base + '/api/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader() },
    body: JSON.stringify({ ...data, tahun: '26/27' })
  });
  const saveBody = await r.json().catch(() => ({}));
  ok('POST /api/save sukses', r.status === 200 && saveBody.ok !== false,
    r.status + ' ' + JSON.stringify(saveBody).slice(0, 60));

  // 8. save tanpa sesi -> harus ditolak (ini yang dulu bikin toast sukses palsu)
  r = await fetch(base + '/api/save', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ siswa: [] })
  });
  ok('POST /api/save tanpa sesi DITOLAK (bukan 200)', r.status !== 200, 'status=' + r.status);

  // 9. app lama di / masih hidup
  r = await fetch(base + '/');
  const landing = await r.text();
  ok('GET / (app lama) -> 200', r.status === 200 && landing.length > 100, r.status + ' len=' + landing.length);

  // 10. alur link guru: generate key -> halaman React -> key salah ditolak
  r = await fetch(base + '/api/generate-guru-link', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookieHeader() },
    body: '{}'
  });
  const linkBody = await r.json().catch(() => ({}));
  ok('POST /api/generate-guru-link', r.status === 200 && linkBody.key,
    r.status + ' ' + JSON.stringify(linkBody).slice(0, 60));

  if (linkBody.key) {
    r = await fetch(base + '/guru-masuk/' + linkBody.key, { redirect: 'manual' });
    const gmHtml = await r.text();
    ok('GET /guru-masuk/<key> valid -> 200 React', r.status === 200 && /<div id="root"/.test(gmHtml),
      r.status + ' len=' + gmHtml.length);

    r = await fetch(base + '/guru-masuk/tidak-ada', { redirect: 'manual' });
    ok('GET /guru-masuk/<key> salah -> 404', r.status === 404, 'status=' + r.status);

    // 11. alur lengkap persis seperti yang dipanggil GuruMasuk.jsx:
    //     buat guru -> list guru -> login by key -> sesi guru.
    const guruName = 'guru' + Date.now().toString(36);
    r = await fetch(base + '/api/users/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookieHeader() },
      body: JSON.stringify({ username: guruName, password: 'guru1234', display_name: 'Guru Uji', role: 'guru' })
    });
    const created = await r.json().catch(() => ({}));
    ok('POST /api/users/create guru', r.status === 200 && created.ok, r.status + ' ' + JSON.stringify(created).slice(0, 60));

    // daftar guru (endpoint publik yang dipakai listGuru())
    r = await fetch(base + '/api/guru-login-list');
    const guruList = await r.json().catch(() => null);
    ok('GET /api/guru-login-list berisi guru',
      r.status === 200 && Array.isArray(guruList) && guruList.some(g => g.id === created.id),
      r.status + ' n=' + (Array.isArray(guruList) ? guruList.length : 'null'));

    // login by key memakai cookie jar TERPISAH (jangan menimpa sesi operator)
    const guruJar = {};
    r = await fetch(base + '/api/guru-login-by-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: linkBody.key, userId: created.id })
    });
    if (r.headers.getSetCookie) r.headers.getSetCookie().forEach(c => {
      const m = c.match(/^([^=]+)=([^;]*)/); if (m) guruJar[m[1]] = m[2];
    });
    const gl = await r.json().catch(() => ({}));
    ok('POST /api/guru-login-by-key -> ok + sesi', r.status === 200 && gl.ok && Object.keys(guruJar).length > 0,
      r.status + ' ' + JSON.stringify(gl).slice(0, 60));

    const guruCookie = Object.entries(guruJar).map(([k, v]) => k + '=' + v).join('; ');
    r = await fetch(base + '/api/me', { headers: { Cookie: guruCookie } });
    const guruMe = await r.json().catch(() => ({}));
    ok('sesi guru -> /api/me role=guru', r.status === 200 && guruMe.user && guruMe.user.role === 'guru',
      r.status + ' role=' + (guruMe.user && guruMe.user.role));

    // key sudah dipakai -> halaman harus ditolak
    r = await fetch(base + '/guru-masuk/' + linkBody.key, { redirect: 'manual' });
    ok('GET /guru-masuk/<key> setelah dipakai -> 403', r.status === 403, 'status=' + r.status);
  } else {
    ok('alur link guru', false, 'generate-guru-link tidak menghasilkan key');
  }

  // 12. /api/save-profile — termasuk field baru `kecamatan` (AGENTS.md Fase 3)
  r = await fetch(base + '/api/save-profile', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookieHeader() },
    body: JSON.stringify({ nama: 'SD UJI SMOKE', npsn: '99999999', alamat: 'Jl. Uji No. 1',
      kecamatan: 'Cisarua', operatorNama: 'Operator Uji', jabatan: 'operator' })
  });
  const sp = await r.json().catch(() => ({}));
  ok('POST /api/save-profile (dengan kecamatan)', r.status === 200 && sp.ok,
    r.status + ' ' + JSON.stringify(sp).slice(0, 60));

  r = await fetch(base + '/api/data', { headers: { Cookie: cookieHeader() } });
  const d2 = await r.json().catch(() => null);
  ok('kecamatan tersimpan di data.sekolah', !!(d2 && d2.sekolah && d2.sekolah.kecamatan === 'Cisarua'),
    'kecamatan=' + (d2 && d2.sekolah ? JSON.stringify(d2.sekolah.kecamatan) : 'null'));
} catch (e) {
  ok('tidak ada exception', false, e.message);
} finally {
  server.close();
}

const fail = results.filter(x => !x.cond).length;
console.log('\n========================================');
console.log('PASS: ' + (results.length - fail) + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
