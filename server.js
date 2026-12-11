require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./src/db');
const { authenticate, allowRoles } = require('./src/middleware/auth');

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function issueToken(user) {
  return jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role },
    process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });
}

// Auth
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 8)
      return res.status(400).json({ message: 'Nama, email, dan password minimal 8 karakter wajib diisi.' });
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      'INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',
      [name.trim(), email.toLowerCase().trim(), hash, 'user']
    );
    const user = { id: result.insertId, name: name.trim(), email: email.toLowerCase().trim(), role: 'user' };
    res.status(201).json({ token: issueToken(user), user });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email sudah terdaftar.' });
    console.error(e); res.status(500).json({ message: 'Gagal membuat akun.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email=?', [(email || '').toLowerCase().trim()]);
    if (!rows.length || !(await bcrypt.compare(password || '', rows[0].password_hash)))
      return res.status(401).json({ message: 'Email atau password salah.' });
    const u = rows[0];
    const user = { id: u.id, name: u.name, email: u.email, role: u.role };
    res.json({ token: issueToken(user), user });
  } catch (e) { console.error(e); res.status(500).json({ message: 'Gagal login.' }); }
});

app.get('/api/auth/me', authenticate, (req,res) => res.json({ user: req.user }));

// Public catalogue for consultation
app.get('/api/symptoms', authenticate, async (req,res) => {
  const [rows] = await pool.query('SELECT id,code,name,description FROM symptoms ORDER BY code');
  res.json(rows);
});

// Admin dashboard and CRUD
app.get('/api/admin/summary', authenticate, allowRoles('admin'), async (req,res) => {
  const [[u]] = await pool.query("SELECT COUNT(*) total FROM users WHERE role='user'");
  const [[s]] = await pool.query('SELECT COUNT(*) total FROM symptoms');
  const [[d]] = await pool.query('SELECT COUNT(*) total FROM diseases');
  const [[c]] = await pool.query('SELECT COUNT(*) total FROM consultations');
  res.json({ users:u.total, symptoms:s.total, diseases:d.total, consultations:c.total });
});

app.get('/api/admin/catalogue', authenticate, allowRoles('admin'), async (req,res) => {
  const [symptoms] = await pool.query('SELECT * FROM symptoms ORDER BY code');
  const [diseases] = await pool.query('SELECT * FROM diseases ORDER BY code');
  const [knowledge] = await pool.query(`SELECT k.*, d.code disease_code, d.name disease_name,
    s.code symptom_code, s.name symptom_name FROM knowledge k
    JOIN diseases d ON d.id=k.disease_id JOIN symptoms s ON s.id=k.symptom_id
    ORDER BY d.code,s.code`);
  res.json({ symptoms, diseases, knowledge });
});

app.post('/api/admin/symptoms', authenticate, allowRoles('admin'), async (req,res) => {
  const { code,name,description } = req.body;
  if (!code || !name) return res.status(400).json({message:'Kode dan nama gejala wajib diisi.'});
  try {
    const [r] = await pool.query('INSERT INTO symptoms(code,name,description) VALUES(?,?,?)',[code.toUpperCase(),name,description||'']);
    res.status(201).json({id:r.insertId,message:'Gejala ditambahkan.'});
  } catch(e) { res.status(e.code==='ER_DUP_ENTRY'?409:500).json({message:e.code==='ER_DUP_ENTRY'?'Kode gejala sudah digunakan.':'Gagal menyimpan gejala.'}); }
});

app.put('/api/admin/symptoms/:id', authenticate, allowRoles('admin'), async (req,res) => {
  const {code,name,description}=req.body;
  await pool.query('UPDATE symptoms SET code=?,name=?,description=? WHERE id=?',[code.toUpperCase(),name,description||'',req.params.id]);
  res.json({message:'Gejala diperbarui.'});
});
app.delete('/api/admin/symptoms/:id', authenticate, allowRoles('admin'), async (req,res) => {
  try { await pool.query('DELETE FROM symptoms WHERE id=?',[req.params.id]); res.json({message:'Gejala dihapus.'}); }
  catch { res.status(409).json({message:'Gejala tidak dapat dihapus karena sudah digunakan dalam riwayat konsultasi.'}); }
});

