// Responsabilidade orçamentária separada do razão bancário. Metadados privados
// em workspaceSettings.financeResponsibility; nenhum lançamento é reescrito.
const RESPONSIBILITY_START='2027-01-01';
const RESPONSIBILITY_LABELS={mine:'Minha 100%',shared:'Compartilhada 50/50',caio:'Caio 100%'};
let financeResponsibilityFilter='all';

function financeResponsibilityConfig() {
  const settings=workspaceRecords('workspaceSettings')[0];
  const meta=settings?.financeResponsibility;
  return meta && typeof meta==='object' ? meta : {enabled:false, assignments:{}};
}
function financeResponsibilityEnabled() {return financeResponsibilityConfig().enabled===true;}
function financeResponsibilityEligible(row) {
  return row?.type==='finance' && row.direction==='Despesa' && row.status!=='Cancelada' && !row.archived &&
    typeof row.date==='string' && row.date>=RESPONSIBILITY_START;
}
function financeResponsibilityAssignment(row,config=financeResponsibilityConfig()) {
  const raw=config.assignments&&Object.hasOwn(config.assignments,row.id)?config.assignments[row.id]:null;
  return raw && typeof raw==='object' ? raw : {};
}
function financeResponsibilityOwner(row,config=financeResponsibilityConfig()) {
  if (!financeResponsibilityEligible(row)) return null;
  const owner=financeResponsibilityAssignment(row,config).owner;
  return Object.hasOwn(RESPONSIBILITY_LABELS,owner) ? owner : null;
}
function financeResponsibilityDefaultPayer(owner,config=financeResponsibilityConfig()) {
  return config.caioTransfersToKarol===true && ['shared','caio'].includes(owner) ? 'karol' : 'unknown';
}
function financeResponsibilityParts(row, config=financeResponsibilityConfig(), estimated=false) {
  const amount=amountInCents(estimated ? row.estimatedAmount : row.amount)*(row.cardRefund?-1:1);
  const owner=financeResponsibilityOwner(row,config);
  const entry=financeResponsibilityAssignment(row,config);
  // Um centavo ímpar fica na minha parte; a soma permanece integral.
  const mine=owner==='caio'?0:owner==='shared'?Math.sign(amount)*Math.ceil(Math.abs(amount)/2):
    owner==='mine'?amount:Math.max(0,amount);
  const caio=owner?amount-mine:0;
  const received=(Array.isArray(entry.receipts)?entry.receipts:[]).filter(item=>!item.voided)
    .reduce((sum,item)=>sum+amountInCents(item.amount),0);
  const payer=entry.payer||financeResponsibilityDefaultPayer(owner,config);
  return {amount,owner,mine,caio,received,payer,
    unallocated:owner?0:Math.min(0,amount),expected:payer==='karol' ? caio : 0};
}
function financeResponsibilityGroupKey(row) {
  return row.cardId ? JSON.stringify([row.cardId,row.date]) : 'direct:'+row.id;
}
function financeResponsibilityGroup(rows,config=financeResponsibilityConfig()) {
  const group=new Map();
  for(const row of rows.filter(financeResponsibilityEligible)){
    const part=financeResponsibilityParts(row,config), key=financeResponsibilityGroupKey(row);
    const sums=group.get(key)||{expected:0,received:0};
    sums.expected+=part.expected;
    sums.received+=part.received;
    group.set(key,sums);
  }
  return group;
}
function financeResponsibilityTotals(rows,config=financeResponsibilityConfig()) {
  const sums={gross:0,mine:0,caio:0,review:0,unallocated:0,expected:0,received:0,pending:0,excess:0,
    payerReview:0,estimateMine:0,estimateCaio:0};
  const eligible=rows.filter(financeResponsibilityEligible);
  for(const row of eligible){
    const part=financeResponsibilityParts(row,config);
    sums.gross+=part.amount;sums.mine+=part.mine;sums.caio+=part.caio;sums.unallocated+=part.unallocated;
    if(!part.owner)sums.review++;
    if(part.caio>0&&part.payer==='unknown')sums.payerReview++;
    if(row.amountKind==='variable'&&!row.amountConfirmed&&(row.amount===''||row.amount==null)){
      const estimate=financeResponsibilityParts(row,config,true);sums.estimateMine+=estimate.mine;sums.estimateCaio+=estimate.caio;
    }
  }
  for(const group of financeResponsibilityGroup(eligible,config).values()){
    const expected=Math.max(0,group.expected);
    sums.expected+=expected;sums.received+=group.received;
    sums.pending+=Math.max(0,expected-group.received);sums.excess+=Math.max(0,group.received-expected);
  }
  return sums;
}
function financeResponsibilityMonthRows(ledger,month) {
  return ledger.filter(row=>financeResponsibilityEligible(row)&&row.date.startsWith(month));
}
function financeResponsibilityFilterMatches(row) {
  if(!financeResponsibilityEnabled()||financeResponsibilityFilter==='all'||row.date<RESPONSIBILITY_START)return true;
  const owner=financeResponsibilityOwner(row);
  return financeResponsibilityFilter==='mine' ? owner==='mine'||owner==='shared'||!owner :
    financeResponsibilityFilter==='review' ? !owner : owner===financeResponsibilityFilter;
}
function financeResponsibilityToggleMarkup() {
  const enabled=financeResponsibilityEnabled();
  return `<div class="finance-resp-toggle"><button type="button" class="alt" data-finance-resp-action="toggle">${enabled?'Desativar divisão pessoal':'Ativar divisão pessoal'}</button>
  <small>${enabled?'Divisão orçamentária ativa. Desativar volta à visão anterior, sem apagar classificações ou repasses.':'Visão integral original. Ativar para separar minha parte e Caio a partir de janeiro/2027.'}</small></div>`;
}
function financeResponsibilityFilterMarkup() {
  return financeResponsibilityEnabled() ? `<label>Responsabilidade<select id="financeResponsibilityFilter">${[['all','Todas'],['mine','Minha parte + revisar'],['shared','Compartilhadas'],['caio','Caio'],['review','A revisar']].map(([value,label])=>`<option value="${value}" ${financeResponsibilityFilter===value?'selected':''}>${label}</option>`).join('')}</select></label>`:'';
}
function financeResponsibilitySummaryMarkup(rows, options={}) {
  if(!financeResponsibilityEnabled())return '';
  const t=financeResponsibilityTotals(rows);
  const fig=(label,cents,key)=>`<div><span>${label}</span><strong data-finance-resp-total="${key}">${money(cents)}</strong></div>`;
  return `<section class="finance-resp-summary" aria-label="Orçamento pessoal — por vencimento"><h3>${options.title||'Meu orçamento pessoal'}</h3>
  <div class="finance-resp-metrics">${fig('Integral das despesas',t.gross,'gross')}${fig('Minha parte',t.mine,'mine')}${fig('Parte Caio',t.caio,'caio')}${fig('Repasse previsto',t.expected,'expected')}${fig('Recebido',t.received,'received')}${fig('Repasse a receber',t.pending,'pending')}</div>
  <small>Valores da competência; a fatura e o saldo bancário continuam integrais. Repasse é controle separado, não receita. Previsto não significa já pago. ${financeResponsibilityConfig().caioTransfersToKarol?'A parte do Caio é repasse para mim por padrão. ':''}${t.review? t.review+' sem classificação entram integralmente na minha parte até revisão. ':''}${t.payerReview?t.payerReview+' com parte Caio precisam confirmar quem paga integralmente. ':''}${t.unallocated?'Estornos não classificados ficam fora da parte pessoal até revisão. ':''}${t.excess?'Repasse recebido acima do saldo previsto: '+money(t.excess)+'. Revisar o recebimento. ':''}${t.estimateMine||t.estimateCaio?'Estimativas adicionais (fora dos totais): minha parte '+money(t.estimateMine)+' · Caio '+money(t.estimateCaio)+'.':''}</small></section>`;
}
function financeResponsibilityIncome(ledger,month) {
  return ledger.filter(row=>row.type==='finance'&&row.direction==='Receita'&&!row.archived&&row.status!=='Cancelada'&&row.date?.startsWith(month)).reduce((sum,row)=>sum+amountInCents(row.amount),0);
}
function financeResponsibilityInvoiceSummary(invoice) {
  if(!financeResponsibilityEnabled()||invoice.date<RESPONSIBILITY_START)return '';
  const t=financeResponsibilityTotals(invoice.charges);
  return `<span class="finance-resp-invoice" aria-label="Divisão do orçamento da fatura">Minha parte <b>${money(t.mine)}</b> · Caio <b>${money(t.caio)}</b> · Repasse a receber <b>${money(t.pending)}</b>${t.review?' · '+t.review+' a revisar':''}</span>`;
}
// The integral overview remains identical for every month; personal budget lives beside expense origin.
function financeResponsibilityOverview(month,ledger) {
  if(!financeResponsibilityEnabled()||month<'2027-01')return '';
  const monthRows=financeResponsibilityMonthRows(ledger,month), income=financeResponsibilityIncome(ledger,month), total=financeResponsibilityTotals(monthRows);
  return financeResponsibilitySummaryMarkup(monthRows)+`<div class="finance-resp-budget-balance">Receitas por vencimento <b>${money(income)}</b> · Saldo antes da divisão <b>${money(income-total.gross)}</b> · Meu saldo orçamentário <b>${money(income-total.mine)}</b><small>Planejamento por competência, independente do saldo bancário e de repasses.</small></div>`;
}
function financeResponsibilityProjection(month,ledger) {
  if(!financeResponsibilityEnabled()||month<'2027-01')return '';
  const future=[1,2,3].map(offset=>{
    const target=datePlusMonths(month+'-01',offset).slice(0,7), t=financeResponsibilityTotals(financeResponsibilityMonthRows(ledger,target));
    return `<div><span>${esc(parse(target+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))}</span><small>Integral ${money(t.gross)} · Minha parte ${money(t.mine)}${t.estimateMine?' + estim. '+money(t.estimateMine):''} · Caio ${money(t.caio)} · Meu saldo ${money(financeResponsibilityIncome(ledger,target)-t.mine)}</small></div>`;
  }).join('');
  return `<section class="finance-resp-projection"><h4>Projeção pessoal dos próximos 3 meses (por vencimento)</h4>${future}</section>`;
}
function financeResponsibilityOriginSummary(month,rows) {
  if(!financeResponsibilityEnabled()||month<'2027-01')return '';
  const t=financeResponsibilityTotals(rows);
  if(!rows.length)return '';
  return `<span class="finance-resp-invoice" aria-label="Divisão do orçamento por competência">Divisão integral dos lançamentos: Minha parte <b>${money(t.mine)}</b> · Caio <b>${money(t.caio)}</b>${t.review?' · '+t.review+' a revisar':''}${t.estimateMine||t.estimateCaio?' · estimativas adicionais: minha parte '+money(t.estimateMine)+' / Caio '+money(t.estimateCaio):''}</span>`;
}
function financeResponsibilityTag(row) {
  if(!financeResponsibilityEnabled()||!financeResponsibilityEligible(row))return '';
  const p=financeResponsibilityParts(row);
  return `<span class="finance-resp-tag ${p.owner||'review'}">${p.owner?RESPONSIBILITY_LABELS[p.owner]:'A revisar'}</span>`;
}
function financeResponsibilityControls(row) {
  if(!financeResponsibilityEnabled()||!financeResponsibilityEligible(row))return '';
  const p=financeResponsibilityParts(row), defaultTransfer=financeResponsibilityConfig().caioTransfersToKarol===true;
  const button=(action,text,value='',active=false)=>`<button type="button" class="alt ${active?'finance-resp-selected':''}" data-finance-resp-action="${action}" data-finance-resp-id="${esc(row.id)}" data-finance-resp-value="${esc(value)}" aria-pressed="${active}">${text}</button>`;
  const series=(row.series||row.seriesCreated)?row.series||row.id:null;
  return `<div class="finance-resp-control"><div class="finance-resp-options">${Object.entries(RESPONSIBILITY_LABELS).map(([value,label])=>button('owner',label,value,p.owner===value)).join('')}</div>
    <small>${p.owner?'Minha parte '+money(p.mine)+' · Caio '+money(p.caio):'Sem classificação: valor integral considerado para mim.'}</small>
    ${p.owner&&p.owner!=='mine'?`<div class="finance-resp-options finance-resp-payer"><span>${defaultTransfer?'Como Caio acerta a parte dele?':'Quem paga integral?'}</span>${button('payer',defaultTransfer?'Ele me repassa':'Eu','karol',p.payer==='karol')}${button('payer',defaultTransfer?'Sem repasse':'Outro / não pago integral','other',p.payer==='other')}${button('payer','A confirmar','unknown',p.payer==='unknown')}</div>`:''}
    ${p.payer==='karol'&&p.caio>0?`<small>Repasse previsto ${money(p.caio)} · recebido ${money(p.received)} (controle separado)</small>${button('receive','Registrar repasse recebido')}`:''}
    ${p.received>0?button('undo-receipt','Desfazer último recebimento'):''}
    ${series&&p.owner?button('series','Aplicar às próximas da série'):''}
    ${p.owner?button('owner','Voltar a revisar','review'):''}</div>`;
}
function financeResponsibilityStore(change) {
  const settings=workspaceRecords('workspaceSettings')[0];
  const config=financeResponsibilityConfig();
  const updated={...config, ...change, assignments:change.assignments||config.assignments||{}};
  const next={...(settings||{}),id:settings?.id||'workspaceSettings',type:'workspaceSettings',name:settings?.name||'Preferências',persisted:true,financeResponsibility:updated};
  data.workspace=data.workspace.filter(row=>row.id!==next.id).concat(next);
  save();
}
function financeResponsibilitySeriesTargets(row,ledger,invoices,config=financeResponsibilityConfig()) {
  if(!row.series&&!row.seriesCreated)return [];
  const parent=row.series||row.id;
  return ledger.filter(candidate=>financeResponsibilityEligible(candidate)&&candidate.id!==row.id&&candidate.series===parent&&
    candidate.date>row.date&&candidate.date>=today()&&candidate.status==='Prevista'&&
    !financeResponsibilityParts(candidate,config).received&&!invoices.some(inv=>inv.cardId===candidate.cardId&&inv.date===candidate.date&&inv.paid>0));
}
function financeResponsibilityReceiptLimit(row,ledger,config=financeResponsibilityConfig()) {
  const part=financeResponsibilityParts(row,config);
  if(part.payer!=='karol'||part.caio<=0||!financeResponsibilityEligible(row))return 0;
  const group=financeResponsibilityGroup(ledger,config).get(financeResponsibilityGroupKey(row))||{expected:0,received:0};
  return Math.max(0,Math.min(part.caio-part.received,Math.max(0,group.expected)-group.received));
}
async function financeResponsibilityAction(node) {
  if(location.origin==='https://karolinemonteiro66-lgtm.github.io'&&(!sync||sync.user!==cloudUser?.id||!await checkWorkspaceAccess(sync.user)))return;
  const config=financeResponsibilityConfig(),action=node.dataset.financeRespAction;
  if(action==='toggle'){
    financeResponsibilityFilter='all';return financeResponsibilityStore({enabled:!config.enabled});
  }
  if(!config.enabled)return;
  const ledger=workspaceRecords('finance'),row=ledger.find(rec=>rec.id===node.dataset.financeRespId);
  if(!financeResponsibilityEligible(row))return;
  const assignments=Object.assign(Object.create(null),config.assignments||{}),prev={...financeResponsibilityAssignment(row,config)};
  const update=(id,value)=>assignments[id]=value;
  const value=node.dataset.financeRespValue;
  if(action==='owner'&&(Object.hasOwn(RESPONSIBILITY_LABELS,value)||value==='review')){
    const owner=value==='review'?null:value;
    const payer=prev.payer==='other'?'other':financeResponsibilityDefaultPayer(owner,config)==='karol'?'karol':prev.payer||'unknown';
    update(row.id,{...prev,owner,payer,source:'manual'});
  }else if(action==='payer'&&['karol','other','unknown'].includes(value)){
    update(row.id,{...prev,payer:value,source:'manual'});
  }else if(action==='series'){
    if(!financeResponsibilityOwner(row,config))return;
    const future=financeResponsibilitySeriesTargets(row,ledger,financeInvoices(ledger,workspaceRecords('cardPayment')),config);
    if(!future.length)return alert('Não há ocorrências futuras e pendentes desta mesma série.');
    if(!confirm('Aplicar a responsabilidade a '+future.length+' ocorrência(s) futuras desta mesma série? A fatura, valores e pagamentos não mudam.'))return;
    for(const item of future){
      const prior=financeResponsibilityAssignment(item,config);
      const defaultPayer=financeResponsibilityDefaultPayer(prev.owner,config);
      update(item.id,{...prior,owner:prev.owner,payer:(item.cardId||'')===(row.cardId||'')&&(item.method||'')===(row.method||'')?prev.payer||defaultPayer:defaultPayer,source:'manual-series'});
    }
  }else if(action==='receive'){
    const max=financeResponsibilityReceiptLimit(row,ledger,config);
    if(max<1)return alert('Não há repasse disponível a receber para este lançamento.');
    const raw=prompt('Valor recebido do Caio (máximo '+money(max)+'):',(max/100).toFixed(2).replace('.',','));
    if(raw===null)return;
    const amount=amountInCents(raw.trim());
    if(amount<1||amount>max)return alert('Informe um valor positivo até '+money(max)+'.');
    const date=prompt('Data em que recebeu (AAAA-MM-DD):',today());
    if(date===null)return;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parse(date).getTime())||iso(parse(date))!==date||date>today())return alert('Informe uma data válida até hoje.');
    update(row.id,{...prev,receipts:[...(prev.receipts||[]),{id:uid(),date,amount:(amount/100).toFixed(2),voided:false}]});
  }else if(action==='undo-receipt'){
    const last=[...(prev.receipts||[])].reverse().find(receipt=>!receipt.voided);
    if(!last||!confirm('Desfazer este recebimento no controle de repasse? Nenhuma receita ou fatura será alterada.'))return;
    update(row.id,{...prev,receipts:(prev.receipts||[]).map(receipt=>receipt.id===last.id?{...receipt,voided:true}:receipt)});
  }else return;
  financeResponsibilityStore({assignments});
}
