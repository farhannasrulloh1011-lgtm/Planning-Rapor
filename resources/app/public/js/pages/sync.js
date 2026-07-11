function syncToCentral() {
  var btn = document.querySelector('#dapodikSyncCard .btn-primary');
  var status = document.getElementById('syncStatus');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner show"></span> Menyinkronkan...';
  fetch('/api/sync', { method: 'POST' }).then(function(r) { return r.json(); }).then(function(res) {
    if (res.ok) {
      btn.innerHTML = '<i class="bx bx-check"></i> Tersinkron';
      status.textContent = 'Terakhir sinkron: ' + (res.synced_at ? new Date(res.synced_at).toLocaleString('id-ID') : 'baru saja');
      setTimeout(function() { btn.disabled = false; btn.innerHTML = '<i class="bx bxs-cloud-upload"></i> Sinkronisasi Sekarang'; }, 3000);
    } else {
      btn.disabled = false;
      btn.innerHTML = '<i class="bx bxs-cloud-upload"></i> Sinkronisasi Sekarang';
      status.textContent = res.error || 'Gagal sinkron';
    }
  }).catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<i class="bx bxs-cloud-upload"></i> Sinkronisasi Sekarang';
    status.textContent = 'Tidak bisa terhubung ke server pusat';
  });
}

function pindaiData() {
  var btn = document.querySelector('#sanitizerCard .btn-pindai');
  var results = document.getElementById('sanitizerResults');
  if (!btn || !results) return;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner show"></span> Memindai...';
  results.innerHTML = '';
  fetch('/api/monitoring/sanitization').then(function(r) { return r.json(); }).then(function(d) {
    btn.disabled = false;
    btn.innerHTML = '<i class="bx bx-search-alt"></i> Pindai Data';
    if (!d.alerts || !d.alerts.length) {
      results.innerHTML =
        '<div class="empty-state" style="padding:20px">' +
          '<div class="empty-icon"><i class="bx bxs-check-circle" style="color:#10b981;font-size:2rem;opacity:1"></i></div>' +
          '<div class="empty-text">Tidak ditemukan masalah. Semua data valid.</div>' +
        '</div>';
      return;
    }
    var html =
      '<div style="margin-top:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
          '<span style="font-size:0.85rem;color:#ef4444;font-weight:600"><i class="bx bxs-error-alt"></i> Ditemukan ' + d.total + ' peringatan</span>' +
          '<button class="btn btn-sm btn-outline" onclick="document.getElementById(\'sanitizerResults\').querySelector(\'.table-wrap\').scrollIntoView({behavior:\'smooth\'})">Lihat Semua</button>' +
        '</div>' +
        '<div class="table-wrap" style="max-height:360px">' +
          '<table class="striped"><thead><tr>' +
            '<th style="width:30px">No</th><th>Guru</th><th>Kelas</th><th>Mapel</th><th>Siswa</th><th>Jenis</th><th>Masalah</th>' +
          '</tr></thead><tbody>';
    d.alerts.forEach(function(a, i) {
      var color = a.type.indexOf('tidak valid') >= 0 ? '#ef4444' : '#f59e0b';
      html += '<tr>' +
        '<td class="ta-c">' + (i + 1) + '</td>' +
        '<td>' + escHtml(a.guruNama) + '</td>' +
        '<td>' + a.kelas + '</td>' +
        '<td>' + escHtml(a.mapelNama) + '</td>' +
        '<td>' + escHtml(a.siswaNama) + '</td>' +
        '<td>' + a.jenis + '</td>' +
        '<td style="color:' + color + ';font-weight:600">' +
          (a.type.indexOf('tidak valid') >= 0 ? '<i class="bx bxs-error"></i> ' : '<i class="bx bxs-info-circle"></i> ') +
          escHtml(a.detail) +
        '</td>' +
      '</tr>';
    });
    html += '</tbody></table></div></div>';
    results.innerHTML = html;
  }).catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<i class="bx bx-search-alt"></i> Pindai Data';
    results.innerHTML = '<div style="color:#ef4444;font-size:0.85rem;margin-top:8px">Gagal memindai data. Coba lagi.</div>';
  });
}
