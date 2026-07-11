function renderSkemaPenilaian(c) {
  var b = (data.sekolah && data.sekolah.bobotNilai) || { harian: 50, pts: 30, pas: 20 };
  var gt = (data.sekolah && data.sekolah.gradeThreshold) || { A: 86, B: 70, C: 60 };

  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-book-open" style="color:#2563eb"></i> Skema Penilaian</div></div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:12px">Atur bobot nilai dan ambang batas grade untuk perhitungan nilai akhir.</p>' +
      '<div class="form-row">' +
        '<div class="form-group"><label>Bobot PH (%)</label><input id="skBobotPH" type="number" min="0" max="100" value="' + b.harian + '" style="width:80px" oninput="skUpdateTotal()"></div>' +
        '<div class="form-group"><label>Bobot PTS (%)</label><input id="skBobotPTS" type="number" min="0" max="100" value="' + b.pts + '" style="width:80px" oninput="skUpdateTotal()"></div>' +
        '<div class="form-group"><label>Bobot PAS (%)</label><input id="skBobotPAS" type="number" min="0" max="100" value="' + b.pas + '" style="width:80px" oninput="skUpdateTotal()"></div>' +
        '<div class="form-group"><label>Total</label><div id="skBobotTotal" style="padding:7px 0;font-size:0.9rem;font-weight:700;color:#10b981">100%</div></div>' +
      '</div>' +
      '<div class="form-row" style="margin-top:6px">' +
        '<div class="form-group"><label>Grade A ≥</label><input id="skGradeA" type="number" min="0" max="100" value="' + gt.A + '" style="width:80px"></div>' +
        '<div class="form-group"><label>Grade B ≥</label><input id="skGradeB" type="number" min="0" max="100" value="' + gt.B + '" style="width:80px"></div>' +
        '<div class="form-group"><label>Grade C ≥</label><input id="skGradeC" type="number" min="0" max="100" value="' + gt.C + '" style="width:80px"></div>' +
        '<div class="form-group"><label>D</label><div style="padding:7px 0;font-size:0.82rem;color:#64748b">&lt; C</div></div>' +
      '</div>' +
      '<button class="btn btn-primary" onclick="simpanSkemaPenilaian()">Simpan Pengaturan</button>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-book-content" style="color:#059669"></i> Daftar Mapel dari Guru</div>' +
        '<div class="no-print" style="display:flex;gap:6px">' +
          '<button class="btn btn-outline btn-sm" onclick="downloadTemplateMapel()"><i class="bx bx-download"></i> Template</button>' +
          '<button class="btn btn-outline btn-sm" onclick="uploadTemplateMapel()"><i class="bx bx-import"></i> Import</button>' +
        '</div>' +
      '</div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:10px">Download template, isi data mapel di Excel, lalu import.</p>' +
      '<div class="table-wrap" id="skemaMapelTableWrap"></div>' +
    '</div>';
  skRenderMapelTable();
  skUpdateTotal();
}

function skUpdateTotal() {
  var ph = parseInt(document.getElementById('skBobotPH')?.value) || 0;
  var pts = parseInt(document.getElementById('skBobotPTS')?.value) || 0;
  var pas = parseInt(document.getElementById('skBobotPAS')?.value) || 0;
  var total = ph + pts + pas;
  var el = document.getElementById('skBobotTotal');
  if (el) {
    el.textContent = total + '%';
    el.style.color = total === 100 ? '#10b981' : '#ef4444';
  }
}

function simpanSkemaPenilaian() {
  var ph = parseInt(document.getElementById('skBobotPH').value) || 0;
  var pts = parseInt(document.getElementById('skBobotPTS').value) || 0;
  var pas = parseInt(document.getElementById('skBobotPAS').value) || 0;
  if (ph + pts + pas !== 100) { showToast('Total bobot harus 100%', 'error'); return; }
  if (!data.sekolah) data.sekolah = {};
  data.sekolah.bobotNilai = { harian: ph, pts: pts, pas: pas };
  data.sekolah.gradeThreshold = {
    A: parseInt(document.getElementById('skGradeA').value) || 86,
    B: parseInt(document.getElementById('skGradeB').value) || 70,
    C: parseInt(document.getElementById('skGradeC').value) || 60
  };
  if (data.sekolah.gradeThreshold.A <= data.sekolah.gradeThreshold.B ||
      data.sekolah.gradeThreshold.B <= data.sekolah.gradeThreshold.C) {
    showToast('Grade harus A > B > C', 'error');
    return;
  }
  saveData();
  showToast('Pengaturan skema penilaian disimpan');
}

function skRenderMapelTable() {
  var el = document.getElementById('skemaMapelTableWrap');
  if (!el) return;
  if (!data.mapel.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9998;</div><div class="empty-text">Belum ada mapel. Guru dapat menambahkan mapel dari halaman dashboard masing-masing.</div></div>';
    return;
  }
  el.innerHTML =
    '<table class="striped"><thead><tr><th style="width:32px">No</th><th>Mata Pelajaran</th><th style="width:60px">KKM</th><th style="width:60px">Kelompok</th><th>Guru Pengampu</th></tr></thead><tbody>' +
    data.mapel.map(function(m, i) {
      var guruNama = '-';
      if (m.guruId) {
        var g = getGuru(m.guruId);
        if (g) guruNama = escHtml(g.nama);
      }
      return '<tr>' +
        '<td class="ta-c">' + (i + 1) + '</td>' +
        '<td>' + escHtml(m.nama) + '</td>' +
        '<td class="ta-c"><span class="badge ' + (m.kkm >= 70 ? 'badge-blue' : 'badge-orange') + '">' + m.kkm + '</span></td>' +
        '<td class="ta-c"><span class="badge ' + ((m.kelompok || 'A') === 'A' ? 'badge-blue' : 'badge-orange') + '">' + (m.kelompok || 'A') + '</span></td>' +
        '<td>' + guruNama + '</td>' +
        '</tr>';
    }).join('') +
    '</tbody></table>';
}

