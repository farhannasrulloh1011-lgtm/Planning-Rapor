function renderNilai(c, type) {
  type = type || nilaiSub;
  nilaiSub = type;
  var label = ASSESS_LABELS[type];
  var tc = ASSESS_CLASSES[type];
  var btnClass = type === 'harian' ? 'blue' : type === 'pts' ? 'orange' : 'green';
  var isKepsekOps = USER_ROLE === 'kepsek' || USER_ROLE === 'operator';

  c.innerHTML =
    '<div class="' + tc + '">' +
      '<div class="no-print" style="display:flex;gap:4px;margin-bottom:14px;background:#fff;border-radius:10px;padding:3px;box-shadow:0 1px 3px rgba(0,0,0,0.04)">' +
      ASSESS_TYPES.map(function(t) {
        return '<button class="btn btn-sm ' + (t === type ? 'btn-' + btnClass : 'btn-soft') + '" onclick="nilaiSub=\'' + t + '\';navigate(\'nilai\')">' + ASSESS_LABELS[t] + '</button>';
      }).join('') +
      '</div>' +
      '<div class="assess-header">' +
        '<div><h3>Nilai ' + label + '</h3><div class="assess-desc">Kelola nilai ' + label.toLowerCase() + ' siswa</div></div>' +
        (isKepsekOps ? '' : '<div class="no-print"><button class="btn" style="background:rgba(255,255,255,0.2);color:#fff" onclick="tambahNilaiBatch(\'' + type + '\')">Input Cepat</button></div>') +
      '</div>' +
      '<div class="card">' +
        '<div class="form-row no-print"><div class="form-group"><label>Kelas</label><select id="nilaiFilterKelas" onchange="renderNilai(document.getElementById(\'mainContent\'),\'' + type + '\')"><option value="">Semua</option>' +
        KELAS_LIST.map(function(k) { return '<option value="' + k + '">Kelas ' + k + '</option>'; }).join('') +
        '</select></div></div>' +
        '<div class="table-wrap" id="nilaiTableWrap"></div>' +
      '</div>' +
    '</div>';
  renderNilaiTable(type);
}

function renderNilaiRow(e, i, type) {
  var grade = getGrade(e.rata, e.mapel.kkm);
  var tuntas = isTuntas(e.rata, e.mapel.kkm);
  var nilaiStr = e.nilai ? e.nilai.nilai.filter(function(v) { return v !== ''; }).join(', ') : '';
  var gradeBadge = grade !== '-' ? '<span class="badge badge-' + { A:'green', B:'blue', C:'orange', D:'tt' }[grade] + '">' + grade + '</span>' : '-';
  var statusHtml = tuntas === null ? '-' : tuntas ? '<span class="badge badge-t">Tuntas</span>' : '<span class="badge badge-tt">Tdk</span>';
  return '<tr>' +
    '<td class="ta-c">' + (i + 1) + '</td>' +
    '<td>' + escHtml(e.siswa.nama) + '</td>' +
    '<td class="ta-c">' + (e.siswa.kelas || '-') + '</td>' +
    '<td>' + escHtml(e.mapel.nama) + '</td>' +
    '<td><span style="font-size:0.75rem;color:#64748b">' + (nilaiStr || '-') + '</span></td>' +
    '<td class="ta-c" style="font-weight:700">' + (e.rata > 0 ? e.rata : '-') + '</td>' +
    '<td class="ta-c">' + gradeBadge + '</td>' +
    '<td class="ta-c">' + statusHtml + '</td>' +
    '</tr>';
}

