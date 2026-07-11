var data = null;
var saveTimer = null;
var isSaving = false;

var KELAS_LIST = ['1','2','3','4','5','6'];
var ASSESS_TYPES = ['harian','pts','pas'];
var ASSESS_LABELS = { harian:'Harian', pts:'PTS', pas:'PAS' };
var ASSESS_COLORS = { harian:'#2563eb', pts:'#ea580c', pas:'#16a34a' };
var ASSESS_CLASSES = { harian:'theme-harian', pts:'theme-pts', pas:'theme-pas' };
var STORAGE_KEY = 'planning_rapor_2627';

function defaultData() {
  return {
    sekolah: {
      nama: SCHOOL_NAME || 'SD NEGERI',
      npsn: '',
      alamat: '',
      kepalaSekolah: '',
      nip: '',
      operatorNama: USERNAME || '',
      jabatan: 'operator',
      operatorFoto: '',
      bobotNilai: { harian: 50, pts: 30, pas: 20 },
      gradeThreshold: { A: 86, B: 70, C: 60 }
    },
    siswa: [], guru: [], mapel: [
      { id: 'm1', nama: 'Pend. Agama & Budi Pekerti', kkm: 70, kelompok: 'A' },
      { id: 'm2', nama: 'PPKn', kkm: 70, kelompok: 'A' },
      { id: 'm3', nama: 'Bahasa Indonesia', kkm: 70, kelompok: 'A' },
      { id: 'm4', nama: 'Matematika', kkm: 70, kelompok: 'A' },
      { id: 'm5', nama: 'IPA', kkm: 65, kelompok: 'A' },
      { id: 'm6', nama: 'IPS', kkm: 65, kelompok: 'A' },
      { id: 'm7', nama: 'SBdP', kkm: 65, kelompok: 'B' },
      { id: 'm8', nama: 'PJOK', kkm: 65, kelompok: 'B' }
    ],
    nilai: { harian: {}, pts: {}, pas: {} },
    ekstrakurikuler: [],
    tahun: '26/27'
  };
}

function loadData() {
  // Guru must always use server-filtered data, not localStorage
  if (typeof USER_ROLE !== 'undefined' && USER_ROLE === 'guru') {
    if (APP_DATA && typeof APP_DATA === 'object' && !Array.isArray(APP_DATA)) {
      return JSON.parse(JSON.stringify(APP_DATA));
    }
    return defaultData();
  }
  try {
    var r = localStorage.getItem(STORAGE_KEY);
    if (r) return JSON.parse(r);
  } catch(e) {}
  if (APP_DATA && typeof APP_DATA === 'object' && !Array.isArray(APP_DATA)) {
    var d = JSON.parse(JSON.stringify(APP_DATA));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    return d;
  }
  return defaultData();
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function() {
    if (isSaving) return;
    isSaving = true;
    updateSaveIndicator('saving');
    fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(function(r) {
      if (r.ok) updateSaveIndicator('saved');
      else updateSaveIndicator('unsaved');
      isSaving = false;
    }).catch(function() {
      updateSaveIndicator('unsaved');
      isSaving = false;
    });
  }, 800);
  updateSaveIndicator('unsaved');
}

function updateSaveIndicator(state) {
  var el = document.getElementById('saveIndicator');
  el.className = 'save-indicator ' + state;
  el.textContent = state === 'saved' ? 'Tersimpan' : state === 'saving' ? 'Menyimpan...' : 'Belum tersimpan';
}

function doLogout() {
  fetch('/api/logout', { method: 'POST' }).then(function() {
    window.location.href = '/';
  }).catch(function() {
    window.location.href = '/';
  });
}

function applyRoleVisibility() {
  var role = USER_ROLE || 'operator';
  var isKepsekOps = role === 'kepsek' || role === 'operator';
  var isGuru = role === 'guru';
  var isOps = role === 'operator';

  // Data Master section
  document.getElementById('dataSeparator').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('dataLabel').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuSiswa').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuGuru').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuNilai').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuRekap').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuSertifikat').style.display = isKepsekOps ? '' : 'none';

  // Administrasi section (Kepsek & Operator)
  document.getElementById('adminSeparator').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('adminLabel').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuDeadlines').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuActivity').style.display = isKepsekOps ? '' : 'none';
  document.getElementById('menuPengguna').style.display = isOps ? '' : 'none';
  document.getElementById('menuUpdateApp').style.display = isOps ? '' : 'none';
  document.getElementById('menuAmbilData').style.display = isKepsekOps ? '' : 'none';

  // Guru section
  document.getElementById('guruSeparator').style.display = isGuru ? '' : 'none';
  document.getElementById('guruLabel').style.display = isGuru ? '' : 'none';
  document.getElementById('menuGuruMapel').style.display = isGuru ? '' : 'none';
  document.getElementById('menuGuruNilai').style.display = isGuru ? '' : 'none';
  document.getElementById('menuGuruSkema').style.display = isGuru ? '' : 'none';
  document.getElementById('menuApresiasi').style.display = isGuru ? '' : 'none';
}

function updateMenuCounts() {
  document.getElementById('menuSiswaCount').textContent = data.siswa.length;
  document.getElementById('menuGuruCount').textContent = data.guru.length;
  document.getElementById('menuMapelCount').textContent = data.mapel.length;
}

