const AREAS=['Pessoal','Saúde & bebê','Inglês','Negócios','Finanças','Casa'];const key='karol-os-v2',oldKey='karol-os-v1';const $=id=>document.getElementById(id),pad=n=>String(n).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,parse=s=>new Date(s+'T12:00:00'),today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),fmt=d=>d.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),uid=()=>crypto.randomUUID();function monday(d){let x=new Date(d);x.setHours(12,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x}let data = {};
let sync = null;
let savedRaw = null;
let storageFailed = false;
let localReadFailed = false;
let savedData;

function normalizeData(value) {
  const { _karolSync, ...payload } = value;
  for (const name of collections) {
    if (!Array.isArray(payload[name])) payload[name] = [];
    if (payload[name].some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
      throw new Error('O arquivo contém registros inválidos.');
    }
    payload[name] = payload[name].map(record => normalizeRecord(name, record));
  }
  for (const record of [...payload.tasks, ...payload.events, ...payload.fitness]) {
    if (typeof record.date !== 'string') throw new Error('Há registros com datas inválidas.');
  }
  for (const project of payload.projects) {
    if (project.steps != null && (!Array.isArray(project.steps) ||
        project.steps.some(step => !step || typeof step !== 'object'))) {
      throw new Error('Há projetos com etapas inválidas.');
    }
  }
  mapRecords(payload);
  return payload;
}

function loadLocal(raw) {
  const value = JSON.parse(raw || '{}');
  data = normalizeData(value);
  savedData = structuredClone(data);
  const meta = value._karolSync;
  sync = meta?.schema === 1 && typeof meta.user === 'string' ? meta : null;
}

try {
  savedRaw = localStorage.getItem(key);
  loadLocal(savedRaw ?? localStorage.getItem(oldKey));
} catch {
  storageFailed = true;
  localReadFailed = true;
  data = normalizeData({});
  savedData = structuredClone(data);
}

function persistLocal(nextData, nextSync, restore = false) {
  if (localReadFailed && !restore) {
    throw new Error('Os dados locais originais foram preservados. Restaure um backup para voltar a gravar.');
  }
  if (localStorage.getItem(key) !== savedRaw) {
    throw new Error('Outra janela alterou os registros. Exporte suas alterações e reabra o aplicativo.');
  }
  const raw = JSON.stringify({ ...nextData, _karolSync: nextSync });
  localStorage.setItem(key, raw);
  savedRaw = raw;
  data = nextData;
  savedData = structuredClone(data);
  sync = nextSync;
  storageFailed = false;
  localReadFailed = false;
}

function safeStoreUrl(input) {
  try {
    const url = new URL(input);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

const COMPANIES=[{name:'Adega Manu',type:'Gestão e operação',icon:'▣'},{name:'Adega Carmona',type:'Gestão e operação',icon:'▣'},{name:'Serviços Karen',type:'Serviços e administração',icon:'◈'},{name:'Saldão',type:'Social media',icon:'✦'},{name:'Biscoitê',type:'Social media',icon:'✦'},{name:'Bauducco',type:'Social media',icon:'✦'}];const WISHTYPES=['Todas','Bebê','Casa','Moda','Pessoal','Outros'];let dailySelected=today(),fitSelected=today(),fitMonth=new Date();fitMonth.setDate(1);let company='Adega Carmona',wishFilter='Todas';let anchor=monday(parse(today())),month=new Date(),selected=today(),tab='inicio',area='Saúde & bebê',filter='Todas',showDone=false;month.setDate(1);function save(){
  try {
    const next = normalizeData(data);
    persistLocal(next, prepareChanges(sync, savedData, next, true));
    window.dispatchEvent(new Event('karol-save'));
  } catch (error) {
    storageFailed = true;
    alert('Não foi possível salvar. Exporte um backup. ' + error.message);
  }
  render();
}
function opt(el,extra=[]){$(el).innerHTML=[...extra,...AREAS].map(a=>`<option>${esc(a)}</option>`).join('')}['eventArea','taskArea','noteArea'].forEach(id=>opt(id));$('workCompany').innerHTML=COMPANIES.map(c=>`<option>${esc(c.name)}</option>`).join('');opt('taskFilter',['Todas']);$('eventDate').value=$('taskDate').value=today();$('dailyDate').value=dailySelected;function changeTab(t){tab=t;document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('hidden',!x.dataset.page.split(' ').includes(t)));document.querySelectorAll('[data-tab]').forEach(x=>setTabState(x, x.dataset.tab===t));render();window.scrollTo(0,0)}$('tabs').onclick=e=>{let b=e.target.closest('[data-tab]');if(b)changeTab(b.dataset.tab)};document.addEventListener('click',e=>{let b=e.target.closest('[data-goto]');if(b)changeTab(b.dataset.goto)});function item(x,kind){let name=x.name||x.text||x.title||'Sem título',done=kind==='tasks'&&x.done;return `<div class="item">${(kind==='tasks'||kind==='events')?`<button type="button" class="starbtn" data-action="priority" data-kind="${kind}" data-id="${esc(x.id)}" title="${x.important?'Retirar destaque':'Destacar como prioridade'}" aria-label="${x.important?'Retirar destaque':'Destacar como prioridade'}">${x.important?'★':'☆'}</button>`:''}${kind==='tasks'?`<input type="checkbox" data-action="toggle" data-id="${esc(x.id)}" ${done?'checked':''} style="width:20px" aria-label="Concluir tarefa">`:''}<div class="content ${done?'done':''}"><strong>${esc(name)}</strong><span>${x.date?esc(x.date.split('-').reverse().join('/'))+' · ':''}${x.time?esc(x.time)+' · ':''}${esc(x.area||'')}</span> ${kind==='events'&&x.description?`<p class="workdetail">${esc(x.description)}</p>`:''}${kind==='notes'?`<p style="white-space:pre-wrap">${esc(x.body||'')}</p>`:''}</div>${['tasks','events'].includes(kind)?`<button class="alt" data-action="edit" data-kind="${kind}" data-id="${esc(x.id)}" aria-label="Editar">Editar</button>`:''}<button class="alt" data-action="delete" data-kind="${kind}" data-id="${esc(x.id)}" aria-label="Excluir">×</button></div>`}function render(){const home=homeAppointments();let start=monday(anchor),end=new Date(start);end.setDate(start.getDate()+6);$('weekTitle').textContent=`Minha semana · ${fmt(start)} – ${fmt(end)}`;let days=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];$('week').innerHTML=Array.from({length:7},(_,i)=>{let d=new Date(start);d.setDate(start.getDate()+i);let date=iso(d),ev=home.week.filter(x=>x.date===date),ts=data.tasks.filter(x=>x.date===date&&!x.done);return `<div data-weekday="${date}" role="button" tabindex="0" class="day ${date===today()?'today':''}"><b>${days[i]} ${fmt(d)}</b>${ev.map(x=>`<div class="event">${x.important?'★ ':''}${esc(x.time||'')} ${esc(x.name)}${x.description?`<small class="event-detail">${esc(x.description)}</small>`:''}</div>`).join('')}${ts.map(x=>`<div class="event">☐ ${esc(x.name)}</div>`).join('')}</div>`}).join('');$('upcoming').innerHTML=home.later.map(calendarItem).join('')||'<p class="muted">Nenhum compromisso nesta lista.</p>';$('nextAppointments').innerHTML=home.displaced.map(calendarItem).join('');$('nextAppointmentsSection').hidden=!home.displaced.length;$('priorities').innerHTML=renderPriorities(home.priority);$('taskFilter').value=filter;$('tasks').innerHTML=data.tasks.filter(x=>(showDone||!x.done)&&(filter==='Todas'||x.area===filter)).sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)).map(x=>item(x,'tasks')).join('')||'<p class="muted">Nenhuma tarefa nesse filtro.</p>';$('notes').innerHTML=data.notes.slice().reverse().map(x=>item(x,'notes')).join('')+data.ideas.slice().reverse().map(x=>item(x,'ideas')).join('')||'<p class="muted">Nenhuma nota ainda.</p>';renderMonth();renderExtras();renderNew();renderWorkspace();const visibleAreas=activeAreas();if(!visibleAreas.includes(area))area=visibleAreas[0];$('areaButtons').innerHTML=visibleAreas.map(a=>`<button class="${a===area?'':'alt'}" data-area="${esc(a)}">${esc(a)}</button>`).join('');$('areaTitle').textContent=area;$('areaItems').innerHTML=[...data.events.filter(x=>!x.google?.cancelled).map(x=>({...x,kind:'events'})),...data.tasks.map(x=>({...x,kind:'tasks'})),...data.notes.map(x=>({...x,kind:'notes'}))].filter(x=>(x.area||'Pessoal')===area).sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(x=>item(x,x.kind)).join('')||'<p class="muted">Ainda não há registros nesta área.</p>'}function renderPriorities(events){const now=today(),items=[...data.tasks.filter(x=>!x.done).map(x=>({...x,_kind:'tasks'})),...events.map(x=>({...x,_kind:'events'}))].filter(x=>x.important||(x._kind==='tasks'&&x.date<=now));const rank=x=>x._kind==='tasks'&&x.date<now?0:x.important?1:x.date===now?2:3;items.sort((a,b)=>rank(a)-rank(b)||(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'').localeCompare(b.time||''));let tasks=0;return items.filter(x=>x._kind==='events'||tasks++<6).map(x=>{let cls=x._kind==='tasks'&&x.date<now?'late':x.important?'urgent':'today',label=cls==='late'?'Atrasada':cls==='urgent'?'★ Destacada':'Hoje';return `<div class="priority-entry"><span class="priority-badge ${cls}">${label}</span>${x._kind==='events'?calendarItem(x):item(x,x._kind)}</div>`}).join('')||'<p class="muted">Tudo em dia! Marque ☆ para destacar uma tarefa ou compromisso importante.</p>'}
function renderMonth(){const appointments=calendarEvents();$('monthTitle').textContent=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});let first=new Date(month.getFullYear(),month.getMonth(),1),offset=(first.getDay()+6)%7,days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();let html=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(x=>`<div class="calhead">${x}</div>`).join('');for(let i=0;i<offset;i++)html+='<div></div>';for(let i=1;i<=days;i++){let date=iso(new Date(month.getFullYear(),month.getMonth(),i)),ev=appointments.filter(x=>x.date===date).length,ts=data.tasks.filter(x=>x.date===date&&!x.done).length;html+=`<button class="calday ${date===selected?'selected':''} ${date===today()?'current':''}" data-date="${date}"><b>${i}</b><small>${ev?'● '+ev+' evento(s)':''}${ts?' · '+ts+' tarefa(s)':''}</small></button>`}$('monthGrid').innerHTML=html;$('selectedTitle').textContent=parse(selected).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});$('dayItems').innerHTML=appointments.filter(x=>x.date===selected).map(calendarItem).join('')+data.tasks.filter(x=>x.date===selected).map(x=>item(x,'tasks')).join('')||'<p class="muted">Nada marcado para este dia.</p>'}function addForm(id,kind,build){$(id).onsubmit=e=>{e.preventDefault();let x=build();data[kind].push({id:uid(),...x});save();e.target.reset();if(id==='eventForm')$('eventDate').value=selected;if(id==='taskForm')$('taskDate').value=today()}}addForm('eventForm','events',()=>({name:$('eventName').value.trim(),date:$('eventDate').value,time:$('eventTime').value,description:$('eventDescription').value.trim(),area:$('eventArea').value,important:$('eventImportant').checked}));addForm('taskForm','tasks',()=>({name:$('taskName').value.trim(),date:$('taskDate').value,area:$('taskArea').value,done:false,important:$('taskImportant').checked}));addForm('noteForm','notes',()=>({title:$('noteTitle').value.trim(),body:$('noteBody').value,area:$('noteArea').value,date:today()}));addForm('quickForm','ideas',()=>({text:$('quickText').value.trim(),date:today(),area:'Pessoal'}));document.addEventListener('click',e=>{let b=e.target.closest('[data-action]');if(!b)return;let kind=b.dataset.kind,id=b.dataset.id;if(b.dataset.action==='edit')openRecordEditor(kind,id);if(b.dataset.action==='priority'){let x=data[kind]?.find(x=>x.id===id);if(x){x.important=!x.important;save()}}if(b.dataset.action==='toggle'){let x=data.tasks.find(x=>x.id===id);if(x)x.done=!x.done;save()}if(b.dataset.action==='delete'&&data[kind]?.find(x=>x.id===id)?.google)return alert('Gerencie a exclusão deste compromisso no Google Agenda.');if(b.dataset.action==='delete'&&confirm('Excluir este registro?')){data[kind]=data[kind].filter(x=>x.id!==id);save()}});$('monthGrid').onclick=e=>{let b=e.target.closest('[data-date]');if(!b)return;selected=b.dataset.date;$('eventDate').value=selected;renderMonth()};$('areaButtons').onclick=e=>{let b=e.target.closest('[data-area]');if(b){area=b.dataset.area;render()}};$('taskFilter').onchange=e=>{filter=e.target.value;render()};$('showDone').onclick=()=>{showDone=!showDone;$('showDone').textContent='Mostrar concluídas: '+(showDone?'sim':'não');render()};for(const [id,delta] of [['prev',-7],['next',7]])$(id).onclick=()=>{anchor.setDate(anchor.getDate()+delta);render()};$('now').onclick=()=>{anchor=monday(parse(today()));render()};for(const [id,delta] of [['monthPrev',-1],['monthNext',1]])$(id).onclick=()=>{month.setMonth(month.getMonth()+delta);render()};$('monthNow').onclick=()=>{month=new Date();month.setDate(1);selected=today();$('eventDate').value=selected;render()};$('week').onclick=e=>{let el=e.target.closest('[data-weekday]');if(!el)return;selected=el.dataset.weekday;month=parse(selected);month.setDate(1);$('eventDate').value=selected;changeTab('calendario')};$('week').onkeydown=e=>{if(e.key==='Enter'&&e.target.dataset.weekday)e.target.click()};
$('workForm').onsubmit=e=>{e.preventDefault();data.work.push({id:uid(),company:$('workCompany').value,name:$('workName').value.trim(),date:$('workDate').value,type:$('workType').value,detail:$('workDetail').value.trim(),done:false});company=$('workCompany').value;e.target.reset();save()};
$('wishForm').onsubmit=e=>{e.preventDefault();let url=$('wishUrl').value.trim();if(url&&!/^https?:\/\//i.test(url)){alert('Use um link https:// válido.');return}data.wishes.push({id:uid(),name:$('wishName').value.trim(),url,category:$('wishCategory').value,price:$('wishPrice').value,fav:$('wishFav').checked});e.target.reset();save()};
document.addEventListener('click',e=>{let b=e.target.closest('[data-company],[data-wish-filter],[data-work-action],[data-wish-action]');if(!b)return;if(b.dataset.company){company=b.dataset.company;$('workCompany').value=company;renderExtras();renderWorkspace()}if(b.dataset.wishFilter){wishFilter=b.dataset.wishFilter;renderExtras()}if(b.dataset.workAction){let x=data.work.find(v=>v.id===b.dataset.id);if(!x)return;if(b.dataset.workAction==='toggle')x.done=!x.done;if(b.dataset.workAction==='delete'){if(!confirm('Excluir esta pendência?'))return;data.work=data.work.filter(v=>v.id!==x.id)}save()}if(b.dataset.wishAction){let x=data.wishes.find(v=>v.id===b.dataset.id);if(!x)return;if(b.dataset.wishAction==='fav')x.fav=!x.fav;if(b.dataset.wishAction==='delete'){if(data.workspace.some(row=>row.source==='wish:'+x.id)){alert('Há registros vinculados a este item. Preserve-o para manter o vínculo.');return}if(!confirm('Remover da wishlist?'))return;data.wishes=data.wishes.filter(v=>v.id!==x.id)}save()}});
function renderExtras(){let pending=data.work.filter(x=>!x.done),overdue=pending.filter(x=>x.date&&x.date<today());$('todayLabel').textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});let cards=[{icon:'▣',name:'Meu trabalho',detail:pending.length+' pendência(s) · '+overdue.length+' atrasada(s)',page:'trabalho'},{icon:'♡',name:'Minha Wishlist',detail:data.wishes.length+' desejo(s) salvo(s)',page:'wishlist'},{icon:'✎',name:'Minhas notas',detail:(data.notes.length+data.ideas.length)+' registros',page:'notas'},{icon:'♡',name:'Vida fitness',detail:data.fitnessChecks.filter(x=>x.date===today()&&x.done).length+' atividade(s) marcada(s) hoje',page:'fitness'},{icon:'✧',name:'Novos projetos',detail:data.projects.length+' projeto(s)',page:'projetos'}];$('dashboard').innerHTML=cards.map(c=>`<button class="dashcard" data-goto="${c.page}"><span class="dashicon">${c.icon}</span><strong>${esc(c.name)}</strong><small>${esc(c.detail)}</small><span class="dasharrow">↗</span></button>`).join('');$('workCount').textContent=pending.length+' pendência(s)';const activeCompanies=companyDirectory().filter(row=>!row.archived);
 $('workCompany').innerHTML=activeCompanies.map(row=>`<option value="${esc(row.key)}">${esc(row.name)}</option>`).join('');
 if(!activeCompanies.some(row=>row.key===company))company=activeCompanies[0]?.key||'';
 $('workCompany').value=company;
 $('workCards').innerHTML=activeCompanies.map(c=>{let items=data.work.filter(x=>x.company===c.key&&!x.done);return `<button class="workcard ${company===c.key?'chosen':''}" data-company="${esc(c.key)}"><span class="workicon">${c.icon}</span><strong>${esc(c.name)}</strong><small>${esc(c.service||c.type||'')}</small><span class="workmeta">${items.length} pendência(s) →</span></button>`}).join('');$('workTitle').textContent=activeCompanies.find(x=>x.key===company)?.name||'Empresa';$('workDesc').textContent=activeCompanies.find(x=>x.key===company)?.service||activeCompanies.find(x=>x.key===company)?.type||'';let items=data.work.filter(x=>x.company===company).sort((a,b)=>Number(a.done)-Number(b.done)||(a.date||'9999').localeCompare(b.date||'9999'));$('workStats').innerHTML=`<span class="pill">${items.filter(x=>!x.done).length} abertas</span><span class="pill">${items.filter(x=>x.done).length} concluídas</span>`;$('workItems').innerHTML=items.map(x=>`<div class="workitem ${x.done?'done':''}"><div class="item"><input type="checkbox" ${x.done?'checked':''} data-work-action="toggle" data-id="${esc(x.id)}" aria-label="Concluir pendência"><div class="content"><strong>${esc(x.name)}</strong><span>${esc(x.type||'Pendência')}${x.date?' · '+esc(x.date.split('-').reverse().join('/')):''}${x.date&&x.date<today()&&!x.done?' · ATRASADA':''}</span>${x.detail?`<p class="workdetail">${esc(x.detail)}</p>`:''}</div><button class="alt" data-work-action="delete" data-id="${esc(x.id)}" aria-label="Excluir">×</button></div></div>`).join('')||'<p class="muted">Nenhuma pendência cadastrada. Seu painel já está pronto para começar.</p>';$('wishCount').textContent=data.wishes.length+' desejo(s)';$('wishFilters').innerHTML=WISHTYPES.map(t=>`<button class="${wishFilter===t?'':'alt'}" data-wish-filter="${t}">${t}</button>`).join('');$('wishItems').innerHTML=data.wishes.filter(x=>wishFilter==='Todas'||x.category===wishFilter).sort((a,b)=>Number(b.fav)-Number(a.fav)).map(x=>`<div class="wishcard"><div class="wishheart">${x.fav?'♥':'♡'}</div><strong>${esc(x.name)}</strong><small>${esc(x.category)}</small><div class="wishprice">${x.price?'R$ '+Number(x.price).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'Preço não informado'}</div><div class="rowbtn">${safeStoreUrl(x.url)?`<a href="${esc(safeStoreUrl(x.url))}" target="_blank" rel="noopener noreferrer" class="linkbtn">Abrir loja ↗</a>`:''}${workspaceButton('Planejar compra','wishPlan',x.id)}${workspaceButton('Criar meta','wishGoal',x.id)}${workspaceButton('Registrar despesa','wishPaid',x.id)}${workspaceButton('Vincular ao Matteo','wishBaby',x.id)}<button class="alt" data-wish-action="fav" data-id="${esc(x.id)}">${x.fav?'♥ Favorito':'♡ Favoritar'}</button><button class="alt" data-wish-action="delete" data-id="${esc(x.id)}" aria-label="Excluir desejo">×</button></div></div>`).join('')||'<p class="muted">Sua wishlist está pronta para receber os produtos que você gostar.</p>'}