function renderNilaiTable(type) {
  var isKepsekOps = USER_ROLE === 'kepsek' || USER_ROLE === 'operator';
  var kf = document.getElementById('nilaiFilterKelas')?.value || '';
  var entries = [];
  data.siswa.forEach(function(s) {
    if (kf && s.kelas !== kf) return;
    data.mapel.forEach(function(m) {
      var n = getNilai(type, s.id, m.id);
      var rata = getRataAkhir(type, s.id, m.id);
      var guruRef = (n && n.guruId) ? getGuru(n.guruId) : (m.guruId ? getGuru(m.guruId) : null);
      entries.push({ siswa: s, mapel: m, nilai: n, rata: rata, guru: guruRef });
    });
  });
  entries.sort(function(a, b) {
    return parseInt(a.siswa.kelas || 0) - parseInt(b.siswa.kelas || 0) || a.siswa.nama.localeCompare(b.siswa.nama);
  });
  var el = document.getElementById('nilaiTableWrap');
  if (!entries.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9776;</div><div class="empty-text">Tidak ada data nilai.</div></div>';
    return;
  }

  if (isKepsekOps) {
    var groups = {};
    entries.forEach(function(e) {
      var gid = e.guru ? e.guru.id : '__unassigned__';
      if (!groups[gid]) groups[gid] = { guru: e.guru, entries: [] };
      groups[gid].entries.push(e);
    });
    var sortedGids = Object.keys(groups).sort(function(a, b) {
      var na = groups[a].guru ? groups[a].guru.nama : '';
      var nb = groups[b].guru ? groups[b].guru.nama : '';
      return na.localeCompare(nb);
    });
    el.innerHTML = sortedGids.map(function(gid) {
      var grp = groups[gid];
      var guruNama = grp.guru ? escHtml(grp.guru.nama) : 'Belum ada guru';
      var count = grp.entries.length;
      var withNilai = grp.entries.filter(function(e) { return e.rata > 0; }).length;
      var pct = count ? Math.round(withNilai / count * 100) : 0;
      var pctColor = pct >= 75 ? '#16a34a' : pct >= 1 ? '#f59e0b' : '#dc2626';
      return '<div class="class-group" style="margin-bottom:8px">' +
        '<div class="class-group-header" onclick="var n=this.nextElementSibling;this.classList.toggle(\'collapsed\');n.classList.toggle(\'collapsed\')">' +
          '<span class="collapse-icon">&#9660;</span>' +
          '<span class="class-title">' + guruNama + '</span>' +
          '<span class="class-count">' + count + ' entri, <span style="color:' + pctColor + ';font-weight:600">' + withNilai + ' terisi (' + pct + '%)</span></span>' +
        '</div>' +
        '<div class="class-group-body">' +
          '<div class="table-wrap">' +
          '<table class="striped"><thead><tr>' +
            '<th style="width:30px">No</th><th>Nama</th><th>Kls</th><th>Mapel</th><th style="width:160px">Nilai</th>' +
            '<th style="width:60px">Rata</th><th style="width:50px">Grade</th><th style="width:65px">Status</th>' +
          '</tr></thead><tbody>' +
          grp.entries.map(function(e, i) { return renderNilaiRow(e, i, type); }).join('') +
          '</tbody></table></div>' +
        '</div>' +
      '</div>';
    }).join('');
  } else {
    el.innerHTML =
      '<div class="table-wrap"><table class="striped"><thead><tr>' +
        '<th style="width:30px">No</th><th>Nama</th><th>Kls</th><th>Mapel</th><th style="width:160px">Nilai</th>' +
        '<th style="width:60px">Rata</th><th style="width:50px">Grade</th><th style="width:65px">Status</th><th style="width:60px">Aksi</th>' +
      '</tr></thead><tbody>' +
      entries.map(function(e, i) {
        return '<tr>' +
          renderNilaiRow(e, i, type).replace('</tr>', '') +
          '<td><button class="btn btn-primary btn-sm" onclick="modalInputNilai(\'' + type + '\',\'' + e.siswa.id + '\',\'' + e.mapel.id + '\')">Input</button></td>' +
          '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }
}

function tambahNilaiBatch(type) {
  openModal(
    '<h2>Input Cepat Nilai ' + ASSESS_LABELS[type] + '</h2>' +
    '<div class="form-row">' +
      '<div class="form-group"><label>Kelas</label><select id="batchKelas">' +
      KELAS_LIST.map(function(k) { return '<option value="' + k + '">Kelas ' + k + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="form-group"><label>Mapel</label><select id="batchMapel">' +
      data.mapel.map(function(m) { return '<option value="' + m.id + '">' + escHtml(m.nama) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="form-group"><label>Guru</label><select id="batchGuru"><option value="">-</option>' +
      data.guru.map(function(g) { return '<option value="' + g.id + '">' + escHtml(g.nama) + '</option>'; }).join('') +
      '</select></div>' +
    '</div>' +
    '<div class="table-wrap" style="max-height:360px"><table><thead><tr><th>Siswa</th><th>Nilai (pisahkan koma)</th></tr></thead><tbody id="batchTableBody"></tbody></table></div>' +
    '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="simpanBatch(\'' + type + '\')">Simpan Semua</button></div>'
  );
  updateBatchTable(type);
  document.getElementById('batchKelas').addEventListener('change', function() { updateBatchTable(type); });
  document.getElementById('batchMapel').addEventListener('change', function() { updateBatchTable(type); });
}

function updateBatchTable(type) {
  var k = document.getElementById('batchKelas').value;
  var mi = document.getElementById('batchMapel').value;
  var tb = document.getElementById('batchTableBody');
  var sis = data.siswa.filter(function(s) { return s.kelas === k; });
  if (!sis.length) {
    tb.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#999">Tidak ada siswa.</td></tr>';
    return;
  }
  tb.innerHTML = sis.map(function(s) {
    var n = getNilai(type, s.id, mi);
    var val = n && n.nilai.length ? n.nilai.join(',') : '';
    return '<tr><td>' + escHtml(s.nama) + '</td><td><input type="text" class="batchNilaiInput" data-siswa="' + s.id + '" value="' + val + '" placeholder="70,80,90" style="width:180px"></td></tr>';
  }).join('');
}

function simpanBatch(type) {
  var mi = document.getElementById('batchMapel').value;
  var gi = document.getElementById('batchGuru').value;
  var count = 0;
  document.querySelectorAll('.batchNilaiInput').forEach(function(inp) {
    var v = inp.value.trim();
    if (v) {
      var nums = v.split(',').map(function(x) { return parseFloat(x.trim()); }).filter(function(x) { return !isNaN(x); });
      if (nums.length) {
        var n = getOrCreateNilai(type, inp.dataset.siswa, mi);
        n.nilai = nums;
        n.guruId = gi;
        count++;
      }
    }
  });
  saveData();
  rebuildMaps();
  closeModal();
  navigate('nilai');
  showToast(count + ' data disimpan');
}

function modalInputNilai(type, siswaId, mapelId) {
  var n = getNilai(type, siswaId, mapelId);
  var siswa = getSiswa(siswaId);
  var mapel = getMapel(mapelId);
  var rata = getRataAkhir(type, siswaId, mapelId);
  var na = getNilaiAkhir(siswaId, mapelId);
  var guruOpts = '<option value="">Pilih Guru</option>' +
    data.guru.map(function(g) { return '<option value="' + g.id + '"' + (n && n.guruId === g.id ? 'selected' : '') + '>' + escHtml(g.nama) + '</option>'; }).join('');
  var nilaiHtml = n && n.nilai.length
    ? n.nilai.map(function(v, i) {
        return '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">' +
          '<span style="font-size:0.8rem;min-width:50px;color:#64748b">Nilai ' + (i + 1) + '</span>' +
          '<input type="number" min="0" max="100" value="' + v + '" class="nilaiItem" data-idx="' + i + '" style="width:75px">' +
          ' <button class="btn btn-danger btn-sm" onclick="hapusNilaiItem(\'' + type + '\',\'' + siswaId + '\',\'' + mapelId + '\',' + i + ')">X</button></div>';
      }).join('')
    : '<p style="color:#94a3b8;font-size:0.8rem">Belum ada nilai.</p>';

  openModal(
    '<h2 style="margin-bottom:2px">Nilai ' + ASSESS_LABELS[type] + '</h2>' +
    '<p style="font-size:0.8rem;color:#64748b;margin-bottom:12px">' + escHtml(siswa.nama) + ' — ' + escHtml(mapel.nama) +
    (rata > 0 ? ' <span style="font-weight:600;color:#0f172a">| Rata: ' + rata + '</span>' : '') +
    (na > 0 ? ' <span style="font-weight:600;color:#16a34a">| Akhir: ' + na + '</span>' : '') +
    '</p>' +
    '<div id="nilaiItems">' + nilaiHtml + '</div>' +
    '<div style="margin-top:6px"><button class="btn btn-outline btn-sm" onclick="tambahNilaiItem(\'' + type + '\',\'' + siswaId + '\',\'' + mapelId + '\')">+ Tambah Nilai</button></div>' +
    '<div class="form-row" style="margin-top:10px">' +
      '<div class="form-group"><label>Guru Pengampu</label><select id="modalGuruSelect" onchange="simpanNilaiItemGuru(\'' + type + '\',\'' + siswaId + '\',\'' + mapelId + '\')">' + guruOpts + '</select></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button class="btn btn-outline" onclick="closeModal()">Batal</button>' +
      '<button class="btn btn-primary" onclick="simpanNilaiItem(\'' + type + '\',\'' + siswaId + '\',\'' + mapelId + '\');closeModal();renderNilai(document.getElementById(\'mainContent\'),\'' + type + '\')">Simpan</button>' +
    '</div>'
  );
}

function simpanNilaiItem(type, siswaId, mapelId) {
  var n = getOrCreateNilai(type, siswaId, mapelId);
  n.guruId = document.getElementById('modalGuruSelect')?.value || '';
  document.querySelectorAll('.nilaiItem').forEach(function(el) {
    var i = parseInt(el.dataset.idx);
    var v = el.value.trim();
    n.nilai[i] = v ? parseFloat(v) : '';
  });
  saveData();
}

function simpanNilaiItemGuru(type, siswaId, mapelId) {
  var n = getOrCreateNilai(type, siswaId, mapelId);
  n.guruId = document.getElementById('modalGuruSelect')?.value || '';
  saveData();
}

function tambahNilaiItem(type, siswaId, mapelId) {
  getOrCreateNilai(type, siswaId, mapelId).nilai.push('');
  saveData();
  modalInputNilai(type, siswaId, mapelId);
}

function hapusNilaiItem(type, siswaId, mapelId, idx) {
  var n = getNilai(type, siswaId, mapelId);
  if (n) n.nilai.splice(idx, 1);
  saveData();
  modalInputNilai(type, siswaId, mapelId);
}