app.post('/api/admin/diseases', authenticate, allowRoles('admin'), async (req,res) => {
  const {code,name,description,solution}=req.body;
  if(!code||!name) return res.status(400).json({message:'Kode dan nama gangguan wajib diisi.'});
  try {
    const [r]=await pool.query('INSERT INTO diseases(code,name,description,solution) VALUES(?,?,?,?)',[code.toUpperCase(),name,description||'',solution||'']);
    res.status(201).json({id:r.insertId,message:'Gangguan ditambahkan.'});
  } catch(e) { res.status(e.code==='ER_DUP_ENTRY'?409:500).json({message:e.code==='ER_DUP_ENTRY'?'Kode gangguan sudah digunakan.':'Gagal menyimpan gangguan.'}); }
});
app.put('/api/admin/diseases/:id', authenticate, allowRoles('admin'), async (req,res) => {
  const {code,name,description,solution}=req.body;
  await pool.query('UPDATE diseases SET code=?,name=?,description=?,solution=? WHERE id=?',[code.toUpperCase(),name,description||'',solution||'',req.params.id]);
  res.json({message:'Gangguan diperbarui.'});
});
app.delete('/api/admin/diseases/:id', authenticate, allowRoles('admin'), async (req,res) => {
  try { await pool.query('DELETE FROM diseases WHERE id=?',[req.params.id]); res.json({message:'Gangguan dihapus.'}); }
  catch { res.status(409).json({message:'Gangguan tidak dapat dihapus.'}); }
});

app.post('/api/admin/knowledge', authenticate, allowRoles('admin'), async (req,res) => {
  const {disease_id,symptom_id,mb,md}=req.body;
  if(!disease_id||!symptom_id||mb<0||mb>1||md<0||md>1) return res.status(400).json({message:'Data aturan tidak valid. MB dan MD harus 0 sampai 1.'});
  try {
    const [r]=await pool.query('INSERT INTO knowledge(disease_id,symptom_id,mb,md) VALUES(?,?,?,?)',[disease_id,symptom_id,mb,md]);
    res.status(201).json({id:r.insertId,message:'Aturan pengetahuan ditambahkan.'});
  } catch(e) { res.status(e.code==='ER_DUP_ENTRY'?409:500).json({message:e.code==='ER_DUP_ENTRY'?'Aturan gejala-gangguan tersebut sudah ada.':'Gagal menyimpan aturan.'}); }
});
app.put('/api/admin/knowledge/:id', authenticate, allowRoles('admin'), async (req,res) => {
  const {disease_id,symptom_id,mb,md}=req.body;
  if(mb<0||mb>1||md<0||md>1) return res.status(400).json({message:'MB dan MD harus 0 sampai 1.'});
  await pool.query('UPDATE knowledge SET disease_id=?,symptom_id=?,mb=?,md=? WHERE id=?',[disease_id,symptom_id,mb,md,req.params.id]);
  res.json({message:'Aturan diperbarui.'});
});
app.delete('/api/admin/knowledge/:id', authenticate, allowRoles('admin'), async (req,res) => {
  await pool.query('DELETE FROM knowledge WHERE id=?',[req.params.id]);
  res.json({message:'Aturan dihapus.'});
});

app.get('/api/admin/consultations', authenticate, allowRoles('admin'), async (req,res) => {
  const [rows]=await pool.query(`SELECT c.id,c.confidence,c.created_at,u.name user_name,u.email,
    d.name disease_name FROM consultations c JOIN users u ON u.id=c.user_id
    LEFT JOIN diseases d ON d.id=c.result_disease_id ORDER BY c.created_at DESC LIMIT 200`);
  res.json(rows);
});

// CF calculation
function combineCF(values) {
  return values.reduce((combined, value, index) => index === 0 ? value : combined + value * (1 - combined), 0);
}

