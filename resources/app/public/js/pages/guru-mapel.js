function renderGuruMapelPage(c) {
  c.innerHTML =
    '<div class="card" id="guruProgressCard"></div>' +
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-book-open" style="color:#2563eb"></i> Data Mata Pelajaran</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="btn btn-primary btn-sm" onclick="modalMapel(null)">+ Tambah</button>' +
          '<button class="btn btn-outline btn-sm" onclick="downloadTemplateMapel()"><i class="bx bx-download"></i> Template</button>' +
          '<button class="btn btn-outline btn-sm" onclick="importMapel()"><i class="bx bx-import"></i> Import</button>' +
          '<button class="btn btn-outline btn-sm" onclick="syncGuruMapel()"><i class="bx bx-refresh"></i> Sync</button>' +
        '</div>' +
      '</div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:10px">Kelola mata pelajaran yang Anda ampu. Download template, isi, lalu import. Setelah selesai, klik Sync agar terlihat di monitoring Operator/Kepsek.</p>' +
      '<div class="table-wrap" id="guruMapelTableWrap"></div>' +
      '<div id="guruSyncStatus" style="font-size:0.75rem;color:#94a3b8;margin-top:8px;text-align:right"></div>' +
    '</div>';
  renderGuruProgress();
  renderGuruMapelTable();
}

function renderGuruProgress() {
  var el = document.getElementById('guruProgressCard');
  if (!el) return;

  var guruId = USERNAME.replace('guru_', '');
  var guru = data.guru.find(function(g) { return g.id === guruId; });
  if (!guru) { el.style.display = 'none'; return; }
  el.style.display = '';

  var myMapels, mySiswa;
  if (guru.jenis === 'guru_mapel') {
    // Guru Mapel: 1 mapel, semua kelas
    myMapels = data.mapel.filter(function(m) { return m.id === guru.mapelId; });
    mySiswa = data.siswa;
  } else {
    // Wali Kelas: semua mapel KECUALI PAIBP(m1) & PJOK(m8), 1 kelas
    var EXCLUDE_IDS = ['m1', 'm8'];
    myMapels = data.mapel.filter(function(m) { return EXCLUDE_IDS.indexOf(m.id) < 0; });
    var kelasArr = guru.kelas ? guru.kelas.split(',').map(function(k) { return k.trim(); }) : [];
    mySiswa = kelasArr.length ? data.siswa.filter(function(s) { return kelasArr.indexOf(s.kelas) >= 0; }) : [];
  }

  var totalCell = 0, phFilled = 0, ptsFilled = 0, pasFilled = 0;
  myMapels.forEach(function(m) {
    mySiswa.forEach(function(s) {
      totalCell++;
      if (getRataAkhir('harian', s.id, m.id) > 0) phFilled++;
      if (getRataAkhir('pts', s.id, m.id) > 0) ptsFilled++;
      if (getRataAkhir('pas', s.id, m.id) > 0) pasFilled++;
    });
  });

  var totalEntries = phFilled + ptsFilled + pasFilled;
  var totalPossible = totalCell * 3;
  var overallPct = totalPossible ? Math.round(totalEntries / totalPossible * 100) : 0;
  var pPH = totalCell ? Math.round(phFilled / totalCell * 100) : 0;
  var pPTS = totalCell ? Math.round(ptsFilled / totalCell * 100) : 0;
  var pPAS = totalCell ? Math.round(pasFilled / totalCell * 100) : 0;
  var phColor = pPH >= 90 ? '#16a34a' : pPH >= 1 ? '#f59e0b' : '#dc2626';
  var ptsColor = pPTS >= 90 ? '#16a34a' : pPTS >= 1 ? '#f59e0b' : '#dc2626';
  var pasColor = pPAS >= 90 ? '#16a34a' : pPAS >= 1 ? '#f59e0b' : '#dc2626';

  el.innerHTML =
    '<div class="card-header"><div class="card-title"><i class="bx bxs-line-chart" style="color:#2563eb"></i> Progress Kinerja Anda</div></div>' +
    '<div style="padding:12px">' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:10px;font-size:0.82rem;color:#64748b">' +
        '<span><strong>' + mySiswa.length + '</strong> Siswa</span>' +
        '<span><strong>' + myMapels.length + '</strong> Mapel</span>' +
        '<span><strong>' + totalEntries + ' / ' + totalPossible + '</strong> Entri Nilai (' + overallPct + '%)</span>' +
      '</div>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap">' +
        '<div class="mon-bar" style="flex:1;min-width:120px"><span class="mon-bar-label">PH</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + pPH + '%;background:' + phColor + '"></div></div><span class="mon-bar-pct">' + pPH + '%</span></div>' +
        '<div class="mon-bar" style="flex:1;min-width:120px"><span class="mon-bar-label">PTS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + pPTS + '%;background:' + ptsColor + '"></div></div><span class="mon-bar-pct">' + pPTS + '%</span></div>' +
        '<div class="mon-bar" style="flex:1;min-width:120px"><span class="mon-bar-label">PAS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + pPAS + '%;background:' + pasColor + '"></div></div><span class="mon-bar-pct">' + pPAS + '%</span></div>' +
      '</div>' +
    '</div>';
}

