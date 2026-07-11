function renderPengguna(c) {
  c.innerHTML =
    '<div class="card">' +
      '<div class="card-header"><div class="card-title">Manajemen Pengguna</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="btn btn-primary btn-sm" onclick="modalUser(null)">+ Tambah User</button>' +
          '<button class="btn btn-outline btn-sm" onclick="generateGuruLink()"><i class="bx bx-link"></i> Generate Link Guru</button>' +
          '<button class="btn btn-outline btn-sm" onclick="syncGuruAccounts()">Sinkron Akun Guru</button>' +
        '</div>' +
      '</div>' +
      '<div id="userList"></div>' +
    '</div>';
  refreshUserList();
}

function generateGuruLink() {
  openModal(
    '<h2><i class="bx bx-link" style="color:#2563eb"></i> Link Masuk Guru</h2>' +
    '<p style="font-size:0.82rem;color:#64748b;margin-bottom:14px">Bagikan link ini ke guru-guru. Mereka tinggal klik link, pilih nama, dan langsung masuk tanpa password.</p>' +
    '<div id="guruLinkState" style="text-align:center;padding:20px">' +
      '<span class="spinner show" style="display:inline-block"></span> Membuat link...' +
    '</div>' +
    '<div class="modal-actions" id="guruLinkActions" style="display:none">' +
      '<button class="btn btn-outline" onclick="closeModal()">Tutup</button>' +
      '<button class="btn btn-primary" id="copyLinkBtn" onclick="copyGuruLink()"><i class="bx bx-copy"></i> Salin Link</button>' +
    '</div>'
  );
  fetch('/api/generate-guru-link', { method: 'POST' }).then(function(r) {
    return r.json().catch(function() { return { ok: false, error: 'Server mengembalikan respons tidak valid (mungkin 404)' }; });
  }).then(function(res) {
    if (res.ok) {
      var el = document.getElementById('guruLinkState');
      el.innerHTML = '<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px;word-break:break-all;font-size:0.82rem;font-weight:600;color:#065f46">' + res.link + '</div>' +
        '<p style="font-size:0.75rem;color:#94a3b8;margin-top:10px">Link ini hanya bisa digunakan oleh guru di sekolah ini.</p>';
      document.getElementById('guruLinkActions').style.display = '';
      document.getElementById('copyLinkBtn').dataset.link = res.link;
    } else {
      document.getElementById('guruLinkState').innerHTML = '<div style="color:#ef4444">' + (res.error || 'Gagal membuat link') + '</div>';
    }
  }).catch(function(e) {
    document.getElementById('guruLinkState').innerHTML = '<div style="color:#ef4444">Gagal terhubung ke server. Pastikan server berjalan dan Anda sudah login ulang setelah restart.</div>';
  });
}

function copyGuruLink() {
  var link = document.getElementById('copyLinkBtn').dataset.link;
  if (!link) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(function() {
      showToast('Link disalin ke clipboard');
    }).catch(function() {
      fallbackCopy(link);
    });
  } else {
    fallbackCopy(link);
  }
}

function fallbackCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast('Link disalin'); } catch(e) { showToast('Gagal menyalin', 'error'); }
  document.body.removeChild(ta);
}

