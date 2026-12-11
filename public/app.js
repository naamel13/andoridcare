const $ = (s) => document.querySelector(s);
let token = localStorage.getItem('ac_token');
let currentUser = null;
let authMode = 'login';
let activePage = 'dashboard';
let catalogue = { symptoms: [], diseases: [], knowledge: [] };
let lastResult = null;

function toast(message) {
  const el=$('#toast'); el.textContent=message; el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),2800);
}
async function api(url, options={}) {
  const headers={ 'Content-Type':'application/json', ...(options.headers||{}) };
  if(token) headers.Authorization=`Bearer ${token}`;
  const response=await fetch(url,{...options,headers});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.message||'Terjadi kesalahan.');
  return data;
}
function setAuthMode(mode) {
  authMode=mode;
  $('#loginTab').classList.toggle('active',mode==='login');
  $('#registerTab').classList.toggle('active',mode==='register');
  $('#nameField').hidden=mode==='login';
  $('#authTitle').textContent=mode==='login'?'Selamat datang kembali':'Buat akun AndroidCare';
  $('#authSubtitle').textContent=mode==='login'?'Masuk untuk melanjutkan ke dashboard Anda.':'Daftar untuk mulai melakukan konsultasi.';
  $('#authSubmit').innerHTML=mode==='login'?'Masuk ke dashboard <span>→</span>':'Buat akun <span>→</span>';
}
$('#loginTab').onclick=()=>setAuthMode('login');
$('#registerTab').onclick=()=>setAuthMode('register');
$('#authForm').onsubmit=async e=>{
  e.preventDefault();
  try {
    const body={email:$('#email').value,password:$('#password').value};
    if(authMode==='register'){body.name=$('#name').value; if(!body.name.trim()) throw new Error('Nama wajib diisi.');}
    const data=await api(`/api/auth/${authMode}`,{method:'POST',body:JSON.stringify(body)});
    token=data.token; currentUser=data.user; localStorage.setItem('ac_token',token); showApp();
  } catch(err){toast(err.message);}
};
$('#logoutBtn').onclick=()=>{localStorage.removeItem('ac_token');token=null;currentUser=null;$('#appView').hidden=true;$('#authView').hidden=false;};
$('#menuToggle').onclick=()=>$('#sidebar').classList.toggle('open');

