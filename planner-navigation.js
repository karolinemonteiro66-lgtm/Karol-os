const plannerNav = $('mobilePlannerNav');
const plannerMenu = $('plannerMenu');
const plannerSearch = $('plannerSearch');
const plannerActions = {
  'Tarefa':()=>plannerFocus('tarefas','taskName'),
  'Compromisso':()=>plannerFocus('calendario','eventName'),
  'Despesa':()=>plannerFinance('Despesa'),
  'Receita':()=>plannerFinance('Receita'),
  'Nota':()=>plannerFocus('notas','noteTitle'),
  'Item da Wishlist':()=>plannerFocus('wishlist','wishName'),
  'Pendência':()=>openWorkspace('follow'),
  'Oportunidade':()=>openWorkspace('opportunity')
};

function plannerFocus(page,id) {
  changeTab(page);
  $(id)?.focus();
}

function plannerFinance(direction) {
  changeTab('financas');
  return openWorkspace('finance',null,{direction});
}

function plannerMenuOptions(title, groups) {
  $('plannerMenuTitle').textContent = title;
  $('plannerMenuItems').innerHTML = groups.map(([label, options])=>`<section>${label?`<h3>${label}</h3>`:''}
    <div class="rowbtn">${options.map(([name,action])=>`<button type="button" class="alt" data-planner-choice="${esc(action)}">${esc(name)}</button>`).join('')}</div></section>`).join('');
  plannerMenu.showModal();
}

$('plannerAdd').onclick = ()=>plannerMenuOptions('Adicionar', [['',Object.keys(plannerActions).map(label=>[label,label])]]);
$('plannerMore').onclick = ()=>plannerMenuOptions('Mais', [
  ['Organização',[['Tarefas','tarefas'],['Notas & ideias','notas'],['Novos projetos','projetos'],['Minhas áreas','areas'],['Aguardando retorno','workspaceFollow']]],
  ['Vida pessoal',[['Wishlist','wishlist'],['Vida fitness','fitness'],['Matteo','workspaceBaby']]],
  ['Profissional',[['Meu trabalho','trabalho'],['Oportunidades','workspaceOpportunities']]],
  ['Aplicativo',[['Backup','backup'],['Configurações','workspaceSettings']]]
]);
$('plannerMenuItems').onclick = event=>{
  const action = event.target.closest('[data-planner-choice]')?.dataset.plannerChoice;
  if (!action) return;
  plannerMenu.close();
  if (Object.hasOwn(plannerActions,action)) return plannerActions[action]();
  if (action==='workspaceSettings') return openWorkspace('workspaceSettings',workspaceRecords('workspaceSettings')[0]);
  if (action==='workspaceBaby') area = 'Saúde & bebê';
  if (action.startsWith('workspace')) {
    changeTab(action==='workspaceOpportunities'?'trabalho':'areas');
    const target = $(action);
    const disclosure = target.closest('details');
    if (disclosure) disclosure.open = true;
    target.scrollIntoView({block:'start'});
  } else changeTab(action);
};

