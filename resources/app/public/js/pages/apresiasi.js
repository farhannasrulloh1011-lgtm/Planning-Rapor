function renderApresiasi(c) {
  var guruId = USERNAME.replace('guru_', '');
  var currentGuru = data.guru.find(function(g) { return g.id === guruId; });
  var siswaList = [];

  if (currentGuru && currentGuru.jenis === 'guru_mapel') {
    siswaList = data.siswa;
  } else {
    var kelasArr = (GURU_ACCESS && GURU_ACCESS.kelas) || [];
    if (!kelasArr.length && currentGuru && currentGuru.kelas) {
      kelasArr = currentGuru.kelas.split(',').map(function(k) { return k.trim(); });
    }
    if (kelasArr.length) {
      siswaList = data.siswa.filter(function(s) { return kelasArr.indexOf(s.kelas) >= 0; });
    }
  }

  if (!siswaList.length) {
    c.innerHTML = '<div class="card"><div class="empty-state"><div class="empty-icon"><i class="bx bxs-gift" style="font-size:2.5rem;opacity:0.5"></i></div><div class="empty-text">Tidak ada data siswa.</div></div></div>';
    return;
  }

  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-gift" style="color:#8b5cf6"></i> Menu Apresiasi</div>' +
        '<div style="display:flex;gap:6px">' +
          '<button class="btn btn-primary btn-sm" onclick="printApresiasi()"><i class="bx bx-printer"></i> Cetak</button>' +
          '<button class="btn btn-outline btn-sm" onclick="downloadApresiasiExcel()"><i class="bx bx-download"></i> Excel</button>' +
        '</div>' +
      '</div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:12px">Cetak sertifikat apresiasi prestasi siswa. Pilih siswa dan prestasi yang ingin diapresiasi.</p>' +
      '<div class="form-row">' +
        '<div class="form-group"><label>Siswa</label><select id="apresiasiSiswa" onchange="renderApresiasiDetail()" style="min-width:260px">' +
          '<option value="">— Pilih Siswa —</option>' +
          siswaList.map(function(s) { return '<option value="' + s.id + '">' + escHtml(s.nama) + ' (Kelas ' + s.kelas + ')</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-group"><label>Jenis Apresiasi</label><select id="apresiasiJenis" onchange="renderApresiasiDetail()">' +
          '<option value="prestasi">Prestasi Akademik</option>' +
          '<option value="sikap">Sikap & Perilaku</option>' +
          '<option value="kerajinan">Kerajinan</option>' +
          '<option value="kehadiran">Kehadiran</option>' +
          '<option value="umum">Penghargaan Umum</option>' +
        '</select></div>' +
      '</div>' +
      '<div id="apresiasiPreview" style="margin-top:12px"></div>' +
    '</div>';
}

function renderApresiasiDetail() {
  var siswaId = document.getElementById('apresiasiSiswa')?.value;
  var jenis = document.getElementById('apresiasiJenis')?.value || 'prestasi';
  var el = document.getElementById('apresiasiPreview');
  if (!siswaId || !el) { el.innerHTML = ''; return; }

  var s = getSiswa(siswaId);
  if (!s) return;

  var guruId = USERNAME.replace('guru_', '');
  var guru = data.guru.find(function(g) { return g.id === guruId; });
  var guruNama = DISPLAY_NAME || '';
  var sekolah = data.sekolah || {};
  var tgl = new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' });

  var jenisLabel = {
    prestasi: 'PRESTASI AKADEMIK',
    sikap: 'SIKAP DAN PERILAKU',
    kerajinan: 'KERAJINAN BELAJAR',
    kehadiran: 'KEHADIRAN SEPENUHNYA',
    umum: 'PENGHARGAAN UMUM'
  };

  var deskripsi = {
    prestasi: 'telah menunjukkan prestasi akademik yang luar biasa dan menjadi inspirasi bagi teman-temannya',
    sikap: 'telah menunjukkan sikap dan perilaku yang sangat baik selama proses pembelajaran',
    kerajinan: 'telah menunjukkan kerajinan dan ketekunan yang luar biasa dalam belajar',
    kehadiran: 'telah hadir secara sempurna dan menunjukkan komitmen yang tinggi terhadap pembelajaran',
    umum: 'telah memberikan kontribusi yang berharga bagi kemajuan kelas dan sekolah'
  };

  el.innerHTML =
    '<div class="rapor-card" id="apresiasiPrintArea" style="max-width:700px;margin:0 auto">' +
      '<div style="text-align:center;padding-bottom:12px;border-bottom:3px double #2563eb;margin-bottom:16px">' +
        '<div style="font-size:1.2rem;font-weight:800;color:#2563eb;letter-spacing:1px">SERTIFIKAT APRESIASI</div>' +
        '<div style="font-size:0.9rem;font-weight:700;color:#1e40af;margin-top:2px">' + jenisLabel[jenis] + '</div>' +
      '</div>' +
      '<div style="text-align:center;margin:16px 0">' +
        '<div style="font-size:0.82rem;color:#64748b">Dengan ini memberikan apresiasi kepada</div>' +
        '<div style="font-size:1.4rem;font-weight:800;color:#1e293b;margin:8px 0">' + escHtml(s.nama) + '</div>' +
        '<div style="font-size:0.82rem;color:#64748b">Kelas ' + (s.kelas || '-') + '</div>' +
      '</div>' +
      '<div style="text-align:center;font-size:0.88rem;color:#475569;line-height:1.6;margin:16px 30px">' +
        'Karena ' + deskripsi[jenis] + '.' +
      '</div>' +
      '<div style="text-align:center;font-size:0.82rem;color:#64748b;margin-top:8px">Semoga prestasi ini terus dipertahankan dan menjadi motivasi untuk meraih yang lebih baik.</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:30px;padding-top:20px">' +
        '<div style="text-align:center">' +
          '<div style="font-size:0.8rem;color:#64748b">' + tgl + '</div>' +
          '<div style="margin-top:30px;font-weight:600">' + escHtml(guruNama) + '</div>' +
          '<div style="font-size:0.75rem;color:#94a3b8">Wali Kelas</div>' +
        '</div>' +
        '<div style="text-align:center">' +
          '<div style="font-size:0.8rem;color:#64748b">&nbsp;</div>' +
          '<div style="margin-top:30px;font-weight:600">' + escHtml(sekolah.kepalaSekolah || '________________') + '</div>' +
          '<div style="font-size:0.75rem;color:#94a3b8">Kepala Sekolah</div>' +
        '</div>' +
      '</div>' +
    '</div>';
}

function printApresiasi() {
  var area = document.getElementById('apresiasiPrintArea');
  if (!area) { showToast('Pilih siswa terlebih dahulu', 'error'); return; }
  var w = window.open('', '_blank');
  w.document.write(
    '<!DOCTYPE html><html><head><title>Sertifikat Apresiasi</title>' +
    '<style>' +
      'body{font-family:Inter,serif;padding:40px;color:#1e293b}' +
      '.rapor-card{max-width:650px;margin:0 auto;padding:30px;border:2px solid #2563eb;border-radius:12px}' +
      '@media print{body{padding:0}.rapor-card{border:none;box-shadow:none}}' +
    '</style></head><body>' +
    area.innerHTML +
    '<script>setTimeout(function(){window.print();window.close()},500)<\/script>' +
    '</body></html>'
  );
  w.document.close();
}

function downloadApresiasiExcel() {
  var siswaId = document.getElementById('apresiasiSiswa')?.value;
  if (!siswaId) { showToast('Pilih siswa terlebih dahulu', 'error'); return; }
  var s = getSiswa(siswaId);
  if (!s) return;

  var jenis = document.getElementById('apresiasiJenis')?.value || 'prestasi';
  var jenisLabel = { prestasi:'Prestasi Akademik', sikap:'Sikap & Perilaku', kerajinan:'Kerajinan', kehadiran:'Kehadiran', umum:'Penghargaan Umum' };
  var guruId = USERNAME.replace('guru_', '');
  var guru = data.guru.find(function(g) { return g.id === guruId; });

  var wsData = [
    ['SERTIFIKAT APRESIASI'],
    ['Jenis', jenisLabel[jenis]],
    [''],
    ['Nama Siswa', s.nama],
    ['Kelas', s.kelas],
    [''],
    ['Diberikan oleh', DISPLAY_NAME],
    ['Tanggal', new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })]
  ];
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, 'Apresiasi');
  XLSX.writeFile(wb, 'apresiasi_' + s.nama.replace(/\s+/g, '_') + '.xlsx');
  showToast('File apresiasi diunduh');
}
