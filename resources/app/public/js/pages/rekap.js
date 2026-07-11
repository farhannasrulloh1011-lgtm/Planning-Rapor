function renderRekap(c) {
  var infoBanner = '';
  if (data.ambilKelas && data.ambilKelas.length) {
    infoBanner = '<div style="font-size:0.82rem;color:#64748b;padding:8px 0"><i class="bx bxs-cloud-download" style="color:#2563eb"></i> Data ditampilkan berdasarkan kelas: <strong>' + data.ambilKelas.join(', ') + '</strong></div>';
  } else {
    infoBanner = '<div style="font-size:0.82rem;color:#f59e0b;padding:8px 0">&#9888; Gunakan menu <strong>Ambil Data</strong> untuk memilih kelas yang akan ditampilkan.</div>';
  }

  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-server" style="color:#f59e0b"></i> Rekap Nilai Akhir</div>' +
        '<div class="no-print" style="display:flex;gap:6px">' +
          '<button class="btn btn-primary btn-sm" onclick="exportRekap()">Export Excel</button>' +
          '<button class="btn btn-outline btn-sm" onclick="window.print()">Cetak</button>' +
        '</div>' +
      '</div>' +
      infoBanner +
      '<div class="form-row no-print">' +
        '<div class="form-group"><label>Kelas</label><select id="rekapKelas" onchange="rekapKelasChanged()"><option value="">Semua</option>' +
        KELAS_LIST.map(function(k) { return '<option value="' + k + '">Kelas ' + k + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-group"><label>Mapel</label><select id="rekapMapel" onchange="renderRekapTable()"><option value="">Semua</option></select></div>' +
      '</div>' +
      '<div id="rekapCardsContainer"></div>' +
    '</div>';
  rekapKelasChanged();
}

function rekapKelasChanged() {
  var k = document.getElementById('rekapKelas')?.value || '';
  var mapels = getFilteredMapels(k);
  var sel = document.getElementById('rekapMapel');
  if (sel) {
    sel.innerHTML = '<option value="">Semua</option>' +
      mapels.map(function(m) { return '<option value="' + m.id + '">' + escHtml(m.nama) + '</option>'; }).join('');
  }
  renderRekapTable();
}

function getFilteredMapels(kelasFilter) {
  if (kelasFilter) return getMapelsForKelas(kelasFilter);

  if (data.ambilKelas && data.ambilKelas.length) {
    var result = [];
    data.ambilKelas.forEach(function(k) {
      getMapelsForKelas(k).forEach(function(m) {
        if (!result.some(function(r) { return r.id === m.id; })) result.push(m);
      });
    });
    return result;
  }
  return data.mapel;
}

function getMapelsForKelas(kelas) {
  var guruIds = data.guru.filter(function(g) {
    return g.kelas && g.kelas.split(',').map(function(x) { return x.trim(); }).indexOf(kelas) >= 0;
  }).map(function(g) { return g.id; });
  return data.mapel.filter(function(m) { return m.guruId && guruIds.indexOf(m.guruId) >= 0; });
}

function renderRekapTable() {
  var k = document.getElementById('rekapKelas')?.value || '';
  var mi = document.getElementById('rekapMapel')?.value || '';
  var container = document.getElementById('rekapCardsContainer');
  if (!container) return;

  var mapels = getFilteredMapels(k);
  if (mi) mapels = mapels.filter(function(m) { return m.id === mi; });

  var gurus = data.guru;
  if (k) {
    gurus = gurus.filter(function(g) {
      return g.kelas && g.kelas.split(',').map(function(x) { return x.trim(); }).indexOf(k) >= 0;
    });
  } else if (data.ambilKelas && data.ambilKelas.length) {
    gurus = gurus.filter(function(g) {
      if (!g.kelas) return false;
      return g.kelas.split(',').map(function(x) { return x.trim(); }).some(function(x) { return data.ambilKelas.indexOf(x) >= 0; });
    });
  }

  if (!gurus.length || !mapels.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-icon"><i class="bx bxs-data" style="font-size:2.5rem;opacity:0.5"></i></div><div class="empty-text">Data tidak tersedia.</div></div>';
    return;
  }

  var cardsHtml = gurus.map(function(g) {
    var kelasArr = g.kelas ? g.kelas.split(',').map(function(x) { return x.trim(); }) : [];
    var mySiswa = kelasArr.length ? data.siswa.filter(function(s) { return kelasArr.indexOf(s.kelas) >= 0; }) : [];
    var myMapels = mapels.filter(function(m) { return m.guruId === g.id; });

    if (!mySiswa.length || !myMapels.length) return '';

    // Progress per guru
    var totalCell = 0, phFilled = 0, ptsFilled = 0, pasFilled = 0;
    myMapels.forEach(function(m) {
      mySiswa.forEach(function(s) {
        totalCell++;
        if (getRataAkhir('harian', s.id, m.id) > 0) phFilled++;
        if (getRataAkhir('pts', s.id, m.id) > 0) ptsFilled++;
        if (getRataAkhir('pas', s.id, m.id) > 0) pasFilled++;
      });
    });

    var pPH = totalCell ? Math.round(phFilled / totalCell * 100) : 0;
    var pPTS = totalCell ? Math.round(ptsFilled / totalCell * 100) : 0;
    var pPAS = totalCell ? Math.round(pasFilled / totalCell * 100) : 0;
    var phColor = pPH >= 90 ? '#16a34a' : pPH >= 1 ? '#f59e0b' : '#dc2626';
    var ptsColor = pPTS >= 90 ? '#16a34a' : pPTS >= 1 ? '#f59e0b' : '#dc2626';
    var pasColor = pPAS >= 90 ? '#16a34a' : pPAS >= 1 ? '#f59e0b' : '#dc2626';

    // Tabel mapel per guru
    var mapelRows = myMapels.map(function(m, i) {
      var vals = [];
      mySiswa.forEach(function(s) {
        var v = getNilaiAkhir(s.id, m.id);
        if (v > 0) vals.push(v);
      });
      var avg = vals.length ? Math.round(vals.reduce(function(a, b) { return a + b; }, 0) / vals.length) : 0;
      var tuntas = vals.filter(function(v) { return v >= m.kkm; }).length;
      var pct = vals.length ? Math.round(tuntas / vals.length * 100) : 0;
      var grade = vals.length ? getGrade(avg, m.kkm) : '-';
      return '<tr>' +
        '<td class="ta-c">' + (i + 1) + '</td>' +
        '<td>' + escHtml(m.nama) + '</td>' +
        '<td class="ta-c">' + (avg || '-') + '</td>' +
        '<td class="ta-c"><span class="badge ' + (grade === 'A' ? 'badge-green' : grade === 'B' ? 'badge-blue' : grade === 'C' ? 'badge-orange' : 'badge-tt') + '">' + grade + '</span></td>' +
        '<td class="ta-c">' + (vals.length ? '<span class="badge ' + (pct >= 75 ? 'badge-t' : 'badge-tt') + '">' + pct + '%</span>' : '-') + '</td>' +
      '</tr>';
    }).join('');

    return '<div class="mon-guru-card" style="margin-bottom:16px">' +
      '<div class="mon-guru-header">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">' +
          '<span><i class="bx bxs-user" style="color:#2563eb;font-size:0.9rem"></i> <strong>' + escHtml(g.nama) + '</strong></span>' +
          '<span style="font-size:0.75rem;color:#64748b">Kelas ' + kelasArr.join(', ') + ' &middot; ' + mySiswa.length + ' siswa &middot; ' + myMapels.length + ' mapel</span>' +
        '</div>' +
      '</div>' +
      '<div class="mon-guru-body">' +
        '<div style="display:flex;gap:12px;margin-bottom:10px;flex-wrap:wrap">' +
          '<div class="mon-bar" style="flex:1;min-width:140px"><span class="mon-bar-label">PH</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + pPH + '%;background:' + phColor + '"></div></div><span class="mon-bar-pct">' + pPH + '%</span></div>' +
          '<div class="mon-bar" style="flex:1;min-width:140px"><span class="mon-bar-label">PTS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + pPTS + '%;background:' + ptsColor + '"></div></div><span class="mon-bar-pct">' + pPTS + '%</span></div>' +
          '<div class="mon-bar" style="flex:1;min-width:140px"><span class="mon-bar-label">PAS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + pPAS + '%;background:' + pasColor + '"></div></div><span class="mon-bar-pct">' + pPAS + '%</span></div>' +
        '</div>' +
        '<table class="striped" style="font-size:0.82rem"><thead><tr><th style="width:30px">No</th><th>Mapel</th><th style="width:50px">Rata</th><th style="width:50px">Grade</th><th style="width:60px">Tuntas</th></tr></thead><tbody>' + mapelRows + '</tbody></table>' +
      '</div>' +
    '</div>';
  }).filter(function(h) { return h; }).join('');

  container.innerHTML = cardsHtml || '<div class="empty-state"><div class="empty-icon"><i class="bx bxs-data" style="font-size:2.5rem;opacity:0.5"></i></div><div class="empty-text">Data tidak tersedia.</div></div>';
}

function openAmbilData() {
  var selected = data.ambilKelas || [];
  var checkboxes = KELAS_LIST.map(function(k) {
    var checked = selected.indexOf(k) >= 0 ? 'checked' : '';
    return '<label style="display:flex;align-items:center;gap:8px;padding:6px 0;cursor:pointer;font-size:0.9rem">' +
      '<input type="checkbox" class="ambilKelasCb" value="' + k + '" ' + checked + '> Kelas ' + k +
    '</label>';
  }).join('');

  openModal(
    '<h2>Ambil Data Mapel</h2>' +
    '<p style="font-size:0.82rem;color:#64748b;margin-bottom:12px">Pilih kelas yang akan ditampilkan data rekapnya berdasarkan mapel yang telah diinput guru masing-masing.</p>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">' + checkboxes + '</div>' +
    '<div class="modal-actions" style="margin-top:16px">' +
      '<button class="btn btn-outline" onclick="closeModal()">Batal</button>' +
      '<button class="btn btn-primary" onclick="prosesAmbilData()">Proses</button>' +
    '</div>'
  );
}

function prosesAmbilData() {
  var cbs = document.querySelectorAll('.ambilKelasCb:checked');
  var selected = [];
  for (var i = 0; i < cbs.length; i++) {
    selected.push(cbs[i].value);
  }
  data.ambilKelas = selected;
  saveData();
  closeModal();
  navigate('rekap');
}

function exportRekap() {
  var headers = ['No', 'Nama', 'Kelas'];
  var h = document.getElementById('rekapKelas');
  var m = document.getElementById('rekapMapel');
  var kelasFilter = h ? h.value : '';
  var mapelFilter = m ? m.value : '';

  var mapels = getFilteredMapels(kelasFilter);
  if (mapelFilter) mapels = mapels.filter(function(x) { return x.id === mapelFilter; });

  mapels.forEach(function(m) { headers.push(m.nama + ' (Akhir)', m.nama + ' (Grade)', m.nama + ' (Status)'); });

  var list = [].concat(data.siswa);
  if (kelasFilter) list = list.filter(function(s) { return s.kelas === kelasFilter; });
  list.sort(function(a, b) { return parseInt(a.kelas || 0) - parseInt(b.kelas || 0) || a.nama.localeCompare(b.nama); });

  var wb = XLSX.utils.book_new();
  var wsData = [headers];
  list.forEach(function(s, i) {
    var row = [i + 1, s.nama, s.kelas || ''];
    mapels.forEach(function(m) {
      var na = getNilaiAkhir(s.id, m.id);
      var g = getGrade(na, m.kkm);
      row.push(na > 0 ? na : '', na > 0 ? g : '', na > 0 ? (isTuntas(na, m.kkm) ? 'Tuntas' : 'Tidak') : '');
    });
    wsData.push(row);
  });
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai Akhir');
  XLSX.writeFile(wb, 'rekap_nilai_akhir.xlsx');
  showToast('File Excel diunduh');
}
