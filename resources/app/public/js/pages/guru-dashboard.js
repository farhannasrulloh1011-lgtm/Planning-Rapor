function renderGuruDashboard(c) {
  var guruNama = DISPLAY_NAME || USERNAME;
  var guruId = USERNAME.replace('guru_', '');
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title">Dashboard Saya</div></div>' +
      '<div style="margin-bottom:16px">' +
        '<p style="font-size:1rem;font-weight:600">Selamat datang, ' + escHtml(guruNama) + '</p>' +
        '<p style="font-size:0.82rem;color:#64748b">Ringkasan progres penilaian Anda</p>' +
      '</div>' +
      '<div id="guruDashboardContent"><div style="text-align:center;padding:20px;color:#94a3b8">Memuat...</div></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-book-open" style="color:#2563eb"></i> Data Mata Pelajaran</div>' +
        '<div style="display:flex;gap:6px">' +
          '<button class="btn btn-primary btn-sm" onclick="modalMapel(null)">+ Tambah Mapel</button>' +
          '<button class="btn btn-outline btn-sm" onclick="syncGuruMapel()"><i class="bx bx-refresh"></i> Sync</button>' +
        '</div>' +
      '</div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:10px">Kelola mata pelajaran yang Anda ampu. Setelah selesai, klik Sync agar terlihat di monitoring Operator/Kepsek.</p>' +
      '<div class="table-wrap" id="guruMapelTableWrap"></div>' +
      '<div id="guruSyncStatus" style="font-size:0.75rem;color:#94a3b8;margin-top:8px;text-align:right"></div>' +
    '</div>';
  loadGuruDashboard();
  renderGuruMapelTable();
}

function renderGuruMapelTable() {
  var guruId = USERNAME.replace('guru_', '');
  var el = document.getElementById('guruMapelTableWrap');
  if (!el) return;
  var list = data.mapel.filter(function(m) { return m.guruId === guruId; });
  if (!list.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9998;</div><div class="empty-text">Anda belum menambahkan mapel. Klik "+ Tambah Mapel" untuk mulai.</div></div>';
    return;
  }
  el.innerHTML =
    '<table class="striped"><thead><tr><th style="width:32px">No</th><th>Mata Pelajaran</th><th style="width:70px">KKM</th><th style="width:70px">Kelompok</th><th style="width:90px">Aksi</th></tr></thead><tbody>' +
    list.map(function(m, i) {
      return '<tr>' +
        '<td class="ta-c">' + (i + 1) + '</td>' +
        '<td>' + escHtml(m.nama) + '</td>' +
        '<td class="ta-c"><span class="badge ' + (m.kkm >= 70 ? 'badge-blue' : 'badge-orange') + '">' + m.kkm + '</span></td>' +
        '<td class="ta-c"><span class="badge ' + ((m.kelompok || 'A') === 'A' ? 'badge-blue' : 'badge-orange') + '">' + (m.kelompok || 'A') + '</span></td>' +
        '<td><button class="btn btn-primary btn-sm" onclick="modalMapel(\'' + m.id + '\')">Edit</button> <button class="btn btn-danger btn-sm" onclick="hapusMapel(\'' + m.id + '\')">Hapus</button></td>' +
        '</tr>';
    }).join('') +
    '</tbody></table>';
}

function syncGuruMapel() {
  saveData();
  var st = document.getElementById('guruSyncStatus');
  if (st) {
    var now = new Date();
    st.textContent = 'Tersinkron ' + now.toLocaleTimeString('id-ID');
    st.style.color = '#10b981';
  }
  showToast('Data mapel tersinkron');
  navigate('beranda');
}

function loadGuruDashboard() {
  fetch('/api/monitoring/progress').then(function(r) { return r.json(); }).then(function(d) {
    var el = document.getElementById('guruDashboardContent');
    if (!el) return;
    var gurus = d.guruProgress || [];
    var totalSiswa = d.totalSiswa || 0;
    var totalMapel = d.totalMapel || 0;
    el.innerHTML =
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">' +
        '<div class="stat-card s1" style="flex:1;min-width:100px"><div class="stat-num">' + totalSiswa + '</div><div class="stat-label">Siswa</div></div>' +
        '<div class="stat-card s2" style="flex:1;min-width:100px"><div class="stat-num">' + totalMapel + '</div><div class="stat-label">Mapel</div></div>' +
        '<div class="stat-card s3" style="flex:1;min-width:100px"><div class="stat-num">' + (data.guru.length || 0) + '</div><div class="stat-label">Guru</div></div>' +
      '</div>' +
      '<div style="font-size:0.88rem;margin-bottom:10px;font-weight:600">Progress Penilaian</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px">' +
        '<div class="mon-guru-card"><div class="mon-guru-header">Nilai Harian</div><div class="mon-guru-body"><div class="mon-bar"><span class="mon-bar-label">PH</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + (gurus.length ? gurus[0].progressPH : 0) + '%"></div></div><span class="mon-bar-pct">' + (gurus.length ? gurus[0].progressPH : 0) + '%</span></div></div></div>' +
        '<div class="mon-guru-card"><div class="mon-guru-header">Nilai PTS</div><div class="mon-guru-body"><div class="mon-bar"><span class="mon-bar-label">PTS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + (gurus.length ? gurus[0].progressPTS : 0) + '%"></div></div><span class="mon-bar-pct">' + (gurus.length ? gurus[0].progressPTS : 0) + '%</span></div></div></div>' +
        '<div class="mon-guru-card"><div class="mon-guru-header">Nilai PAS</div><div class="mon-guru-body"><div class="mon-bar"><span class="mon-bar-label">PAS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + (gurus.length ? gurus[0].progressPAS : 0) + '%"></div></div><span class="mon-bar-pct">' + (gurus.length ? gurus[0].progressPAS : 0) + '%</span></div></div></div>' +
      '</div>';
  });
}
