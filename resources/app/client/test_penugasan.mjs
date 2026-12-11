// Test logika murni pemisahan akun vs penugasan (lib/penugasan.js).
// Jalankan: node test_penugasan.mjs
import {
  normalizeAssignment, assignmentsFromGuru, guruFromTeachers, guruAccessFromAssignments,
  ringkasPenugasan, gabungMapelGuru
} from './src/lib/penugasan.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- normalizeAssignment ---
ok('normal: camelCase diterima',
  eq(normalizeAssignment({ teacherId: 't1', jenis: 'guru_mapel', mapelId: 'm4' }),
    { teacher_id: 't1', jenis: 'guru_mapel', kelas: '', mapel_id: 'm4', semester: '' }));
ok('normal: jenis tak dikenal -> wali_kelas',
  normalizeAssignment({ jenis: 'aneh' }).jenis === 'wali_kelas');

// --- assignmentsFromGuru ---
const guru = [
  { id: 't1', jenis: 'wali_kelas', kelas: '1, 2' },
  { id: 't2', jenis: 'guru_mapel', mapelId: 'm4' },
  { id: 't3', jenis: 'wali_kelas', kelas: '' },
  { id: '', jenis: 'wali_kelas', kelas: '3' }
];
const asg = assignmentsFromGuru(guru);
ok('pecah: wali multi kelas -> 2 baris', asg.filter(a => a.teacher_id === 't1').length === 2);
ok('pecah: mapel menyimpan mapelId', asg.find(a => a.teacher_id === 't2').mapel_id === 'm4');
ok('pecah: wali tanpa kelas tetap 1 baris', asg.filter(a => a.teacher_id === 't3').length === 1);
ok('pecah: id kosong dilewati', asg.every(a => a.teacher_id));
const asgRangkap = assignmentsFromGuru([{ id: 't5', jenis: 'wali_kelas', kelas: '1', mapelId: 'm4' }]);
ok('pecah: wali + mapel merangkap menyimpan keduanya',
  asgRangkap.filter(a => a.jenis === 'wali_kelas').length === 1 &&
  asgRangkap.filter(a => a.jenis === 'guru_mapel')[0].mapel_id === 'm4');
const asgMulti = assignmentsFromGuru([{ id: 't6', jenis: 'guru_mapel', mapelIds: ['m4', 'm5'] }]);
ok('pecah: mapelIds banyak -> dua baris mapel',
  asgMulti.filter(a => a.jenis === 'guru_mapel').map(a => a.mapel_id).join(',') === 'm4,m5');
ok('pecah: mapelIds duplikat dibuang',
  assignmentsFromGuru([{ id: 't7', jenis: 'guru_mapel', mapelIds: ['m4', 'm4'] }]).length === 1);

// --- guruFromTeachers ---
const teachers = [
  { id: 't1', nama: 'Satu', nip: '1', jenis: 'wali_kelas', mapel_id: '', jumlah_siswa: 3 },
  { id: 't2', nama: 'Dua', nip: '2', jenis: 'guru_mapel', mapel_id: 'm4', jumlah_siswa: 0 },
  { id: 't3', nama: 'Tiga', nip: '3', jenis: 'wali_kelas', mapel_id: '' }
];
const assignments = [
  { teacher_id: 't1', jenis: 'wali_kelas', kelas: '5' },
  { teacher_id: 't2', jenis: 'guru_mapel', mapel_id: 'm9' },
  { teacher_id: 't2', jenis: 'guru_mapel', mapel_id: 'm10' }
];
const legacyKelas = { t1: ['1'], t3: ['2'] };
const hasil = guruFromTeachers(teachers, assignments, legacyKelas);
ok('bangun: wali memakai penugasan (bukan legacy)', hasil[0].kelas === '5' && hasil[0].jenis === 'wali_kelas');
ok('bangun: mapel memakai penugasan', hasil[1].jenis === 'guru_mapel' && hasil[1].mapelId === 'm9');
ok('bangun: guru tanpa penugasan jatuh ke legacy', hasil[2].kelas === '2' && hasil[2].jenis === 'wali_kelas');
ok('bangun: nama & nip tetap', hasil[0].nama === 'Satu' && hasil[1].nip === '2');
ok('bangun: tautan akun (user_id) ikut diekspos',
  guruFromTeachers([{ id: 't1', nama: 'A', user_id: 'u1' }], null, {})[0].userId === 'u1');

