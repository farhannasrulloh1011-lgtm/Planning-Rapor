function renderDeadlines(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-calendar-exclamation" style="color:#f59e0b"></i> Tenggat Waktu Penilaian</div>' +
        '<button class="btn btn-primary btn-sm" onclick="modalDeadline(null)">+ Tambah Deadline</button>' +
      '</div>' +
      '<div id="deadlineList"></div>' +
    '</div>';
  refreshDeadlines();
}

function refreshDeadlines() {
  var el = document.getElementById('deadlineList');
  if (!el) return;
  el.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8">Memuat...</div>';
  fetch('/api/deadlines').then(function(r) { return r.json(); }).then(function(list) {
    if (!list || !list.length) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9200;</div><div class="empty-text">Belum ada deadline. Klik "+ Tambah Deadline" untuk menetapkan tenggat waktu penilaian.</div></div>';
      return;
    }
    var now = new Date();
    el.innerHTML =
      '<div class="table-wrap"><table class="striped"><thead><tr>' +
        '<th>Jenis</th><th>Mapel</th><th>Kelas</th><th>Tenggat</th><th>Semester</th><th>Sisa Hari</th><th style="width:70px">Aksi</th>' +
      '</tr></thead><tbody>' +
      list.map(function(d) {
        var tgl = new Date(d.tenggat);
        var diff = Math.ceil((tgl - now) / (1000 * 60 * 60 * 24));
        var statusClass = diff < 0 ? 'badge-tt' : diff <= 3 ? 'badge-orange' : 'badge-t';
        var statusText = diff < 0 ? 'Terlambat ' + Math.abs(diff) + ' hari' : diff + ' hari lagi';
        var mapelNama = d.mapel_id ? (getMapel(d.mapel_id) ? getMapel(d.mapel_id).nama : d.mapel_id) : 'Semua Mapel';
        return '<tr>' +
          '<td>' + (d.jenis || '-') + '</td>' +
          '<td>' + escHtml(mapelNama) + '</td>' +
          '<td>' + (d.kelas ? 'Kelas ' + d.kelas : 'Semua Kelas') + '</td>' +
          '<td>' + formatDate(d.tenggat) + '</td>' +
          '<td>' + (d.semester || '-') + '</td>' +
          '<td><span class="badge ' + statusClass + '">' + statusText + '</span></td>' +
          '<td><button class="btn btn-danger btn-sm" onclick="hapusDeadline(\'' + d.id + '\')">Hapus</button></td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }).catch(function() {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9888;</div><div class="empty-text">Gagal memuat deadline.</div></div>';
  });
}

function modalDeadline() {
  var jenisOpts = ['PH','PTS','PAS'].map(function(j) {
    return '<option value="' + j + '">' + j + '</option>';
  }).join('');
  var mapelOpts = '<option value="">Semua Mapel</option>' +
    data.mapel.map(function(m) { return '<option value="' + m.id + '">' + escHtml(m.nama) + '</option>'; }).join('');
  var kelasOpts = '<option value="">Semua Kelas</option>' +
    KELAS_LIST.map(function(k) { return '<option value="' + k + '">Kelas ' + k + '</option>'; }).join('');
  openModal(
    '<h2>Tambah Deadline</h2>' +
    '<div class="grid-2">' +
      '<div class="form-group"><label>Jenis</label><select id="fDeadJenis">' + jenisOpts + '</select></div>' +
      '<div class="form-group"><label>Tenggat</label><input type="date" id="fDeadTenggat" required></div>' +
      '<div class="form-group"><label>Mapel</label><select id="fDeadMapel">' + mapelOpts + '</select></div>' +
      '<div class="form-group"><label>Kelas</label><select id="fDeadKelas">' + kelasOpts + '</select></div>' +
    '</div>' +
    '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="simpanDeadline()">Simpan</button></div>'
  );
}

function simpanDeadline() {
  var jenis = document.getElementById('fDeadJenis').value;
  var tenggat = document.getElementById('fDeadTenggat').value;
  if (!tenggat) { showToast('Pilih tanggal tenggat', 'error'); return; }
  var mapelId = document.getElementById('fDeadMapel').value;
  var kelas = document.getElementById('fDeadKelas').value;
  fetch('/api/deadlines', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jenis: jenis, mapel_id: mapelId, kelas: kelas, tenggat: tenggat, semester: '1', tahun_ajaran: data.tahun || '26/27' })
  }).then(function(r) { return r.json(); }).then(function(res) {
    if (res.ok) { closeModal(); refreshDeadlines(); showToast('Deadline ditambahkan'); }
    else showToast(res.error || 'Gagal', 'error');
  }).catch(function() { showToast('Gagal menyimpan', 'error'); });
}

function hapusDeadline(id) {
  confirmModal('Hapus deadline ini?', function() {
    fetch('/api/deadlines/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id })
    }).then(function() { refreshDeadlines(); showToast('Deadline dihapus'); });
  });
}
