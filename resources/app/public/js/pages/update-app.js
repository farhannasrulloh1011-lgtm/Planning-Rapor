function renderUpdateApp(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-download" style="color:#2563eb"></i> Update Aplikasi</div></div>' +
      '<p style="font-size:0.82rem;color:#64748b;margin-bottom:14px">Periksa dan unduh versi terbaru Planning Rapor.</p>' +
      '<div id="updateStatus" style="padding:20px;text-align:center">' +
        '<div style="font-size:2rem;margin-bottom:10px;color:#2563eb"><i class="bx bx-cloud-download"></i></div>' +
        '<div style="font-size:0.9rem;color:#475569;margin-bottom:6px">Versi saat ini: <strong>v' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.0.0') + '</strong></div>' +
        '<div style="font-size:0.82rem;color:#94a3b8;margin-bottom:16px" id="updateLastCheck"></div>' +
        '<button class="btn btn-primary" id="checkUpdateBtn" onclick="checkForUpdates()"><i class="bx bx-refresh"></i> Periksa Update</button>' +
      '</div>' +
      '<div id="updateResult" style="display:none"></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-info-circle" style="color:#059669"></i> Informasi Versi</div></div>' +
      '<div style="padding:4px 0">' +
        '<table style="width:100%;font-size:0.85rem">' +
          '<tr><td style="padding:6px 0;color:#64748b;width:140px">Nama Aplikasi</td><td style="font-weight:600">Planning Rapor 26/27</td></tr>' +
          '<tr><td style="padding:6px 0;color:#64748b">Versi</td><td style="font-weight:600">v' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.0.0') + '</td></tr>' +
          '<tr><td style="padding:6px 0;color:#64748b">Tahun Ajaran</td><td style="font-weight:600">2026/2027</td></tr>' +
          '<tr><td style="padding:6px 0;color:#64748b">Database</td><td style="font-weight:600">SQLite (sql.js WebAssembly)</td></tr>' +
          '<tr><td style="padding:6px 0;color:#64748b">Platform</td><td style="font-weight:600">Electron Desktop</td></tr>' +
        '</table>' +
      '</div>' +
    '</div>';
}

function checkForUpdates() {
  var btn = document.getElementById('checkUpdateBtn');
  var result = document.getElementById('updateResult');
  var lastCheck = document.getElementById('updateLastCheck');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner show"></span> Memeriksa...';

  fetch('/api/update/check').then(function(r) { return r.json(); }).then(function(d) {
    btn.disabled = false;
    btn.innerHTML = '<i class="bx bx-refresh"></i> Periksa Update';
    var now = new Date().toLocaleString('id-ID');
    if (lastCheck) lastCheck.textContent = 'Terakhir diperiksa: ' + now;

    if (d.update_available) {
      result.style.display = 'block';
      result.innerHTML =
        '<div style="margin-top:16px;padding:14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px">' +
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">' +
            '<i class="bx bxs-check-circle" style="color:#16a34a;font-size:1.2rem"></i>' +
            '<strong style="color:#16a34a">Update tersedia: v' + d.latest_version + '</strong>' +
          '</div>' +
          '<p style="font-size:0.82rem;color:#475569;margin-bottom:10px">' + escHtml(d.description || 'Update terbaru tersedia.') + '</p>' +
          '<button class="btn btn-primary" onclick="downloadUpdate()"><i class="bx bx-download"></i> Unduh Update</button>' +
        '</div>';
    } else {
      result.style.display = 'block';
      result.innerHTML =
        '<div style="margin-top:16px;padding:14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;text-align:center">' +
          '<i class="bx bxs-check-circle" style="color:#2563eb;font-size:1.5rem"></i>' +
          '<div style="font-size:0.9rem;color:#475569;margin-top:6px">Aplikasi sudah versi terbaru.</div>' +
        '</div>';
    }
  }).catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<i class="bx bx-refresh"></i> Periksa Update';
    result.style.display = 'block';
    result.innerHTML =
      '<div style="margin-top:16px;padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;text-align:center">' +
        '<i class="bx bxs-error" style="color:#ef4444;font-size:1.5rem"></i>' +
        '<div style="font-size:0.9rem;color:#ef4444;margin-top:6px">Gagal terhubung ke server update. Coba lagi nanti.</div>' +
      '</div>';
  });
}

function downloadUpdate() {
  showToast('Mengunduh update... fitur ini akan segera tersedia', 'info');
}
