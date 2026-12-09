#!/usr/bin/env node
// ============================================================================
// Konektor Dapodik -> PLAR (berjalan LOKAL di komputer sekolah).
//
//   node dapodik-sync.mjs pull        # tarik data Dapodik -> out/raw/*.json
//   node dapodik-sync.mjs csv         # out/raw -> out/plar/siswa.csv & guru.csv
//   node dapodik-sync.mjs sync        # kirim ke Supabase PLAR (akun operator)
//   node dapodik-sync.mjs sync --dry-run
//
// Token Dapodik dan password operator HANYA dibaca dari config.json di folder
// ini (di-ignore git) dan tidak pernah dikirim ke mana pun selain server
// tujuannya masing-masing: token -> Dapodik lokal, kredensial -> Supabase.
//
// Butuh Node.js 18+ (fetch bawaan). Tanpa dependensi npm.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import {
  toArray, pick, rombelKelasMap, mapSiswa, mapGuru, toCsv,
  SISWA_HEADERS, GURU_HEADERS, siswaCsvRows, guruCsvRows
} from './lib.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(DIR, 'config.json');
const OUT = path.join(DIR, 'out');
const RAW = path.join(OUT, 'raw');
const PLAR = path.join(OUT, 'plar');

const log = (...a) => console.log(...a);
const die = (msg) => { console.error('✖ ' + msg); process.exit(1); };

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    die('config.json belum ada. Salin config.example.json menjadi config.json lalu isi datanya (file ini di-ignore git).');
  }
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); }
  catch (e) { die('config.json tidak valid: ' + e.message); }
}

const ENDPOINT_DEFAULTS = {
  sekolah: 'getSekolah', gtk: 'getGtk', rombel: 'getRombonganBelajar', siswa: 'getPesertaDidik'
};

