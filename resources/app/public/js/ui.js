var TOAST_ICONS = { success: '✓', error: '✗', info: 'ℹ' };

function showToast(msg, type) {
  type = type || 'success';
  var c = document.getElementById('toastContainer');
  var t = document.createElement('div');
  t.className = 'toast toast-' + type;
  t.innerHTML = '<span class="toast-icon">' + TOAST_ICONS[type] + '</span><span>' + msg + '</span>';
  c.appendChild(t);
  requestAnimationFrame(function() { t.classList.add('show'); });
  setTimeout(function() {
    t.classList.remove('show');
    setTimeout(function() { t.remove(); }, 300);
  }, 2500);
}

var _confirmCb = null;

function confirmModal(msg, onYes) {
  _confirmCb = onYes;
  openModal(
    '<div style="text-align:center;padding:8px 0">' +
      '<div style="font-size:2.5rem;margin-bottom:8px;color:#f59e0b">&#9888;</div>' +
      '<p style="font-size:0.95rem;margin-bottom:16px;color:#475569">' + msg + '</p>' +
      '<div class="modal-actions" style="justify-content:center">' +
        '<button class="btn btn-outline" onclick="closeModal()">Batal</button>' +
        '<button class="btn btn-danger" id="confirmYesBtn" onclick="var cb=_confirmCb;closeModal();if(cb)cb()">Ya, Hapus</button>' +
      '</div>' +
    '</div>'
  );
}

function openModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('modalOverlay').classList.add('show');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('show');
}

document.getElementById('modalOverlay').addEventListener('click', function(e) {
  if (e.target === e.currentTarget) closeModal();
});

// ---- Navigation ----
var currentPage = 'beranda';
var nilaiSub = 'harian';

document.querySelectorAll('.menu-item[data-page]').forEach(function(el) {
  el.addEventListener('click', function() {
    var p = el.dataset.page;
    if (p.startsWith('nilai_')) {
      nilaiSub = p.replace('nilai_', '');
      navigate('nilai');
    } else {
      navigate(p);
    }
  });
});

function navigate(page) {
  currentPage = page;
  document.querySelectorAll('.menu-item').forEach(function(e) { e.classList.remove('active'); });
  document.querySelectorAll('.menu-item[data-page="' + page + '"]').forEach(function(e) { e.classList.add('active'); });
  var showSub = page === 'nilai';
  document.querySelectorAll('.sub-menu-item').forEach(function(e) {
    e.style.display = showSub ? 'flex' : 'none';
    if (showSub && e.dataset.page === 'nilai_' + nilaiSub) e.classList.add('active');
  });
  var titles = {
    beranda: 'Beranda', siswa: 'Data Siswa', guru: 'Data Guru',
    mapel: 'Skema Penilaian', nilai: 'Manajemen Nilai',
    rekap: 'Data Rekap', sertifikat: 'Sertifikat',
    deadlines: 'Tenggat Waktu',
    activity: 'Aktivitas User',
    pengguna: 'Manajemen Pengguna',
    guru_mapel: 'Input Mapel',
    guru_nilai: 'Input Nilai',
    update_app: 'Update Aplikasi',
    apresiasi: 'Menu Apresiasi'
  };
  document.getElementById('pageTitle').textContent = titles[page] || page;
  rebuildMaps();

  var c = document.getElementById('mainContent');
  c.style.opacity = '0';
  c.style.transform = 'translateY(8px)';
  setTimeout(function() {
    renderPage(page);
    c.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    c.style.opacity = '1';
    c.style.transform = 'translateY(0)';
  }, 50);
}

function renderPage(page) {
  var c = document.getElementById('mainContent');
  if (page === 'beranda') renderBeranda(c);
  else if (page === 'siswa') renderSiswa(c);
  else if (page === 'guru') renderGuru(c);
  else if (page === 'mapel') renderSkemaPenilaian(c);
  else if (page === 'nilai') renderNilai(c, nilaiSub);
  else if (page === 'rekap') renderRekap(c);
  else if (page === 'sertifikat') renderSertifikat(c);
  else if (page === 'deadlines') renderDeadlines(c);
  else if (page === 'activity') renderActivity(c);
  else if (page === 'pengguna') renderPengguna(c);
  else if (page === 'guru_mapel') renderGuruMapelPage(c);
  else if (page === 'guru_nilai') renderGuruNilai(c);
  else if (page === 'update_app') renderUpdateApp(c);
  else if (page === 'apresiasi') renderApresiasi(c);
}
