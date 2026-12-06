import React, { useEffect, useState, useCallback } from 'react';
import { apiGet } from '../api.js';
import { formatDate } from '../helpers.js';

const ACTION_LABELS = {
  login: 'Login', logout: 'Logout',
  input_nilai: 'Input Nilai', edit_nilai: 'Edit Nilai',
  hapus_nilai: 'Hapus Nilai', import_siswa: 'Import Siswa',
  tambah_siswa: 'Tambah Siswa', add_deadline: 'Tambah Deadline',
  delete_deadline: 'Hapus Deadline', update_profile: 'Ubah Profil',
  upload_foto: 'Upload Foto', create_user: 'Buat Akun',
  update_user: 'Ubah Akun', delete_user: 'Nonaktifkan Akun'
};

const roleBadge = (role) =>
  role === 'kepsek' ? 'bg-blue-100 text-blue-700'
  : role === 'guru' ? 'bg-green-100 text-green-700'
  : 'bg-slate-100 text-slate-600';

const roleLabel = (role) => role === 'kepsek' ? 'Kepsek' : role === 'guru' ? 'Guru' : 'Operator';

export default function Activity() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setList(null); setError(false);
    try { setList(await apiGet('/api/activity')); }
    catch (e) { setError(true); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="font-semibold text-slate-800">Aktivitas User</div>
        <button onClick={refresh} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50">&#8635; Refresh</button>
      </div>

      {list === null && !error && <div className="text-center py-5 text-slate-400">Memuat...</div>}

      {error && (
        <div className="text-center py-8 text-slate-400">
          <div className="text-2xl mb-2">&#9888;</div><div>Gagal memuat aktivitas.</div>
        </div>
      )}

      {list && list.length === 0 && (
        <div className="text-center py-8 text-slate-400">
          <div className="text-2xl mb-2">&#9998;</div><div>Belum ada aktivitas tercatat.</div>
        </div>
      )}

      {list && list.length > 0 && (
        <div className="max-h-[500px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="w-8 py-2">No</th><th className="py-2">Waktu</th><th className="py-2">User</th><th className="py-2">Role</th><th className="py-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a, i) => (
                <tr key={a.id ?? i} className="border-b border-slate-100 odd:bg-slate-50">
                  <td className="text-center py-2">{i + 1}</td>
                  <td className="py-2 text-xs text-slate-500">{formatDate(a.created_at)}</td>
                  <td className="py-2">{a.display_name || a.username}</td>
                  <td className="py-2"><span className={'px-2 py-0.5 rounded-full text-xs ' + roleBadge(a.role)}>{roleLabel(a.role)}</span></td>
                  <td className="py-2">{ACTION_LABELS[a.action] || a.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