function refreshUserList() {
  var el = document.getElementById('userList');
  if (!el) return;
  el.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8">Memuat...</div>';
  fetch('/api/users').then(function(r) { return r.json(); }).then(function(list) {
    if (!list || !list.length) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9997;</div><div class="empty-text">Belum ada user selain Anda.</div></div>';
      return;
    }
    var roleLabels = { kepsek: 'Kepala Sekolah', operator: 'Operator', guru: 'Guru' };
    el.innerHTML =
      '<div class="table-wrap"><table class="striped"><thead><tr>' +
        '<th style="width:32px">No</th><th>Username</th><th>Nama</th><th>Role</th><th>Login Terakhir</th><th>Status</th><th style="width:120px">Aksi</th>' +
      '</tr></thead><tbody>' +
      list.map(function(u, i) {
        return '<tr>' +
          '<td class="ta-c">' + (i + 1) + '</td>' +
          '<td>' + escHtml(u.username) + '</td>' +
          '<td>' + escHtml(u.display_name || '') + '</td>' +
          '<td><span class="badge ' + (u.role === 'kepsek' ? 'badge-blue' : u.role === 'guru' ? 'badge-green' : '') + '">' + (roleLabels[u.role] || u.role) + '</span></td>' +
          '<td style="font-size:0.75rem">' + (u.last_login ? formatDate(u.last_login) : '-') + '</td>' +
          '<td>' + (u.is_active ? '<span class="badge badge-t">Aktif</span>' : '<span class="badge badge-tt">Nonaktif</span>') + '</td>' +
          '<td>' +
            '<button class="btn btn-primary btn-sm" onclick="modalUser(\'' + u.id + '\')">Edit</button> ' +
            (u.is_active ? '<button class="btn btn-danger btn-sm" onclick="nonaktifkanUser(\'' + u.id + '\')">Nonaktif</button>' : '') +
          '</td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }).catch(function() {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#9888;</div><div class="empty-text">Gagal memuat user.</div></div>';
  });
}

function getKelasCheckboxes(u) {
  var selectedKelas = [];
  if (u && u.guru_access && u.guru_access.kelas) {
    selectedKelas = u.guru_access.kelas;
  }
  return KELAS_LIST.map(function(k) {
    var checked = selectedKelas.indexOf(k) >= 0 ? 'checked' : '';
    return '<label style="display:inline-flex;align-items:center;gap:4px;margin-right:8px">' +
      '<input type="checkbox" class="kelasCheck" value="' + k + '" ' + checked + '> Kelas ' + k +
      '</label>';
  }).join('');
}

function modalUser(id) {
  var user = null;
  var roleOpts = ['operator','kepsek','guru'].map(function(r) {
    var selected = false;
    if (!id && r === 'operator') selected = true;
    return '<option value="' + r + '"' + (selected ? 'selected' : '') + '>' + r.charAt(0).toUpperCase() + r.slice(1) + '</option>';
  }).join('');
  if (id) {
    fetch('/api/users').then(function(r) { return r.json(); }).then(function(list) {
      user = list.find(function(u) { return u.id === id; });
      if (user) showUserForm(user);
    });
  } else {
    showUserForm(null);
  }

  function showUserForm(u) {
    var isGuru = u ? u.role === 'guru' : false;
    var kelasHtml = isGuru
      ? '<div class="form-group" style="grid-column:1/-1"><label>Kelas (centang yang diampu)</label><div>' + getKelasCheckboxes(u) + '</div></div>'
      : '<div class="form-group" style="grid-column:1/-1" id="kelasCheckWrap" style="display:none"></div>';
    openModal(
      '<h2>' + (u ? 'Edit User' : 'Tambah User') + '</h2>' +
      '<div class="grid-2">' +
        '<div class="form-group"><label>Username</label><input id="fUserUsername" value="' + (u ? escHtml(u.username) : '') + '" ' + (u ? 'readonly style="background:#f1f5f9"' : '') + '></div>' +
        '<div class="form-group"><label>Password</label><input type="password" id="fUserPassword" placeholder="' + (u ? '(kosongkan jika tidak diubah)' : 'Min 4 karakter') + '" ' + (u ? '' : 'required minlength="4"') + '></div>' +
        '<div class="form-group"><label>Nama Tampilan</label><input id="fUserDisplayName" value="' + (u ? escHtml(u.display_name || '') : '') + '"></div>' +
        '<div class="form-group"><label>Role</label><select id="fUserRole" onchange="toggleKelasCheckboxes()">' + (u ? '<option value="' + u.role + '">' + u.role.charAt(0).toUpperCase() + u.role.slice(1) + '</option>' : roleOpts) + '</select></div>' +
        kelasHtml +
      '</div>' +
      '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="' + (u ? 'simpanEditUser(\'' + u.id + '\')' : 'simpanUserBaru()') + '">Simpan</button></div>'
    );
  }
}

function toggleKelasCheckboxes() {
  var role = document.getElementById('fUserRole').value;
  var wrap = document.getElementById('kelasCheckWrap');
  if (wrap) {
    if (role === 'guru') {
      wrap.style.display = '';
      var inner = wrap.querySelector('.kelasInner');
      if (!inner) {
        wrap.innerHTML = '<label>Kelas (centang yang diampu)</label><div class="kelasInner">' + getKelasCheckboxes(null) + '</div>';
      }
    } else {
      wrap.style.display = 'none';
    }
  } else if (role === 'guru' && !document.querySelector('.kelasCheck')) {
    var rows = document.querySelectorAll('#modalContent .grid-2 .form-group');
    var lastRow = rows[rows.length - 1];
    if (lastRow) {
      var div = document.createElement('div');
      div.className = 'form-group';
      div.style.gridColumn = '1/-1';
      div.innerHTML = '<label>Kelas (centang yang diampu)</label><div>' + getKelasCheckboxes(null) + '</div>';
      lastRow.parentNode.appendChild(div);
    }
  } else if (role !== 'guru') {
    document.querySelectorAll('.kelasCheck').forEach(function(c) {
      var el = c.closest('.form-group');
      if (el) el.remove();
    });
  }
}

function getSelectedKelas() {
  var arr = [];
  document.querySelectorAll('.kelasCheck:checked').forEach(function(cb) { arr.push(cb.value); });
  return arr;
}

function simpanUserBaru() {
  var username = document.getElementById('fUserUsername').value.trim();
  var password = document.getElementById('fUserPassword').value;
  var displayName = document.getElementById('fUserDisplayName').value.trim();
  var role = document.getElementById('fUserRole').value;
  if (!username || !password) { showToast('Username dan password harus diisi', 'error'); return; }
  var body = { username: username, password: password, display_name: displayName || username, role: role };
  if (role === 'guru') body.guru_access = { kelas: getSelectedKelas() };
  fetch('/api/users/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function(r) { return r.json(); }).then(function(res) {
    if (res.ok) { closeModal(); refreshUserList(); showToast('User ditambahkan'); }
    else showToast(res.error || 'Gagal', 'error');
  }).catch(function() { showToast('Gagal menyimpan', 'error'); });
}