// ---- Guru Kelas helper (prioritize GURU_ACCESS) ----
function getGuruKelas() {
  if (typeof GURU_ACCESS !== 'undefined' && GURU_ACCESS && GURU_ACCESS.kelas && GURU_ACCESS.kelas.length) {
    return GURU_ACCESS.kelas;
  }
  if (USER_ROLE === 'guru') {
    var guruId = USERNAME.replace('guru_', '');
    var g = data.guru.find(function(gr) { return gr.id === guruId; });
    if (g && g.kelas) {
      return g.kelas.split(',').map(function(k) { return k.trim(); });
    }
  }
  return [];
}

// ---- Lookup helpers ----
var _siswaMap = {};
var _guruMap = {};
var _mapelMap = {};

function rebuildMaps() {
  _siswaMap = {}; _guruMap = {}; _mapelMap = {};
  data.siswa.forEach(function(s) { _siswaMap[s.id] = s; });
  data.guru.forEach(function(g) { _guruMap[g.id] = g; });
  data.mapel.forEach(function(m) { _mapelMap[m.id] = m; });
}

function getSiswa(id) { return _siswaMap[id]; }
function getGuru(id) { return _guruMap[id]; }
function getMapel(id) { return _mapelMap[id]; }
function getKkm(mapelId) { var m = _mapelMap[mapelId]; return m ? m.kkm : 70; }

// ---- Nilai helpers ----
function getNilai(type, siswaId, mapelId) {
  var key = siswaId + '_' + mapelId;
  if (!data.nilai[type]) data.nilai[type] = {};
  if (!data.nilai[type][key]) return null;
  return data.nilai[type][key];
}

function getOrCreateNilai(type, siswaId, mapelId) {
  var key = siswaId + '_' + mapelId;
  if (!data.nilai[type]) data.nilai[type] = {};
  if (!data.nilai[type][key]) data.nilai[type][key] = { nilai: [], nilai_asli: [], guruId: '' };
  return data.nilai[type][key];
}

function hasRemedial(type, siswaId, mapelId) {
  var n = getNilai(type, siswaId, mapelId);
  return n && n.nilai_asli && n.nilai_asli.length > 0;
}

function getNilaiAkhirSimulasi(siswaId, mapelId, simBobot) {
  var bobot = simBobot || { harian: 50, pts: 30, pas: 20 };
  var totalBobot = bobot.harian + bobot.pts + bobot.pas;
  if (totalBobot === 0) totalBobot = 100;

  var h = getRataAkhir('harian', siswaId, mapelId);
  var p = getRataAkhir('pts', siswaId, mapelId);
  var pa = getRataAkhir('pas', siswaId, mapelId);

  var sum = 0;
  var w = 0;
  if (h > 0) { sum += h * (bobot.harian / totalBobot); w++; }
  if (p > 0) { sum += p * (bobot.pts / totalBobot); w++; }
  if (pa > 0) { sum += pa * (bobot.pas / totalBobot); w++; }
  return w > 0 ? Math.round(sum) : 0;
}

function getRataAkhir(type, siswaId, mapelId) {
  var n = getNilai(type, siswaId, mapelId);
  if (!n) return 0;
  return Math.round(avg(n.nilai) * 10) / 10;
}

function getGrade(nilai, kkm) {
  if (nilai === 0 || nilai === null || nilai === undefined || isNaN(nilai)) return '-';
  var gt = (data.sekolah && data.sekolah.gradeThreshold) || { A: 86, B: 70, C: 60 };
  var k = kkm || 70;
  if (nilai >= gt.A) return 'A';
  if (nilai >= (gt.B || k)) return 'B';
  if (nilai >= (gt.C || k - 10)) return 'C';
  return 'D';
}

function isTuntas(nilai, kkm) {
  if (nilai === 0 || nilai === null || nilai === undefined || isNaN(nilai)) return null;
  return nilai >= (kkm || 70);
}

function getNilaiAkhir(siswaId, mapelId) {
  var bobot = (data.sekolah.bobotNilai || { harian: 50, pts: 30, pas: 20 });
  var totalBobot = bobot.harian + bobot.pts + bobot.pas;
  if (totalBobot === 0) totalBobot = 100;

  var h = getRataAkhir('harian', siswaId, mapelId);
  var p = getRataAkhir('pts', siswaId, mapelId);
  var pa = getRataAkhir('pas', siswaId, mapelId);

  var sum = 0;
  var w = 0;
  if (h > 0) { sum += h * (bobot.harian / totalBobot); w++; }
  if (p > 0) { sum += p * (bobot.pts / totalBobot); w++; }
  if (pa > 0) { sum += pa * (bobot.pas / totalBobot); w++; }
  return w > 0 ? Math.round(sum) : 0;
}

function getDeskripsi(nilai, kkm) {
  if (!nilai || nilai === 0) return '-';
  var gt = (data.sekolah && data.sekolah.gradeThreshold) || { A: 86, B: 70, C: 60 };
  if (nilai >= gt.A) return 'Sangat Baik';
  if (nilai >= (gt.B || kkm || 70)) return 'Baik';
  if (nilai >= (gt.C || (kkm || 70) - 10)) return 'Cukup';
  return 'Perlu Bimbingan';
}

// ---- Init ----
data = loadData();
rebuildMaps();
