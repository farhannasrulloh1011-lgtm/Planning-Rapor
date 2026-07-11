function renderBeranda(c) {
  var s = data.sekolah || {};
  var fotoHtml = s.operatorFoto
    ? '<img src="' + s.operatorFoto + '" alt="Foto">'
    : (USERNAME || 'O').charAt(0).toUpperCase();
  var userNama = (s.operatorNama && s.operatorNama !== USERNAME) ? s.operatorNama : DISPLAY_NAME || USERNAME;
  var jabat = USER_ROLE === 'guru'
    ? (function() {
        var guruId = USERNAME.replace('guru_', '');
        var currentGuru = data.guru.find(function(g) { return g.id === guruId; });
        if (currentGuru && currentGuru.jenis === 'guru_mapel') {
          var m = getMapel(currentGuru.mapelId);
          return 'Guru Mapel — ' + (m ? m.nama : '-');
        }
        var gk = (GURU_ACCESS && GURU_ACCESS.kelas) || [];
        return gk.length ? 'Guru Kelas ' + gk.join(', ') : 'Guru';
      })()
    : USER_ROLE === 'kepsek' ? 'Kepala Sekolah' : 'Operator';

  var isKepsekOps = USER_ROLE === 'kepsek' || USER_ROLE === 'operator';
  var isOps = USER_ROLE === 'operator';
  var isGuru = USER_ROLE === 'guru';

  var currentGuru = null;
  var filteredSiswa = data.siswa;
  var filteredKelas = [];
  if (isGuru) {
    var guruId = USERNAME.replace('guru_', '');
    currentGuru = data.guru.find(function(g) { return g.id === guruId; });
    
    if (currentGuru && currentGuru.jenis === 'guru_mapel') {
      // Guru Mapel: semua siswa (input nilai untuk semua kelas)
      filteredSiswa = data.siswa;
      filteredKelas = KELAS_LIST;
    } else {
      // Wali Kelas: filter by kelas
      var guruKelas = (GURU_ACCESS && GURU_ACCESS.kelas) || [];
      if (!guruKelas.length && currentGuru && currentGuru.kelas) {
        guruKelas = currentGuru.kelas.split(',').map(function(k) { return k.trim(); });
      }
      filteredKelas = guruKelas;
      if (guruKelas.length) {
        filteredSiswa = data.siswa.filter(function(s) { return guruKelas.indexOf(s.kelas) >= 0; });
      }
    }
  }

  var perKelas = {};
  filteredSiswa.forEach(function(sis) { perKelas[sis.kelas] = (perKelas[sis.kelas] || 0) + 1; });
  var kelasStats = (isGuru ? filteredKelas : KELAS_LIST).map(function(k) { return { kelas: k, count: perKelas[k] || 0 }; });
  var maxC = Math.max.apply(Math, kelasStats.map(function(k) { return k.count; }).concat([1]));
  var totalNilai = 0;
  ASSESS_TYPES.forEach(function(t) {
    totalNilai += Object.keys(data.nilai[t] || {}).length;
  });

  var classColors = ['#2563eb','#f59e0b','#10b981','#8b5cf6','#ec4899','#f97316'];

  var html =
    '<div class="profile-card">' +
      '<div class="avatar">' + fotoHtml + '</div>' +
      '<div class="info">' +
        '<h3>' + escHtml(s.nama || SCHOOL_NAME) + '</h3>' +
        (s.npsn ? '<p style="font-size:0.72rem;opacity:0.6">NPSN: ' + escHtml(s.npsn) + '</p>' : '') +
        '<p style="font-size:0.82rem;margin-top:4px"><strong>' + escHtml(userNama) + '</strong> — ' + jabat + '</p>' +
        (s.alamat ? '<p style="font-size:0.75rem;opacity:0.7;margin-top:2px">' + escHtml(s.alamat) + '</p>' : '') +
      '</div>' +
      (isKepsekOps || isGuru ? '<button class="btn-edit" onclick="modalProfilSekolah()">Edit Profil</button>' : '') +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card s1"><div class="stat-num">' + filteredSiswa.length + '</div><div class="stat-label">Siswa</div></div>' +
      '<div class="stat-card s2"><div class="stat-num">' + data.guru.length + '</div><div class="stat-label">Guru</div></div>' +
      '<div class="stat-card s3"><div class="stat-num">' + data.mapel.length + '</div><div class="stat-label">Mapel</div></div>' +
      '<div class="stat-card s4"><div class="stat-num">' + totalNilai + '</div><div class="stat-label">Entri Nilai</div></div>' +
      '<div class="stat-card s5"><div class="stat-num">' + KELAS_LIST.filter(function(k) { return perKelas[k]; }).length + '</div><div class="stat-label">Tingkat Kelas</div></div>' +
    '</div>' +
    '<div class="card" style="overflow:hidden">' +
      '<div class="card-header"><div class="card-title"><i class="bx bxs-bar-chart-alt-2" style="color:#2563eb"></i> Distribusi Siswa per Kelas</div></div>' +
      '<div class="class-distrib">' +
      kelasStats.map(function(k, i) {
        var h = k.count > 0 ? Math.max(20, k.count / maxC * 120) : 4;
        return '<div class="class-bar-wrap">' +
          '<div class="class-bar-label">Kelas ' + k.kelas + '</div>' +
          '<div class="class-bar" style="height:' + h + 'px;background:' + (k.count > 0 ? classColors[i % classColors.length] : '#e2e8f0') + '"></div>' +
          '<div class="class-bar-num">' + k.count + '</div></div>';
      }).join('') +
      '</div></div>';

  if (isKepsekOps) {
    html +=
      '<div class="card">' +
        '<div class="card-header"><div class="card-title"><i class="bx bxs-line-chart" style="color:#2563eb"></i> Monitoring Progress Guru</div>' +
          '<div style="display:flex;gap:6px;align-items:center">' +
            '<span style="font-size:0.72rem;color:#64748b;display:flex;align-items:center;gap:4px"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#10b981"></span> PH</span>' +
            '<span style="font-size:0.72rem;color:#64748b;display:flex;align-items:center;gap:4px"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#f59e0b"></span> PTS</span>' +
            '<span style="font-size:0.72rem;color:#64748b;display:flex;align-items:center;gap:4px"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#8b5cf6"></span> PAS</span>' +
            '<button class="btn btn-outline btn-sm" onclick="refreshBerandaMonitoring()" title="Refresh data"><i class="bx bx-refresh"></i></button>' +
          '</div>' +
        '</div>' +
        '<div id="berandaMonitoringContent"><div style="text-align:center;padding:16px;color:#94a3b8">Memuat progress guru...</div></div>' +
      '</div>';

    if (isOps) {
      html +=
        '<div class="card" id="sanitizerCard">' +
          '<div class="card-header">' +
            '<div class="card-title"><i class="bx bxs-shield" style="color:#f59e0b"></i> Data Sanitizer</div>' +
            '<button class="btn btn-orange btn-sm btn-pindai" onclick="pindaiData()"><i class="bx bx-search-alt"></i> Pindai Data</button>' +
          '</div>' +
          '<p style="font-size:0.82rem;color:#64748b;margin-bottom:8px">Memindai nilai tidak valid (>100 / <0) dan cell kosong sebelum ekspor.</p>' +
          '<div id="sanitizerResults"></div>' +
        '</div>';
    }
  }

  c.innerHTML = html;

  if (isKepsekOps) refreshBerandaMonitoring();
}

