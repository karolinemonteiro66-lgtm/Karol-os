// Extensões funcionais da central. Usa a coleção workspace já sincronizada.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const records=type=>(data.workspace||[]).filter(r=>r.type===type&&!r.archived);
const uuid=()=>crypto.randomUUID();
function store(record){data.workspace.push({...record,updated:new Date().toISOString(),persisted:true});save();}
function remove(id){if(!confirm('Excluir este registro?'))return;data.workspace=data.workspace.filter(r=>r.id!==id);save();}
function start(){
 const work=document.querySelector('[data-page="trabalho"]');
 if(!work)return;
 const section=document.createElement('section');section.className='card wide hidden';section.dataset.page='trabalho';
 section.innerHTML='<h2>Escalas de colaboradores</h2><p class="muted">Cadastre turnos e confira conflitos antes de salvar.</p><form id="lpShiftForm" class="fitform"><label>Empresa<select id="lpShiftCompany" required></select></label><label>Colaborador<select id="lpShiftStaff" required></select></label><label>Data<input id="lpShiftDate" type="date" required></label><div class="split"><label>Entrada<input id="lpShiftStart" type="time" required></label><label>Saída<input id="lpShiftEnd" type="time" required></label></div><button>Adicionar turno</button></form><div id="lpShiftList"></div>';
 work.parentElement.insertBefore(section,work.nextSibling);
 const area=document.querySelector('[data-page="areas"]');
 if(area){
  const photos=document.createElement('section');photos.className='card wide hidden';photos.dataset.page='areas';
  photos.innerHTML='<h2>Imagens de referência das minhas áreas</h2><p class="muted">Fotos compactadas e salvas junto aos dados do planner. Evite documentos sensíveis.</p><form id="lpAreaPhotoForm" class="fitform"><label>Área<select id="lpAreaPhotoArea"></select></label><label>Título<input id="lpAreaPhotoTitle" required maxlength="100"></label><label>Imagem<input id="lpAreaPhotoFile" type="file" accept="image/*" required></label><button>Guardar referência</button></form><div id="lpAreaPhotos"></div>';
  area.parentElement.insertBefore(photos,area.nextSibling);
  $('lpAreaPhotoArea').innerHTML=[...AREAS,'Matteo'].map(a=>'<option>'+safe(a)+'</option>').join('');
  $('lpAreaPhotoForm').onsubmit=async e=>{
   e.preventDefault();const file=$('lpAreaPhotoFile').files[0];if(!file||!file.type.startsWith('image/')||file.size>10*1024*1024)return alert('Escolha uma imagem de até 10 MB.');
   let url=URL.createObjectURL(file);
   try{
    const image=new Image();image.src=url;await image.decode();
    const canvas=document.createElement('canvas');const ratio=Math.min(1,320/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    let encoded=canvas.toDataURL('image/jpeg',0.55);
    if(encoded.length>40000)return alert('Imagem muito grande após compactação. Escolha outra imagem.');
    store({id:uuid(),type:'areaPhoto',name:$('lpAreaPhotoTitle').value.trim(),area:$('lpAreaPhotoArea').value,thumbnail:encoded});
    e.target.reset();
   }catch{alert('Não foi possível ler a imagem.');}finally{URL.revokeObjectURL(url);}
  };
  $('lpAreaPhotos').onclick=e=>{const id=e.target.closest('[data-remove-photo]')?.dataset.removePhoto;if(id)remove(id);};
 }
 $('lpShiftForm').onsubmit=e=>{
  e.preventDefault();const row={id:uuid(),type:'shift',name:'Turno',companyId:$('lpShiftCompany').value,staffId:$('lpShiftStaff').value,date:$('lpShiftDate').value,start:$('lpShiftStart').value,end:$('lpShiftEnd').value};
  const validation=LifePlannerSchedules.validateSchedule([...records('shift'),row],records('staff'));
  if(!validation.valid)return alert(validation.errors.map(x=>x.message).join('\n'));
  store(row);
 };
 $('lpShiftList').onclick=e=>{const id=e.target.closest('[data-remove-shift]')?.dataset.removeShift;if(id)remove(id);};
 const oldRender=window.render;
 window.render=function(){oldRender();refresh();};
 refresh();
}
function refresh(){
 if($('lpShiftCompany')){
  const previous=$('lpShiftCompany').value;
  $('lpShiftCompany').innerHTML=records('company').map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join('');
  if(previous)$('lpShiftCompany').value=previous;
  const old=$('lpShiftStaff').value;
  $('lpShiftStaff').innerHTML=records('staff').map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join('');
  if(old)$('lpShiftStaff').value=old;
  const names=new Map(records('staff').map(r=>[r.id,r.name]));
  $('lpShiftList').innerHTML=records('shift').sort((a,b)=>a.date.localeCompare(b.date)).map(r=>'<div class="item"><div class="content"><strong>'+safe(r.date)+' · '+safe(names.get(r.staffId)||'Colaborador removido')+'</strong><span>'+safe(r.start)+'–'+safe(r.end)+'</span></div><button type="button" class="alt" data-remove-shift="'+safe(r.id)+'">Excluir</button></div>').join('')||'<p class="muted">Nenhum turno cadastrado.</p>';
 }
 if($('lpAreaPhotos'))$('lpAreaPhotos').innerHTML=records('areaPhoto').map(r=>'<div class="item"><img alt="" width="90" src="'+safe(r.thumbnail)+'"><div class="content"><strong>'+safe(r.name)+'</strong><span>'+safe(r.area)+'</span></div><button type="button" class="alt" data-remove-photo="'+safe(r.id)+'">Excluir</button></div>').join('')||'<p class="muted">Nenhuma imagem cadastrada.</p>';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