function renderNew(){
 const day=dailySelected, linked=workspaceChecklist(day), active=data.dailyItems.filter(x=>!x.archived),oneOff=data.dailyOnce.filter(x=>x.date===day),all=[...active,...oneOff],count=[...all,...linked].filter(x=>(x.checkedDates||[]).includes(day)).length;
 const totalItems=all.length+linked.length;
 $('dailyProgress').textContent=count+'/'+totalItems+' concluídos';$('dailyBar').style.width=(totalItems?count/totalItems*100:0)+'%';
 $('dailyDate').value=day; $('dailyList').innerHTML=all.map(x=>`<div class="dailyrow"><label class="dailylabel"><input type="checkbox" data-daily-action="check" data-id="${esc(x.id)}" ${(x.checkedDates||[]).includes(day)?'checked':''}><span class="${(x.checkedDates||[]).includes(day)?'done':''}">${esc(x.name)}${x.date?' <small class="muted">· avulsa</small>':''}</span></label><button class="alt" data-daily-action="delete" data-id="${esc(x.id)}" aria-label="Remover item">×</button></div>`).join('')||'<p class="muted">Seu checklist ainda está vazio. Adicione suas rotinas uma única vez e marque-as a cada dia.</p>';
 if(linked.length){
   if(!all.length)$('dailyList').replaceChildren();
   $('dailyList').insertAdjacentHTML('beforeend',linked.map(x=>`<div class="dailyrow"><label class="dailylabel"><input type="checkbox" data-workspace-checklist="${esc(x.id)}" ${(x.checkedDates||[]).includes(day)?'checked':''}>Cobrar · ${esc(x.name)}</label><button class="alt" data-record-open="${esc(x.id)}">Abrir</button></div>`).join(''));
 }
 renderFitnessCalendar(); const sessions=data.fitness.slice().sort((a,b)=>b.date.localeCompare(a.date)),total=sessions.reduce((v,x)=>v+(Number(x.minutes)||0),0);
 $('fitnessStats').innerHTML=`<span class="pill">${Object.keys(data.fitnessChecks.reduce((o,x)=>(o[x.date]=true,o),{})).length} dia(s) com atividades marcadas</span><span class="pill">${sessions.length} registros antigos</span>`;
 $('fitnessList').innerHTML=sessions.map(x=>`<div class="item"><div class="content"><strong>${esc(x.type)} · ${esc(x.minutes)} min</strong><span>${esc(x.date.split('-').reverse().join('/'))}</span>${x.note?`<p class="workdetail">${esc(x.note)}</p>`:''}</div><button class="alt" data-fit-delete="${esc(x.id)}" aria-label="Excluir atividade">×</button></div>`).join('')||'<p class="muted">Ainda não há atividades registradas.</p>';
 $('projectCards').innerHTML=data.projects.map(p=>{let steps=Array.isArray(p.steps)?p.steps:[],done=steps.filter(x=>x.done).length;return `<article class="projectcard"><div class="nav" style="justify-content:space-between"><h3>${esc(p.name)}</h3><button class="alt" data-project-delete="${esc(p.id)}" aria-label="Excluir projeto">×</button></div>${p.desc?`<p class="muted">${esc(p.desc)}</p>`:''}<span class="pill">${done}/${steps.length} etapas</span><div class="progress-track"><div class="progress-fill" style="width:${steps.length?100*done/steps.length:0}%"></div></div>${steps.map(st=>`<label class="projectstep"><input type="checkbox" data-project-step="${esc(p.id)}" data-step-id="${esc(st.id)}" ${st.done?'checked':''}><span class="${st.done?'done':''}">${esc(st.name)}</span></label>`).join('')}<form class="stepform" data-step-form="${esc(p.id)}"><input name="step" maxlength="120" placeholder="Nova etapa..." required><button class="alt">Adicionar etapa</button></form></article>`}).join('')||'<p class="muted">Seus projetos aparecerão aqui. Crie o primeiro quando quiser.</p>';
}
$('dailyForm').onsubmit=e=>{e.preventDefault();let name=$('dailyName').value.trim();if(!name)return;let item={id:uid(),name,checkedDates:[]};if($('dailyMode').value==='once'){item.date=dailySelected;data.dailyOnce.push(item)}else data.dailyItems.push(item);e.target.reset();save()};
$('dailyDate').onchange=e=>{dailySelected=e.target.value||today();render()};
for(const [id,offset] of [['dailyYesterday',-1],['dailyTomorrow',1]])$(id).onclick=()=>{let d=parse(dailySelected);d.setDate(d.getDate()+offset);dailySelected=iso(d);render()};
$('dailyToday').onclick=()=>{dailySelected=today();render()};
const FIT_DEFAULT=['Academia','Alimentação saudável','Exercícios extras (natação, pilates, yoga)','Passear com o cachorro'];
function renderFitnessCalendar(){
 $('fitMonthTitle').textContent=fitMonth.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
 let first=new Date(fitMonth.getFullYear(),fitMonth.getMonth(),1),offset=(first.getDay()+6)%7,n=new Date(fitMonth.getFullYear(),fitMonth.getMonth()+1,0).getDate();
 let html=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(x=>`<div class="calhead">${x}</div>`).join('');for(let i=0;i<offset;i++)html+='<div></div>';
 for(let i=1;i<=n;i++){let date=iso(new Date(fitMonth.getFullYear(),fitMonth.getMonth(),i)),count=data.fitnessChecks.filter(x=>x.date===date&&x.done).length;html+=`<button class="calday ${date===fitSelected?'selected':''} ${date===today()?'current':''}" data-fit-date="${date}"><b>${i}</b><small>${count?'✓ '+count:''}</small></button>`}
 $('fitMonthGrid').innerHTML=html;
 $('fitDayTitle').textContent=parse(fitSelected).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
 let types=[...FIT_DEFAULT,...data.fitnessCustom.map(x=>x.name)],done=types.filter(name=>data.fitnessChecks.some(x=>x.date===fitSelected&&x.name===name&&x.done)).length;
 $('fitProgress').textContent=done+'/'+types.length;
 $('fitChecks').innerHTML=types.map((name,i)=>{let checked=data.fitnessChecks.some(x=>x.date===fitSelected&&x.name===name&&x.done);return `<div class="dailyrow"><label class="dailylabel"><input type="checkbox" data-fit-check="${esc(name)}" ${checked?'checked':''}><span class="${checked?'done':''}">${esc(name)}</span></label>${i>=FIT_DEFAULT.length?`<button class="alt" data-fit-remove="${esc(name)}" aria-label="Remover atividade">×</button>`:''}</div>`}).join('');
}
$('fitCustomForm').onsubmit=e=>{e.preventDefault();let name=$('fitCustomName').value.trim();if(name&&!FIT_DEFAULT.includes(name)&&!data.fitnessCustom.some(x=>x.name===name))data.fitnessCustom.push({id:uid(),name});e.target.reset();save()};
$('fitMonthGrid').onclick=e=>{let b=e.target.closest('[data-fit-date]');if(b){fitSelected=b.dataset.fitDate;render()}};
for(const [id,offset] of [['fitPrev',-1],['fitNext',1]])$(id).onclick=()=>{fitMonth.setMonth(fitMonth.getMonth()+offset);render()};
$('fitToday').onclick=()=>{fitSelected=today();fitMonth=parse(fitSelected);fitMonth.setDate(1);render()};
$('projectForm').onsubmit=e=>{e.preventDefault();let name=$('projectName').value.trim();if(!name)return;data.projects.push({id:uid(),name,desc:$('projectDesc').value.trim(),steps:$('projectSteps').value.split('\n').map(s=>s.trim()).filter(Boolean).map(name=>({id:uid(),name,done:false}))});e.target.reset();save()};
document.addEventListener('change',e=>{let el=e.target;if(el.dataset.dailyAction==='check'){let x=[...data.dailyItems,...data.dailyOnce].find(v=>v.id===el.dataset.id);if(!x)return;x.checkedDates=Array.isArray(x.checkedDates)?x.checkedDates:[];x.checkedDates=el.checked?[...new Set([...x.checkedDates,dailySelected])]:x.checkedDates.filter(d=>d!==dailySelected);save()}if(el.dataset.fitCheck){let name=el.dataset.fitCheck;data.fitnessChecks=data.fitnessChecks.filter(x=>!(x.date===fitSelected&&x.name===name));if(el.checked)data.fitnessChecks.push({date:fitSelected,name,done:true});save()}if(el.dataset.projectStep){let p=data.projects.find(v=>v.id===el.dataset.projectStep),step=p?.steps?.find(x=>x.id===el.dataset.stepId);if(step){step.done=el.checked;save()}}});
document.addEventListener('click',e=>{let b=e.target.closest('[data-daily-action="delete"],[data-fit-delete],[data-project-delete],[data-fit-remove]');if(!b)return;if(!confirm('Remover este registro?'))return;if(b.dataset.dailyAction==='delete'){data.dailyItems=data.dailyItems.filter(x=>x.id!==b.dataset.id);data.dailyOnce=data.dailyOnce.filter(x=>x.id!==b.dataset.id)}if(b.dataset.fitDelete)data.fitness=data.fitness.filter(x=>x.id!==b.dataset.fitDelete);if(b.dataset.fitRemove){data.fitnessCustom=data.fitnessCustom.filter(x=>x.name!==b.dataset.fitRemove);data.fitnessChecks=data.fitnessChecks.filter(x=>x.name!==b.dataset.fitRemove)}if(b.dataset.projectDelete)data.projects=data.projects.filter(x=>x.id!==b.dataset.projectDelete);save()});
document.addEventListener('submit',e=>{let f=e.target.closest('[data-step-form]');if(!f)return;e.preventDefault();let p=data.projects.find(x=>x.id===f.dataset.stepForm),name=f.elements.step.value.trim();if(p&&name){p.steps.push({id:uid(),name,done:false});save()}});