function refreshBerandaMonitoring() {
  var el = document.getElementById('berandaMonitoringContent');
  if (!el) return;
  fetch('/api/monitoring/progress').then(function(r) { return r.json(); }).then(function(d) {
    if (!d.guruProgress || !d.guruProgress.length) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon"><i class="bx bxs-chalkboard"></i></div><div class="empty-text">Belum ada data guru. Tambahkan guru terlebih dahulu.</div></div>';
      return;
    }
    var html = d.guruProgress.map(function(g) {
      var phColor = g.progressPH >= 75 ? '#10b981' : g.progressPH >= 1 ? '#f59e0b' : '#ef4444';
      var ptsColor = g.progressPTS >= 75 ? '#10b981' : g.progressPTS >= 1 ? '#f59e0b' : '#ef4444';
      var pasColor = g.progressPAS >= 75 ? '#10b981' : g.progressPAS >= 1 ? '#f59e0b' : '#ef4444';
      return '<div class="mon-guru-card">' +
        '<div class="mon-guru-header"><i class="bx bxs-user" style="color:#2563eb;font-size:0.9rem"></i> ' + escHtml(g.nama) + '</div>' +
        '<div class="mon-guru-body">' +
          '<div class="mon-bar"><span class="mon-bar-label">PH</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + g.progressPH + '%;background:' + phColor + '"></div></div><span class="mon-bar-pct">' + g.progressPH + '%</span></div>' +
          '<div class="mon-bar"><span class="mon-bar-label">PTS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + g.progressPTS + '%;background:' + ptsColor + '"></div></div><span class="mon-bar-pct">' + g.progressPTS + '%</span></div>' +
          '<div class="mon-bar"><span class="mon-bar-label">PAS</span><div class="mon-bar-track"><div class="mon-bar-fill" style="width:' + g.progressPAS + '%;background:' + pasColor + '"></div></div><span class="mon-bar-pct">' + g.progressPAS + '%</span></div>' +
        '</div>' +
      '</div>';
    }).join('');
    el.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">' + html + '</div>';
  }).catch(function() {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9888;</div><div class="empty-text">Gagal memuat data progress.</div></div>';
  });
}
