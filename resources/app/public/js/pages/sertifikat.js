var _certConfig = null;

function renderSertifikat(c) {
  if (!data.siswa.length) {
    c.innerHTML = '<div class="card"><div class="empty-state"><div class="empty-icon"><i class="bx bxs-graduation" style="font-size:2.5rem;opacity:0.5"></i></div><div class="empty-text">Belum ada data siswa.</div></div></div>';
    return;
  }

  _certConfig = data.sekolah && data.sekolah.certConfig ? data.sekolah.certConfig : null;
  var hasConfig = _certConfig && _certConfig.fields && _certConfig.fields.length;

  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-certification" style="color:#2563eb"></i> Sertifikat Otomatis</div>' +
        (hasConfig ? '<div style="display:flex;gap:6px">' +
          '<button class="btn btn-outline btn-sm" onclick="openCertDesigner()"><i class="bx bx-edit"></i> Edit Desain</button>' +
          '<button class="btn btn-primary btn-sm" onclick="generateAllCertPDF()"><i class="bx bx-download"></i> Generate PDF</button>' +
        '</div>' : '') +
      '</div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:12px">Buat sertifikat penghargaan secara massal untuk semua siswa. Atur desain, lalu generate dalam satu klik.</p>' +
    '</div>' +

    (hasConfig ? _renderCertPreviewSection() : _renderCertSetupSection());
}

function _renderCertSetupSection() {
  var templateOpts = CertDesigner.BUILT_IN_TEMPLATES.map(function(t) {
    return '<option value="' + t.id + '">' + t.name + '</option>';
  }).join('');

  var paperOpts = Object.keys(CertDesigner.PAPER_SIZES).map(function(k) {
    var ps = CertDesigner.PAPER_SIZES[k];
    return '<option value="' + k + '">' + k + ' (' + ps.w + 'x' + ps.h + 'mm)</option>';
  }).join('');

  return '<div class="card">' +
    '<div class="card-header"><div class="card-title"><i class="bx bx-palette" style="color:#8b5cf6"></i> Langkah 1: Pilih Template & Ukuran</div></div>' +
    '<div class="form-row">' +
      '<div class="form-group"><label>Template Dasar</label><select id="certSetupTemplate" style="width:100%">' + templateOpts + '</select></div>' +
      '<div class="form-group"><label>Ukuran Kertas</label><select id="certSetupPaper" style="width:100%">' + paperOpts + '</select></div>' +
    '</div>' +
    '<div style="margin-top:12px;display:flex;gap:8px;align-items:center">' +
      '<button class="btn btn-primary" onclick="startCertDesigner()"><i class="bx bx-play"></i> Mulai Desain</button>' +
      '<span style="font-size:0.8rem;color:#94a3b8">Klik untuk membuka editor drag & drop</span>' +
    '</div>' +
  '</div>';
}

