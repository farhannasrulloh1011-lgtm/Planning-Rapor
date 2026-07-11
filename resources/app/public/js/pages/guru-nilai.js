var _guruKelasFilter = '';
var _guruMapelFilter = '';
var _guruJenisFilter = 'harian';
var _simulasiAktif = false;
var _simBobot = { harian: 50, pts: 30, pas: 20 };

function renderGuruNilai(c) {
  var guruId = USERNAME.replace('guru_', '');
  var currentGuru = data.guru.find(function(g) { return g.id === guruId; });
  
  var guruKelasArr = [];
  var availableMapel = [];
  
  if (currentGuru && currentGuru.jenis === 'guru_mapel') {
    // Guru Mapel: semua kelas, 1 mapel
    guruKelasArr = KELAS_LIST;
    availableMapel = data.mapel.filter(function(m) { return m.id === currentGuru.mapelId; });
  } else {
    // Wali Kelas: kelas tertentu, semua mapel kecuali PAIBP & PJOK
    guruKelasArr = (GURU_ACCESS && GURU_ACCESS.kelas) || [];
    if (!guruKelasArr.length && currentGuru && currentGuru.kelas) {
      guruKelasArr = currentGuru.kelas.split(',').map(function(k) { return k.trim(); });
    }
    var EXCLUDE_IDS = ['m1', 'm8'];
    availableMapel = data.mapel.filter(function(m) { return EXCLUDE_IDS.indexOf(m.id) < 0; });
  }
  
  _guruKelasFilter = guruKelasArr.length ? guruKelasArr[0] : '';
  _simulasiAktif = false;
  var b0 = data.sekolah && data.sekolah.bobotNilai || { harian: 50, pts: 30, pas: 20 };
  _simBobot = { harian: b0.harian, pts: b0.pts, pas: b0.pas };

  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-edit" style="color:#2563eb"></i> Input Nilai</div>' +
        '<div class="no-print" style="display:flex;gap:6px">' +
          '<button class="btn btn-outline btn-sm ' + (_simulasiAktif ? 'btn-primary' : '') + '" onclick="toggleSimulasiBobot()" id="simulasiToggleBtn" title="Simulasi Bobot NA"><i class="bx bx-calculator"></i> Simulasi</button>' +
          '<div class="dropdown-wrap" id="guruDropdownWrap">' +
            '<button class="btn btn-primary btn-sm" onclick="toggleGuruDropdown()"><i class="bx bx-menu"></i> Aksi</button>' +
            '<div class="dropdown-menu" id="guruDropdownMenu">' +
              '<div class="dropdown-item" onclick="guruDownloadTemplate()"><span class="dd-icon"><i class="bx bx-download" style="color:#2563eb"></i></span> Download Template Nilai</div>' +
              '<div class="dropdown-item" onclick="guruImportNilai()"><span class="dd-icon"><i class="bx bx-import" style="color:#10b981"></i></span> Import Nilai</div>' +
              '<div class="dropdown-item" onclick="guruDownloadNilai()"><span class="dd-icon"><i class="bx bx-export" style="color:#f59e0b"></i></span> Download Nilai</div>' +
              '<div class="dropdown-item" onclick="guruHapusNilaiTerpilih()"><span class="dd-icon"><i class="bx bx-trash" style="color:#ef4444"></i></span> Hapus Nilai (Terpilih)</div>' +
              '<div class="dropdown-item" onclick="closeGuruDropdown();guruInputManual()"><span class="dd-icon"><i class="bx bx-pencil" style="color:#8b5cf6"></i></span> Input Manual</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="form-row no-print">' +
        '<div class="form-group"><label>Kelas</label><select id="guruNilaiKelas" onchange="_guruKelasFilter=this.value;renderGuruNilaiTable()">' +
        guruKelasArr.map(function(k) { return '<option value="' + k + '"' + (_guruKelasFilter === k ? 'selected' : '') + '>Kelas ' + k + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-group"><label>Mapel</label><select id="guruNilaiMapel" onchange="renderGuruNilaiTable()"><option value="">Pilih Mapel</option>' +
        availableMapel.map(function(m) { return '<option value="' + m.id + '">' + escHtml(m.nama) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-group"><label>Jenis</label><select id="guruNilaiJenis" onchange="renderGuruNilaiTable()">' +
          '<option value="harian">Harian</option><option value="pts">PTS</option><option value="pas">PAS</option>' +
        '</select></div>' +
      '</div>' +
      '<div id="simulasiPanel" style="display:none"></div>' +
      '<div id="guruNilaiTableWrap"><div class="empty-state"><div class="empty-icon"><i class="bx bxs-edit-alt"></i></div><div class="empty-text">Pilih kelas, mapel, dan jenis nilai untuk mulai input.</div></div></div>' +
    '</div>';
}

function toggleGuruDropdown() {
  var menu = document.getElementById('guruDropdownMenu');
  menu.classList.toggle('show');
}
function closeGuruDropdown() {
  document.getElementById('guruDropdownMenu').classList.remove('show');
}
document.addEventListener('click', function(ev) {
  var wrap = document.getElementById('guruDropdownWrap');
  if (wrap && !wrap.contains(ev.target)) closeGuruDropdown();
});

function toggleSimulasiBobot() {
  _simulasiAktif = !_simulasiAktif;
  var btn = document.getElementById('simulasiToggleBtn');
  var panel = document.getElementById('simulasiPanel');
  if (!btn || !panel) return;
  if (_simulasiAktif) {
    btn.classList.add('btn-primary');
    btn.classList.remove('btn-outline');
    panel.style.display = 'block';
    panel.innerHTML =
      '<div class="sim-panel">' +
        '<div class="sim-header"><i class="bx bx-calculator" style="color:#2563eb"></i> Simulasi Bobot Nilai Akhir</div>' +
        '<div class="sim-slider-row">' +
          '<div class="sim-slider-group"><label>PH <span id="simValHarian">' + _simBobot.harian + '</span>%</label><input type="range" min="0" max="100" value="' + _simBobot.harian + '" class="simSlider" data-jenis="harian" oninput="updateSimBobot(this)"></div>' +
          '<div class="sim-slider-group"><label>PTS <span id="simValPts">' + _simBobot.pts + '</span>%</label><input type="range" min="0" max="100" value="' + _simBobot.pts + '" class="simSlider" data-jenis="pts" oninput="updateSimBobot(this)"></div>' +
          '<div class="sim-slider-group"><label>PAS <span id="simValPas">' + _simBobot.pas + '</span>%</label><input type="range" min="0" max="100" value="' + _simBobot.pas + '" class="simSlider" data-jenis="pas" oninput="updateSimBobot(this)"></div>' +
        '</div>' +
        '<div style="display:flex;gap:12px;align-items:center;font-size:0.82rem;color:#64748b;margin-top:4px">' +
          '<span>Total bobot: <strong id="simTotalBobot">' + (_simBobot.harian + _simBobot.pts + _simBobot.pas) + '</strong>%</span>' +
          '<button class="btn btn-sm btn-outline" onclick="resetSimBobot()">Reset</button>' +
        '</div>' +
      '</div>';
  } else {
    btn.classList.remove('btn-primary');
    btn.classList.add('btn-outline');
    panel.style.display = 'none';
    panel.innerHTML = '';
  }
  renderGuruNilaiTable();
}

function updateSimBobot(el) {
  var jenis = el.dataset.jenis;
  var val = parseInt(el.value) || 0;
  _simBobot[jenis] = val;
  document.getElementById('simVal' + jenis.charAt(0).toUpperCase() + jenis.slice(1)).textContent = val;
  document.getElementById('simTotalBobot').textContent = _simBobot.harian + _simBobot.pts + _simBobot.pas;
  renderGuruNilaiTable();
}

function resetSimBobot() {
  var br = data.sekolah && data.sekolah.bobotNilai || { harian: 50, pts: 30, pas: 20 };
  _simBobot = { harian: br.harian, pts: br.pts, pas: br.pas };
  ['harian','pts','pas'].forEach(function(j) {
    var el = document.querySelector('.simSlider[data-jenis="' + j + '"]');
    if (el) el.value = _simBobot[j];
    var label = document.getElementById('simVal' + j.charAt(0).toUpperCase() + j.slice(1));
    if (label) label.textContent = _simBobot[j];
  });
  document.getElementById('simTotalBobot').textContent = _simBobot.harian + _simBobot.pts + _simBobot.pas;
  renderGuruNilaiTable();
}

function renderGuruNilaiTable() {
  _guruKelasFilter = document.getElementById('guruNilaiKelas')?.value || _guruKelasFilter;
  _guruMapelFilter = document.getElementById('guruNilaiMapel')?.value || '';
  _guruJenisFilter = document.getElementById('guruNilaiJenis')?.value || 'harian';
  var el = document.getElementById('guruNilaiTableWrap');
  if (!_guruKelasFilter || !_guruMapelFilter) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon"><i class="bx bxs-select-multiple"></i></div><div class="empty-text">Pilih kelas, mapel, dan jenis nilai.</div></div>';
    return;
  }
  var siswaList = data.siswa.filter(function(s) { return s.kelas === _guruKelasFilter; });
  if (!siswaList.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon"><i class="bx bxs-group"></i></div><div class="empty-text">Tidak ada siswa di kelas ini.</div></div>';
    return;
  }
  var mapel = getMapel(_guruMapelFilter);
  var showSim = _simulasiAktif;
  el.innerHTML =
    '<p style="font-size:0.85rem;margin-bottom:8px;color:#475569">Kelas ' + _guruKelasFilter + ' — ' + escHtml(mapel ? mapel.nama : '') + ' — ' + _guruJenisFilter.charAt(0).toUpperCase() + _guruJenisFilter.slice(1) + '</p>' +
    '<div class="table-wrap" style="max-height:400px"><table class="striped"><thead><tr>' +
      '<th style="width:32px"><input type="checkbox" onchange="var c=this.checked;document.querySelectorAll(\'.guruNilaiCheck\').forEach(function(e){e.checked=c});toggleGuruNilaiHapus()"></th>' +
      '<th style="width:32px">No</th><th>Nama</th><th>Nilai</th><th>Rata-rata</th>' +
      (showSim ? '<th style="width:72px">Sim. NA</th>' : '') +
      '<th style="width:42px">Rem</th><th style="width:80px">Aksi</th>' +
    '</tr></thead><tbody>' +
    siswaList.map(function(s, i) {
      var rata = getRataAkhir(_guruJenisFilter, s.id, _guruMapelFilter);
      var n = getNilai(_guruJenisFilter, s.id, _guruMapelFilter);
      var nilaiStr = n && n.nilai.length ? n.nilai.join(', ') : '';
      var rem = hasRemedial(_guruJenisFilter, s.id, _guruMapelFilter);
      var simNa = showSim ? getNilaiAkhirSimulasi(s.id, _guruMapelFilter, _simBobot) : 0;
      return '<tr>' +
        '<td><input type="checkbox" class="guruNilaiCheck" data-siswa="' + s.id + '" data-mapel="' + _guruMapelFilter + '" data-jenis="' + _guruJenisFilter + '" onchange="toggleGuruNilaiHapus()"></td>' +
        '<td class="ta-c">' + (i + 1) + '</td>' +
        '<td>' + escHtml(s.nama) + '</td>' +
        '<td><input type="text" class="guruNilaiInput" data-siswa="' + s.id + '" data-mapel="' + _guruMapelFilter + '" data-jenis="' + _guruJenisFilter + '" value="' + nilaiStr + '" placeholder="70,80,90" style="width:180px"></td>' +
        '<td class="ta-c" style="font-weight:700">' + (rata > 0 ? rata : '-') + '</td>' +
        (showSim ? '<td class="ta-c" style="font-weight:600;color:' + (simNa > 0 ? '#2563eb' : '#94a3b8') + '">' + (simNa > 0 ? simNa : '-') + '</td>' : '') +
        '<td class="ta-c">' + (rem ? '<span class="badge badge-orange" title="Pernah diremedial">R</span>' : '<span style="color:#e2e8f0">-</span>') + '</td>' +
        '<td><button class="btn btn-primary btn-sm" onclick="simpanGuruNilai(\'' + s.id + '\',\'' + _guruMapelFilter + '\',\'' + _guruJenisFilter + '\',this)">Simpan</button></td>' +
      '</tr>';
    }).join('') +
    '</tbody></table></div>';
}

function toggleGuruNilaiHapus() {}

function simpanGuruNilai(siswaId, mapelId, jenis, btn) {
  var input = btn.closest('tr').querySelector('.guruNilaiInput');
  var valStr = input.value.trim();
  var nums = valStr ? valStr.split(',').map(function(x) { return parseFloat(x.trim()); }).filter(function(x) { return !isNaN(x); }) : [];
  var n = getOrCreateNilai(jenis, siswaId, mapelId);
  if (n.nilai.length > 0 && !n.nilai_asli) {
    n.nilai_asli = [];
  }
  if (n.nilai.length > 0 && n.nilai_asli.length === 0) {
    var changed = nums.length !== n.nilai.length || nums.some(function(v, idx) { return v !== n.nilai[idx]; });
    if (changed) {
      n.nilai_asli = n.nilai.slice();
      showToast('Nilai asli disimpan (remedial tercatat)', 'info');
    }
  }
  n.nilai = nums;
  saveData();
  showToast('Nilai disimpan');
}

function guruDownloadTemplate() {
  closeGuruDropdown();
  var jenis = _guruJenisFilter || 'harian';
  var wb = XLSX.utils.book_new();
  var wsData = [
    ['No', 'Nama Siswa', 'Kelas', 'Nilai ' + (ASSESS_LABELS[jenis] || jenis)],
    ['', '', '', '']
  ];
  var siswaList = data.siswa.filter(function(s) { return s.kelas === _guruKelasFilter; });
  wsData = [wsData[0]].concat(siswaList.map(function(s, i) {
    return [i + 1, s.nama, 'Kelas ' + s.kelas, ''];
  }));
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, 'Template Nilai');
  XLSX.writeFile(wb, 'template_nilai_' + jenis + '.xlsx');
  showToast('Template diunduh');
}

function guruImportNilai() {
  closeGuruDropdown();
  var inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.xlsx,.csv';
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
          return line.includes('\t') ? line.split('\t') : line.split(',');
        });
      }
      var dataRows = rows.slice(1).filter(function(c) { return c.length >= 2 && String(c[1] || '').trim(); });
      var count = 0;
      dataRows.forEach(function(c) {
        var nama = String(c[1] || '').trim();
        var nilaiVal = String(c[3] || '').trim();
        if (!nama || !nilaiVal) return;
        var siswa = data.siswa.find(function(s) { return s.nama.toLowerCase() === nama.toLowerCase() && s.kelas === _guruKelasFilter; });
        if (siswa) {
          var nums = nilaiVal.split(',').map(function(x) { return parseFloat(x.trim()); }).filter(function(x) { return !isNaN(x); });
          if (nums.length) {
            var n = getOrCreateNilai(_guruJenisFilter, siswa.id, _guruMapelFilter);
            n.nilai = nums;
            count++;
          }
        }
      });
      if (count) { saveData(); rebuildMaps(); renderGuruNilaiTable(); }
      showToast(count + ' nilai diimport');
    };
    if (f.name.match(/\.xlsx?$/i)) r.readAsArrayBuffer(f);
    else r.readAsText(f);
  };
  inp.click();
}

