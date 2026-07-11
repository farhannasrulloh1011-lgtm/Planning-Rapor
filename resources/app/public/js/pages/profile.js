function modalProfilSekolah() {
  var s = data.sekolah || {};
  var logoHtml = s.logoSekolah
    ? '<img src="' + s.logoSekolah + '" style="width:100%;height:100%;object-fit:contain">'
    : '<i class="bx bxs-school" style="font-size:1.5rem;color:#94a3b8"></i>';
  openModal(
    '<h2>Profil / Pengaturan</h2>' +
    '<div class="grid-2">' +
      '<div class="form-group" style="grid-column:1/-1">' +
        '<label>Foto User</label>' +
        '<div style="display:flex;align-items:center;gap:12px">' +
          '<div style="width:56px;height:56px;border-radius:50%;overflow:hidden;background:#f1f5f9;border:2px solid #e2e8f0;flex-shrink:0">' +
            (s.operatorFoto ? '<img src="' + s.operatorFoto + '" style="width:100%;height:100%;object-fit:cover">' : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:1.2rem"><i class="bx bxs-user"></i></div>') +
          '</div>' +
          '<button class="btn btn-outline btn-sm" onclick="document.getElementById(\'fotoInput\').click()">Ganti Foto</button>' +
          '<input type="file" id="fotoInput" accept="image/*" style="display:none" onchange="previewFoto(this)">' +
        '</div>' +
      '</div>' +
      '<div class="form-group" style="grid-column:1/-1">' +
        '<label>Logo Sekolah (PNG/SVG, max 2MB)</label>' +
        '<div style="display:flex;align-items:center;gap:12px">' +
          '<div style="width:56px;height:56px;border-radius:12px;overflow:hidden;background:#f1f5f9;border:2px solid #e2e8f0;flex-shrink:0;display:flex;align-items:center;justify-content:center">' +
            logoHtml +
          '</div>' +
          '<button class="btn btn-outline btn-sm" onclick="document.getElementById(\'logoInput\').click()">' + (s.logoSekolah ? 'Ganti' : 'Unggah') + ' Logo</button>' +
          '<input type="file" id="logoInput" accept=".png,.svg" style="display:none" onchange="previewLogo(this)">' +
          (s.logoSekolah ? '<button class="btn btn-danger btn-sm" onclick="hapusLogo()">Hapus</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="form-group"><label>Nama Sekolah</label><input id="fProfilNama" value="' + escHtml(s.nama || '') + '"></div>' +
      '<div class="form-group"><label>NPSN</label><input id="fProfilNpsn" value="' + escHtml(s.npsn || '') + '"></div>' +
      '<div class="form-group" style="grid-column:1/-1"><label>Alamat Sekolah</label><input id="fProfilAlamat" value="' + escHtml(s.alamat || '') + '"></div>' +
      '<div class="form-group"><label>Nama User Aplikasi</label><input id="fProfilNamaUser" value="' + escHtml(s.operatorNama || '') + '"></div>' +
      '<div class="form-group"><label>Jabatan</label><select id="fProfilJabatan"><option value="operator"' + (s.jabatan === 'operator' ? 'selected' : '') + '>Operator</option><option value="kepala sekolah"' + (s.jabatan === 'kepala sekolah' ? 'selected' : '') + '>Kepala Sekolah</option><option value="guru kelas"' + (s.jabatan === 'guru kelas' ? 'selected' : '') + '>Guru Kelas</option><option value="guru mapel"' + (s.jabatan === 'guru mapel' ? 'selected' : '') + '>Guru Mapel</option></select></div>' +
    '</div>' +
    '<div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="simpanProfilSekolah()">Simpan</button></div>'
  );
}

function previewFoto(inp) {
  if (!inp.files || !inp.files[0]) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    data.sekolah.operatorFoto = e.target.result;
    saveData();
    updateSidebarAvatar();
    showToast('Foto diperbarui');
    closeModal();
    modalProfilSekolah();
    navigate('beranda');
  };
  reader.readAsDataURL(inp.files[0]);
}

function previewLogo(inp) {
  if (!inp.files || !inp.files[0]) return;
  if (inp.files[0].size > 2 * 1024 * 1024) { showToast('Logo maksimal 2MB', 'error'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    data.sekolah.logoSekolah = e.target.result;
    saveData();
    updatePreloaderLogo();
    showToast('Logo diperbarui');
    closeModal();
    modalProfilSekolah();
    navigate('beranda');
  };
  reader.readAsDataURL(inp.files[0]);
}

function hapusLogo() {
  confirmModal('Hapus logo sekolah?', function() {
    delete data.sekolah.logoSekolah;
    saveData();
    updatePreloaderLogo();
    closeModal();
    modalProfilSekolah();
    navigate('beranda');
    showToast('Logo dihapus');
  });
}

function updatePreloaderLogo() {
  var wrap = document.getElementById('preloaderLogoWrap');
  if (!wrap) return;
  var logo = data.sekolah && data.sekolah.logoSekolah;
  if (logo) {
    wrap.innerHTML = '<img src="' + logo + '" alt="Logo Sekolah">';
  } else {
    wrap.innerHTML = '<i class="bx bxs-graduation" style="font-size:2rem"></i>';
  }
}

function simpanProfilSekolah() {
  var s = data.sekolah || {};
  s.nama = document.getElementById('fProfilNama').value.trim();
  s.npsn = document.getElementById('fProfilNpsn').value.trim();
  s.alamat = document.getElementById('fProfilAlamat').value.trim();
  s.operatorNama = document.getElementById('fProfilNamaUser').value.trim();
  s.jabatan = document.getElementById('fProfilJabatan').value;
  saveData();
  fetch('/api/save-profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nama: s.nama, npsn: s.npsn, alamat: s.alamat, operatorNama: s.operatorNama, jabatan: s.jabatan, logoSekolah: s.logoSekolah || '' })
  }).then(function() {});
  document.getElementById('sidebarSchoolName').textContent = s.nama || 'SD NEGERI';
  updateSidebarAvatar();
  closeModal();
  navigate('beranda');
  showToast('Profil diperbarui');
}

function updateSidebarAvatar() {
  var s = data.sekolah || {};
  var avatarEl = document.getElementById('sidebarAvatar');
  if (s.operatorFoto) {
    avatarEl.innerHTML = '<img src="' + s.operatorFoto + '" alt="Foto">';
  } else {
    avatarEl.innerHTML = '<span id="sidebarAvatarText">' + (USERNAME || 'O').charAt(0).toUpperCase() + '</span>';
  }
  var nmEl = document.getElementById('sidebarUserName');
  var roleEl = document.getElementById('sidebarUserRole');
  var topRoleEl = document.getElementById('topbarRole');
  if (nmEl) nmEl.textContent = s.operatorNama || USERNAME;

  if (USER_ROLE === 'guru') {
    var guruKelas = (GURU_ACCESS && GURU_ACCESS.kelas) || [];
    if (!guruKelas.length) {
      var guruId = USERNAME.replace('guru_', '');
      var currentGuru = data.guru.find(function(g) { return g.id === guruId; });
      if (currentGuru && currentGuru.kelas) {
        guruKelas = currentGuru.kelas.split(',').map(function(k) { return k.trim(); });
      }
    }
    var kelasLabel = guruKelas.length ? 'Kelas ' + guruKelas.join(', ') : '';
    var roleLabel = kelasLabel ? 'Guru ' + kelasLabel : 'Guru';
    if (roleEl) roleEl.textContent = roleLabel;
    if (topRoleEl) topRoleEl.textContent = roleLabel;
  } else if (roleEl) {
    var jabat = s.jabatan || 'operator';
    roleEl.textContent = jabat.charAt(0).toUpperCase() + jabat.slice(1);
  }
}