async function boot(){
  if(!token)return;
  try{const data=await api('/api/auth/me');currentUser=data.user;showApp();}
  catch{localStorage.removeItem('ac_token');token=null;}
}
function showApp(){
  $('#authView').hidden=true;$('#appView').hidden=false;
  $('#sideName').textContent=currentUser.name;$('#topName').textContent=currentUser.name;
  $('#sideRole').textContent=currentUser.role==='admin'?'Administrator':'Pengguna';
  $('#avatar').textContent=currentUser.name.charAt(0).toUpperCase();
  buildNav(); navigate('dashboard');
}
function buildNav(){
  const items=[['dashboard','▦','Dashboard']];
  if(currentUser.role==='admin') items.push(['symptoms','✳','Data Gejala'],['diseases','◇','Data Gangguan'],['knowledge','⌘','Basis Pengetahuan'],['allhistory','▤','Riwayat Konsultasi']);
  else items.push(['consult','＋','Konsultasi'],['history','◷','Riwayat Saya']);
  $('#nav').innerHTML=items.map(([id,icon,label])=>`<button class="nav-link" data-page="${id}"><span class="nav-icon">${icon}</span>${label}</button>`).join('');
  $('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>navigate(b.dataset.page));
}
async function navigate(page){
  activePage=page;$('#sidebar').classList.remove('open');
  document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  const labels={dashboard:'Dashboard',symptoms:'Data Gejala',diseases:'Data Gangguan',knowledge:'Basis Pengetahuan',allhistory:'Riwayat Konsultasi',consult:'Konsultasi',history:'Riwayat Saya'};
  $('#pageTitle').textContent=labels[page]||'Dashboard';$('#crumb').textContent=(labels[page]||'Dashboard').toUpperCase();
  try{
    if(page==='dashboard') await renderDashboard();
    if(page==='consult') await renderConsult();
    if(page==='history') await renderHistory(false);
    if(page==='allhistory') await renderHistory(true);
    if(['symptoms','diseases','knowledge'].includes(page)){catalogue=await api('/api/admin/catalogue');renderAdminData(page);}
  }catch(e){$('#content').innerHTML=`<div class="panel empty">${escapeHtml(e.message)}</div>`;}
}
function escapeHtml(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function stat(icon,label,value){return `<div class="stat-card"><div class="stat-icon">${icon}</div><div><small>${label}</small><strong>${value}</strong></div></div>`;}
async function renderDashboard(){
  if(currentUser.role==='admin'){
    const s=await api('/api/admin/summary');
    $('#content').innerHTML=`<div class="welcome"><div><h1>Halo, ${escapeHtml(currentUser.name)} 👋</h1><p>Kelola pengetahuan sistem dan pantau aktivitas diagnosis AndroidCare dari satu tempat.</p></div><div class="welcome-icon">⌘</div></div>
      <div class="stats">${stat('♙','Pengguna',s.users)}${stat('✳','Total gejala',s.symptoms)}${stat('◇','Jenis gangguan',s.diseases)}${stat('▤','Konsultasi',s.consultations)}</div>
      <div class="grid-two"><div class="panel"><h3>Kelola basis pengetahuan</h3><p class="sub">Pastikan data dan bobot pakar selalu diperbarui.</p>${[['symptoms','Data gejala','Atur daftar gejala yang dialami pengguna.'],['diseases','Data gangguan','Kelola diagnosis dan rekomendasi solusi.'],['knowledge','Aturan CF','Hubungkan gejala dengan gangguan dan bobot MB/MD.']].map(x=>`<div class="quick-action"><div><strong>${x[1]}</strong><div class="muted">${x[2]}</div></div><button onclick="navigate('${x[0]}')">Kelola →</button></div>`).join('')}</div><div class="panel"><h3>Alur sistem</h3><p class="sub">Tahapan proses diagnosis</p><div class="quick-action">01 · Pengguna memilih gejala</div><div class="quick-action">02 · Sistem menghitung CF pakar × CF pengguna</div><div class="quick-action">03 · CF digabung untuk setiap gangguan</div><div class="quick-action">04 · Hasil tertinggi ditampilkan</div></div></div>`;
  }else{
    const history=await api('/api/consultations');
    $('#content').innerHTML=`<div class="welcome"><div><h1>Halo, ${escapeHtml(currentUser.name)} 👋</h1><p>Ceritakan gejala yang dialami smartphone Android Anda.<br>AndroidCare akan membantu menganalisis kemungkinan gangguan software.</p><button class="btn" style="background:white;color:#245bc1;margin-top:17px" onclick="navigate('consult')">Mulai konsultasi <span>→</span></button></div><div class="welcome-icon">⌁</div></div>
      <div class="stats">${stat('＋','Konsultasi dilakukan',history.length)}${stat('✓','Akun','Aktif')}</div>
      <div class="panel"><div class="section-head" style="margin:0 0 12px"><div><h3>Riwayat terbaru</h3><p>Hasil konsultasi Anda sebelumnya.</p></div><button class="btn secondary" onclick="navigate('history')">Lihat semua</button></div>${history.length?history.slice(0,5).map(h=>historyRow(h)).join(''):'<div class="empty">Belum ada konsultasi. Mulai konsultasi pertama Anda.</div>'}</div>`;
  }
}
async function renderConsult(){
  const symptoms=await api('/api/symptoms');
  $('#content').innerHTML=`<div class="section-head" style="margin-top:0"><div><h3>Konsultasi gangguan Android</h3><p>Pilih gejala yang benar-benar dialami, lalu tentukan tingkat keyakinan Anda.</p></div></div>
    <div class="panel"><h3>Petunjuk pengisian</h3><p class="sub">Pilih tingkat keyakinan untuk setiap gejala. Jawaban "Tidak" dapat dibiarkan pada pilihan Tidak yakin (0).</p><div class="symptom-list">${symptoms.map(s=>`<label class="symptom-item"><input type="checkbox" class="symptom-check" data-id="${s.id}"><div style="flex:1"><strong>${escapeHtml(s.code)} · ${escapeHtml(s.name)}</strong><small>${escapeHtml(s.description||'')}</small><select class="confidence" data-id="${s.id}" disabled><option value="0">Tidak yakin / tidak dialami (0)</option><option value=".2">Sedikit yakin (0,2)</option><option value=".4">Cukup yakin (0,4)</option><option value=".6">Yakin (0,6)</option><option value=".8">Sangat yakin (0,8)</option><option value="1">Sangat yakin sekali (1)</option></select></div></label>`).join('')}</div><div class="form-actions"><button class="btn primary" id="submitConsult">Proses diagnosis →</button></div></div><div id="resultArea"></div>`;
  document.querySelectorAll('.symptom-check').forEach(c=>c.onchange=()=>{const sel=document.querySelector(`.confidence[data-id="${c.dataset.id}"]`);sel.disabled=!c.checked;if(!c.checked)sel.value='0';});
  $('#submitConsult').onclick=submitConsult;
}
async function submitConsult(){
  const answers=[...document.querySelectorAll('.symptom-check:checked')].map(c=>({symptom_id:Number(c.dataset.id),user_cf:Number(document.querySelector(`.confidence[data-id="${c.dataset.id}"]`).value)})).filter(a=>a.user_cf>0);
  if(!answers.length){toast('Pilih minimal satu gejala dan tingkat keyakinannya.');return;}
  try{lastResult=await api('/api/consultations',{method:'POST',body:JSON.stringify({answers})});showResult(lastResult,'#resultArea');toast('Diagnosis berhasil diproses.');}
  catch(e){toast(e.message);}
}
function showResult(data,target){
  const best=data.best;
  const title=best&&best.confidence>0?best.name:'Belum dapat ditentukan';
  const percent=best?best.percent:0;
  const answers=data.answers||[];
  const details=data.calculationDetails||[];
  const detailForBest=best?details.find(x=>x.disease_id===best.id):null;
  const fmt=n=>Number(n||0).toFixed(4);
  $(target).innerHTML=`<div class="section-head"><div><h3>Hasil diagnosis</h3><p>Hasil analisis konsultasi #${data.consultation_id||data.id||'-'} · ${data.created_at?new Date(data.created_at).toLocaleString('id-ID'):'Baru saja'}</p></div><button class="btn secondary" onclick="window.print()">Cetak hasil</button></div>
    <div class="result-hero"><div><span class="eyebrow">HASIL ANALISIS TERATAS</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(best&&best.confidence>0?best.description:'Belum ditemukan kecocokan yang cukup dari basis pengetahuan.')}</p></div><div class="score"><div><strong>${percent.toFixed(2)}%</strong><small>KEYAKINAN CF</small></div></div></div>
    ${best&&best.confidence>0?`<div class="panel"><h3>Rekomendasi solusi</h3><p class="sub" style="line-height:1.8">${escapeHtml(best.solution||'Belum ada solusi yang dicatat.')}</p></div>`:''}
    <div class="panel"><h3>Gejala yang Anda pilih</h3><p class="sub">Daftar gejala dan tingkat keyakinan yang diberikan saat konsultasi.</p>${answers.length?`<div class="table-wrap"><table><thead><tr><th>KODE</th><th>GEJALA</th><th>KEYAKINAN PENGGUNA</th></tr></thead><tbody>${answers.map(x=>`<tr><td>${escapeHtml(x.code)}</td><td><strong>${escapeHtml(x.name)}</strong></td><td>${(Number(x.user_cf)*100).toFixed(0)}%</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Rincian jawaban tidak tersedia pada data konsultasi lama.</div>'}</div>
    <div class="panel"><h3>Perbandingan hasil setiap gangguan</h3><p class="sub">Urutan berdasarkan nilai CF gabungan tertinggi.</p>${(data.rankings||[]).map(r=>`<div class="bar-row"><div class="bar-meta"><strong>${escapeHtml(r.code)} · ${escapeHtml(r.name)}</strong><span>${Number(r.percent).toFixed(2)}%</span></div><div class="bar"><span style="width:${Math.min(100,Number(r.percent))}%"></span></div></div>`).join('')}</div>
    ${detailForBest?`<div class="panel"><h3>Detail perhitungan Certainty Factor</h3><p class="sub">Rincian kontribusi gejala terhadap gangguan dengan nilai tertinggi.</p><div class="table-wrap"><table><thead><tr><th>GEJALA</th><th>MB</th><th>MD</th><th>CF PAKAR</th><th>CF USER</th><th>CF GEJALA</th></tr></thead><tbody>${detailForBest.components.map(x=>`<tr><td>${escapeHtml(x.symptom_code)} · ${escapeHtml(x.symptom_name)}</td><td>${fmt(x.mb)}</td><td>${fmt(x.md)}</td><td>${fmt(x.cf_expert)}</td><td>${fmt(x.cf_user)}</td><td>${fmt(x.cf_evidence)}</td></tr>`).join('')}</tbody></table></div><p class="sub" style="margin-top:12px">CF akhir diperoleh dengan menggabungkan nilai CF gejala secara berurutan menggunakan rumus kombinasi CF.</p></div>`:''}
    <div class="panel"><h3>Metode perhitungan</h3><p class="sub" style="line-height:1.8">CF pakar = MB − MD<br>CF gejala = CF pakar × CF pengguna<br>CF kombinasi = CF₁ + CF₂ × (1 − CF₁)<br><br>Hasil merupakan diagnosis awal berdasarkan basis pengetahuan yang tersedia, bukan pengganti pemeriksaan teknisi.</p></div>`;
}
function historyRow(h){
  const snap=h.result_snapshot||{};const best=snap.best||{};
  const date=new Date(h.created_at).toLocaleString('id-ID');
  return `<div class="quick-action"><div><strong>${escapeHtml(best.name||'Belum teridentifikasi')}</strong><div class="muted">${date} · ${(Number(h.confidence)*100).toFixed(2)}% keyakinan</div></div><button onclick="viewHistory(${h.id})">Detail →</button></div>`;
}
async function renderHistory(admin){
  const rows=admin?await api('/api/admin/consultations'):await api('/api/consultations');
  $('#content').innerHTML=`<div class="section-head" style="margin-top:0"><div><h3>${admin?'Seluruh riwayat konsultasi':'Riwayat konsultasi saya'}</h3><p>${admin?'Pantau aktivitas diagnosis pengguna.':'Daftar hasil diagnosis yang pernah Anda lakukan.'}</p></div></div><div class="panel"><div class="table-wrap"><table><thead><tr><th>WAKTU</th>${admin?'<th>PENGGUNA</th>':''}<th>HASIL DIAGNOSIS</th><th>KEYAKINAN</th><th>AKSI</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${new Date(r.created_at).toLocaleString('id-ID')}</td>${admin?`<td><strong>${escapeHtml(r.user_name)}</strong><br>${escapeHtml(r.email)}</td>`:''}<td>${escapeHtml(admin?r.disease_name||'Belum teridentifikasi':(r.result_snapshot.best||{}).name||'Belum teridentifikasi')}</td><td><span class="pill blue">${(Number(r.confidence)*100).toFixed(2)}%</span></td><td><button class="small-btn secondary" onclick="viewHistory(${r.id})">Detail</button></td></tr>`).join('')||''}</tbody></table></div>${rows.length?'':'<div class="empty">Belum ada riwayat konsultasi.</div>'}</div><div id="historyDetail"></div>`;
}
async function viewHistory(id){
  try{const d=await api(`/api/consultations/${id}`);showResult(d,'#historyDetail');$('#historyDetail').scrollIntoView({behavior:'smooth'});}
  catch(e){toast(e.message);}
}
function renderAdminData(page){
  const c=catalogue;
  if(page==='symptoms'){
    $('#content').innerHTML=`<div class="section-head" style="margin-top:0"><div><h3>Data gejala</h3><p>Kelola gejala yang dapat dipilih pengguna saat konsultasi.</p></div><button class="btn primary" onclick="openSymptomForm()">＋ Tambah gejala</button></div><div class="panel"><div class="table-wrap"><table><thead><tr><th>KODE</th><th>NAMA GEJALA</th><th>DESKRIPSI</th><th>AKSI</th></tr></thead><tbody>${c.symptoms.map(s=>`<tr><td><span class="pill blue">${s.code}</span></td><td><strong>${escapeHtml(s.name)}</strong></td><td>${escapeHtml(s.description||'-')}</td><td><button class="small-btn secondary" onclick='openSymptomForm(${JSON.stringify(s)})'>Edit</button> <button class="small-btn danger" onclick="deleteItem('symptoms',${s.id})">Hapus</button></td></tr>`).join('')}</tbody></table></div></div><div id="editor"></div>`;
  }
  if(page==='diseases'){
    $('#content').innerHTML=`<div class="section-head" style="margin-top:0"><div><h3>Data gangguan</h3><p>Kelola diagnosis dan rekomendasi solusi perbaikan.</p></div><button class="btn primary" onclick="openDiseaseForm()">＋ Tambah gangguan</button></div><div class="panel"><div class="table-wrap"><table><thead><tr><th>KODE</th><th>NAMA GANGGUAN</th><th>DESKRIPSI</th><th>AKSI</th></tr></thead><tbody>${c.diseases.map(d=>`<tr><td><span class="pill blue">${d.code}</span></td><td><strong>${escapeHtml(d.name)}</strong></td><td>${escapeHtml(d.description||'-')}</td><td><button class="small-btn secondary" onclick='openDiseaseForm(${JSON.stringify(d)})'>Edit</button> <button class="small-btn danger" onclick="deleteItem('diseases',${d.id})">Hapus</button></td></tr>`).join('')}</tbody></table></div></div><div id="editor"></div>`;
  }
  if(page==='knowledge'){
    $('#content').innerHTML=`<div class="section-head" style="margin-top:0"><div><h3>Basis pengetahuan</h3><p>Atur hubungan gejala dan gangguan berdasarkan nilai MB dan MD dari pakar.</p></div><button class="btn primary" onclick="openKnowledgeForm()">＋ Tambah aturan</button></div><div class="panel"><div class="table-wrap"><table><thead><tr><th>GANGGUAN</th><th>GEJALA</th><th>MB</th><th>MD</th><th>CF PAKAR</th><th>AKSI</th></tr></thead><tbody>${c.knowledge.map(k=>`<tr><td><strong>${escapeHtml(k.disease_code)} · ${escapeHtml(k.disease_name)}</strong></td><td>${escapeHtml(k.symptom_code)} · ${escapeHtml(k.symptom_name)}</td><td>${Number(k.mb).toFixed(2)}</td><td>${Number(k.md).toFixed(2)}</td><td><span class="pill">${(Number(k.mb)-Number(k.md)).toFixed(2)}</span></td><td><button class="small-btn secondary" onclick='openKnowledgeForm(${JSON.stringify(k)})'>Edit</button> <button class="small-btn danger" onclick="deleteItem('knowledge',${k.id})">Hapus</button></td></tr>`).join('')}</tbody></table></div></div><div id="editor"></div>`;
  }
}
function editorForm(title,fields,values={},id=null){
  $('#editor').innerHTML=`<div class="panel"><h3>${title}</h3><form id="editorForm"><div class="form-grid">${fields.map(f=>`<div class="field ${f.wide?'wide':''}"><label>${f.label}</label>${f.options?`<select name="${f.name}" required>${f.options.map(o=>`<option value="${o.value}" ${String(values[f.name])===String(o.value)?'selected':''}>${escapeHtml(o.label)}</option>`).join('')}</select>`:f.area?`<textarea name="${f.name}" rows="3">${escapeHtml(values[f.name]||'')}</textarea>`:`<input name="${f.name}" ${f.type==='number'?'type="number" min="0" max="1" step="0.01"':''} value="${escapeHtml(values[f.name]??'')}" ${f.required===false?'':'required'}>`}</div>`).join('')}</div><div class="form-actions"><button type="button" class="btn secondary" onclick="$('#editor').innerHTML=''">Batal</button><button class="btn primary">Simpan</button></div></form></div>`;
  $('#editorForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target).entries());for(const k of ['mb','md','disease_id','symptom_id'])if(body[k]!==undefined)body[k]=Number(body[k]);try{await api(`/api/admin/${activePage}${id?'/'+id:''}`,{method:id?'PUT':'POST',body:JSON.stringify(body)});toast('Data berhasil disimpan.');navigate(activePage);}catch(err){toast(err.message);}};
}
function openSymptomForm(v={}){editorForm(v.id?'Edit gejala':'Tambah gejala',[{name:'code',label:'Kode gejala'},{name:'name',label:'Nama gejala'},{name:'description',label:'Deskripsi',area:true,wide:true}],v,v.id);}
function openDiseaseForm(v={}){editorForm(v.id?'Edit gangguan':'Tambah gangguan',[{name:'code',label:'Kode gangguan'},{name:'name',label:'Nama gangguan'},{name:'description',label:'Deskripsi',area:true,wide:true},{name:'solution',label:'Solusi perbaikan',area:true,wide:true}],v,v.id);}
function openKnowledgeForm(v={}){
  const diseaseOpts=catalogue.diseases.map(d=>({value:d.id,label:`${d.code} · ${d.name}`}));
  const symptomOpts=catalogue.symptoms.map(s=>({value:s.id,label:`${s.code} · ${s.name}`}));
  editorForm(v.id?'Edit aturan':'Tambah aturan',[{name:'disease_id',label:'Gangguan',options:diseaseOpts},{name:'symptom_id',label:'Gejala',options:symptomOpts},{name:'mb',label:'Measure of Belief (MB)',type:'number'},{name:'md',label:'Measure of Disbelief (MD)',type:'number'}],v,v.id);
}
async function deleteItem(type,id){if(!confirm('Yakin ingin menghapus data ini?'))return;try{await api(`/api/admin/${type}/${id}`,{method:'DELETE'});toast('Data dihapus.');navigate(activePage);}catch(e){toast(e.message);}}
boot();