$('export').onclick=()=>{let blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='life-planner-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)};
function setTabState(button, active) {
  button.classList.toggle('active', active);
  if (active) button.setAttribute('aria-current', 'page');
  else button.removeAttribute('aria-current');
}

$('import').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const value = JSON.parse(await file.text());
    if (!value || !['events', 'tasks'].every(name => Array.isArray(value[name]))) {
      throw new Error('Formato de backup inválido.');
    }
    const imported = normalizeData(value);
    let next = imported;
    if (sync) {
      if (!confirm('Adicionar registros do backup? Versões diferentes do mesmo registro serão revisadas individualmente.')) return;
      next = data;
      const current = mapRecords(data);
      const nextSync = structuredClone(sync);
      for (const [key, record] of mapRecords(imported)) {
        const existing = current.get(key);
        if (!existing) next = setLocalRecord(next, key, record);
        else if (!sameValue(existing, record)) {
          if (nextSync.queue.some(operation => operation.key === key) || nextSync.conflicts[key]) {
            throw new Error('Sincronize ou resolva as alterações pendentes desse registro antes de importar.');
          }
          nextSync.conflicts[key] = { base: null, local: record, remote: existing,
            revision: nextSync.versions[key] ?? 0 };
        }
      }
      persistLocal(next, prepareChanges(nextSync, data, next), true);
    } else {
      if (!confirm('Substituir os registros deste navegador pelo backup?')) return;
      persistLocal(imported, null, true);
    }
    render();
    window.dispatchEvent(new Event('karol-import'));
    alert('Backup importado.');
  } catch (error) {
    alert('Não foi possível importar o backup. ' + error.message);
  } finally {
    event.target.value = '';
  }
};

