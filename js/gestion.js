const $=id=>document.getElementById(id);
const OLD_KEY='petba_data';
const localDate=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
let today=localDate();
$('mDate').value=today;$('sDate').value=today;
let data={moves:[],salaries:[],employees:[]};

function money(n){return new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2}).format(Number(n)||0)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function currentMonth(d){return (d||'').slice(0,7)===today.slice(0,7)}

async function load(){
 const db=PETBA.db;
 const [m,s,e]=await Promise.all([
  db.from('gestion_moves').select('*').order('date').order('created_at'),
  db.from('gestion_salaries').select('*').order('date').order('created_at'),
  db.from('gestion_employees').select('*').order('created_at')
 ]);
 const err=m.error||s.error||e.error;
 if(err){alert('No se pudieron cargar los datos: '+err.message);return}
 data.moves=m.data.map(x=>({...x,desc:x.description,amount:Number(x.amount)}));
 data.salaries=s.data.map(x=>({...x,amount:Number(x.amount)}));
 data.employees=e.data;
 today=localDate();
 render();
}
async function run(p){const {error}=await p;if(error){alert('Error: '+error.message);return false}await load();return true}

function render(){
 const inc=data.moves.filter(x=>x.type==='Ingreso'&&currentMonth(x.date)).reduce((a,x)=>a+x.amount,0);
 const exp=data.moves.filter(x=>x.type==='Gasto'&&currentMonth(x.date)).reduce((a,x)=>a+x.amount,0);
 const sal=data.salaries.filter(x=>currentMonth(x.date)).reduce((a,x)=>a+x.amount,0);
 const bal=inc-exp-sal;
 $('kIngresos').textContent=money(inc);$('kGastos').textContent=money(exp);$('kSueldos').textContent=money(sal);$('kBalance').textContent=money(bal);
 $('kBalance').className=bal>=0?'green':'';$('balanceText').textContent=money(bal);$('balanceHint').textContent=bal>=0?'Resultado positivo según los datos cargados.':'Los gastos y sueldos superan los ingresos registrados.';
 const all=[...data.moves.map(x=>({...x,detail:x.desc})),...data.salaries.map(x=>({date:x.date,type:'Sueldo',detail:x.employee+' · '+x.period,amount:x.amount}))].sort((a,b)=>b.date.localeCompare(a.date));
 $('recent').innerHTML=all.slice(0,7).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.type)}</td><td>${esc(x.detail)}</td><td>${money(x.amount)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Todavía no hay movimientos.</td></tr>';
 $('moves').innerHTML=data.moves.slice().reverse().map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.type)}</td><td>${esc(x.category)} · ${esc(x.desc)}</td><td>${money(x.amount)}</td><td><button class="btn danger" onclick="delMove('${esc(x.id)}')">Borrar</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">Sin movimientos.</td></tr>';
 $('salaries').innerHTML=data.salaries.slice().reverse().map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.employee)}</td><td>${esc(x.period)}</td><td>${money(x.amount)}</td><td><button class="btn danger" onclick="delSalary('${esc(x.id)}')">Borrar</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">Sin sueldos cargados.</td></tr>';
 $('employees').innerHTML=data.employees.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.role||'-')}</td><td><button class="btn danger" onclick="delEmployee('${esc(x.id)}')">Borrar</button></td></tr>`).join('')||'<tr><td colspan="3" class="empty">Agregá el personal.</td></tr>';
 const prev=$('sEmployee').value;
 $('sEmployee').innerHTML=data.employees.map(x=>`<option>${esc(x.name)}</option>`).join('')||'<option value="">Primero agregá empleados</option>';
 if(prev&&data.employees.some(x=>x.name===prev))$('sEmployee').value=prev;
}

function delMove(id){if(confirm('¿Borrar este movimiento?'))run(PETBA.db.from('gestion_moves').delete().eq('id',id))}
function delSalary(id){if(confirm('¿Borrar este sueldo?'))run(PETBA.db.from('gestion_salaries').delete().eq('id',id))}
function delEmployee(id){if(confirm('¿Borrar este empleado?'))run(PETBA.db.from('gestion_employees').delete().eq('id',id))}

document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');['inicio','movimientos','sueldos','personal','informes'].forEach(t=>$(t).classList.toggle('hidden',t!==b.dataset.tab))});

$('moveForm').onsubmit=async e=>{e.preventDefault();const f=e.target;
 const ok=await run(PETBA.db.from('gestion_moves').insert({type:$('mType').value,date:$('mDate').value,amount:+$('mAmount').value,category:$('mCategory').value,description:$('mDesc').value.trim()}));
 if(ok){f.reset();$('mDate').value=localDate()}};
$('salaryForm').onsubmit=async e=>{e.preventDefault();const f=e.target;
 if(!data.employees.length){alert('Primero agregá un empleado.');return}
 const ok=await run(PETBA.db.from('gestion_salaries').insert({employee:$('sEmployee').value,date:$('sDate').value,amount:+$('sAmount').value,period:$('sPeriod').value.trim(),note:$('sNote').value.trim()}));
 if(ok){f.reset();$('sDate').value=localDate()}};
$('employeeForm').onsubmit=async e=>{e.preventDefault();const f=e.target;
 const ok=await run(PETBA.db.from('gestion_employees').insert({name:$('eName').value.trim(),role:$('eRole').value.trim()}));
 if(ok)f.reset()};

function download(name,content,type){const a=document.createElement('a');const u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
$('backupBtn').onclick=()=>download('petba-respaldo.json',JSON.stringify({moves:data.moves.map(x=>({type:x.type,date:x.date,amount:x.amount,category:x.category,desc:x.desc})),salaries:data.salaries.map(x=>({employee:x.employee,date:x.date,amount:x.amount,period:x.period,note:x.note})),employees:data.employees.map(x=>({name:x.name,role:x.role}))},null,2),'application/json');
$('csvBtn').onclick=()=>{const rows=[['Fecha','Tipo','Detalle','Categoría','Importe'],...data.moves.map(x=>[x.date,x.type,x.desc,x.category,x.amount]),...data.salaries.map(x=>[x.date,'Sueldo',x.employee+' - '+x.period,'Sueldos',x.amount])];download('petba-informe.csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\n'),'text/csv;charset=utf-8')};

// Carga datos (de una copia o de la versión anterior) a la base compartida
async function importData(d,replace){
 const db=PETBA.db;
 if(replace){for(const t of ['gestion_moves','gestion_salaries','gestion_employees']){const {error}=await db.from(t).delete().not('id','is',null);if(error)throw error}}
 const mv=d.moves.map(x=>({type:x.type==='Gasto'?'Gasto':'Ingreso',date:x.date,amount:+x.amount,category:x.category||'Otros',description:x.desc||x.description||'Sin detalle'})).filter(x=>x.amount>0&&x.date);
 const sl=d.salaries.map(x=>({employee:x.employee||'Sin nombre',date:x.date,amount:+x.amount,period:x.period||'-',note:x.note||''})).filter(x=>x.amount>0&&x.date);
 const em=d.employees.map(x=>({name:x.name||'Sin nombre',role:x.role||''}));
 for(const [t,rows] of [['gestion_employees',em],['gestion_moves',mv],['gestion_salaries',sl]]){if(rows.length){const {error}=await db.from(t).insert(rows);if(error)throw error}}
}
$('restoreFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 try{const d=JSON.parse(await f.text());if(!Array.isArray(d.moves)||!Array.isArray(d.salaries)||!Array.isArray(d.employees))throw new Error('formato');
  if(confirm('Esto reemplazará los datos compartidos de todos los usuarios. ¿Continuar?')){await importData(d,true);await load();alert('Copia restaurada.')}
 }catch(err){alert('No se pudo restaurar: '+(err.message==='formato'?'el archivo no es una copia válida de PETBA.':err.message))}
 e.target.value=''};

function oldData(){try{const d=JSON.parse(localStorage.getItem(OLD_KEY)||'null');return d&&Array.isArray(d.moves)&&Array.isArray(d.salaries)&&Array.isArray(d.employees)?d:null}catch{return null}}
(()=>{const d=oldData();if(d&&(d.moves.length||d.salaries.length||d.employees.length)&&!localStorage.getItem(OLD_KEY+'_imported'))$('localImport').classList.remove('hidden')})();
$('importBtn').onclick=async()=>{const d=oldData();if(!d)return;
 try{await importData(d,false);localStorage.setItem(OLD_KEY+'_imported','1');$('localImport').classList.add('hidden');await load();alert('Datos importados.')}
 catch(err){alert('No se pudo importar: '+err.message)}};

PETBA.start(()=>{load();PETBA.subscribe(['gestion_moves','gestion_salaries','gestion_employees'],load)});
