var classColors2 = ['#2563eb','#f59e0b','#10b981','#8b5cf6','#ec4899','#f97316'];

function downloadTemplateSiswa() {
  var wsData = [
    ['Nama *', 'NIS', 'NISN', 'Kelas *', 'JK (L/P)', 'Tempat Lahir', 'Tgl Lahir', 'Agama', 'Alamat', 'Ayah', 'Ibu'],
    ['Contoh: Ahmad Fauzi', '12345', '1234567890', '1', 'L', 'Jakarta', '2015-01-17', 'Islam', 'Jl. Merdeka No.1', 'Budi', 'Siti']
  ];
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 10 },
    { wch: 10 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
    { wch: 24 }, { wch: 14 }, { wch: 14 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');
  XLSX.writeFile(wb, 'template_siswa.xlsx');
  showToast('Template diunduh');
}

function renderSiswa(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header">' +
        '<div class="card-title"><i class="bx bxs-group" style="color:#2563eb"></i> Data Siswa</div>' +
        '<div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="btn btn-primary btn-sm" onclick="modalSiswa(null)"><i class="bx bx-plus"></i> Tambah</button>' +
          '<button class="btn btn-outline btn-sm" onclick="downloadTemplateSiswa()"><i class="bx bx-download"></i> Template</button>' +
          '<button class="btn btn-outline btn-sm" onclick="importSiswa()"><i class="bx bx-import"></i> Import</button>' +
          '<button class="btn btn-outline btn-sm" onclick="exportSiswa()"><i class="bx bx-export"></i> Export</button>' +
          '<button class="btn btn-danger btn-sm" onclick="hapusSemuaSiswa()"><i class="bx bx-trash"></i> Hapus Semua</button>' +
          '<button class="btn btn-danger btn-sm" id="btnHapusMassal" onclick="hapusMassalSiswa()" style="display:none"><i class="bx bx-x"></i> Hapus Terpilih</button>' +
        '</div>' +
      '</div>' +
      '<div class="form-row no-print">' +
        '<div class="form-group"><label><i class="bx bx-search" style="font-size:0.7rem"></i> Cari</label><input id="filterSiswaNama" placeholder="Cari nama siswa..." style="min-width:200px"></div>' +
        '<div class="form-group"><label>Kelas</label><select id="filterSiswaKelas"><option value="">Semua Kelas</option>' +
        KELAS_LIST.map(function(k) { return '<option value="' + k + '">Kelas ' + k + '</option>'; }).join('') +
        '</select></div>' +
      '</div>' +
      '<div id="siswaGroupWrap"></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-grid" style="color:#8b5cf6"></i> Review Data Peserta Didik</div></div>' +
      '<div id="siswaReviewWrap"></div>' +
    '</div>';
  document.getElementById('filterSiswaNama').addEventListener('input', renderSiswaTable);
  document.getElementById('filterSiswaKelas').addEventListener('change', renderSiswaTable);
  renderSiswaTable();
}

function renderSiswaTable() {
  var kw = (document.getElementById('filterSiswaNama')?.value || '').toLowerCase();
  var kf = document.getElementById('filterSiswaKelas')?.value || '';
  var filtered = data.siswa.filter(function(s) {
    return (!kf || s.kelas === kf) && (!kw || s.nama.toLowerCase().includes(kw));
  });
  var el = document.getElementById('siswaGroupWrap');
  if (!data.siswa.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9783;</div><div class="empty-text">Belum ada data siswa. Tambahkan atau import dari Excel.</div></div>';
    return;
  }
  if (!filtered.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128269;</div><div class="empty-text">Tidak ada siswa sesuai filter.</div></div>';
    return;
  }

  var grouped = {};
  filtered.forEach(function(s) {
    if (!grouped[s.kelas]) grouped[s.kelas] = [];
    grouped[s.kelas].push(s);
  });

  var html = '';
  KELAS_LIST.forEach(function(k) {
    var sis = grouped[k];
    if (!sis) return;
    sis.sort(function(a, b) { return a.nama.localeCompare(b.nama); });
    html +=
      '<div class="class-group">' +
        '<div class="class-group-header" onclick="this.classList.toggle(\'collapsed\');this.nextElementSibling.classList.toggle(\'collapsed\')">' +
          '<span class="collapse-icon">&#9660;</span>' +
          '<span class="class-title">Kelas ' + k + '</span>' +
          '<span class="class-count">' + sis.length + ' siswa</span>' +
        '</div>' +
        '<div class="class-group-body">' +
          '<div class="table-wrap">' +
          '<table class="striped"><thead><tr>' +
            '<th style="width:32px"><input type="checkbox" onchange="var c=this.checked;document.querySelectorAll(\'.siswa-check\').forEach(function(e){e.checked=c});toggleHapusMassal()"></th>' +
            '<th style="width:32px">No</th><th>Nama</th><th>NIS</th><th>NISN</th><th>JK</th><th style="width:90px">Aksi</th>' +
          '</tr></thead><tbody>' +
          sis.map(function(s, i) {
            return '<tr>' +
              '<td><input type="checkbox" class="siswa-check" data-id="' + s.id + '" onchange="toggleHapusMassal()"></td>' +
              '<td class="ta-c">' + (i + 1) + '</td>' +
              '<td>' + escHtml(s.nama) + '</td>' +
              '<td>' + (s.nis || '-') + '</td>' +
              '<td>' + (s.nisn || '-') + '</td>' +
              '<td class="ta-c">' + (s.jk || '-') + '</td>' +
              '<td><button class="btn btn-primary btn-sm" onclick="modalSiswa(\'' + s.id + '\')">Edit</button> <button class="btn btn-danger btn-sm" onclick="hapusSiswa(\'' + s.id + '\')">Hapus</button></td>' +
              '</tr>';
          }).join('') +
          '</tbody></table></div>' +
        '</div>' +
      '</div>';
  });
  el.innerHTML = html;
  renderSiswaReview();
}

function renderSiswaReview() {
  var el = document.getElementById('siswaReviewWrap');
  if (!data.siswa.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon"><i class="bx bxs-group"></i></div><div class="empty-text">Belum ada data siswa untuk direview.</div></div>';
    return;
  }
  var grouped = {};
  data.siswa.forEach(function(s) {
    if (!grouped[s.kelas]) grouped[s.kelas] = [];
    grouped[s.kelas].push(s);
  });
  var guruPerKelas = {};
  data.guru.forEach(function(g) {
    if (g.kelas) guruPerKelas[g.kelas] = g;
  });
  var html = '<div class="review-grid">';
  KELAS_LIST.forEach(function(k) {
    var sis = grouped[k];
    if (!sis) return;
    var guru = guruPerKelas[k];
    var ci = parseInt(k) - 1;
    html += '<div class="review-card" style="background:linear-gradient(135deg,' + classColors2[ci % classColors2.length] + ',' + classColors2[(ci+1) % classColors2.length] + ')">' +
      '<div class="rc-title"><i class="bx bxs-school"></i> Kelas ' + k + '</div>' +
      '<div class="rc-sub">' + (guru ? escHtml(guru.nama) : 'Belum ada wali') + (guru && guru.waliKelas ? ' (Wali)' : '') + '</div>' +
      '<div class="rc-count">' + sis.length + ' Siswa</div>' +
      '<div class="rc-siswa">' +
      sis.slice(0, 10).map(function(s) { return '<div>' + escHtml(s.nama) + (s.jk ? ' (' + s.jk + ')' : '') + '</div>'; }).join('') +
      (sis.length > 10 ? '<div style="opacity:0.7">+' + (sis.length - 10) + ' lainnya...</div>' : '') +
      '</div></div>';
  });
  html += '</div>';
  el.innerHTML = html;
}

function hapusSemuaSiswa() {
  confirmModal('Hapus SEMUA data siswa? Tindakan ini tidak bisa dibatalkan.', function() {
    data.siswa = [];
    ASSESS_TYPES.forEach(function(t) { data.nilai[t] = {}; });
    saveData();
    rebuildMaps();
    navigate('siswa');
    showToast('Semua siswa dihapus');
  });
}

function modalSiswa(id) {
  var s = id ? getSiswa(id) : null;
  var kelasOpts = KELAS_LIST.map(function(k) {
    return '<option value="' + k + '"' + (s && s.kelas === k ? 'selected' : '') + '>Kelas ' + k + '</option>';
  }).join('');
  var agamaOpts = ['Islam','Kristen','Katolik','Hindu','Buddha','Konghucu'].map(function(a) {
    return '<option value="' + a + '"' + (s && s.agama === a ? 'selected' : '') + '>' + a + '</option>';
  }).join('');
  openModal(
    '<h2>' + (s ? 'Edit' : 'Tambah') + ' Siswa</h2>' +
    '<div class="grid-2">' +
      '<div class="form-group"><label>Nama *</label><input id="fSiswaNama" value="' + (s ? escHtml(s.nama) : '') + '"></div>' +
      '<div class="form-group"><label>NIS</label><input id="fSiswaNis" value="' + (s ? escHtml(s.nis || '') : '') + '"></div>' +
      '<div class="form-group"><label>NISN</label><input id="fSiswaNisn" value="' + (s ? escHtml(s.nisn || '') : '') + '"></div>' +
      '<div class="form-group"><label>Kelas</label><select id="fSiswaKelas">' + kelasOpts + '</select></div>' +
      '<div class="form-group"><label>JK</label><select id="fSiswaJk"><option value="L"' + (s && s.jk === 'L' ? 'selected' : '') + '>Laki-laki</option><option value="P"' + (s && s.jk === 'P' ? 'selected' : '') + '>Perempuan</option></select></div>' +
      '<div class="form-group"><label>Tempat Lahir</label><input id="fSiswaTempat" value="' + (s ? escHtml(s.tempatLahir || '') : '') + '"></div>' +
      '<div class="form-group"><label>Tgl Lahir</label><input id="fSiswaTgl" type="date" value="' + (s ? s.tglLahir || '' : '') + '"></div>' +
      '<div class="form-group"><label>Agama</label><select id="fSiswaAgama">' + agamaOpts + '</select></div>' +
      '<div class="form-group" style="grid-column:1/-1"><label>Alamat</label><textarea id="fSiswaAlamat">' + (s ? escHtml(s.alamat || '') : '') + '</textarea></div>' +
      '<div class="form-group"><label>Ayah</label><input id="fSiswaAyah" value="' + (s ? escHtml(s.ayah || '') : '') + '"></div>' +
      '<div class="form-group"><label>Ibu</label><input id="fSiswaIbu" value="' + (s ? escHtml(s.ibu || '') : '') + '"></div>' +
    '</div>' +
    '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="simpanSiswa(\'' + (id || '') + '\')">Simpan</button></div>'
  );
}

function simpanSiswa(id) {
  var n = document.getElementById('fSiswaNama').value.trim();
  if (!n) { showToast('Nama harus diisi', 'error'); return; }
  var o = {
    nama: n,
    nis: document.getElementById('fSiswaNis').value.trim(),
    nisn: document.getElementById('fSiswaNisn').value.trim(),
    kelas: document.getElementById('fSiswaKelas').value,
    jk: document.getElementById('fSiswaJk').value,
    tempatLahir: document.getElementById('fSiswaTempat').value.trim(),
    tglLahir: document.getElementById('fSiswaTgl').value,
    agama: document.getElementById('fSiswaAgama').value,
    alamat: document.getElementById('fSiswaAlamat').value.trim(),
    ayah: document.getElementById('fSiswaAyah').value.trim(),
    ibu: document.getElementById('fSiswaIbu').value.trim()
  };
  if (id) {
    var s = getSiswa(id);
    if (s) Object.assign(s, o);
  } else {
    o.id = genId();
    data.siswa.push(o);
  }
  saveData();
  closeModal();
  navigate('siswa');
  showToast(id ? 'Siswa diperbarui' : 'Siswa ditambahkan');
}

function hapusSiswa(id) {
  confirmModal('Yakin hapus siswa ini?', function() {
    data.siswa = data.siswa.filter(function(s) { return s.id !== id; });
    ASSESS_TYPES.forEach(function(t) {
      if (!data.nilai[t]) return;
      Object.keys(data.nilai[t]).forEach(function(k) {
        if (k === id || k.startsWith(id + '_')) delete data.nilai[t][k];
      });
    });
    saveData();
    rebuildMaps();
    navigate('siswa');
    showToast('Siswa dihapus');
  });
}

function hapusMassalSiswa() {
  var ids = [];
  document.querySelectorAll('.siswa-check:checked').forEach(function(cb) { ids.push(cb.dataset.id); });
  if (!ids.length) return;
  confirmModal('Hapus ' + ids.length + ' siswa terpilih?', function() {
    ids.forEach(function(id) {
      data.siswa = data.siswa.filter(function(s) { return s.id !== id; });
      ASSESS_TYPES.forEach(function(t) {
        if (!data.nilai[t]) return;
        Object.keys(data.nilai[t]).forEach(function(k) {
          if (k === id || k.startsWith(id + '_')) delete data.nilai[t][k];
        });
      });
    });
    saveData();
    rebuildMaps();
    navigate('siswa');
    showToast(ids.length + ' siswa dihapus');
  });
}

function toggleHapusMassal() {
  var n = document.querySelectorAll('.siswa-check:checked').length;
  var btn = document.getElementById('btnHapusMassal');
  if (btn) btn.style.display = n ? 'inline-flex' : 'none';
}

function exportSiswa() {
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet([
    ['No','Nama','NIS','NISN','Kelas','JK','Tempat Lahir','Tgl Lahir','Agama','Alamat','Ayah','Ibu']
  ].concat(data.siswa.map(function(s, i) {
    return [i+1, s.nama, s.nis||'', s.nisn||'', s.kelas||'', s.jk||'', s.tempatLahir||'', s.tglLahir||'', s.agama||'', s.alamat||'', s.ayah||'', s.ibu||''];
  })));
  XLSX.utils.book_append_sheet(wb, ws, 'Siswa');
  XLSX.writeFile(wb, 'data_siswa.xlsx');
  showToast('File Excel diunduh');
}

function importSiswa() {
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
      if (!dataRows.length) { showToast('Tidak ada data siswa valid', 'error'); return; }

      var html = '<h2>Preview Import Siswa</h2>' +
        '<p style="font-size:0.8rem;color:#64748b;margin-bottom:10px">Centang yang mau diimport (' + dataRows.length + ' ditemukan)</p>' +
        '<div style="max-height:300px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px">' +
        '<table><thead><tr>' +
        '<th style="width:36px"><input type="checkbox" id="importCheckAll" checked onchange="document.querySelectorAll(\'.import-check\').forEach(function(e){e.checked=this.checked},this);updateImportCount()"></th>' +
        '<th>Nama</th><th>NIS</th><th>NISN</th><th>Kelas</th><th>JK</th></tr></thead><tbody>';

      html += dataRows.map(function(c) {
        var nama = String(c[0] || '').trim();
        var nis = String(c[1] || '').trim();
        var nisn = String(c[2] || '').trim();
        var kelas = String(c[3] || '1').trim();
        var jk = String(c[4] || '').trim();
        var exists = data.siswa.find(function(s) { return s.nama.toLowerCase() === nama.toLowerCase(); });
        return '<tr' + (exists ? ' style="background:#fef3c7"' : '') + '>' +
          '<td><input type="checkbox" class="import-check" ' + (exists ? '' : 'checked') +
          ' onchange="updateImportCount()" data-nama="' + escHtml(nama) + '" data-nis="' + escHtml(nis) + '" data-nisn="' + escHtml(nisn) +
          '" data-kelas="' + escHtml(kelas) + '" data-jk="' + escHtml(jk) + '"></td>' +
          '<td>' + escHtml(nama) + (exists ? ' <span style="color:#d97706;font-size:0.7rem">(sudah ada)</span>' : '') + '</td>' +
          '<td>' + escHtml(nis) + '</td><td>' + escHtml(nisn) + '</td><td>' + escHtml(kelas) + '</td><td>' + escHtml(jk) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
        '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button>' +
        '<button class="btn btn-primary" onclick="confirmImport()">Import (' + dataRows.length + ')</button></div>';

      openModal(html);
    };
    if (f.name.match(/\.xlsx?$/i)) r.readAsArrayBuffer(f);
    else r.readAsText(f);
  };
  inp.click();
}

function updateImportCount() {
  var n = document.querySelectorAll('.import-check:checked').length;
  var btn = document.querySelector('#modalContent .btn-primary');
  if (btn) btn.textContent = 'Import (' + n + ')';
}

function confirmImport() {
  var count = 0;
  document.querySelectorAll('.import-check:checked').forEach(function(cb) {
    var nama = cb.dataset.nama;
    if (nama && !data.siswa.find(function(s) { return s.nama.toLowerCase() === nama.toLowerCase(); })) {
      data.siswa.push({
        id: genId(), nama: nama, nis: cb.dataset.nis || '', nisn: cb.dataset.nisn || '',
        kelas: cb.dataset.kelas || '1', jk: cb.dataset.jk || '',
        tempatLahir: '', tglLahir: '', agama: '', alamat: '', ayah: '', ibu: ''
      });
      count++;
    }
  });
  closeModal();
  saveData();
  rebuildMaps();
  navigate('siswa');
  showToast(count + ' siswa diimport');
}