async function dapodikFetch(cfg, endpoint) {
  const d = cfg.dapodik || {};
  if (!d.baseUrl || !d.npsn || !d.token) die('Bagian "dapodik" di config.json butuh baseUrl, npsn, dan token.');
  const base = String(d.baseUrl).replace(/\/+$/, '');
  const url = `${base}/WebService/${endpoint}?npsn=${encodeURIComponent(d.npsn)}`;
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + d.token, Accept: 'application/json' } });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${endpoint}: HTTP ${res.status} ${text.slice(0, 200)}` +
      (res.status === 401 ? ' (token salah/kedaluwarsa?)' : '') +
      (res.status === 404 ? ' (endpoint tidak tersedia di Dapodik versi ini?)' : ''));
  }
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* mungkin XML */ }
  return { json, text, contentType: res.headers.get('content-type') || '' };
}

async function cmdPull(cfg) {
  fs.mkdirSync(RAW, { recursive: true });
  const eps = { ...ENDPOINT_DEFAULTS, ...(cfg.endpoints || {}) };
  for (const [name, ep] of Object.entries(eps)) {
    process.stdout.write(`  ${name.padEnd(8)} (${ep}) ... `);
    const { json, text, contentType } = await dapodikFetch(cfg, ep);
    const dest = path.join(RAW, name + (json ? '.json' : '.xml'));
    fs.writeFileSync(dest, json ? JSON.stringify(json, null, 2) : text);
    const n = json ? toArray(json).length : '-';
    log(`OK  ${n} baris -> ${path.relative(DIR, dest)}`);
    if (!json) log(`    ⚠ respons bukan JSON (${contentType}); disimpan mentah. Pemetaan butuh JSON.`);
  }
  log('\nSelesai. Jalankan: node dapodik-sync.mjs csv');
}

function readRaw(name) {
  const p = path.join(RAW, name + '.json');
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; }
}

async function cmdCsv() {
  const siswaRaw = readRaw('siswa');
  if (!siswaRaw) die('out/raw/siswa.json belum ada. Jalankan "pull" dulu.');
  const rombelRaw = readRaw('rombel');
  const gtkRaw = readRaw('gtk');
  fs.mkdirSync(PLAR, { recursive: true });

  const kelasMap = rombelKelasMap(toArray(rombelRaw));
  const siswa = toArray(siswaRaw).map(pd => mapSiswa(pd, kelasMap)).filter(s => s.nama);
  const guru = gtkRaw ? toArray(gtkRaw).map(mapGuru).filter(g => g.nama) : [];

  fs.writeFileSync(path.join(PLAR, 'siswa.csv'), toCsv(SISWA_HEADERS, siswaCsvRows(siswa)));
  fs.writeFileSync(path.join(PLAR, 'guru.csv'), toCsv(GURU_HEADERS, guruCsvRows(guru)));
  log(`  siswa: ${siswa.length} baris -> out/plar/siswa.csv  (impor di PLAR: Data Siswa -> Import)`);
  log(`  guru : ${guru.length} baris -> out/plar/guru.csv`);
  const tanpaKelas = siswa.filter(s => !s.kelas).length;
  if (tanpaKelas) log(`  ⚠ ${tanpaKelas} siswa tanpa kelas (rombel tidak cocok dengan data rombel Dapodik).`);
}

// ---------------------------------------------------------------------------
// SYNC ke Supabase PLAR
// ---------------------------------------------------------------------------
function decodeSub(jwt) {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'));
    return payload.sub || '';
  } catch (e) { return ''; }
}

async function sb(cfg, method, p, body, token) {
  const s = cfg.supabase || {};
  if (!s.url || !s.anonKey) die('Bagian "supabase" di config.json butuh url dan anonKey.');
  const res = await fetch(String(s.url).replace(/\/+$/, '') + p, {
    method,
    headers: {
      apikey: s.anonKey,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { /* ignore */ }
  if (!res.ok) {
    const msg = (json && (json.message || json.error_description || json.error)) || text.slice(0, 200);
    throw new Error(`Supabase ${method} ${p.split('?')[0]} -> HTTP ${res.status}: ${msg}`);
  }
  return json;
}

async function sbLogin(cfg) {
  const s = cfg.supabase || {};
  if (!s.username || !s.password) die('Bagian "supabase" butuh username & password akun operator PLAR.');
  const res = await fetch(String(s.url).replace(/\/+$/, '') + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: s.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: String(s.username).trim().toLowerCase() + '@plar.local', password: s.password })
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch (e) { /* ignore */ }
  if (!res.ok) {
    const msg = json.msg || json.message || json.error_description || text.slice(0, 200);
    die('Login ke PLAR gagal: ' + msg + ' (cek username/password operator di config.json)');
  }
  return json.access_token;
}

async function cmdSync(cfg, args) {
  const dry = args.includes('--dry-run');
  const siswaRaw = readRaw('siswa');
  if (!siswaRaw) die('out/raw/siswa.json belum ada. Jalankan "pull" dulu.');
  const kelasMap = rombelKelasMap(toArray(readRaw('rombel')));
  const siswa = toArray(siswaRaw).map(pd => mapSiswa(pd, kelasMap)).filter(s => s.nama);
  const gtkRaw = readRaw('gtk');
  const guru = gtkRaw ? toArray(gtkRaw).map(mapGuru).filter(g => g.nama) : [];

  log('  login ke PLAR sebagai ' + (cfg.supabase && cfg.supabase.username) + ' ...');
  const token = await sbLogin(cfg);
  const sub = decodeSub(token);
  const me = (await sb(cfg, 'GET', `/rest/v1/users?select=id,school_id,role&auth_uid=eq.${encodeURIComponent(sub)}&limit=1`, undefined, token)) || [];
  if (!me.length) die('Akun PLAR tidak ditemukan (users.auth_uid tidak cocok).');
  const { school_id: schoolId, role } = me[0];
  log(`  sekolah: ${schoolId} | peran: ${role}`);

  let baru = 0, ubah = 0, lewat = 0;
  for (const s of siswa) {
    const filter = s.nisn
      ? `school_id=eq.${encodeURIComponent(schoolId)}&nisn=eq.${encodeURIComponent(s.nisn)}`
      : `school_id=eq.${encodeURIComponent(schoolId)}&nama=eq.${encodeURIComponent(s.nama)}`;
    const ada = (await sb(cfg, 'GET', `/rest/v1/students?select=id&${filter}&limit=1`, undefined, token)) || [];
    const row = {
      school_id: schoolId, nama: s.nama, nis: s.nis, nisn: s.nisn, kelas: s.kelas,
      jk: s.jk, tempat_lahir: s.tempatLahir, tgl_lahir: s.tglLahir, agama: s.agama,
      alamat: s.alamat, ayah: s.ayah, ibu: s.ibu
    };
    if (dry) { ada.length ? ubah++ : baru++; continue; }
    try {
      if (ada.length) { await sb(cfg, 'PATCH', `/rest/v1/students?id=eq.${encodeURIComponent(ada[0].id)}`, row, token); ubah++; }
      else { await sb(cfg, 'POST', '/rest/v1/students', { id: randomUUID(), ...row }, token); baru++; }
    } catch (e) { lewat++; console.error('    ✖ ' + s.nama + ': ' + e.message); }
  }

  let gBaru = 0, gUbah = 0, gLewat = 0;
  for (const g of guru) {
    const filter = g.nip
      ? `school_id=eq.${encodeURIComponent(schoolId)}&nip=eq.${encodeURIComponent(g.nip)}`
      : `school_id=eq.${encodeURIComponent(schoolId)}&nama=eq.${encodeURIComponent(g.nama)}`;
    const ada = (await sb(cfg, 'GET', `/rest/v1/teachers?select=id&${filter}&limit=1`, undefined, token)) || [];
    const row = { school_id: schoolId, nama: g.nama, nip: g.nip, jenis: g.jenis, wali_kelas: g.jenis === 'wali_kelas' };
    if (dry) { ada.length ? gUbah++ : gBaru++; continue; }
    try {
      if (ada.length) { await sb(cfg, 'PATCH', `/rest/v1/teachers?id=eq.${encodeURIComponent(ada[0].id)}`, row, token); gUbah++; }
      else { await sb(cfg, 'POST', '/rest/v1/teachers', { id: randomUUID(), ...row }, token); gBaru++; }
    } catch (e) { gLewat++; console.error('    ✖ ' + g.nama + ': ' + e.message); }
  }

  log((dry ? '  [DRY-RUN, tidak menulis apa pun]\n' : '') +
    `  siswa  : ${baru} baru, ${ubah} diperbarui${lewat ? ', ' + lewat + ' gagal' : ''}\n` +
    `  guru   : ${gBaru} baru, ${gUbah} diperbarui${gLewat ? ', ' + gLewat + ' gagal' : ''}`);
  if (!dry) log('  Selesai. Cek di PLAR -> Data Siswa / Data Guru.');
}

// ---------------------------------------------------------------------------
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd || cmd === 'help' || cmd === '--help') {
    log('Pemakaian: node dapodik-sync.mjs <pull|csv|sync> [--dry-run]');
    return;
  }
  const cfg = loadConfig();
  if (cmd === 'pull') return cmdPull(cfg);
  if (cmd === 'csv') return cmdCsv();
  if (cmd === 'sync') return cmdSync(cfg, args);
  die('Perintah tidak dikenal: ' + cmd);
}

main().catch(e => die(e.message || String(e)));