function _renderCertPreviewSection() {
  var cfg = _certConfig;
  var pm = cfg.paperSize === 'Custom'
    ? { w: cfg.customW || 210, h: cfg.customH || 297 }
    : CertDesigner.PAPER_SIZES[cfg.paperSize] || CertDesigner.PAPER_SIZES['A4'];

  var layout = cfg.layout || { marginTop: 15, marginRight: 15, marginBottom: 15, marginLeft: 15 };

  var previewScale = Math.min(500 / pm.w, 350 / pm.h);
  var pw = Math.round(pm.w * previewScale);
  var ph = Math.round(pm.h * previewScale);

  var previewBg = cfg.template && cfg.template.bg
    ? (cfg.template.bg.indexOf('linear') >= 0 || cfg.template.bg.indexOf('data:') >= 0
      ? 'background:' + cfg.template.bg
      : 'background-color:' + cfg.template.bg)
    : 'background-color:#ffffff';

  var previewBorder = '';
  if (cfg.template && cfg.template.border && cfg.template.border !== 'none') {
    var bc = { gold: '#d4a843', blue: '#2563eb', green: '#16a34a', orange: '#ea580c' }[cfg.template.border] || '#94a3b8';
    previewBorder = 'border:3px double ' + bc + ';';
  } else {
    previewBorder = 'border:1px solid #cbd5e1;';
  }

  var sampleSiswa = data.siswa[0];
  var sekolah = data.sekolah || {};
  var tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  var fieldsHtml = cfg.fields
    .filter(function(f) { return f.visible !== false; })
    .sort(function(a, b) { return (a.zIndex || 0) - (b.zIndex || 0); })
    .map(function(f) {
      var left = f.x / 100 * pw;
      var top = f.y / 100 * ph;
      var textAlign = f.align || 'left';
      var value = f.placeholder || f.label;
      if (f.id === 'nama_siswa') value = sampleSiswa.nama;
      else if (f.id === 'kelas') value = 'Kelas ' + sampleSiswa.kelas;
      else if (f.id === 'nomor_surat') value = '001/Sertifikat/' + new Date().getFullYear();
      else if (f.id === 'nama_sekolah') value = sekolah.nama || 'SD NEGERI';
      else if (f.id === 'alamat_sekolah') value = sekolah.alamat || '';
      else if (f.id === 'tanggal') value = tgl;

      if (f.type === 'image') {
        var imgW = Math.round((f.width || 30) / 100 * pw);
        var imgH = Math.round((f.height || 20) / 100 * ph);
        return '<div style="position:absolute;left:' + Math.round(left) + 'px;top:' + Math.round(top) + 'px;' +
          'width:' + imgW + 'px;height:' + imgH + 'px;' +
          'opacity:' + (f.opacity != null ? f.opacity : 1) + ';' +
          'transform:rotate(' + (f.rotation || 0) + 'deg)">' +
          '<img src="' + escHtml(f.src || '') + '" style="width:100%;height:100%;object-fit:' + (f.objectFit || 'contain') + '">' +
        '</div>';
      }

      return '<div style="position:absolute;left:' + Math.round(left) + 'px;top:' + Math.round(top) + 'px;' +
        'font-size:' + Math.round(f.fontSize * previewScale * 0.6) + 'px;font-weight:' + f.fontWeight + ';' +
        'font-family:' + (f.fontFamily || 'Inter') + ',sans-serif;color:' + f.color + ';' +
        'text-align:' + textAlign + ';white-space:nowrap;padding:1px 3px;' +
        'opacity:' + (f.opacity != null ? f.opacity : 1) + ';' +
        'transform:rotate(' + (f.rotation || 0) + 'deg)">' + escHtml(value) + '</div>';
    }).join('');

  var nomorFmtVal = (data.sekolah && data.sekolah.certNomorFormat) || '001/Sertifikat/{tahun}';
  var nomorStartVal = (data.sekolah && data.sekolah.certNomorStart) || 1;

  return '<div class="card">' +
    '<div class="card-header"><div class="card-title"><i class="bx bx-show" style="color:#2563eb"></i> Pratinjau Desain</div>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn btn-outline btn-sm" onclick="openCertDesigner()"><i class="bx bx-edit"></i> Edit</button>' +
        '<button class="btn btn-primary btn-sm" onclick="generateAllCertPDF()"><i class="bx bx-download"></i> Generate PDF</button>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;gap:16px;flex-wrap:wrap">' +
      '<div style="flex:1;min-width:280px">' +
        '<div style="background:#f1f5f9;padding:12px;border-radius:8px;display:flex;justify-content:center">' +
          '<div style="position:relative;width:' + pw + 'px;height:' + ph + 'px;' + previewBg + ';' + previewBorder + 'overflow:hidden;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,0.08)">' +
            fieldsHtml +
          '</div>' +
        '</div>' +
        '<div style="font-size:0.72rem;color:#94a3b8;text-align:center;margin-top:4px">Contoh: ' + escHtml(sampleSiswa.nama) + ' — ' + cfg.paperSize + '</div>' +
      '</div>' +
      '<div style="flex:1;min-width:280px">' +
        '<div style="font-size:0.85rem;font-weight:600;color:#475569;margin-bottom:8px">Pengaturan Nomor Otomatis</div>' +
        '<div class="form-group"><label>Format Nomor</label><input id="certNomorFmt" value="' + escHtml(nomorFmtVal) + '" style="width:100%"></div>' +
        '<div style="font-size:0.75rem;color:#94a3b8;margin-top:4px">{tahun} = tahun berjalan, {idx} = nomor urut</div>' +
        '<div class="form-group" style="margin-top:10px"><label>Mulai Nomor</label><input id="certNomorStart" type="number" min="1" value="' + nomorStartVal + '" style="width:100px"></div>' +
        '<div style="margin-top:12px;padding:10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;font-size:0.82rem">' +
          '<strong style="color:#16a34a">Total: ' + data.siswa.length + ' sertifikat</strong>' +
          '<div style="color:#64748b;margin-top:2px">Akan digenerate dalam satu file PDF</div>' +
        '</div>' +
        '<div class="form-group" style="margin-top:10px"><label>Pilih Siswa (Opsional — kosongkan untuk semua)</label>' +
          '<select id="certSiswaSelect" multiple style="width:100%;min-height:80px;font-size:0.82rem">' +
          data.siswa.map(function(s) { return '<option value="' + s.id + '">' + escHtml(s.nama) + ' (Kelas ' + s.kelas + ')</option>'; }).join('') +
        '</select></div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function startCertDesigner() {
  var tplIdEl = document.getElementById('certSetupTemplate');
  var paperEl = document.getElementById('certSetupPaper');
  var tplId = tplIdEl ? tplIdEl.value : 'formal_blue';
  var paper = paperEl ? paperEl.value : 'A4';
  var tpl = CertDesigner.BUILT_IN_TEMPLATES.find(function(t) { return t.id === tplId; });

  var existingConfig = data.sekolah && data.sekolah.certConfig;
  CertDesigner.init({
    fields: existingConfig && existingConfig.fields ? existingConfig.fields : null,
    template: tpl || CertDesigner.BUILT_IN_TEMPLATES[0],
    paperSize: paper,
    customW: existingConfig && existingConfig.customW ? existingConfig.customW : 210,
    customH: existingConfig && existingConfig.customH ? existingConfig.customH : 297,
    layout: existingConfig && existingConfig.layout ? existingConfig.layout : null,
    onSave: function(cfg) {
      if (!data.sekolah) data.sekolah = {};
      data.sekolah.certConfig = cfg;
      saveData();
      showToast('Desain sertifikat disimpan');
      renderSertifikat(document.getElementById('mainContent'));
    }
  });

  var c = document.getElementById('mainContent');
  CertDesigner.renderDesigner(c);
}