function updatePlannerNav() {
  for (const button of plannerNav.querySelectorAll('[data-goto],#plannerMore')) {
    const active = button.dataset.goto===tab || button.id==='plannerMore' && !['inicio','calendario','financas'].includes(tab);
    if (active) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
}
updatePlannerNav();
new MutationObserver(updatePlannerNav).observe($('tabs'),{attributes:true,subtree:true,attributeFilter:['aria-current']});

const plannerSearchSources = [
  ['events','Agenda'],['tasks','Tarefas'],['notes','Notas'],['ideas','Ideias'],['wishes','Wishlist'],
  ['projects','Projetos'],['work','Demandas profissionais'],['fitness','Vida fitness'],['dailyItems','Checklist'],['dailyOnce','Checklist']
];
const plannerWorkspaceGroups = {finance:'Finanças',card:'Cartões',debt:'Dívidas',goal:'Metas',opportunity:'Oportunidades',
  follow:'Pendências',staff:'Colaboradores',company:'Clientes',operations:'Demandas profissionais',baby:'Matteo'};
const plannerIcons = {Agenda:'▦',Tarefas:'✓',Notas:'✎',Ideias:'✦',Wishlist:'♡',Projetos:'◇',Finanças:'◈',Clientes:'▣',Matteo:'♡'};
const plannerText = value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
let plannerMatches = [];
function plannerEntries() {
  const source = (kind,group,rows)=>rows.filter(row=>!row.archived && !row.google?.cancelled).map(row=>({
    kind, group, row, title:row.name||row.title||row.text||row.companyName||row.activity||group
  }));
  const entries = plannerSearchSources.flatMap(([kind,group])=>source(kind,group,kind==='wishes'?wishProducts():data[kind]||[]));
  for (const [type,group] of Object.entries(plannerWorkspaceGroups)) {
    entries.push(...source('workspace',group,type==='company'?companyDirectory():workspaceRecords(type)));
  }
  return entries;
}

function renderPlannerSearch() {
  const terms = plannerText($('plannerSearchInput').value).trim().split(/\s+/).filter(Boolean);
  const group = $('plannerSearchGroup').value;
  plannerMatches = terms.length ? plannerEntries().filter(entry=>!group||entry.group===group).map(entry=>{
    const name = plannerText(entry.title);
    const {row} = entry;
    const fields = [row.description,row.desc,row.detail,row.body,row.notes,row.category,row.area,row.companyName,row.company,row.origin,row.status,row.date];
    const searchable = plannerText([entry.title,...fields].filter(Boolean).join(' '));
    return {...entry,rank:terms.every(term=>searchable.includes(term)) ? terms.filter(term=>name.includes(term)).length+1 : 0};
  }).filter(entry=>entry.rank).sort((a,b)=>b.rank-a.rank).slice(0,50) : [];
  const groups = new Map();
  plannerMatches.forEach((entry,index)=>{
    if (!groups.has(entry.group)) groups.set(entry.group,[]);
    groups.get(entry.group).push(`<button type="button" class="alt planner-result" data-search-result="${index}">
      <strong><span aria-hidden="true">${plannerIcons[entry.group] || '·'}</span> ${esc(entry.title)}</strong><small>${esc([entry.row.date,entry.row.category,entry.row.status].filter(Boolean).join(' · '))}</small></button>`);
  });
  $('plannerSearchResults').innerHTML = [...groups].map(([group,rows])=>`<h3>${esc(group)}</h3>${rows.join('')}`).join('') ||
    `<p class="muted">${terms.length?'Nenhum registro encontrado.':'Digite um nome ou palavra-chave.'}</p>`;
}

function openPlannerSearch() {
  if (document.querySelector('dialog[open]')) return;
  $('plannerSearchGroup').innerHTML = '<option value="">Todos</option>' + [...new Set(plannerEntries().map(entry=>entry.group))]
    .sort((a,b)=>a.localeCompare(b,'pt-BR')).map(group=>`<option>${esc(group)}</option>`).join('');
  renderPlannerSearch();
  plannerSearch.showModal();
  $('plannerSearchInput').focus();
}
$('openPlannerSearch').onclick = openPlannerSearch;
$('plannerSearchInput').oninput = renderPlannerSearch;
$('plannerSearchGroup').onchange = renderPlannerSearch;
document.addEventListener('keydown',event=>{
  if ((event.metaKey||event.ctrlKey) && event.key.toLowerCase()==='k') {
    event.preventDefault();
    openPlannerSearch();
  }
});
$('plannerSearchResults').onclick = event=>{
  const index = event.target.closest('[data-search-result]')?.dataset.searchResult;
  const entry = plannerMatches[index];
  if (!entry) return;
  plannerSearch.close();
  if (entry.kind==='events' || entry.kind==='tasks') return openRecordEditor(entry.kind,entry.row.id);
  if (entry.kind==='workspace') return openWorkspace(entry.row.type,entry.row);
  if (entry.kind==='wishes') {
    selectedWishList = wishListId(entry.row);
    changeTab('wishlist');
    const edit = $('wishItems').querySelector(`[data-wish-action="edit"][data-id="${CSS.escape(entry.row.id)}"]`);
    if (edit) return edit.click();
  }
  const destinations = {projects:['projetos','data-project-delete'],notes:['notas','data-id'],
    ideas:['notas','data-id'],fitness:['fitness','data-fit-delete'],work:['trabalho','data-id']};
  const destination = destinations[entry.kind];
  if (destination) {
    if (entry.kind==='work') company = entry.row.company;
    changeTab(destination[0]);
    const scope = {work:'workItems',notes:'notes',ideas:'notes',projects:'projectCards',fitness:'fitnessList'}[entry.kind];
    const anchor = $(scope)?.querySelector(`[${destination[1]}="${CSS.escape(entry.row.id)}"]`);
    if (anchor) {
      const target = anchor.closest('.item,.projectcard');
      const disclosure = target?.closest('details');
      if (disclosure) disclosure.open = true;
      target?.scrollIntoView({block:'center'});
      target?.classList.add('planner-highlight');
      return;
    }
  }
  const fields = ['description','desc','detail','body','notes','category','company','status','date'];
  $('plannerResultBody').innerHTML = `<h2>${esc(entry.title)}</h2><p class="muted">${esc(entry.group)}</p>
    ${fields.filter(key=>entry.row[key]).map(key=>`<p>${esc(entry.row[key])}</p>`).join('')}`;
  $('plannerResult').showModal();
};
