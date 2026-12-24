// Extensões funcionais da central. Usa a coleção workspace já sincronizada.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const records=type=>(data.workspace||[]).filter(r=>r.type===type&&!r.archived);
const companies=()=>typeof companyDirectory==='function'?companyDirectory().filter(r=>!r.archived&&r.name!=="KAROL’s LIFE"&&r.name!=="KAROL's LIFE"):records('company').filter(r=>r.name!=="KAROL’s LIFE"&&r.name!=="KAROL's LIFE");
const staffFor=company=>records('staff').filter(r=>r.companyKey===company||r.companyId===company);
const uuid=()=>crypto.randomUUID();
let updateCalendar=()=>{};
function store(record){data.workspace.push({...record,updated:new Date().toISOString(),persisted:true});save();window.lpRefreshVision?.();}
function remove(id){if(!confirm('Excluir este registro?'))return;data.workspace=data.workspace.filter(r=>r.id!==id);save();window.lpRefreshVision?.();}
function start(){
 const work=document.querySelector('[data-page="trabalho"]');
 if(!work)return;
 const section=document.createElement('section');section.className='card wide hidden';section.dataset.page='trabalho';
 section.innerHTML='<h2>Escalas de colaboradores</h2><p class="muted">Cadastre turnos e confira conflitos antes de salvar.</p><form id="lpShiftForm" class="fitform"><label>Empresa<select id="lpShiftCompany" required></select></label><label>Colaborador<select id="lpShiftStaff" required></select></label><label>Data<input id="lpShiftDate" type="date" required></label><div class="split"><label>Entrada<input id="lpShiftStart" type="time" required></label><label>Saída<input id="lpShiftEnd" type="time" required></label></div><button>Adicionar turno</button></form><div id="lpShiftList"></div>';
 work.parentElement.insertBefore(section,work.nextSibling);

 const calendar=document.createElement('section');
 calendar.className='lp-calendar-panel';
 calendar.innerHTML='<div class="lp-calendar-head"><h3>Calendário mensal de escalas</h3><div><button type="button" class="alt" id="lpMonthPrev" aria-label="Mês anterior">‹</button> <strong id="lpMonthTitle"></strong> <button type="button" class="alt" id="lpMonthNext" aria-label="Próximo mês">›</button></div></div><p class="muted">Escolha uma empresa e veja os turnos por dia. Clique em um dia para preencher a data do novo turno.</p><div id="lpShiftCalendar" class="lp-shift-calendar" role="grid" aria-label="Escala mensal"></div><div class="lp-calendar-tools"><h3>Folgas e indisponibilidades</h3><form id="lpLeaveForm" class="fitform"><label>Colaborador<select id="lpLeaveStaff" required></select></label><label>Data<input type="date" id="lpLeaveDate" required></label><label>Motivo<select id="lpLeaveReason"><option>Folga</option><option>Indisponível</option><option>Férias</option></select></label><button>Registrar folga</button></form><div id="lpLeaveList"></div><h3>Sugestão de escala</h3><p class="muted">Prévia de distribuição de turnos; nada é salvo sem sua confirmação. Confira descansos e regras trabalhistas antes de aprovar.</p><label>Horário de entrada<input id="lpSuggestStart" type="time" value="09:00"></label><label>Horário de saída<input id="lpSuggestEnd" type="time" value="17:00"></label><button type="button" class="alt" id="lpSuggestPreview">Sugerir dias sem cobertura</button><div id="lpSuggestResult"></div></div>';
 section.append(calendar);
 let calendarMonth=new Date();calendarMonth.setDate(1);
 const monthKey=()=>calendarMonth.getFullYear()+'-'+String(calendarMonth.getMonth()+1).padStart(2,'0');
 const daysInMonth=()=>new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0).getDate();
 const selectedCompany=()=> $('lpShiftCompany').value;
 const leaves=()=>records('shiftLeave');
 function renderCalendar(){
  if(!$('lpShiftCalendar'))return;
  const key=monthKey(),shifts=records('shift').filter(r=>r.companyId===selectedCompany()&&r.date?.startsWith(key));
  const people=new Map(records('staff').map(s=>[s.id,s.name]));
  const first=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1).getDay();
  const names=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  $('lpMonthTitle').textContent=calendarMonth.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  let html=names.map(n=>'<div class="lp-day-label" role="columnheader">'+n+'</div>').join('');
  for(let i=0;i<first;i++)html+='<div class="lp-calendar-blank"></div>';
  for(let d=1;d<=daysInMonth();d++){
   const date=key+'-'+String(d).padStart(2,'0');
   const dayShifts=shifts.filter(s=>s.date===date);
   const dayLeaves=leaves().filter(s=>s.date===date&&(s.companyId===selectedCompany()||staffFor(selectedCompany()).some(p=>p.id===s.staffId)));
   html+='<button type="button" class="lp-calendar-day" data-calendar-date="'+date+'" aria-label="'+date+'; '+dayShifts.length+' turnos"><strong>'+d+'</strong>'+dayShifts.map(s=>'<span class="lp-calendar-shift">'+safe(people.get(s.staffId)||'Colaborador')+'<small>'+safe(s.start)+'–'+safe(s.end)+'</small></span>').join('')+dayLeaves.map(s=>'<span class="lp-calendar-leave">☾ '+safe(people.get(s.staffId)||'Colaborador')+'</span>').join('')+'</button>';
  }
  $('lpShiftCalendar').innerHTML=html;
  $('lpLeaveList').innerHTML=leaves().filter(r=>r.date?.startsWith(key)&&(r.companyId===selectedCompany()||staffFor(selectedCompany()).some(p=>p.id===r.staffId))).sort((a,b)=>a.date.localeCompare(b.date)).map(r=>'<div class="item"><div class="content"><strong>'+safe(r.date)+' · '+safe(people.get(r.staffId)||'Colaborador')+'</strong><span>'+safe(r.reason)+'</span></div><button type="button" class="alt" data-remove-leave="'+safe(r.id)+'">Excluir</button></div>').join('')||'<p class="muted">Nenhuma folga registrada neste mês.</p>';
 }
 updateCalendar=renderCalendar;
 $('lpMonthPrev').onclick=()=>{calendarMonth.setMonth(calendarMonth.getMonth()-1);renderCalendar();};
 $('lpMonthNext').onclick=()=>{calendarMonth.setMonth(calendarMonth.getMonth()+1);renderCalendar();};
 $('lpShiftCompany').addEventListener('change',()=>{refresh();renderCalendar();});
 $('lpShiftCalendar').onclick=e=>{const date=e.target.closest('[data-calendar-date]')?.dataset.calendarDate;if(date){$('lpShiftDate').value=date;$('lpShiftDate').focus();}};
 $('lpLeaveForm').onsubmit=e=>{
  e.preventDefault();const staffId=$('lpLeaveStaff').value,date=$('lpLeaveDate').value,reason=$('lpLeaveReason').value;
  if(!staffId||!date)return;
  if(leaves().some(r=>r.staffId===staffId&&r.date===date))return alert('Já existe folga ou indisponibilidade nessa data.');
  if(records('shift').some(r=>r.staffId===staffId&&r.date===date))return alert('Há um turno cadastrado nessa data. Remova o turno antes de registrar a folga.');
  store({id:uuid(),type:'shiftLeave',name:reason,companyId:selectedCompany(),staffId,date,reason});renderCalendar();
 };
 $('lpLeaveList').onclick=e=>{const id=e.target.closest('[data-remove-leave]')?.dataset.removeLeave;if(id)remove(id);};
 $('lpSuggestPreview').onclick=()=>{
  const staff=staffFor(selectedCompany()),start=$('lpSuggestStart').value,end=$('lpSuggestEnd').value,companyId=selectedCompany();
  if(!companyId||!staff.length||!start||!end)return alert('Cadastre uma empresa, colaboradores e horários.');
  const existing=records('shift'),proposal=[],counts=new Map(staff.map(s=>[s.id,existing.filter(x=>x.staffId===s.id&&x.date?.startsWith(monthKey())).length]));
  for(let day=1;day<=daysInMonth();day++){
   const date=monthKey()+'-'+String(day).padStart(2,'0');
   if(existing.some(s=>s.companyId===companyId&&s.date===date))continue;
   const candidates=staff.filter(s=>!s.unavailableDates?.includes(date)&&!leaves().some(l=>l.staffId===s.id&&l.date===date)&&
     LifePlannerSchedules.validateSchedule([...existing,...proposal,{id:'preview',type:'shift',companyId,staffId:s.id,date,start,end}],staff).valid);
   candidates.sort((a,b)=>(counts.get(a.id)||0)-(counts.get(b.id)||0));
   if(!candidates.length)continue;
   const person=candidates[0];proposal.push({id:uuid(),type:'shift',name:'Turno',companyId,staffId:person.id,date,start,end});counts.set(person.id,(counts.get(person.id)||0)+1);
  }
  $('lpSuggestResult').replaceChildren();
  const info=document.createElement('p');info.textContent=proposal.length+' dias com sugestão para '+monthKey()+'. Distribuição preliminar, não considera todas as regras de descanso e jornada.';$('lpSuggestResult').append(info);
  if(!proposal.length)return;
  const preview=document.createElement('div');preview.textContent=proposal.map(s=>s.date+' · '+(staff.find(p=>p.id===s.staffId)?.name||'Colaborador')+' '+s.start+'–'+s.end).join(' | ');$('lpSuggestResult').append(preview);
  const confirm=document.createElement('button');confirm.type='button';confirm.textContent='Salvar estas sugestões';confirm.onclick=()=>{
   if(!window.confirm('Salvar '+proposal.length+' turnos sugeridos? Confira jornadas e folgas antes de confirmar.'))return;
   const check=LifePlannerSchedules.validateSchedule([...records('shift'),...proposal],records('staff'));
   if(!check.valid)return alert('As escalas mudaram. Revise a sugestão.');
   proposal.forEach(s=>data.workspace.push({...s,updated:new Date().toISOString(),persisted:true}));save();$('lpSuggestResult').replaceChildren();renderCalendar();
  };$('lpSuggestResult').append(confirm);
 };


 // Vision board por área: reutiliza as imagens existentes, sem migrar ou duplicar registros.
 const areaItems=$('areaItems');
 if(areaItems){
  const board=document.createElement('section');board.id='lpVisionBoard';board.className='lp-vision-board';
  areaItems.parentElement.insertBefore(board,areaItems);
  const dialog=document.createElement('dialog');dialog.id='lpVisionDialog';dialog.className='lp-vision-dialog';
  dialog.innerHTML='<form method="dialog"><button class="alt" aria-label="Fechar galeria">Fechar ×</button></form><h2>Minhas inspirações</h2><div id="lpVisionGallery"></div>';
  document.body.append(dialog);
  const currentArea=()=>typeof area!=='undefined'?area:'';
  function renderVision(){
   const chosen=currentArea();
   const aliases=[chosen]; // Saúde e Matteo são áreas independentes; nunca misturar imagens.
   const photos=records('areaPhoto').filter(r=>aliases.includes(r.area)&&r.thumbnail?.startsWith('data:image/'));
   board.hidden=!chosen;
   if(!chosen)return;
   board.innerHTML='<div class="lp-vision-heading"><div><span class="lp-vision-kicker">MEU UNIVERSO VISUAL</span><h3>Vision board · '+safe(chosen)+'</h3><p>Suas inspirações reunidas em um só lugar.</p></div><button type="button" class="alt" id="lpVisionOpen">Ver todas ('+photos.length+')</button></div>'+
    (photos.length?'<div class="lp-vision-collage">'+photos.slice(0,8).map((r,i)=>'<button type="button" data-vision-id="'+safe(r.id)+'" class="lp-vision-tile lp-vision-tile-'+i+'" aria-label="Ver '+safe(r.name)+'"><img loading="lazy" alt="'+safe(r.name)+'" src="'+safe(r.thumbnail)+'"></button>').join('')+'</div>':'<div class="lp-vision-empty">Adicione imagens de referência mais abaixo para montar seu painel de inspirações.</div>');
   const showGallery=id=>{
    $('lpVisionGallery').innerHTML=photos.map(r=>'<article class="lp-vision-photo" id="vision-'+safe(r.id)+'"><img alt="'+safe(r.name)+'" src="'+safe(r.thumbnail)+'"><strong>'+safe(r.name)+'</strong></article>').join('')||'<p>Sem imagens nesta área.</p>';
    dialog.showModal();
    if(id){const node=document.getElementById('vision-'+id);node?.scrollIntoView({block:'nearest'});}
   };
   $('lpVisionOpen').onclick=()=>showGallery('');
   board.querySelectorAll('[data-vision-id]').forEach(btn=>btn.onclick=()=>showGallery(btn.dataset.visionId));
  }
  const oldVisionRender=window.render;
  window.render=function(){oldVisionRender();renderVision();};
  window.lpRefreshVision=renderVision;
  renderVision();
 }

 const areaSection=document.querySelector('[data-page="areas"]');
 if(areaSection){
  const photos=document.createElement('section');photos.className='card wide hidden';photos.dataset.page='areas';
  photos.innerHTML='<div class="lp-area-photo-heading"><div><h2>Referências da minha área</h2><p class="muted">Cada área mostra somente suas próprias referências.</p></div><button type="button" class="alt" id="lpAreaPhotoManage" aria-expanded="false">Gerenciar referências</button></div><div id="lpAreaPhotos" hidden></div><div id="lpAreaPhotoEditor" hidden><form id="lpAreaPhotoForm" class="fitform"><input id="lpAreaPhotoEditId" type="hidden"><label>Título<input id="lpAreaPhotoTitle" required maxlength="100"></label><label>Imagem<input id="lpAreaPhotoFile" type="file" accept="image/*"></label><button id="lpAreaPhotoSubmit">Guardar referência</button><button type="button" class="alt" id="lpAreaPhotoCancel">Cancelar</button></form></div>';
  areaSection.parentElement.insertBefore(photos,areaSection.nextSibling);
  const photoEditor=$('lpAreaPhotoEditor'),photoManager=$('lpAreaPhotoManage');
  function closePhotoEditor(){photoEditor.hidden=true;$('lpAreaPhotos').hidden=true;$('lpAreaPhotoForm').reset();$('lpAreaPhotoEditId').value='';photoManager.setAttribute('aria-expanded','false');photoManager.textContent='Gerenciar referências';}
  photoManager.onclick=()=>{const open=photoEditor.hidden;photoEditor.hidden=!open;$('lpAreaPhotos').hidden=!open;photoManager.setAttribute('aria-expanded',String(open));photoManager.textContent=open?'Ocultar edição':'Gerenciar referências';if(open){$('lpAreaPhotoEditId').value='';$('lpAreaPhotoForm').reset();$('lpAreaPhotoSubmit').textContent='Adicionar referência';}};
  $('lpAreaPhotoCancel').onclick=closePhotoEditor;
  $('lpAreaPhotoForm').onsubmit=async e=>{
   e.preventDefault();const editId=$('lpAreaPhotoEditId').value;const existing=editId?records('areaPhoto').find(x=>x.id===editId):null;
   const file=$('lpAreaPhotoFile').files[0];if(!existing&&!file)return alert('Selecione uma imagem.');
   if(file&&(!file.type.startsWith('image/')||file.size>10*1024*1024))return alert('Escolha uma imagem de até 10 MB.');
   let encoded=existing?.thumbnail||'';
   if(file){const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');const ratio=Math.min(1,320/Math.max(image.width,image.height));canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);encoded=canvas.toDataURL('image/jpeg',0.55);if(encoded.length>40000)return alert('Imagem muito grande após compactação. Escolha outra imagem.');}catch{return alert('Não foi possível ler a imagem.');}finally{URL.revokeObjectURL(url);}}
   if(existing){existing.name=$('lpAreaPhotoTitle').value.trim();existing.thumbnail=encoded;existing.updated=new Date().toISOString();save();window.lpRefreshVision?.();}
   else store({id:uuid(),type:'areaPhoto',name:$('lpAreaPhotoTitle').value.trim(),area:area,thumbnail:encoded});
   closePhotoEditor();refresh();
  };
  $('lpAreaPhotos').onclick=e=>{const edit=e.target.closest('[data-edit-photo]')?.dataset.editPhoto;if(edit){const record=records('areaPhoto').find(x=>x.id===edit&&x.area===area);if(!record)return;photoEditor.hidden=false;$('lpAreaPhotos').hidden=false;photoManager.setAttribute('aria-expanded','true');photoManager.textContent='Ocultar edição';$('lpAreaPhotoEditId').value=record.id;$('lpAreaPhotoTitle').value=record.name;$('lpAreaPhotoFile').value='';$('lpAreaPhotoSubmit').textContent='Salvar alterações';photoEditor.scrollIntoView({behavior:'smooth',block:'nearest'});return;}const id=e.target.closest('[data-remove-photo]')?.dataset.removePhoto;if(id&&records('areaPhoto').some(x=>x.id===id&&x.area===area))remove(id);};
 }
 $('lpShiftForm').onsubmit=e=>{
  e.preventDefault();if(!staffFor($('lpShiftCompany').value).some(s=>s.id===$('lpShiftStaff').value))return alert('Selecione um colaborador vinculado à empresa.');const row={id:uuid(),type:'shift',name:'Turno',companyId:$('lpShiftCompany').value,staffId:$('lpShiftStaff').value,date:$('lpShiftDate').value,start:$('lpShiftStart').value,end:$('lpShiftEnd').value};
  if(leaves().some(l=>l.staffId===row.staffId&&l.date===row.date))return alert('Colaborador com folga ou indisponibilidade nessa data.');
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
  $('lpShiftCompany').innerHTML=companies().map(r=>'<option value="'+safe(r.key||r.id)+'">'+safe(r.name)+'</option>').join('');
  if(previous&&companies().some(r=>(r.key||r.id)===previous))$('lpShiftCompany').value=previous;
  const old=$('lpShiftStaff').value;
  $('lpShiftStaff').innerHTML=staffFor($('lpShiftCompany').value).map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join('');
  if(old&&staffFor($('lpShiftCompany').value).some(r=>r.id===old))$('lpShiftStaff').value=old;
  if($('lpLeaveStaff'))$('lpLeaveStaff').innerHTML=staffFor($('lpShiftCompany').value).map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join('');
  const names=new Map(records('staff').map(r=>[r.id,r.name]));
  updateCalendar();
  $('lpShiftList').innerHTML=records('shift').sort((a,b)=>a.date.localeCompare(b.date)).map(r=>'<div class="item"><div class="content"><strong>'+safe(r.date)+' · '+safe(names.get(r.staffId)||'Colaborador removido')+'</strong><span>'+safe(r.start)+'–'+safe(r.end)+'</span></div><button type="button" class="alt" data-remove-shift="'+safe(r.id)+'">Excluir</button></div>').join('')||'<p class="muted">Nenhum turno cadastrado.</p>';
 }
 if($('lpAreaPhotos')){const own=records('areaPhoto').filter(r=>r.area===area);$('lpAreaPhotos').innerHTML=own.length?'<div class="lp-area-photo-count">'+own.length+' referência(s) nesta área</div><div class="lp-area-photo-gallery">'+own.map(r=>'<figure class="lp-area-photo-card"><img loading="lazy" alt="'+safe(r.name)+'" src="'+safe(r.thumbnail)+'"><figcaption>'+safe(r.name)+'</figcaption><div class="lp-photo-actions"><button type="button" class="alt" data-edit-photo="'+safe(r.id)+'">Editar</button><button type="button" class="alt" data-remove-photo="'+safe(r.id)+'">Excluir</button></div></figure>').join('')+'</div>':'<p class="muted">Nenhuma referência nesta área. Use “Gerenciar referências” para adicionar.</p>';}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
