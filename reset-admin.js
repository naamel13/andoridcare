
require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('./src/db');

async function resetAdmin() {
  try {
    const email = 'admin@androidcare.local';
    const password = 'Admin123!';

    const hash = await bcrypt.hash(password, 12);

    const [result] = await pool.query(
      'UPDATE users SET password_hash = ? WHERE email = ?',
      [hash, email]
    );

    if (result.affectedRows === 0) {
      console.log('Akun admin tidak ditemukan.');
    } else {
      console.log('Password admin berhasil diperbarui!');
      console.log('Email: ' + email);
      console.log('Password: ' + password);
    }
  } catch (error) {
    console.error('Gagal reset password:', error);
  } finally {
    await pool.end();
  }
}

resetAdmin();
