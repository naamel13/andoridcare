require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./src/db');

async function seed() {
  const conn = await pool.getConnection();
  try {
    const adminEmail = 'admin@androidcare.local';
    const [admins] = await conn.query('SELECT id FROM users WHERE email = ?', [adminEmail]);
    if (!admins.length) {
      const hash = await bcrypt.hash('Admin123!', 12);
      await conn.query(
        'INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',
        ['Administrator', adminEmail, hash, 'admin']
      );
      console.log('Admin dibuat: admin@androidcare.local / Admin123!');
    } else {
      console.log('Akun admin sudah tersedia.');
    }

    const diseases = [
      ['P01','Bootloop','Android terus melakukan restart dan gagal masuk ke layar utama.','Lepaskan perangkat dari charger, lakukan force restart. Jika tetap berulang, periksa aplikasi terakhir atau lakukan pemulihan sistem melalui prosedur resmi perangkat.'],
      ['P02','Aplikasi sering force close','Aplikasi berhenti sendiri atau menutup secara tiba-tiba.','Perbarui aplikasi dan Android, hapus cache aplikasi, lalu instal ulang aplikasi jika diperlukan.'],
      ['P03','Sistem operasi lambat / lag','Respons antarmuka Android terasa lambat dan tersendat.','Kosongkan ruang penyimpanan, tutup aplikasi yang tidak diperlukan, perbarui sistem, dan tinjau aplikasi yang berjalan di latar belakang.'],
      ['P04','Gangguan konektivitas software','Wi-Fi atau Bluetooth gagal aktif/terhubung karena konfigurasi atau software.','Aktifkan ulang koneksi, lupakan jaringan lalu sambungkan kembali, dan gunakan reset pengaturan jaringan bila perlu.'],
      ['P05','Penyimpanan atau layanan sistem bermasalah','Layanan sistem atau aplikasi bawaan mengalami error terkait data/cache.','Kosongkan cache aplikasi terkait, pastikan ruang penyimpanan cukup, dan perbarui layanan sistem melalui sumber resmi.']
    ];
    for (const d of diseases) {
      await conn.query(
        'INSERT INTO diseases (code,name,description,solution) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), solution=VALUES(solution)',
        d
      );
    }

    const symptoms = [
      ['G01','Smartphone berulang kali restart sendiri','Perangkat melakukan restart tanpa perintah pengguna.'],
      ['G02','Smartphone berhenti di logo saat dinyalakan','Proses boot tidak berhasil melewati logo perangkat.'],
      ['G03','Aplikasi menutup sendiri saat digunakan','Aplikasi keluar atau berhenti tanpa tindakan pengguna.'],
      ['G04','Muncul pesan aplikasi tidak merespons','Android menampilkan peringatan aplikasi tidak merespons.'],
      ['G05','Perpindahan menu terasa sangat lambat','Respons antarmuka terasa lambat saat membuka menu.'],
      ['G06','Aplikasi membutuhkan waktu lama untuk dibuka','Waktu pemuatan aplikasi jauh lebih lama dari biasanya.'],
      ['G07','Wi-Fi tidak dapat diaktifkan','Tombol Wi-Fi gagal aktif atau langsung mati kembali.'],
      ['G08','Bluetooth gagal diaktifkan atau dipasangkan','Bluetooth tidak aktif atau gagal melakukan pairing.'],
      ['G09','Aplikasi bawaan sering mengalami error','Aplikasi bawaan Android sering gagal dibuka atau digunakan.'],
      ['G10','Muncul notifikasi ruang penyimpanan tidak cukup','Sistem memberi peringatan kapasitas penyimpanan hampir habis.'],
      ['G11','Smartphone mengalami hang atau freeze','Layar atau sistem tidak merespons untuk sementara.'],
      ['G12','Masalah muncul setelah memasang aplikasi baru','Gangguan mulai terjadi setelah aplikasi pihak ketiga dipasang.']
    ];
    for (const s of symptoms) {
      await conn.query(
        'INSERT INTO symptoms (code,name,description) VALUES (?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description)',
        s
      );
    }

    const diseaseIds = Object.fromEntries((await conn.query('SELECT id,code FROM diseases'))[0].map(x => [x.code,x.id]));
    const symptomIds = Object.fromEntries((await conn.query('SELECT id,code FROM symptoms'))[0].map(x => [x.code,x.id]));
    const rules = [
      ['P01','G01',0.90,0.10],['P01','G02',0.95,0.05],['P01','G11',0.65,0.10],['P01','G12',0.55,0.15],
      ['P02','G03',0.95,0.05],['P02','G04',0.85,0.05],['P02','G09',0.55,0.15],['P02','G12',0.70,0.10],
      ['P03','G05',0.90,0.05],['P03','G06',0.85,0.10],['P03','G10',0.75,0.05],['P03','G11',0.60,0.15],
      ['P04','G07',0.95,0.05],['P04','G08',0.90,0.05],
      ['P05','G09',0.90,0.05],['P05','G10',0.80,0.05],['P05','G04',0.45,0.20]
    ];
    for (const [dc,gc,mb,md] of rules) {
      await conn.query(
        'INSERT INTO knowledge (disease_id,symptom_id,mb,md) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE mb=VALUES(mb),md=VALUES(md)',
        [diseaseIds[dc], symptomIds[gc], mb, md]
      );
    }
    console.log('Data contoh gejala, gangguan, dan basis pengetahuan berhasil disiapkan.');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}
seed();
