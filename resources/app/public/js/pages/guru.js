function renderGuru(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title">Data Guru</div><button class="btn btn-primary btn-sm no-print" onclick="modalGuru(null)">+ Tambah</button></div>' +
      '<div class="table-wrap" id="guruTableWrap"></div>' +
    '</div>';
  renderGuruTable();
}

function renderGuruTable() {
  var el = document.getElementById('guruTableWrap');
  if (!data.guru.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9997;</div><div class="empty-text">Belum ada data guru.</div></div>';
    return;
  }
  el.innerHTML =
    '<table class="striped"><thead><tr><th style="width:32px">No</th><th>Nama</th><th>NIP</th><th>Jenis</th><th>Kelas/Mapel</th><th>Jml Siswa</th><th style="width:70px">Aksi</th></tr></thead><tbody>' +
    data.guru.map(function(g, i) {
      var jenisBadge = '';
      var kelasMapelInfo = '';
      if (g.jenis === 'guru_mapel') {
        jenisBadge = '<span class="badge badge-green">Guru Mapel</span>';
        var m = getMapel(g.mapelId);
        kelasMapelInfo = m ? escHtml(m.nama) : '-';
      } else {
        jenisBadge = '<span class="badge badge-blue">Wali Kelas</span>';
        kelasMapelInfo = g.kelas || '-';
      }
      return '<tr>' +
        '<td class="ta-c">' + (i + 1) + '</td>' +
        '<td>' + escHtml(g.nama) + '</td>' +
        '<td>' + (g.nip || '-') + '</td>' +
        '<td class="ta-c">' + jenisBadge + '</td>' +
        '<td>' + kelasMapelInfo + '</td>' +
        '<td class="ta-c">' + (g.jumlahSiswa || 0) + '</td>' +
        '<td><button class="btn btn-primary btn-sm" onclick="modalGuru(\'' + g.id + '\')">Edit</button> <button class="btn btn-danger btn-sm" onclick="hapusGuru(\'' + g.id + '\')">Hapus</button></td>' +
        '</tr>';
    }).join('') +
    '</tbody></table>';
}

function modalGuru(id) {
  var g = id ? getGuru(id) : null;
  var jenis = g ? (g.jenis || 'wali_kelas') : 'wali_kelas';

  var kelasOpts = '<option value="">-</option>' +
    KELAS_LIST.map(function(k) { return '<option value="' + k + '"' + (g && g.kelas === k ? 'selected' : '') + '>Kelas ' + k + '</option>'; }).join('');

  var mapelOpts = '<option value="">-</option>' +
    data.mapel.map(function(m) { return '<option value="' + m.id + '"' + (g && g.mapelId === m.id ? 'selected' : '') + '>' + escHtml(m.nama) + '</option>'; }).join('');

  var kelasField = '<div class="form-group" id="fGuruKelasWrap"><label>Kelas</label><select id="fGuruKelas">' + kelasOpts + '</select></div>';
  var mapelField = '<div class="form-group" id="fGuruMapelWrap" style="display:none"><label>Mapel yang Diampu</label><select id="fGuruMapel">' + mapelOpts + '</select></div>';

  openModal(
    '<h2>' + (g ? 'Edit' : 'Tambah') + ' Guru</h2>' +
    '<div class="grid-2">' +
      '<div class="form-group"><label>Nama *</label><input id="fGuruNama" value="' + (g ? escHtml(g.nama) : '') + '"></div>' +
      '<div class="form-group"><label>NIP/NUPTK</label><input id="fGuruNip" value="' + (g ? escHtml(g.nip || '') : '') + '"></div>' +
      '<div class="form-group"><label>Jenis Guru</label><select id="fGuruJenis" onchange="toggleGuruJenisFields()">' +
        '<option value="wali_kelas"' + (jenis === 'wali_kelas' ? ' selected' : '') + '>Wali Kelas</option>' +
        '<option value="guru_mapel"' + (jenis === 'guru_mapel' ? ' selected' : '') + '>Guru Mapel</option>' +
      '</select></div>' +
      '<div class="form-group"><label>Jml Siswa</label><input id="fGuruJml" type="number" min="0" value="' + (g ? g.jumlahSiswa || '' : '') + '"></div>' +
      kelasField +
      mapelField +
    '</div>' +
    '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="simpanGuru(\'' + (id || '') + '\')">Simpan</button></div>'
  );
  toggleGuruJenisFields();
}

function toggleGuruJenisFields() {
  var jenis = document.getElementById('fGuruJenis').value;
  var kelasWrap = document.getElementById('fGuruKelasWrap');
  var mapelWrap = document.getElementById('fGuruMapelWrap');
  if (jenis === 'guru_mapel') {
    kelasWrap.style.display = 'none';
    mapelWrap.style.display = '';
  } else {
    kelasWrap.style.display = '';
    mapelWrap.style.display = 'none';
  }
}

function simpanGuru(id) {
  var n = document.getElementById('fGuruNama').value.trim();
  if (!n) { showToast('Nama harus diisi', 'error'); return; }
  var jenis = document.getElementById('fGuruJenis').value;
  var o = {
    nama: n,
    nip: document.getElementById('fGuruNip').value.trim(),
    kelas: jenis === 'wali_kelas' ? document.getElementById('fGuruKelas').value : '',
    jumlahSiswa: parseInt(document.getElementById('fGuruJml').value) || 0,
    waliKelas: jenis === 'wali_kelas',
    jenis: jenis,
    mapelId: jenis === 'guru_mapel' ? document.getElementById('fGuruMapel').value : ''
  };
  if (id) {
    var g = getGuru(id);
    if (g) Object.assign(g, o);
  } else {
    o.id = genId();
    data.guru.push(o);
  }
  saveData();
  closeModal();
  navigate('guru');
  showToast(id ? 'Guru diperbarui' : 'Guru ditambahkan');
}

function hapusGuru(id) {
  confirmModal('Yakin hapus guru ini?', function() {
    data.guru = data.guru.filter(function(g) { return g.id !== id; });
    saveData();
    rebuildMaps();
    navigate('guru');
    showToast('Guru dihapus');
  });
}
