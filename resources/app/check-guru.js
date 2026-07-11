const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'instance', 'database.db');

async function checkGuru() {
  if (!fs.existsSync(dbPath)) {
    console.log('Database tidak ditemukan di:', dbPath);
    return;
  }

  console.log('Database ditemukan:', dbPath);
  console.log('Ukuran:', (fs.statSync(dbPath).size / 1024).toFixed(2), 'KB\n');

  const SQL = await initSqlJs();
  const db = new SQL.Database(fs.readFileSync(dbPath));

  console.log('========================================');
  console.log('  DATA GURU - PLANNING RAPOR 26/27');
  console.log('========================================\n');

  // Check if teachers table exists and has data
  try {
    const tableCheck = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='teachers'");
    if (tableCheck.length > 0 && tableCheck[0].values.length > 0) {
      console.log('[TABEL TEACHERS - NORMALIZED]\n');
      
      const teachers = db.exec("SELECT * FROM teachers ORDER BY nama");
      if (teachers.length > 0 && teachers[0].values.length > 0) {
        const columns = teachers[0].columns;
        const rows = teachers[0].values;
        
        console.log(`Total Guru: ${rows.length}\n`);
        
        // Parse and classify
        const guruList = rows.map(row => {
          const obj = {};
          columns.forEach((col, i) => obj[col] = row[i]);
          return obj;
        });
        
        // Classification
        const perKelas = {};
        const waliKelas = [];
        
        guruList.forEach(g => {
          if (g.kelas) {
            g.kelas.split(',').forEach(k => {
              k = k.trim();
              if (!perKelas[k]) perKelas[k] = [];
              perKelas[k].push(g.nama);
            });
          }
          if (g.wali_kelas) waliKelas.push(g.nama);
        });
        
        console.log('DAFTAR GURU:');
        console.log('-'.repeat(60));
        guruList.forEach((g, i) => {
          const status = g.wali_kelas ? ' (Wali Kelas)' : '';
          console.log(`${i+1}. ${g.nama}${status}`);
          console.log(`   NIP: ${g.nip || '-'} | Kelas: ${g.kelas || '-'} | Siswa: ${g.jumlah_siswa || 0}`);
        });
        
        console.log('\n' + '='.repeat(60));
        console.log('KLASIFIKASI:');
        console.log('='.repeat(60));
        
        console.log('\n1. BERDASARKAN KELAS:');
        Object.keys(perKelas).sort().forEach(k => {
          console.log(`   Kelas ${k}: ${perKelas[k].join(', ')}`);
        });
        
        console.log('\n2. WALI KELAS:');
        if (waliKelas.length) {
          waliKelas.forEach(n => console.log(`   - ${n}`));
        } else {
          console.log('   Tidak ada');
        }
        
        console.log('\n3. STATISTIK:');
        console.log(`   - Total Guru: ${guruList.length}`);
        console.log(`   - Guru Kelas: ${guruList.filter(g => g.kelas).length}`);
        console.log(`   - Wali Kelas: ${waliKelas.length}`);
        
      } else {
        console.log('Tabel teachers kosong.');
      }
    } else {
      console.log('Tabel teachers belum ada (belum dimigrasi).');
    }
  } catch (e) {
    console.log('Error checking teachers table:', e.message);
  }

  // Check app_data JSON blob
  console.log('\n\n' + '='.repeat(60));
  console.log('[DATA DARI APP_DATA JSON BLOB]');
  console.log('='.repeat(60) + '\n');

  try {
    const schools = db.exec("SELECT id, name, app_data FROM schools");
    if (schools.length > 0 && schools[0].values.length > 0) {
      schools[0].values.forEach(row => {
        const schoolId = row[0];
        const schoolName = row[1];
        const appDataStr = row[2];
        
        try {
          const appData = JSON.parse(appDataStr);
          const gurus = appData.guru || [];
          
          if (gurus.length > 0) {
            console.log(`Sekolah: ${schoolName} (ID: ${schoolId})`);
            console.log(`Jumlah Guru: ${gurus.length}\n`);
            
            const perKelas = {};
            const waliKelas = [];
            
            gurus.forEach(g => {
              if (g.kelas) {
                g.kelas.split(',').forEach(k => {
                  k = k.trim();
                  if (!perKelas[k]) perKelas[k] = [];
                  perKelas[k].push(g.nama);
                });
              }
              if (g.waliKelas) waliKelas.push(g.nama);
            });
            
            console.log('DAFTAR GURU:');
            console.log('-'.repeat(60));
            gurus.forEach((g, i) => {
              const status = g.waliKelas ? ' (Wali Kelas)' : '';
              console.log(`${i+1}. ${g.nama}${status}`);
              console.log(`   NIP: ${g.nip || '-'} | Kelas: ${g.kelas || '-'} | Siswa: ${g.jumlahSiswa || 0}`);
            });
            
            console.log('\n' + '='.repeat(60));
            console.log('KLASIFIKASI:');
            console.log('='.repeat(60));
            
            console.log('\n1. BERDASARKAN KELAS:');
            Object.keys(perKelas).sort().forEach(k => {
              console.log(`   Kelas ${k}: ${perKelas[k].join(', ')}`);
            });
            
            console.log('\n2. WALI KELAS:');
            if (waliKelas.length) {
              waliKelas.forEach(n => console.log(`   - ${n}`));
            } else {
              console.log('   Tidak ada');
            }
          } else {
            console.log(`Sekolah: ${schoolName} - Tidak ada data guru.`);
          }
        } catch (e) {
          console.log(`Sekolah: ${schoolName} - Error parsing app_data`);
        }
      });
    } else {
      console.log('Tidak ada data sekolah di database.');
    }
  } catch (e) {
    console.log('Error checking app_data:', e.message);
  }

  db.close();
}

checkGuru().catch(console.error);