window.addEventListener('storage', event => {
  if (event.key !== key || storageFailed) return;
  try {
    const current = localStorage.getItem(key);
    if (current === savedRaw) return;
    loadLocal(current);
    savedRaw = current;
    render();
    window.dispatchEvent(new Event('karol-local-update'));
  } catch {
    storageFailed = true;
    alert('Não foi possível carregar os dados alterados em outra janela.');
  }
});

let editing;
opt('editArea');

function openRecordEditor(collection, id) {
  const record = data[collection]?.find(item => item.id === id);
  if (!record) return;
  if (record.google?.readOnly) return alert('Edite esta série no Google Agenda.');
  editing = { collection, id, base: structuredClone(record) };
  $('editTitle').textContent = collection === 'tasks' ? 'Editar tarefa' : 'Editar compromisso';
  $('editName').value = record.name ?? '';
  $('editDate').value = record.date;
  $('editTime').value = record.time ?? '';
  $('editTimeLabel').hidden = $('editGoogleLabel').hidden = $('editDescriptionLabel').hidden = collection !== 'events';
  $('editDescription').value = record.description ?? '';
  $('editGoogle').checked = Boolean(record.googleSync);
  $('editRemind').checked = Boolean(record.remind);
  $('editLead').value = record.lead ?? '';
  $('editRemindTime').value = record.remindTime ?? '';
  $('editArea').value = record.area ?? 'Pessoal';
  $('editDialog').showModal();
}

$('editCancel').onclick = () => $('editDialog').close();
$('editRecordForm').onsubmit = event => {
  event.preventDefault();
  const { collection, id, base } = editing;
  const current = data[collection].find(item => item.id === id);
  if (!current) {
    alert('Este registro foi removido enquanto você editava. Suas alterações ainda estão no formulário.');
    return;
  }
  const name = $('editName').value.trim();
  if (!name) return;
  const edited = { ...base, name, date: $('editDate').value, area: $('editArea').value };
  if (collection === 'events') Object.assign(edited, { time: $('editTime').value, description: $('editDescription').value.trim(), googleSync: $('editGoogle').checked });
  Object.assign(edited, {remind:$('editRemind').checked,lead:$('editLead').value,remindTime:$('editRemindTime').value});
  const merged = mergeValues(base, edited, current);
  if (merged.conflict && !confirm('Este registro também mudou em outro aparelho. Usar sua edição nos campos em conflito?')) return;
  data = setLocalRecord(data, recordKey(collection, id), merged.local);
  save();
  if (!storageFailed) $('editDialog').close();
};

render();
if (storageFailed) $('status').textContent = 'Verifique os dados locais';