app.post('/api/consultations', authenticate, allowRoles('user','admin'), async (req,res) => {
  const answers = req.body.answers;
  if (!Array.isArray(answers) || answers.length === 0)
    return res.status(400).json({message:'Pilih minimal satu gejala.'});
  const normalized = [];
  for (const a of answers) {
    const symptomId = Number(a.symptom_id);
    const userCF = Number(a.user_cf);
    if (!Number.isInteger(symptomId) || !Number.isFinite(userCF) || userCF < 0 || userCF > 1)
      return res.status(400).json({message:'Jawaban konsultasi tidak valid.'});
    if (userCF > 0) normalized.push({symptom_id:symptomId,user_cf:userCF});
  }
  if (!normalized.length) return res.status(400).json({message:'Pilih tingkat keyakinan lebih dari Tidak yakin untuk setidaknya satu gejala.'});

  const ids = normalized.map(a=>a.symptom_id);
  const placeholders = ids.map(()=>'?').join(',');
  const [rules] = await pool.query(
    `SELECT k.disease_id,k.symptom_id,k.mb,k.md,d.code,d.name,d.description,d.solution,s.code symptom_code,s.name symptom_name
     FROM knowledge k JOIN diseases d ON d.id=k.disease_id JOIN symptoms s ON s.id=k.symptom_id
     WHERE k.symptom_id IN (${placeholders})`, ids
  );
  const [allDiseases] = await pool.query('SELECT id,code,name,description,solution FROM diseases');
  const answersById = new Map(normalized.map(a=>[a.symptom_id,a.user_cf]));
  const scores = allDiseases.map(d => {
    const cfValues = rules.filter(r=>r.disease_id===d.id && answersById.has(r.symptom_id))
      .map(r => {
        const expertCF = Number(r.mb) - Number(r.md);
        return expertCF * answersById.get(r.symptom_id);
      }).filter(v=>v>0);
    const cf = cfValues.length ? combineCF(cfValues) : 0;
    return {...d, confidence:cf, percent:Number((cf*100).toFixed(2)), matched:cfValues.length};
  }).sort((a,b)=>b.confidence-a.confidence);

  const best = scores[0];
  const calculationDetails = scores.map(d => ({
    disease_id:d.id, code:d.code, name:d.name,
    components:rules.filter(r=>r.disease_id===d.id && answersById.has(r.symptom_id)).map(r=>({
      symptom_id:r.symptom_id, symptom_code:r.symptom_code, symptom_name:r.symptom_name,
      mb:Number(r.mb), md:Number(r.md), cf_expert:Number(r.mb)-Number(r.md),
      cf_user:answersById.get(r.symptom_id),
      cf_evidence:(Number(r.mb)-Number(r.md))*answersById.get(r.symptom_id)
    })).filter(x=>x.cf_evidence>0)
  }));
  const snapshot = { best, rankings:scores, calculationDetails, method:'Certainty Factor', formula:'CFpakar = MB - MD; CFgejala = CFpakar × CFuser; CFcombine = CF1 + CF2 × (1 - CF1)' };
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO consultations(user_id,result_disease_id,confidence,result_snapshot) VALUES(?,?,?,?)',
      [req.user.id, best && best.confidence>0 ? best.id : null, best ? best.confidence : 0, JSON.stringify(snapshot)]
    );
    for (const a of normalized) {
      await conn.query('INSERT INTO consultation_answers(consultation_id,symptom_id,user_cf) VALUES(?,?,?)',
        [result.insertId,a.symptom_id,a.user_cf]);
    }
    await conn.commit();
    res.status(201).json({consultation_id:result.insertId,...snapshot});
  } catch(e) {
    await conn.rollback(); console.error(e); res.status(500).json({message:'Gagal menyimpan hasil konsultasi.'});
  } finally { conn.release(); }
});

app.get('/api/consultations', authenticate, async (req,res) => {
  const [rows]=await pool.query(
    'SELECT id,confidence,result_snapshot,created_at FROM consultations WHERE user_id=? ORDER BY created_at DESC LIMIT 100',[req.user.id]);
  res.json(rows.map(r=>({...r,result_snapshot:typeof r.result_snapshot==='string'?JSON.parse(r.result_snapshot):r.result_snapshot})));
});

app.get('/api/consultations/:id', authenticate, async (req,res) => {
  const [rows]=await pool.query('SELECT * FROM consultations WHERE id=?',[req.params.id]);
  if(!rows.length) return res.status(404).json({message:'Riwayat tidak ditemukan.'});
  if(req.user.role!=='admin' && rows[0].user_id!==req.user.id) return res.status(403).json({message:'Tidak memiliki akses.'});
  const snap=typeof rows[0].result_snapshot==='string'?JSON.parse(rows[0].result_snapshot):rows[0].result_snapshot;
  const [answers]=await pool.query(`SELECT ca.symptom_id,ca.user_cf,s.code,s.name,s.description
    FROM consultation_answers ca JOIN symptoms s ON s.id=ca.symptom_id
    WHERE ca.consultation_id=? ORDER BY s.code`,[req.params.id]);
  res.json({id:rows[0].id,created_at:rows[0].created_at,answers,...snap});
});

app.get('*', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));
const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`AndroidCare berjalan di http://localhost:${port}`));