function modalMapel(id) {
  var m = id ? getMapel(id) : null;
  var kelompokOpts = ['A','B','C'].map(function(k) {
    return '<option value="' + k + '"' + (m && m.kelompok === k ? 'selected' : '') + '>' + { A:'Muatan Nasional', B:'Muatan Lokal', C:'Peminatan' }[k] + '</option>';
  }).join('');
  openModal(
    '<h2>' + (m ? 'Edit' : 'Tambah') + ' Mapel</h2>' +
    '<div class="form-row">' +
      '<div class="form-group" style="flex:1"><label>Nama Mapel</label><input id="fMapelNama" value="' + (m ? escHtml(m.nama) : '') + '"></div>' +
      '<div class="form-group"><label>KKM</label><input id="fMapelKkm" type="number" min="0" max="100" value="' + (m ? m.kkm : 70) + '" style="width:90px"></div>' +
      '<div class="form-group"><label>Kelompok</label><select id="fMapelKelompok">' + kelompokOpts + '</select></div>' +
    '</div>' +
    '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="simpanMapel(\'' + (id || '') + '\')">Simpan</button></div>'
  );
}

function simpanMapel(id) {
  var n = document.getElementById('fMapelNama').value.trim();
  var k = parseInt(document.getElementById('fMapelKkm').value);
  if (!n) { showToast('Nama mapel harus diisi', 'error'); return; }
  if (isNaN(k) || k < 0 || k > 100) { showToast('KKM harus 0-100', 'error'); return; }
  var klp = document.getElementById('fMapelKelompok')?.value || 'A';
  if (id) {
    var m = getMapel(id);
    if (m) { m.nama = n; m.kkm = k; m.kelompok = klp; }
  } else {
    var mapelData = { id: genId(), nama: n, kkm: k, kelompok: klp };
    if (USER_ROLE === 'guru') mapelData.guruId = USERNAME.replace('guru_', '');
    data.mapel.push(mapelData);
  }
  saveData();
  closeModal();
  if (USER_ROLE === 'guru') {
    renderGuruMapelTable();
  } else {
    navigate('mapel');
  }
  showToast(id ? 'Mapel diperbarui' : 'Mapel ditambahkan');
}

function hapusMapel(id) {
  var m = getMapel(id);
  confirmModal('Hapus mapel "' + m.nama + '"?', function() {
    data.mapel = data.mapel.filter(function(x) { return x.id !== id; });
    ASSESS_TYPES.forEach(function(t) {
      if (!data.nilai[t]) return;
      Object.keys(data.nilai[t]).forEach(function(k) {
        if (k.endsWith('_' + id)) delete data.nilai[t][k];
      });
    });
    saveData();
    rebuildMaps();
    if (USER_ROLE === 'guru') {
      renderGuruMapelTable();
    } else {
      navigate('mapel');
    }
    showToast('Mapel dihapus');
  });
}

// ==============================
// Template Download & Upload Mapel
// ==============================
function downloadTemplateMapel() {
  var wsData = [
    ['Nama Mapel *', 'KKM (angka)', 'Kelompok (A/B/C)'],
    ['Bahasa Indonesia', '70', 'A'],
    ['Matematika', '75', 'A'],
    ['PJOK', '65', 'B']
  ];
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 25 }, { wch: 12 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Mapel');
  XLSX.writeFile(wb, 'template_mapel.xlsx');
  showToast('Template diunduh');
}

function uploadTemplateMapel() {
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
        var klp = String(c[2] || 'A').trim().toUpperCase();
        if (klp !== 'A' && klp !== 'B' && klp !== 'C') klp = 'A';
        var exists = data.mapel.find(function(m) { return m.nama.toLowerCase() === nama.toLowerCase(); });
        return '<tr' + (exists ? ' style="background:#fef3c7"' : '') + '>' +
          '<td><input type="checkbox" class="import-mapel-check" ' + (exists ? '' : 'checked') +
          ' onchange="updateImportMapelCount()" data-nama="' + escHtml(nama) + '" data-kkm="' + kkm + '" data-kelompok="' + klp + '"></td>' +
          '<td>' + escHtml(nama) + (exists ? ' <span style="color:#d97706;font-size:0.7rem">(sudah ada)</span>' : '') + '</td>' +
          '<td class="ta-c">' + kkm + '</td>' +
          '<td class="ta-c">' + klp + '</td>' +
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
  var guruId = USER_ROLE === 'guru' ? USERNAME.replace('guru_', '') : null;
  var count = 0;
  document.querySelectorAll('.import-mapel-check:checked').forEach(function(cb) {
    var nama = cb.dataset.nama;
    if (!nama) return;
    var exists = data.mapel.find(function(m) { return m.nama.toLowerCase() === nama.toLowerCase(); });
    if (exists) {
      exists.kkm = parseInt(cb.dataset.kkm) || 70;
      exists.kelompok = cb.dataset.kelompok || 'A';
      if (guruId) exists.guruId = guruId;
    } else {
      var mapelData = { id: genId(), nama: nama, kkm: parseInt(cb.dataset.kkm) || 70, kelompok: cb.dataset.kelompok || 'A' };
      if (guruId) mapelData.guruId = guruId;
      data.mapel.push(mapelData);
    }
    count++;
  });
  closeModal();
  saveData();
  rebuildMaps();
  if (USER_ROLE === 'guru') {
    renderGuruMapelTable();
  } else {
    navigate('mapel');
  }
  showToast(count + ' mapel diimport');
}