function simpanEditUser(id) {
  var displayName = document.getElementById('fUserDisplayName').value.trim();
  var password = document.getElementById('fUserPassword').value;
  var body = { id: id, display_name: displayName || '' };
  if (password) body.password = password;
  var kelasCbs = document.querySelectorAll('.kelasCheck');
  if (kelasCbs.length) {
    body.guru_access = { kelas: getSelectedKelas() };
  }
  fetch('/api/users/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function(r) { return r.json(); }).then(function(res) {
    if (res.ok) { closeModal(); refreshUserList(); showToast('User diperbarui'); }
    else showToast(res.error || 'Gagal', 'error');
  }).catch(function() { showToast('Gagal menyimpan', 'error'); });
}

function nonaktifkanUser(id) {
  confirmModal('Nonaktifkan user ini? User tidak bisa login.', function() {
    fetch('/api/users/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id })
    }).then(function(r) { return r.json(); }).then(function(res) {
      if (res.ok) { refreshUserList(); showToast('User dinonaktifkan'); }
      else showToast(res.error || 'Gagal', 'error');
    }).catch(function() { showToast('Gagal', 'error'); });
  });
}

function syncGuruAccounts() {
  fetch('/api/sync-guru-accounts', { method: 'POST' }).then(function(r) { return r.json(); }).then(function(res) {
    showToast('Sinkron selesai: ' + (res.created || 0) + ' akun baru');
    refreshUserList();
  }).catch(function() { showToast('Gagal sinkron', 'error'); });
}