function guruDownloadNilai() {
  closeGuruDropdown();
  var jenis = _guruJenisFilter || 'harian';
  var siswaList = data.siswa.filter(function(s) { return s.kelas === _guruKelasFilter; });
  var wsData = [['No', 'Nama', 'Kelas', 'Nilai ' + (ASSESS_LABELS[jenis] || jenis), 'Rata-rata', 'Grade']];
  siswaList.forEach(function(s, i) {
    var rata = getRataAkhir(jenis, s.id, _guruMapelFilter);
    var n = getNilai(jenis, s.id, _guruMapelFilter);
    var nilaiStr = n && n.nilai.length ? n.nilai.join(', ') : '';
    var mapel = getMapel(_guruMapelFilter);
    var grade = getGrade(rata, mapel ? mapel.kkm : 70);
    wsData.push([i + 1, s.nama, 'Kelas ' + s.kelas, nilaiStr, rata > 0 ? rata : '', rata > 0 ? grade : '']);
  });
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, 'Nilai');
  XLSX.writeFile(wb, 'nilai_' + jenis + '_kelas' + _guruKelasFilter + '.xlsx');
  showToast('Nilai diunduh');
}

function guruHapusNilaiTerpilih() {
  closeGuruDropdown();
  var ids = [];
  document.querySelectorAll('.guruNilaiCheck:checked').forEach(function(cb) { ids.push(cb.dataset.siswa); });
  if (!ids.length) { showToast('Pilih siswa terlebih dahulu', 'error'); return; }
  confirmModal('Hapus nilai ' + ids.length + ' siswa terpilih?', function() {
    ids.forEach(function(siswaId) {
      var n = getNilai(_guruJenisFilter, siswaId, _guruMapelFilter);
      if (n) { n.nilai = []; }
    });
    saveData();
    rebuildMaps();
    renderGuruNilaiTable();
    showToast('Nilai dihapus');
  });
}

function guruInputManual() {
  var el = document.getElementById('guruNilaiTableWrap');
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}
