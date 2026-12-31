const OLD_KEY='petba_demo_movements_v1';let mode='sales';let data=[];
const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(n);
const localDate=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
$('date').value=localDate();

async function load(){
 const {data:rows,error}=await PETBA.db.from('ventas').select('*').order('date').order('created_at');
 if(error){alert('No se pudieron cargar los datos: '+error.message);return}
 data=rows.map(r=>({...r,amount:Number(r.amount)}));
 render();
}
function render(){
 const sales=data.reduce((s,x)=>s+x.amount,0),paid=data.filter(x=>x.status==='Pagado').reduce((s,x)=>s+x.amount,0);
 $('salesTotal').textContent=money(sales);$('paidTotal').textContent=money(paid);$('pendingTotal').textContent=money(sales-paid);
 const shown=data.filter(x=>mode==='history'||(mode==='sales'?x.type==='Venta':x.type==='Pago')).slice().reverse();
 $('rows').innerHTML=shown.map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${escapeHtml(x.description)}<div class="small">${escapeHtml(x.method)} · ${escapeHtml(x.type)}</div></td><td>${money(x.amount)}</td><td>${escapeHtml(x.status)}</td><td><button class="danger" style="margin:0;padding:7px 9px" data-delete="${escapeHtml(x.id)}" aria-label="Eliminar">×</button></td></tr>`).join('');
 $('empty').style.display=shown.length?'none':'block';
 $('listTitle').textContent=mode==='sales'?'Últimas ventas':mode==='payments'?'Últimos pagos':'Todos los movimientos';
 $('formTitle').textContent=mode==='payments'?'Registrar un pago':'Registrar una venta';
}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));b.classList.add('active');mode=b.dataset.tab;$('status').value=mode==='payments'?'Pagado':'Pendiente';render()}));

$('entryForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const btn=e.submitter;btn.disabled=true;
 const {error}=await PETBA.db.from('ventas').insert({
  type:mode==='payments'?'Pago':'Venta',
  description:$('description').value.trim(),
  amount:Number($('amount').value),
  date:$('date').value,
  status:mode==='payments'?'Pagado':$('status').value,
  method:$('method').value
 });
 btn.disabled=false;
 if(error){alert('No se pudo guardar: '+error.message);return}
 $('entryForm').reset();$('date').value=localDate();
 await load();
});

$('rows').addEventListener('click',async e=>{
 const id=e.target.dataset.delete;if(!id)return;
 if(!confirm('¿Eliminar este movimiento?'))return;
 const {error}=await PETBA.db.from('ventas').delete().eq('id',id);
 if(error){alert('No se pudo eliminar: '+error.message);return}
 await load();
});

$('export').addEventListener('click',()=>{const rows=[['Fecha','Tipo','Descripción','Importe ARS','Estado','Medio'],...data.map(x=>[x.date,x.type,x.description,x.amount,x.status,x.method])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='petba-movimientos.csv';a.click();URL.revokeObjectURL(a.href)});

// Datos de la versión anterior (guardados solo en este navegador)
function oldData(){try{const d=JSON.parse(localStorage.getItem(OLD_KEY)||'[]');return Array.isArray(d)?d:[]}catch{return[]}}
if(oldData().length&&!localStorage.getItem(OLD_KEY+'_imported'))$('localImport').classList.remove('hidden');
$('importBtn').addEventListener('click',async()=>{
 const rows=oldData().map(x=>({type:x.type==='Pago'?'Pago':'Venta',description:String(x.description||'Sin detalle').slice(0,80),amount:Number(x.amount),date:x.date,status:x.status==='Pagado'?'Pagado':'Pendiente',method:x.method||'Otro'})).filter(x=>x.amount>0&&x.date);
 if(!rows.length)return;
 const {error}=await PETBA.db.from('ventas').insert(rows);
 if(error){alert('No se pudo importar: '+error.message);return}
 localStorage.setItem(OLD_KEY+'_imported','1');$('localImport').classList.add('hidden');
 alert('Se importaron '+rows.length+' movimientos.');await load();
});

PETBA.start(()=>{load();PETBA.subscribe(['ventas'],load)});