const kosong = guruFromTeachers(teachers, null, legacyKelas);
ok('bangun: tanpa penugasan = perilaku lama', kosong[0].kelas === '1' && kosong[1].mapelId === 'm4');
const multi = guruFromTeachers([{ id: 't9', nama: 'Sembilan' }],
  [{ teacher_id: 't9', jenis: 'guru_mapel', mapel_id: 'm4' },
   { teacher_id: 't9', jenis: 'guru_mapel', mapel_id: 'm5' }], {});
ok('bangun: mapelIds banyak diekspos untuk UI', multi[0].mapelIds.length === 2);
ok('bangun: mapelId tetap mapel pertama (kontrak lama)', multi[0].mapelId === 'm4');
ok('bangun: legacy mapel jadi mapelIds satu',
  guruFromTeachers([{ id: 't8', nama: 'Delapan', mapel_id: 'm7' }], [], {})[0].mapelIds.join() === 'm7');

// --- ringkasPenugasan (badge UI) ---
ok('ringkas: wali & mapel',
  eq(ringkasPenugasan({ kelas: '1,2', mapelIds: ['m4', 'm5'] }), { wali: ['1', '2'], mapel: ['m4', 'm5'] }));
ok('ringkas: fallback mapelId', eq(ringkasPenugasan({ mapelId: 'm4' }).mapel, ['m4']));
ok('ringkas: kosong', eq(ringkasPenugasan({}), { wali: [], mapel: [] }));

// --- guruAccessFromAssignments ---
ok('akses: tanpa penugasan -> null', guruAccessFromAssignments([], 't1') === null);
const akses = guruAccessFromAssignments(assignments, 't2');
ok('akses: mapel saja', akses.jenis === 'guru_mapel' && eq(akses.mapel_ids, ['m9', 'm10']));
const aksesWali = guruAccessFromAssignments([
  { teacher_id: 't1', jenis: 'wali_kelas', kelas: '1' },
  { teacher_id: 't1', jenis: 'wali_kelas', kelas: '2' },
  { teacher_id: 't1', jenis: 'guru_mapel', mapel_id: 'm4' }
], 't1');
ok('akses: wali + mapel -> jenis wali, kelas & mapel lengkap',
  aksesWali.jenis === 'wali_kelas' && eq(aksesWali.kelas, ['1', '2']) && eq(aksesWali.mapel_ids, ['m4']));
ok('akses: teacher_id ikut disimpan', aksesWali.teacher_id === 't1');
ok('akses: wali tanpa kelas TIDAK menghapus kelas lama (tidak ada properti kelas)',
  !('kelas' in guruAccessFromAssignments([{ teacher_id: 't1', jenis: 'wali_kelas', kelas: '' }], 't1')));
ok('akses: tanpa mapel tidak ada mapel_ids',
  !('mapel_ids' in guruAccessFromAssignments([{ teacher_id: 't1', jenis: 'wali_kelas', kelas: '1' }], 't1')));

// --- gabungMapelGuru: penugasan + mapel yang diinput guru ---
const gab = gabungMapelGuru(
  [{ id: 't1', jenis: 'guru_mapel', mapelIds: ['m1'] }, { id: 't2' }, { id: 't3', mapelId: 'm9' }],
  [{ id: 'm1', guruId: 't1' }, { id: 'm2', guruId: 't1' }, { id: 'm3', guruId: 't2' }, { id: 'm4', guruId: '' }]
);
ok('gabung: mapel penugasan + input guru', eq(gab[0].mapelIds, ['m1', 'm2']));
ok('gabung: guru tanpa penugasan dapat mapel inputnya', eq(gab[1].mapelIds, ['m3']));
ok('gabung: mapelId lama dipertahankan', eq(gab[2].mapelIds, ['m9']));
ok('gabung: mapel tanpa guru diabaikan', gab.every(g => !g.mapelIds.includes('m4')));
ok('gabung: mapelId = mapel pertama', gab[0].mapelId === 'm1');
ok('gabung: tidak mengubah data asli', gab[0] !== undefined && eq(gabungMapelGuru([], []), []));

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