function openCertDesigner() {
  var cfg = _certConfig || {};
  CertDesigner.init({
    fields: cfg.fields,
    template: cfg.template || CertDesigner.BUILT_IN_TEMPLATES[0],
    paperSize: cfg.paperSize || 'A4',
    customW: cfg.customW || 210,
    customH: cfg.customH || 297,
    layout: cfg.layout,
    onSave: function(newCfg) {
      if (!data.sekolah) data.sekolah = {};
      data.sekolah.certConfig = newCfg;
      _certConfig = newCfg;
      saveData();
      showToast('Desain sertifikat diperbarui');
      renderSertifikat(document.getElementById('mainContent'));
    }
  });
  CertDesigner.renderDesigner(document.getElementById('mainContent'));
}

function _sanitizeFilename(str) {
  return str.replace(/[\/\\:*?"<>|]/g, '_').replace(/\s+/g, '_');
}

function generateAllCertPDF() {
  if (typeof html2canvas === 'undefined') {
    showToast('html2canvas belum dimuat. Coba muat ulang halaman.', 'error');
    return;
  }
  if (typeof window.jspdf === 'undefined' && typeof jspdf === 'undefined') {
    showToast('jsPDF belum dimuat. Coba muat ulang halaman.', 'error');
    return;
  }

  var cfg = _certConfig;
  if (!cfg || !cfg.fields || !cfg.fields.length) {
    showToast('Desain sertifikat belum diatur', 'error');
    return;
  }

  var pm = cfg.paperSize === 'Custom'
    ? { w: cfg.customW || 210, h: cfg.customH || 297 }
    : CertDesigner.PAPER_SIZES[cfg.paperSize] || CertDesigner.PAPER_SIZES['A4'];

  var siswaSelect = document.getElementById('certSiswaSelect');
  var selectedIds = [];
  if (siswaSelect) {
    var opts = siswaSelect.selectedOptions;
    for (var i = 0; i < opts.length; i++) selectedIds.push(opts[i].value);
  }
  var siswaList = selectedIds.length
    ? data.siswa.filter(function(s) { return selectedIds.indexOf(s.id) >= 0; })
    : data.siswa;

  if (!siswaList.length) {
    showToast('Tidak ada siswa dipilih', 'error');
    return;
  }

  var nomorStartEl = document.getElementById('certNomorStart');
  var nomorFmtEl = document.getElementById('certNomorFmt');
  var nomorStart = nomorStartEl ? parseInt(nomorStartEl.value) || 1 : 1;
  var nomorFmt = nomorFmtEl ? nomorFmtEl.value || '001/Sertifikat/{tahun}' : '001/Sertifikat/{tahun}';
  var tahun = new Date().getFullYear();

  showToast('Membuat ' + siswaList.length + ' sertifikat...', 'info');

  var jsPDF = window.jspdf ? window.jspdf.jsPDF : (typeof jspdf !== 'undefined' ? jspdf.jsPDF : null);
  if (!jsPDF) {
    showToast('jsPDF tidak ditemukan', 'error');
    return;
  }

  var pdf = new jsPDF({ orientation: pm.w > pm.h ? 'landscape' : 'portrait', unit: 'mm', format: [pm.w, pm.h] });
  var sekolahData = data.sekolah || {};
  var guruList = data.guru || [];

  var hiddenContainer = document.createElement('div');
  hiddenContainer.style.cssText = 'position:fixed;left:-9999px;top:0;z-index:-1';
  document.body.appendChild(hiddenContainer);

  var idx = 0;
  function renderNext() {
    if (idx >= siswaList.length) {
      document.body.removeChild(hiddenContainer);
      var filename = siswaList.length > 1
        ? 'sertifikat_semua_' + siswaList.length + '.pdf'
        : 'sertifikat_' + _sanitizeFilename(siswaList[0].nama) + '.pdf';
      pdf.save(filename);
      showToast(siswaList.length + ' sertifikat berhasil diunduh');
      return;
    }

    var siswa = siswaList[idx];
    var nomor = nomorStart + idx;
    var certDiv = CertDesigner.generateCertificateForStudent(siswa, nomor, cfg.fields, cfg.template || { bg: '#ffffff', border: 'none' }, pm, {
      nomorFmt: nomorFmt,
      tahun: tahun,
      sekolahData: sekolahData,
      guruList: guruList
    });
    hiddenContainer.appendChild(certDiv);

    setTimeout(function() {
      html2canvas(certDiv, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        logging: false
      }).then(function(canvas) {
        var imgData = canvas.toDataURL('image/jpeg', 0.95);
        if (idx > 0) pdf.addPage([pm.w, pm.h], pm.w > pm.h ? 'landscape' : 'portrait');
        pdf.addImage(imgData, 'JPEG', 0, 0, pm.w, pm.h);
        idx++;
        var pct = Math.round(idx / siswaList.length * 100);
        showToast('Membuat sertifikat ' + idx + '/' + siswaList.length + ' (' + pct + '%)', 'info');
        renderNext();
      }).catch(function(err) {
        console.error('PDF gen error:', err);
        idx++;
        renderNext();
      });
    }, 100);
  }

  renderNext();
}