function renderGuruMapelTable() {
  var guruId = USERNAME.replace('guru_', '');
  var guru = data.guru.find(function(g) { return g.id === guruId; });
  var el = document.getElementById('guruMapelTableWrap');
  if (!el) return;
  
  var list;
  if (guru && guru.jenis === 'guru_mapel') {
    // Guru Mapel: hanya tampilkan mapel yang diampu
    list = data.mapel.filter(function(m) { return m.id === guru.mapelId; });
  } else {
    // Wali Kelas: tampilkan mapel yang ditugaskan
    list = data.mapel.filter(function(m) { return m.guruId === guruId; });
  }
  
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

// ==============================
// Template Download & Import Mapel
// ==============================
function downloadTemplateMapel() {
  var wsData = [
    ['Nama Mapel *', 'KKM', 'Kelompok (A/B/C)'],
    ['Bahasa Indonesia', '70', 'A'],
    ['Matematika', '70', 'A'],
    ['PJOK', '65', 'B']
  ];
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 22 }, { wch: 8 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Mapel');
  XLSX.writeFile(wb, 'template_mapel.xlsx');
  showToast('Template diunduh');
}

function importMapel() {
  var inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.xlsx,.csv,.tsv';
  inp.onchange = function(e) {
    var f = e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function(ev) {
      var rows;
      if (f.name.match(/\.xlsx?$/i)) {
        var wb = XLSX.read(ev.target.result, { type: 'array' });
        rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
      } else {
        rows = ev.target.result.split('\n').filter(function(l) { return l.trim(); }).map(function(line) {
          return line.includes('\t') ? line.split('\t') : line.split(',').map(function(s) { return s.trim().replace(/^"|"$/g,''); });
        });
      }
      var dataRows = rows.slice(1).filter(function(c) { return c.length >= 1 && String(c[0] || '').trim().length > 0; });
      if (!dataRows.length) { showToast('Tidak ada data mapel valid', 'error'); return; }

      var html = '<h2>Preview Import Mapel</h2>' +
        '<p style="font-size:0.8rem;color:#64748b;margin-bottom:10px">Centang yang mau diimport (' + dataRows.length + ' ditemukan)</p>' +
        '<div style="max-height:300px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px">' +
        '<table><thead><tr>' +
        '<th style="width:36px"><input type="checkbox" id="importCheckAllMapel" checked onchange="document.querySelectorAll(\'.import-mapel-check\').forEach(function(e){e.checked=this.checked},this);updateImportMapelCount()"></th>' +
        '<th>Nama Mapel</th><th>KKM</th><th>Kelompok</th><th>Status</th></tr></thead><tbody>';

      html += dataRows.map(function(c) {
        var nama = String(c[0] || '').trim();
        var kkm = parseInt(c[1]) || 70;
        var kelompok = String(c[2] || 'A').trim().toUpperCase();
        if (kelompok !== 'A' && kelompok !== 'B' && kelompok !== 'C') kelompok = 'A';
        var exists = data.mapel.find(function(m) { return m.nama.toLowerCase() === nama.toLowerCase(); });
        return '<tr' + (exists ? ' style="background:#fef3c7"' : '') + '>' +
          '<td><input type="checkbox" class="import-mapel-check" ' + (exists ? '' : 'checked') +
          ' onchange="updateImportMapelCount()" data-nama="' + escHtml(nama) + '" data-kkm="' + kkm + '" data-kelompok="' + kelompok + '"></td>' +
          '<td>' + escHtml(nama) + (exists ? ' <span style="color:#d97706;font-size:0.7rem">(sudah ada)</span>' : '') + '</td>' +
          '<td class="ta-c">' + kkm + '</td><td class="ta-c">' + kelompok + '</td>' +
          '<td class="ta-c">' + (exists ? 'Update' : 'Baru') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
        '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button>' +
        '<button class="btn btn-primary" onclick="confirmImportMapel()">Import (' + dataRows.length + ')</button></div>';

      openModal(html);
    };
    if (f.name.match(/\.xlsx?$/i)) r.readAsArrayBuffer(f);
    else r.readAsText(f);
  };
  inp.click();
}

function updateImportMapelCount() {
  var n = document.querySelectorAll('.import-mapel-check:checked').length;
  var btn = document.querySelector('#modalContent .btn-primary');
  if (btn) btn.textContent = 'Import (' + n + ')';
}

function confirmImportMapel() {
  var guruId = USERNAME.replace('guru_', '');
  var count = 0;
  document.querySelectorAll('.import-mapel-check:checked').forEach(function(cb) {
    var nama = cb.dataset.nama;
    if (!nama) return;
    var exists = data.mapel.find(function(m) { return m.nama.toLowerCase() === nama.toLowerCase(); });
    if (exists) {
      // Update existing
      exists.kkm = parseInt(cb.dataset.kkm) || 70;
      exists.kelompok = cb.dataset.kelompok || 'A';
    } else {
      // Add new
      data.mapel.push({
        id: genId(), nama: nama, kkm: parseInt(cb.dataset.kkm) || 70,
        kelompok: cb.dataset.kelompok || 'A', guruId: guruId
      });
    }
    count++;
  });
  closeModal();
  saveData();
  renderGuruMapelTable();
  showToast(count + ' mapel diimport');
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
