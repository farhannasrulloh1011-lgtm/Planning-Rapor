function renderMonitoring(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title">Dashboard Monitoring Kinerja Guru</div>' +
        '<button class="btn btn-outline btn-sm" onclick="refreshMonitoring()">&#8635; Refresh</button>' +
      '</div>' +
      '<div id="monitoringSummary" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">' +
        '<div class="stat-card s1" style="flex:1;min-width:120px"><div class="stat-num" id="monTotalSiswa">-</div><div class="stat-label">Total Siswa</div></div>' +
        '<div class="stat-card s2" style="flex:1;min-width:120px"><div class="stat-num" id="monTotalMapel">-</div><div class="stat-label">Total Mapel</div></div>' +
        '<div class="stat-card s3" style="flex:1;min-width:120px"><div class="stat-num" id="monTotalGuru">-</div><div class="stat-label">Total Guru</div></div>' +
      '</div>' +
      '<div id="monitoringGuruList"></div>' +
      '<div class="empty-state" id="monitoringEmpty" style="display:none"><div class="empty-icon"><i class="bx bxs-bar-chart-alt-2" style="font-size:2.5rem;opacity:0.5"></i></div><div class="empty-text">Memuat data progress guru...</div></div>' +
    '</div>' +
    '<div class="card" id="ewsCard">' +
      '<div class="card-header">' +
        '<div class="card-title"><i class="bx bxs-error" style="color:#ef4444"></i> Early Warning System (Siswa Kritis)</div>' +
        '<button class="btn btn-outline btn-sm" onclick="refreshEWS()"><i class="bx bx-refresh"></i> Muat</button>' +
      '</div>' +
      '<div id="ewsContent"><div class="empty-state"><div class="empty-icon"><i class="bx bxs-error-alt" style="font-size:2rem;opacity:0.3"></i></div><div class="empty-text">Klik "Muat" untuk memeriksa siswa kritis.</div></div></div>' +
    '</div>';
  refreshMonitoring();
}

function refreshMonitoring() {
  var listEl = document.getElementById('monitoringGuruList');
  var emptyEl = document.getElementById('monitoringEmpty');
  if (!listEl) return;
  listEl.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8">Memuat...</div>';
  fetch('/api/monitoring/progress').then(function(r) { return r.json(); }).then(function(d) {
    document.getElementById('monTotalSiswa').textContent = d.totalSiswa || 0;
    document.getElementById('monTotalMapel').textContent = d.totalMapel || 0;
    document.getElementById('monTotalGuru').textContent = (d.guruProgress && d.guruProgress.length) || 0;

    if (!d.guruProgress || !d.guruProgress.length) {
      listEl.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9997;</div><div class="empty-text">Belum ada data guru. Tambahkan guru terlebih dahulu.</div></div>';
      return;
    }

    var html = d.guruProgress.map(function(g) {
      var phColor = g.progressPH >= 90 ? '#16a34a' : g.progressPH >= 1 ? '#f59e0b' : '#dc2626';
      var ptsColor = g.progressPTS >= 90 ? '#16a34a' : g.progressPTS >= 1 ? '#f59e0b' : '#dc2626';
      var pasColor = g.progressPAS >= 90 ? '#16a34a' : g.progressPAS >= 1 ? '#f59e0b' : '#dc2626';
      return '<div class="mon-guru-card">' +
        '<div class="mon-guru-header"><strong>' + escHtml(g.nama) + '</strong></div>' +
        '<div class="mon-guru-body">' +
          '<div class="mon-bar"><span class="mon-bar-label">PH</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + g.progressPH + '%;background:' + phColor + '"></div></div><span class="mon-bar-pct">' + g.progressPH + '%</span></div>' +
          '<div class="mon-bar"><span class="mon-bar-label">PTS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + g.progressPTS + '%;background:' + ptsColor + '"></div></div><span class="mon-bar-pct">' + g.progressPTS + '%</span></div>' +
          '<div class="mon-bar"><span class="mon-bar-label">PAS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + g.progressPAS + '%;background:' + pasColor + '"></div></div><span class="mon-bar-pct">' + g.progressPAS + '%</span></div>' +
        '</div>' +
      '</div>';
    }).join('');
    listEl.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">' + html + '</div>';
  }).catch(function() {
    listEl.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9888;</div><div class="empty-text">Gagal memuat data. Coba refresh.</div></div>';
  });
}

function refreshEWS() {
  var el = document.getElementById('ewsContent');
  if (!el) return;
  el.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8">Memeriksa data siswa...</div>';
  fetch('/api/monitoring/warning-system').then(function(r) { return r.json(); }).then(function(d) {
    if (!d.critical || !d.critical.length) {
      el.innerHTML =
        '<div class="empty-state" style="padding:20px">' +
          '<div class="empty-icon"><i class="bx bxs-check-shield" style="font-size:2rem;color:#10b981;opacity:1"></i></div>' +
          '<div class="empty-text">Tidak ditemukan siswa kritis. Semua nilai dalam batas wajar.</div>' +
        '</div>';
      return;
    }
    var html =
      '<div style="margin-bottom:10px;font-size:0.85rem;color:#ef4444;font-weight:600">' +
        '<i class="bx bxs-error-alt"></i> Terdapat ' + d.total + ' siswa dengan masalah nilai' +
      '</div>';
    d.critical.forEach(function(c, i) {
      var reasonsHtml = c.reasons.map(function(r) {
        var isDrop = r.indexOf('turun drastis') >= 0;
        return '<span style="display:inline-block;font-size:0.72rem;padding:2px 8px;border-radius:6px;margin:2px 4px 2px 0;background:' +
          (isDrop ? '#fee2e2;color:#991b1b' : '#fef3c7;color:#92400e') + '">' +
          escHtml(r) + '</span>';
      }).join('');
      html +=
        '<div class="mon-guru-card" style="margin-bottom:10px">' +
          '<div class="mon-guru-body">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;margin-bottom:6px">' +
              '<span><strong>' + escHtml(c.siswaNama) + '</strong> <span style="color:#64748b;font-size:0.8rem">— Kelas ' + c.kelas + '</span></span>' +
              '<span style="font-size:0.78rem;color:#64748b">' + escHtml(c.mapelNama) + ' (' + escHtml(c.guruNama) + ')</span>' +
            '</div>' +
            '<div style="display:flex;gap:8px;margin-bottom:4px">' +
              '<span class="badge ' + (c.na < c.kkm ? 'badge-tt' : 'badge-orange') + '">NA: ' + c.na + '</span>' +
              '<span class="badge badge-blue">KKM: ' + c.kkm + '</span>' +
            '</div>' +
            '<div>' + reasonsHtml + '</div>' +
          '</div>' +
        '</div>';
    });
    el.innerHTML = html;
  }).catch(function() {
    el.innerHTML = '<div style="color:#ef4444;font-size:0.85rem;padding:12px">Gagal memuat data EWS. Coba lagi.</div>';
  });
}
