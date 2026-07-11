function renderActivity(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title">Aktivitas User</div>' +
        '<button class="btn btn-outline btn-sm" onclick="refreshActivity()">&#8635; Refresh</button>' +
      '</div>' +
      '<div id="activityList"></div>' +
    '</div>';
  refreshActivity();
}

function refreshActivity() {
  var el = document.getElementById('activityList');
  if (!el) return;
  el.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8">Memuat...</div>';
  fetch('/api/activity').then(function(r) { return r.json(); }).then(function(list) {
    if (!list || !list.length) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9998;</div><div class="empty-text">Belum ada aktivitas tercatat.</div></div>';
      return;
    }
    var actionLabels = {
      login: 'Login', logout: 'Logout',
      input_nilai: 'Input Nilai', edit_nilai: 'Edit Nilai',
      hapus_nilai: 'Hapus Nilai', import_siswa: 'Import Siswa',
      tambah_siswa: 'Tambah Siswa', add_deadline: 'Tambah Deadline',
      delete_deadline: 'Hapus Deadline', update_profile: 'Ubah Profil',
      upload_foto: 'Upload Foto', create_user: 'Buat Akun',
      update_user: 'Ubah Akun', delete_user: 'Nonaktifkan Akun'
    };
    el.innerHTML =
      '<div style="max-height:500px;overflow-y:auto"><table class="striped"><thead><tr>' +
        '<th style="width:32px">No</th><th>Waktu</th><th>User</th><th>Role</th><th>Aksi</th>' +
      '</tr></thead><tbody>' +
      list.map(function(a, i) {
        var roleLabel = a.role === 'kepsek' ? 'Kepsek' : a.role === 'guru' ? 'Guru' : 'Operator';
        return '<tr>' +
          '<td class="ta-c">' + (i + 1) + '</td>' +
          '<td style="font-size:0.75rem">' + formatDate(a.created_at) + '</td>' +
          '<td>' + escHtml(a.display_name || a.username) + '</td>' +
          '<td><span class="badge ' + (a.role === 'kepsek' ? 'badge-blue' : a.role === 'guru' ? 'badge-green' : '') + '">' + roleLabel + '</span></td>' +
          '<td>' + (actionLabels[a.action] || a.action) + '</td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }).catch(function() {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9888;</div><div class="empty-text">Gagal memuat aktivitas.</div></div>';
  });
}
