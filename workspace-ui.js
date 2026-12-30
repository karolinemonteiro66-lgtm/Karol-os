const field = (key, label, kind = 'text', options = {}) => ({ key, label, kind, ...options });
const listField = (key, label, choices) => field(key,label,'select',{choices});
const dates = (...pairs) => pairs.map(([key,label]) => field(key,label,'date'));
const cash = (...pairs) => pairs.map(([key,label]) => field(key,label,'money'));
const textFields = (...pairs) => pairs.map(([key,label]) => field(key,label));
const notes = field('notes','Observações','textarea');
const priority = field('important','Destacar como prioridade','checkbox');
const reminderFields = [field('remind','Lembrar no aplicativo','checkbox'),field('lead','Antecedência em dias','number'),field('remindTime','Horário do aviso','time')];

const workspaceTypes = {
  follow: { title:'Aguardando retorno', name:'Assunto', fields:[
    ...textFields(['person','Pessoa ou empresa'],['category','Categoria']),
    listField('area','Área',['Pessoal','Saúde & bebê','Matteo','Inglês','Negócios','Finanças','Casa']),
    listField('status','Status',followStages), ...dates(['started','Data de início'],['date','Prazo esperado'],['followDate','Cobrar em']),
    field('action','Próxima ação'), priority, field('checklist','Mostrar cobrança no checklist','checkbox'),
    field('url','Link','url'), notes, ...reminderFields ], history:true },
  opportunity: { title:'Minhas oportunidades', name:'Cargo ou serviço', fields:[
    ...textFields(['companyName','Empresa'],['platform','Plataforma'],['recruiter','Recrutador'],['contact','Contato']),
    field('url','Link da oportunidade','url'), listField('status','Etapa',opportunityStages),
    ...dates(['found','Identificada em'],['applied','Candidatura enviada em']),
    ...textFields(['contract','Modalidade de contratação'],['hours','Jornada e disponibilidade']),
    listField('location','Local de trabalho',['','Remoto','Híbrido','Presencial']),
    ...cash(['amount','Remuneração divulgada'],['desired','Pretensão salarial']),
    ...['Responsabilidades','Requisitos','Benefícios','Pontos positivos','Pontos negativos','Compatibilidade','Motivo de descarte'].map((label,index) =>
      field(['duties','requirements','benefits','pros','cons','fit','discard'][index],label,'textarea')),
    ...dates(['interview','Entrevista'],['date','Prazo de retorno']),field('time','Horário da entrevista','time'),
    field('action','Próxima ação'), priority, notes, ...reminderFields ], history:true },
  preferences: { title:'Preferências profissionais', name:'Nome', fixed:'preferences', fields:[
    ...textFields(['contract','Contratação'],['location','Local'],['activities','Atividades'],['roles','Cargos'],
      ['exclusive','Exclusividade'],['contact','Atendimento'],['availability','Disponibilidade'],['english','Inglês']),
    ...cash(['amount','Remuneração mínima'],['consulting','Consultoria recorrente mínima']) ] },
  finance: { title:'Receitas e despesas', name:'Descrição', fields:[
    listField('direction','Tipo',['Despesa','Receita']),field('category','Categoria','financeCategory'),field('origin','Origem ou favorecido'),
    listField('nature','Tipo de gasto',['','Fixo','Variável']), field('cardId','Cartão','card'),
    ...dates(['purchaseDate','Data da compra no cartão'],['invoiceOverride','Ajustar vencimento da fatura']),field('cardRefund','Estorno no cartão','checkbox'),
    ...cash(['amount','Valor (R$)']), ...dates(['date','Previsão ou vencimento'],['realized','Data de recebimento ou pagamento']),
    listField('status','Status',['Prevista','Realizada','Cancelada']),field('method','Forma de pagamento','financeMethod'),
    listField('cadence','Recorrência',['Única','Mensal','Semanal','Anual','Parcelada']),field('occurrences','Número de lançamentos (até 60)','number'),field('recurrenceEnd','Encerrar recorrência em','date'),
    priority, notes, ...reminderFields ] },
  card: { title:'Cartões', name:'Apelido do cartão', fields:[
    field('closingDay','Dia de fechamento','number'),field('dueDay','Dia de vencimento','number'),
    listField('closingRule','Compra no dia do fechamento',['Nesta fatura','Próxima fatura']),
    listField('dueCycle','Mês do vencimento',['Automático','Mês seguinte']),
    field('cycleExceptions','Exceções: fechamento e vencimento (AAAA-MM-DD, AAAA-MM-DD por linha)','textarea'),...cash(['limit','Limite informado']),notes ] },
  financeCategory: { title:'Categorias financeiras', name:'Nome da categoria', fields:[] },
  financeMethod: { title:'Formas de pagamento', name:'Nome da forma de pagamento', fields:[
    listField('classification','Comportamento',['Pagamento direto','Crédito']) ] },
  cardPayment: { title:'Pagamento da fatura', name:'Descrição', fields:[
    ...cash(['amount','Valor pago']),...dates(['realized','Data do pagamento']),notes ] },
  debt: { title:'Financiamentos e dívidas', name:'Descrição da dívida', fields:[
    field('creditor','Credor'), ...cash(['amount','Valor original'],['balance','Saldo devedor informado'],['installment','Valor da parcela']),
    listField('confidence','Tipo de saldo',['Informado','Estimado','Confirmado']), ...dates(['date','Próximo vencimento']),
    field('totalInstallments','Total de parcelas','number'),field('paidInstallments','Parcelas pagas','number'),
    field('lateInstallments','Parcelas atrasadas','number'),field('deal','Propostas de negociação','textarea'), notes ], history:true },
  goal: { title:'Metas financeiras', name:'Nome da meta', fields:[
    ...cash(['amount','Valor desejado'],['initial','Valor acumulado inicial']),...dates(['date','Prazo']),priority,notes ], history:true },
  company: { title:'Empresas', name:'Nome da empresa', fields:[
    ...textFields(['service','Serviço prestado'],['contact','Contato'],['routine','Rotinas']),...cash(['amount','Honorários padrão']),
    field('paymentDay','Dia de pagamento','number'),field('team','Habilitar colaboradores','checkbox'),
    field('marketing','Habilitar marketing','checkbox'),field('rules','Regras internas e operacionais','textarea'),notes ] },
  operations: { title:'Gestão da empresa', name:'Título', fields:[
    listField('category','Tipo',['Tarefa','Entrega','Pendência','Rotina','Ocorrência','Publicação','Relatório','Tráfego pago']),
    listField('status','Status',['Planejada','Em andamento','Aguardando','Concluída']),field('person','Responsável'),
    ...dates(['date','Data ou prazo']),field('time','Horário','time'),
    listField('cadence','Recorrência',['Única','Semanal','Mensal','Anual']),field('occurrences','Número de ocorrências (até 60)','number'),
    field('url','Link de referência','url'),field('result','Resultado, legenda ou orientação','textarea'),priority,notes,...reminderFields ], history:true },
  staff: { title:'Colaboradores', name:'Nome', fields:[
    ...textFields(['role','Função'],['hours','Jornada'],['shift','Turno'],['contract','Contratação']),
    ...dates(['date','Admissão']),...cash(['amount','Salário ou diária']),notes ], history:true },
  baby: { title:'Matteo', name:'Item ou atividade', fields:[
    listField('category','Lista',['Enxoval','Quarto','Chá de bebê','Mala · Bebê','Mala · Mãe','Mala · Acompanhante','Mala · Documentos','Mala · Extras','Pós-parto','Memória']),
    listField('status','Status',['Planejado','Em andamento','Confirmado','Comprado','Concluído']),field('person','Convidado, fornecedor ou responsável'),field('subcategory','Categoria ou grupo'),
    field('measure','Medidas'),field('steps','Etapas, decoração ou lembrancinhas','textarea'),field('confirmation','Confirmação ou etapa atual'),
    field('reference','Marco ou referência de memória'),
    ...dates(['date','Data ou prazo']),field('time','Horário','time'),field('quantity','Quantidade desejada','number'),
    field('bought','Quantidade comprada','number'),...cash(['amount','Valor previsto'],['paid','Valor pago']),
    field('url','Link de referência','url'),priority,notes,...reminderFields ] },
  babySettings: { title:'Fase do Matteo', name:'Nome', fixed:'babySettings', fields:[
    listField('phase','Fase',['Gestação','Após o nascimento']) ] },
  workspaceSettings: { title:'Organização da central', name:'Preferências', fixed:'workspaceSettings', fields:[
    field('hideFollow','Ocultar Aguardando retorno','checkbox'),field('hideOpportunities','Ocultar Minhas oportunidades','checkbox'),
    field('hideFinance','Ocultar financeiro pessoal','checkbox'),field('hideBaby','Ocultar Matteo','checkbox'),
    field('areas','Áreas a arquivar (uma por linha)','textarea') ] },
  history: { title:'Registrar atualização', name:'Resumo', fields:[
    listField('category','Tipo',['Contato','Entrevista','Pagamento','Contribuição','Adiantamento','Hora extra','Feriado','Falta','Consumo','Desconto','Ocorrência']),
    ...dates(['date','Data']),...cash(['amount','Valor confirmado (opcional)']),notes ] }
};

let workspaceEditor;
let workspaceFilter = {};
let financeMonth = '';
let financeSection = 'overview';
let financeStatus = '';
let financeOrder = 'date';
let financeUndo = null;
let babySection = '';
let workspaceComparison = new Set();
let workspaceHidden = new Set();
let workspaceRefresh;

const defaultFinanceMethods = ['Pix','Dinheiro','Cartão de crédito','Cartão de débito','Boleto','Transferência'];
const financeOptionKey = value=>String(value || '').normalize('NFD').replace(/\p{M}/gu,'')
  .trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
function financeOptions(type) {
  const methods = type==='financeMethod';
  const key = methods?'method':'category';
  const defaults = new Map((methods?defaultFinanceMethods:[]).map(name=>[financeOptionKey(name),{
    id:type+':'+financeOptionKey(name),type,name,classification:name==='Cartão de crédito'?'Crédito':'Pagamento direto'
  }]));
  for (const row of workspaceRecords('finance')) {
    const name = row[key];
    if (name && !defaults.has(financeOptionKey(name))) defaults.set(financeOptionKey(name),{
      id:type+':'+financeOptionKey(name),type,name,classification:row.cardId?'Crédito':'Pagamento direto'
    });
  }
  for (const row of workspaceRecords(type)) {
    if (row.originalName) defaults.delete(financeOptionKey(row.originalName));
    defaults.set(financeOptionKey(row.name),row);
  }
  return [...defaults.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}

function creditFinanceMethod(value, existing) {
  if (!value) return false;
  if (existing?.cardId && value===existing.method) return true;
  return financeOptions('financeMethod').find(row=>financeOptionKey(row.name)===financeOptionKey(value))?.classification==='Crédito';
}

function workspaceInput(spec, value = '') {
  const id = 'workspace-' + spec.key;
  if (['financeMethod','financeCategory'].includes(spec.kind)) {
    const names = financeOptions(spec.kind).filter(row=>!row.archived || row.name===value).map(row=>row.name);
    if (value && !names.includes(value)) names.push(value);
    return `<label for="${id}">${esc(spec.label)}<select id="${id}" name="${spec.key}"><option value="">Selecione</option>
      ${names.map(name=>`<option ${name===value?'selected':''}>${esc(name)}</option>`).join('')}</select>
      <button type="button" class="alt" data-finance-add-option="${spec.kind}">Adicionar ${spec.kind==='financeMethod'?'forma':'categoria'}</button></label>`;
  }
  const prefix = `<label for="${id}">${esc(spec.label)}`;
  if (spec.kind === 'checkbox') return `<label class="checkline"><input id="${id}" name="${spec.key}" type="checkbox" ${value ? 'checked' : ''}>${esc(spec.label)}</label>`;
  if (spec.kind === 'card') {
    const cards = workspaceRecords('card').filter(card=>!card.archived || card.id===value);
    return `${prefix}<select id="${id}" name="${spec.key}"><option value="">Sem cartão</option>${cards.map(card=>
      `<option value="${esc(card.id)}" ${card.id===value?'selected':''}>${esc(card.name)}</option>`).join('')}</select></label>`;
  }
  if (spec.kind === 'select') return `${prefix}<select id="${id}" name="${spec.key}">${spec.choices.map(choice =>
    `<option value="${esc(choice)}" ${value === choice ? 'selected' : ''}>${esc(spec.key === 'area' ? areaLabel(choice) : choice)}</option>`).join('')}</select></label>`;
  if (spec.kind === 'textarea') return `${prefix}<textarea id="${id}" name="${spec.key}" maxlength="4000">${esc(value)}</textarea></label>`;
  const number = spec.kind === 'number' || spec.kind === 'money';
  return `${prefix}<input id="${id}" name="${spec.key}" type="${spec.kind === 'money' ? 'number' : spec.kind}"
    value="${esc(value)}" ${number ? 'min="0" max="999999999"' : 'maxlength="500"'}
    ${spec.kind === 'money' ? 'step="0.01"' : ''} ${spec.key === 'name' ? 'required' : ''}></label>`;
}

function financeHasSeries(record) {
  if (!record) return false;
  if (record.series || record.seriesCreated || workspaceRecords('finance').some(row=>row.series===record.id)) return true;
  return Array.from({length:59},(_,index)=>recordKey('workspace',record.id + ':' + (index + 1)))
    .some(key=>sync?.versions?.[key]);
}

async function openWorkspace(type, existing, seed = {}) {
  const spec = workspaceTypes[type];
  if (!spec) return;
  // A prévia local permite ensaios. O tráfego de produção exige a conta já vinculada.
  if (location.origin === 'https://karolinemonteiro66-lgtm.github.io' &&
      (!sync || sync.user !== cloudUser?.id || !await checkWorkspaceAccess(sync.user))) {
    alert('A central está disponível somente para a conta autorizada.');
    return;
  }
  if ($('workspaceDialog').open) return;
  const current = { ...seed, ...existing };
  if (type==='finance' && current.cardId && !current.method) current.method = 'Cartão de crédito';
  workspaceEditor = { type, existing, seed };
  $('workspaceEditTitle').textContent = spec.title;
  let fields = spec.fixed ? spec.fields : [field('name',spec.name), ...spec.fields];
  if (type === 'finance') {
    const income = current.direction === 'Receita';
    $('workspaceEditTitle').textContent = income ? 'Receita' : 'Despesa';
    const expenseKeys = ['nature','cardId','purchaseDate','invoiceOverride','cardRefund','method'];
    fields = fields.filter(input=>input.key !== 'direction' && (!income || !expenseKeys.includes(input.key)))
      .map(input=>{
        if (input.key === 'origin') return {...input,label:income ? 'Origem da receita' : 'Favorecido'};
        if (input.key === 'date') return {...input,label:income ? 'Data prevista' : 'Vencimento'};
        if (input.key === 'realized') return {...input,label:income ? 'Data do recebimento' : 'Data do pagamento'};
        if (income && input.key === 'cadence') return {...input,choices:input.choices.filter(choice=>choice!=='Parcelada')};
        return input;
      });
    if (financeHasSeries(existing)) {
      fields = fields.filter(input=>!['cadence','occurrences','recurrenceEnd'].includes(input.key));
      if (existing?.cadence!=='Parcelada' && (existing?.series || existing?.seriesCreated)) {
        fields.push(field('applyFinanceFuture','Aplicar descrição, categoria e valor às ocorrências futuras em aberto','checkbox'));
      }
    } else if (existing) {
      fields = fields.map(input=>input.key==='cadence' ? {...input,choices:input.choices.filter(choice=>choice!=='Parcelada')} : input);
      fields.push(field('generateSeries','Criar os lançamentos futuros ao salvar','checkbox'));
    }
  }
  if (type === 'history' && data.workspace.find(row=>row.id===current.parent)?.type === 'staff') {
    fields = fields.map(input=>input.key==='notes'?{...input,label:'Observações e referência da validação'}:input);
  }
  if (type === 'operations' && !companyDirectory().find(row=>row.key===current.companyKey)?.marketing) {
    fields = fields.map(input=>input.key === 'category' ? {...input, choices:input.choices.filter(choice =>
      !['Publicação','Relatório','Tráfego pago'].includes(choice) || choice===current.category)} : input);
  }
  const renderFields = inputs => inputs.map(input=>workspaceInput(input,current[input.key])).join('');
  if (type === 'finance') {
    const primary = ['name','amount','date','purchaseDate','status','realized'];
    if (current.direction!=='Receita') primary.push('category','method','cardId','invoiceOverride','cadence','occurrences','generateSeries','recurrenceEnd');
    const order = ['name','amount','category','method','cardId','purchaseDate','invoiceOverride','date','status','realized','generateSeries','cadence','occurrences'];
    fields.sort((a,b)=>(order.indexOf(a.key)+1 || 99)-(order.indexOf(b.key)+1 || 99));
    $('workspaceFields').innerHTML = renderFields(fields.filter(input=>primary.includes(input.key))) +
      `<details class="finance-more"><summary>Mais opções</summary><div class="finance-extra-fields">${renderFields(fields.filter(input=>!primary.includes(input.key)))}</div></details>`;
    $('workspaceFields').insertAdjacentHTML('beforeend','<p id="financeRepeatPreview" class="muted" aria-live="polite" hidden></p>');
    updateFinanceFields();
  } else {
    $('workspaceFields').innerHTML = renderFields(fields);
  }
  $('workspaceDialog').showModal();
}

function updateFinanceFields() {
  const value = key => $('workspace-' + key)?.value;
  const credit = creditFinanceMethod(value('method'),workspaceEditor.existing);
  const card = credit && workspaceRecords('card').find(row=>row.id===value('cardId'));
  for (const [key, visible] of [
    ['recurrenceEnd',['Semanal','Mensal','Anual'].includes(value('cadence'))],
    ['cardId',credit], ['purchaseDate',card], ['invoiceOverride',card], ['cardRefund',card], ['date',!credit],
    ['status',!credit], ['realized',!credit && value('status')==='Realizada'],
    ['occurrences',value('cadence') && value('cadence')!=='Única' &&
      (!$('workspace-generateSeries') || $('workspace-generateSeries').checked)],
    ['lead',$('workspace-remind').checked], ['remindTime',$('workspace-remind').checked]
  ]) {
    const control = $('workspace-' + key);
    if (!control) continue;
    control.closest('label').hidden = !visible;
    control.disabled = !visible;
  }
  const countInput = $('workspace-occurrences');
  if (countInput) {
    countInput.min = 2;
    countInput.max = 60;
    countInput.required = !countInput.disabled && !value('recurrenceEnd');
  }
  const preview = $('financeRepeatPreview');
  const cadence = value('cadence');
  const amountLabel = $('workspace-amount').closest('label');
  amountLabel.firstChild.textContent = cadence==='Parcelada' ? 'Valor total da compra (R$)' : 'Valor (R$)';
  const end = value('recurrenceEnd');
  const start = value('purchaseDate') || value('date');
  const requested = Number(countInput?.value || (end && start ? 60 : 0));
  const count = end && start && ['Semanal','Mensal','Anual'].includes(cadence)
    ? Array.from({length:Math.min(60,Math.max(0,Math.trunc(requested)))},(_,index)=>index)
      .filter(index=>index===0 || occurrenceDate(start,cadence,index)<=end).length : requested;
  const purchaseDate = value('purchaseDate');
  const cycle = card && purchaseDate ? financeCardCycle(purchaseDate,card) : null;
  const previous = workspaceEditor.existing;
  const preserveDue = previous?.cardId===card?.id && previous?.purchaseDate===purchaseDate &&
    (previous?.invoiceOverride || '')===(value('invoiceOverride') || '');
  const date = cycle ? (preserveDue ? previous.date : value('invoiceOverride') || cycle.due) : value('date');
  const repeated = !countInput?.disabled && cadence && cadence!=='Única' && Number.isInteger(count) && count>=2 && count<=60;
  preview.hidden = !date || (!cycle && !repeated);
  if (!preview.hidden) {
    const dates = Array.from({length:repeated?Math.min(count,3):1},(_,index)=>index===0 ? date :
      cycle && cadence!=='Parcelada' ? financeCardCycle(occurrenceDate(purchaseDate,cadence,index),card).due :
      occurrenceDate(date,cadence,index,card,Boolean(value('invoiceOverride'))));
    const formatted = dates.map(day=>day.split('-').reverse().join('/')).join(', ');
    const remaining = repeated ? count - dates.length : 0;
    const amount = amountInCents(value('amount'));
    const installmentText = cadence==='Parcelada' && repeated && amount>=count
      ? ' · Parcela entre '+money(Math.floor(amount/count))+' e '+money(Math.ceil(amount/count)) : '';
    preview.textContent = (cycle?'Vencimento da fatura: ':'Vencimentos: ') + formatted + (remaining ? ' e mais ' + remaining : '') + installmentText;
  }
}

function occurrenceDate(date, cadence, index, card, manual = false) {
  if (cadence==='Semanal' && !card) {
    const week = parse(date);
    week.setDate(week.getDate() + 7 * index);
    return iso(week);
  }
  const anchor = card && !manual ? date.slice(0,8) + pad(Number(card.dueDay)) : date;
  return datePlusMonths(anchor,index * (cadence==='Anual' ? 12 : 1));
}

function saveWorkspace(event) {
  event.preventDefault();
  const { type, existing, seed } = workspaceEditor;
  const spec = workspaceTypes[type];
  const form = new FormData(event.target);
  const current = existing && data.workspace.find(record => record.id === existing.id);
  if (existing && !current && existing.persisted) return alert('Este registro foi removido em outro aparelho.');
  const record = { ...seed, ...existing, id: existing?.id || spec.fixed || uid(), type, persisted:true };
  if(type==='workspaceSettings' && current?.financeResponsibility) record.financeResponsibility=current.financeResponsibility;
  for (const input of [field('name','Nome'), ...spec.fields]) {
    if (!form.has(input.key) && input.kind !== 'checkbox') continue;
    record[input.key] = input.kind === 'checkbox' ? form.has(input.key) : String(form.get(input.key)).trim();
  }
  if (!spec.fixed && !record.name) return;
  if (record.url && !safeStoreUrl(record.url)) return alert('Use um link HTTP ou HTTPS.');
  if (['financeCategory','financeMethod'].includes(type)) {
    if (financeOptions(type).some(row=>row.id!==record.id && financeOptionKey(row.name)===financeOptionKey(record.name))) {
      return alert('Já existe uma opção com esse nome.');
    }
    if (existing?.name && existing.name!==record.name) record.originalName ||= existing.name;
  }
  if (type === 'card' && ![record.closingDay,record.dueDay].every(value=>/^(?:[1-9]|[12]\d|3[01])$/.test(value))) {
    return alert('Informe dias de fechamento e vencimento entre 1 e 31.');
  }
  if (type==='card' && record.cycleExceptions && parseCardExceptions(record.cycleExceptions).size!==
      record.cycleExceptions.split(/\r?\n/).filter(line=>line.trim()).length) {
    return alert('Informe um fechamento e um vencimento válidos por linha, com um único fechamento por mês.');
  }
  if (type==='cardPayment' && !existing) {
    const invoice = financeInvoices(workspaceRecords('finance'),workspaceRecords('cardPayment'))
      .find(item=>item.cardId===record.cardId && item.date===record.date);
    if (!invoice || amountInCents(record.amount)>invoice.total-invoice.paid) {
      return alert('O pagamento não pode ultrapassar o saldo atual da fatura.');
    }
  }
  if (type === 'cardPayment' && (!record.realized || record.realized > today() || amountInCents(record.amount) <= 0)) {
    return alert('Informe a data efetiva e o valor do pagamento.');
  }
  if (type === 'finance') {
    if (form.has('method')) {
      const credit = creditFinanceMethod(record.method,existing);
      if (credit && !record.cardId) return alert('Selecione o cartão de crédito.');
      if (!credit) Object.assign(record,{cardId:'',invoiceOverride:'',purchaseDate:'',invoiceClosing:'',cardRefund:false});
    }
    record.direction ||= 'Despesa';
    record.status ||= 'Prevista';
  }
  if (type === 'finance' && record.cardId) {
    const card = workspaceRecords('card').find(row=>row.id===record.cardId);
    if (!card || record.direction !== 'Despesa' || !record.purchaseDate) return alert('Informe um cartão, a data da compra e o tipo Despesa.');
    if (!existing || existing.cardId!==record.cardId || existing.purchaseDate!==record.purchaseDate ||
        (existing.invoiceOverride || '')!==(record.invoiceOverride || '')) {
      const cycle = financeCardCycle(record.purchaseDate,card);
      record.date = record.invoiceOverride || cycle.due;
      record.invoiceClosing = record.invoiceOverride ? '' : cycle.closing;
    }
    if (record.cardRefund && record.cadence && record.cadence!=='Única') return alert('Registre o estorno como lançamento único.');
    record.status = record.status === 'Cancelada' ? record.status : 'Prevista';
    record.realized = '';
  }
  if (type==='finance' && current?.cardId && (record.date!==current.date || record.cardId!==current.cardId)) {
    const invoice = financeInvoices(workspaceRecords('finance'),workspaceRecords('cardPayment'))
      .find(item=>item.cardId===current.cardId && item.date===current.date);
    if ((invoice?.paid || current.date<today()) &&
        !confirm('Este lançamento pertence a uma fatura passada ou com pagamento registrado. Confirma alterar apenas o vínculo da compra?')) return;
  }
  if (type === 'finance' && (!record.date || amountInCents(record.amount) <= 0)) return alert('Informe uma data e um valor positivo.');
  if (type==='finance' && record.amountKind==='variable' && amountInCents(record.amount)>0) {
    record.amountConfirmed = true;
  }
  if (type==='finance' && current?.partialPayments?.length && (record.cardId || record.status==='Cancelada' ||
      amountInCents(record.amount)<current.partialPayments.reduce((sum,part)=>sum+amountInCents(part.amount),0))) {
    return alert('Este lançamento tem baixas parciais. Preserve o valor já realizado e a forma de pagamento.');
  }
  if (type === 'finance' && record.status === 'Realizada' && (!record.realized || record.realized > today())) return alert('Informe a data em que o valor foi efetivamente realizado.');
  record.updated = new Date().toISOString();
  const merged = current && existing ? mergeValues(existing, record, current) : {local:record};
  if (merged.conflict && !confirm('O mesmo campo mudou em outro aparelho. Usar o valor digitado neste formulário?')) return;
  if (type === 'finance' && existing && form.has('generateSeries') && current && financeHasSeries(current)) {
    return alert('Já existem lançamentos vinculados à série.');
  }
  const startingRecurrence = !existing || (type === 'finance' && form.has('generateSeries') && form.has('cadence'));
  const installment = type === 'finance' && startingRecurrence && record.cadence === 'Parcelada';
  if (installment && existing) return alert('Para dividir um valor em parcelas, crie uma compra parcelada.');
  if (installment && record.status === 'Realizada') return alert('Cadastre o parcelamento como previsto e confirme cada parcela ao pagar.');
  const related = record.source && data.workspace.find(row => row.type === type && row.source === record.source && row.id !== record.id);
  if (related) return alert('Já existe um registro vinculado a este item.');
  const next = merged.local;
  if (type==='finance' && next.quickSettlement && (next.status!=='Realizada' ||
      next.realized!==next.quickSettlement.day || next.amount!==next.quickSettlement.amount)) delete next.quickSettlement;
  const schedulesToDate = type==='finance' && startingRecurrence && record.recurrenceEnd &&
    ['Semanal','Mensal','Anual'].includes(record.cadence);
  const recurrenceStart = record.cardId ? record.purchaseDate : record.date;
  if (schedulesToDate && record.recurrenceEnd<recurrenceStart) return alert('A data final deve ser igual ou posterior à data inicial.');
  const requested = Math.min(60, Math.max(1,Math.trunc(Number(record.occurrences) || (schedulesToDate?60:1))));
  const count = schedulesToDate ? Array.from({length:requested},(_,index)=>index)
    .filter(index=>index===0 || occurrenceDate(recurrenceStart,record.cadence,index)<=record.recurrenceEnd).length : requested;
  const total = amountInCents(record.amount);
  if (installment && total < count) return alert('O número de parcelas excede o valor disponível em centavos.');
  if (type === 'finance' && existing && startingRecurrence && count > 1) {
    const card = workspaceRecords('card').find(row=>row.id===record.cardId);
    const dates = Array.from({length:count-1},(_,index)=>occurrenceDate(record.date,record.cadence,index+1,card));
    if (workspaceRecords('finance').some(row=>row.name===record.name && row.direction===record.direction &&
        row.status!=='Cancelada' && dates.includes(row.date))) {
      return alert('Já há lançamentos com esta descrição nas datas da série. Veja os lançamentos antes de gerar novas repetições.');
    }
  }
  const portion = index => ((Math.floor(total / count) + Number(index < total % count))/100).toFixed(2);
  if (installment) next.amount = portion(0);
  data.workspace = data.workspace.filter(row => row.id !== record.id);
  data.workspace.push(next);
  if (type==='finance' && existing && form.has('applyFinanceFuture')) {
    const parent = existing.series || existing.id;
    for (const row of futureFinanceRows(existing,parent)) {
      if (row.id!==record.id) Object.assign(row,{
        name:next.name,category:next.category,...(next.nature==='Variável' ? {} : {amount:next.amount}),updated:next.updated
      });
    }
  }
  if (['finance','operations'].includes(type) && startingRecurrence && count > 1 && record.date && record.cadence && record.cadence !== 'Única') {

    if (type === 'finance') next.seriesCreated = true;
    for (let index = 1; index < count; index++) {
      const card = record.cardId && workspaceRecords('card').find(row=>row.id===record.cardId);
      const purchaseDate = card && !installment ? occurrenceDate(record.purchaseDate,record.cadence,index) : record.purchaseDate;
      const cycle = card && !installment ? financeCardCycle(purchaseDate,card) : null;
      const date = cycle?.due || occurrenceDate(record.date,record.cadence,index,card,Boolean(record.invoiceOverride));
      const occurrence = { ...next, id:`${record.id}:${index}`, date, series:record.id };
      // Despesas mensais variáveis nunca herdam o valor da competência anterior.
      // O valor do próximo mês fica pendente até ser informado pela usuária.
      if (type==='finance' && record.cadence==='Mensal' && record.nature==='Variável' && !card) {
        occurrence.amount = '';
        occurrence.amountConfirmed = false;
        occurrence.estimatedAmount = next.amount;
        occurrence.amountKind = 'variable';
      }
      if (type === 'finance') Object.assign(occurrence, {
        status:'Prevista', realized:'', source:'', amount:(record.cadence==='Mensal' && record.nature==='Variável' && !card) ? '' : installment ? portion(index) : next.amount,
        ...(card ? {purchaseDate,invoiceOverride:'',invoiceClosing:cycle?.closing || ''} : {})
      });
      data.workspace.push(occurrence);
    }
  }
  save();
  if (!storageFailed) $('workspaceDialog').close();
}

function workspaceButton(label, action, id = '', type = '') {
  return `<button class="alt" type="button" data-workspace-action="${action}" data-record="${esc(id)}" data-type="${esc(type)}">${esc(label)}</button>`;
}

function workspaceSummary(record) {
  switch (record.type) {
    case 'finance': {
      return [record.direction, record.cadence==='Parcelada' && !financeInstallment(record) ? 'Parcelada' : '', record.nature, money(amountInCents(record.amount)), record.date, record.realized,
      record.cardId && record.status !== 'Cancelada' ? 'Na fatura' : record.status];
    }
    case 'card': return ['Fecha dia '+record.closingDay, 'Vence dia '+record.dueDay];
    case 'cardPayment': return [money(amountInCents(record.amount)),record.realized];
    case 'opportunity': return [record.companyName, record.status, record.amount ? money(amountInCents(record.amount)) : '', record.interview, record.date];
    case 'baby': {
      const finance = workspaceRecords('finance').find(row=>row.source===(record.source || record.id) && row.status==='Realizada' && !row.archived);
      return [record.category,record.status,record.quantity ? `${record.bought || 0}/${record.quantity} adquiridos` : '',
        finance ? 'Pago · ' + money(amountInCents(finance.amount)) : '',record.date];
    }
    case 'follow': return [record.person, record.status, record.followDate || record.date,
      record.followDate && record.followDate < today() && !['Resolvido','Cancelado'].includes(record.status) ? 'Cobrança atrasada' : ''];
    case 'debt': return [record.creditor, record.confidence, record.balance ? money(amountInCents(record.balance)) : '',
      Math.max(0, Number(record.totalInstallments || 0) - Number(record.paidInstallments || 0)) + ' parcelas restantes'];
    case 'goal': {
      const accumulated = amountInCents(record.initial) + workspaceRecords('history').filter(entry =>
        entry.parent === record.id && entry.category === 'Contribuição').reduce((sum, entry) => sum + amountInCents(entry.amount), 0);
      return [money(accumulated), 'de ' + money(amountInCents(record.amount)), record.date];
    }
    default: return [record.category,record.status,record.date,record.role,record.service];
  }
}

function workspaceEntry(record) {
  const history = workspaceRecords('history').filter(entry => entry.parent === record.id && !entry.archived)
    .sort((a,b) => (a.date || '').localeCompare(b.date || ''));
  const spec = workspaceTypes[record.type];
  const controls = [
    ['Editar','edit'],[record.archived ? 'Reativar' : 'Arquivar','archive'],
    ...(['company','card'].includes(record.type) ? [] : [['Excluir','delete']])
  ];
  if (spec.history) controls.push([record.type==='goal'?'Registrar contribuição':record.type==='debt'?'Registrar parcela paga':'Registrar atualização','history']);
  if (record.type === 'staff') controls.push(['Copiar resumo','copy']);
  if (record.type==='finance' && record.cadence!=='Parcelada' && (record.series || record.seriesCreated))
    controls.push(['Cancelar próximas ocorrências','cancelFinanceSeries']);
  if (record.type==='finance' && record.status==='Prevista' && !record.cardId && !record.archived)
    controls.push(['Registrar valor parcial','financePartial']);
  if (record.type === 'opportunity') controls.push([workspaceComparison.has(record.id) ? 'Remover da comparação' : 'Comparar','compare']);
  if (record.type === 'baby' && ['Enxoval','Quarto','Chá de bebê'].includes(record.category)) controls.push(['Vincular ao financeiro','toFinance']);
  const link = safeStoreUrl(record.url);
  const installment = financeInstallment(record);
  return `<details class="workspace-entry${installment?' finance-installment-entry':''}" data-ws-entry="${esc(record.id)}"><summary><strong>${esc(record.name)}</strong>${financeInstallmentBadge(record)}${financeResponsibilityTag(record)}
    <small>${workspaceSummary(record).filter(Boolean).map(esc).join(' · ')}</small></summary>
    ${financeResponsibilityControls(record)}
    ${spec.fields.filter(input => !['checkbox','money','url'].includes(input.kind) && record[input.key])
      .map(input => `<p><strong>${esc(input.label)}</strong> · ${esc(input.key === 'area' ? areaLabel(record[input.key]) : record[input.key])}</p>`).join('')}
    ${link ? `<p><a href="${esc(link)}" target="_blank" rel="noreferrer noopener">Abrir referência</a></p>` : ''}
    ${record.updated || history.length ? `<p class="muted">Última atualização · ${esc((history.at(-1)?.date || record.updated || '').slice(0,10))}</p>` : ''}
    ${financeRecordProgress(record)}
    ${record.partialPayments?.length ? `<details class="entry-history"><summary>Baixas parciais · ${record.partialPayments.length}</summary><ul>${record.partialPayments.map(part=>
      `<li>Baixa parcial · ${esc(fmt(parse(part.date)))} · ${money(amountInCents(part.amount))}</li>`).join('')}</ul></details>` : ''}
    ${history.length ? `<details class="entry-history"><summary>Histórico · ${history.length}</summary><ul>${history.map(entry => `<li>${esc(entry.date || '')} ${esc(entry.category)} · ${esc(entry.name)}
      ${entry.amount ? esc(money(amountInCents(entry.amount))) : ''} ${esc(entry.notes || '')}
      ${workspaceButton('Editar','edit',entry.id)} ${workspaceButton('Excluir','delete',entry.id)}</li>`).join('')}</ul></details>` : ''}
    <div class="rowbtn">${controls.map(([label, action]) => workspaceButton(label,action,record.id)).join('')}</div>
  </details>`;
}

function workspacePanel(type, options = {}) {
  const spec = workspaceTypes[type];
  let rows = options.rows || workspaceRecords(type);
  let archived = workspaceHidden.has(type);
  const filters = workspaceFilter[type] || {};
  const statuses = [...new Set(rows.map(row => row.status).filter(Boolean))];
  const categories = [...new Set(rows.map(row => row.category).filter(Boolean))];
  const companies = [...new Set(rows.map(row => row.companyName).filter(Boolean))];
  const natures = [...new Set(rows.map(row => row.nature).filter(Boolean))];
  rows = rows.filter(row => Boolean(row.archived) === archived && (!filters.status || filters.status === row.status) &&
    (!filters.nature || filters.nature === row.nature) && (!filters.category || filters.category === row.category) && (!filters.companyName || filters.companyName === row.companyName) &&
    (!filters.minimum || amountInCents(row.amount) >= amountInCents(filters.minimum)));
  const select = (key, label, values) => values.length ? `<label>${label}<select data-ws-filter="${key}" data-type="${type}"><option value="">Todos</option>${values.map(value => `<option ${value===filters[key]?'selected':''}>${esc(value)}</option>`).join('')}</select></label>` : '';
  return `<div class="workspace-panel"><h3>${esc(options.title || spec.title)}</h3><div class="rowbtn">
    ${options.hideCreate?'':workspaceButton(options.addLabel || 'Adicionar','create','',type)}
    ${workspaceButton(archived ? 'Ver ativos' : 'Ver arquivados','showArchive','',type)}</div>
    <div class="workspace-filter">${select('status','Situação',statuses)}${select('category','Categoria',categories)}${select('nature','Tipo de gasto',natures)}${select('companyName','Empresa',companies)}
    ${type === 'opportunity' ? `<label>Remuneração mínima<input data-ws-filter="minimum" data-type="opportunity" type="number" min="0" value="${esc(filters.minimum || '')}"></label>` : ''}</div>
    ${options.before || ''}<div class="workspace-record-grid">${rows.map(workspaceEntry).join('') || '<p class="muted">Nenhum registro nesta lista.</p>'}</div></div>`;
}

function companyDirectory() {
  const saved = workspaceRecords('company');
  return [
    ...COMPANIES.map(base => ({...base, marketing:base.type==='Social media', ...(saved.find(record => record.id === 'company:' + base.name) || {}),
      service:saved.find(record => record.id === 'company:' + base.name)?.service || base.type, key:base.name, type:'company', id:'company:' + base.name })),
    ...saved.filter(record => !record.id.startsWith('company:')).map(record => ({ ...record, key:record.id, icon:'▣' }))
  ];
}

function financeRecordProgress(record) {
  if (record.type!=='goal' && record.type!=='debt') return '';
  const goal = record.type==='goal';
  const entries = workspaceRecords('history').filter(row=>row.parent===record.id && !row.archived);
  const target = goal ? amountInCents(record.amount) : Number(record.totalInstallments || 0);
  const current = goal
    ? amountInCents(record.initial)+entries.filter(row=>row.category==='Contribuição').reduce((total,row)=>total+amountInCents(row.amount),0)
    : Number(record.paidInstallments || 0)+entries.filter(row=>row.category==='Pagamento').length;
  if (target<=0) return '';
  const percent = Math.round(current/target*100);
  const format = value=>goal ? money(value) : value;
  return `<div class="finance-progress"><span>${format(current)} de ${format(target)} · ${percent}%</span>
    <progress aria-label="Progresso de ${esc(record.name)}" max="${target}" value="${Math.min(current,target)}"></progress>
    <small>${format(Math.max(0,target-current))} ${goal?'para atingir a meta':'parcelas restantes'}</small></div>`;
}

function financeCardOverview(cards,invoices,month) {
  return `<div class="finance-card-grid">${cards.filter(card=>!card.archived).map(card=>{
    const limit = amountInCents(card.limit);
    const open = invoices.filter(invoice=>invoice.cardId===card.id)
      .reduce((sum,invoice)=>sum+Math.max(0,invoice.total-invoice.paid),0);
    const selected = invoices.filter(invoice=>invoice.cardId===card.id && invoice.date.startsWith(month))
      .reduce((sum,invoice)=>sum+Math.max(0,invoice.total-invoice.paid),0);
    return `<article><strong>${esc(card.name)}</strong><p>Fatura em aberto no mês · ${money(selected)}</p>
      <small>Fecha dia ${esc(card.closingDay)} · Vence dia ${esc(card.dueDay)}</small>
      ${limit?`<div class="finance-progress"><span>Limite informado · ${money(limit)}</span>
      <progress aria-label="Limite comprometido pelos lançamentos do app" max="${limit}" value="${Math.min(open,limit)}"></progress>
      <small>Em aberto no app · ${money(open)} · Diferença estimada · ${money(limit-open)}</small></div>`:''}</article>`;
  }).join('')}</div>`;
}

function financeBalanceLine(title, values) {
  if (values.length<2) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values.map((value,index)=>`${10+300*index/(values.length-1)},${105-85*(value-min)/Math.max(1,max-min)}`).join(' ');
  return `<section class="finance-line"><h4>${title}</h4>
    <svg viewBox="0 0 320 120" role="img" aria-label="Saldo de ${money(values[0])} a ${money(values.at(-1))}">
      <polyline points="${points}" fill="none" stroke="#075c48" stroke-width="3"/></svg>
    <small>Menor saldo · ${money(min)} · Maior saldo · ${money(max)}</small></section>`;
}

function financeBars(title, values) {
  const max = Math.max(1,...values.map(([,value])=>value));
  return `<section class="finance-bars"><h4>${title}</h4>${values.filter(([,value])=>value>0)
    .map(([label,value])=>`<div><span>${esc(label)}</span><meter min="0" max="${max}" value="${value}" aria-label="${esc(label)}"></meter>
    <strong>${money(value)}</strong></div>`).join('') || '<p class="muted">Sem valores no mês.</p>'}</section>`;
}

function financeCheck(row) {
  if (!row.id || row.cardId || row.archived || amountInCents(row.amount)<=0 || !['Prevista','Realizada'].includes(row.status)) return '';
  const checked = row.status==='Realizada';
  const action = checked ? 'Desfazer baixa' : row.direction==='Receita'?'Marcar como recebida':'Marcar como paga';
  return `<label class="finance-check-target"><input class="finance-check" type="checkbox" data-finance-check="${esc(row.id)}" aria-label="${action}: ${esc(row.name)}"
    ${checked?'checked':''} ${checked&&!row.quickSettlement?'disabled':''}></label>`;
}

// A recorrência da conta e a variabilidade do valor são independentes.
function isFixedExpense(row) {
  if (row.cardId || row.direction==='Receita') return false;
  const category = financeOptionKey(String(row.category||''));
  return row.nature==='Fixo' || /^despesas? fixas?$/i.test(category) ||
    (row.nature==='Variável' && row.cadence==='Mensal') ||
    (row.amountKind==='variable' && Boolean(row.series || row.seriesId));
}

function financeExpenseValue(row) {
  if (row.amountKind==='variable' && !row.amountConfirmed && (row.amount==='' || row.amount==null)) {
    const estimate = amountInCents(row.estimatedAmount);
    return estimate ? 'Estimado: '+money(estimate) : 'A definir';
  }
  return money(amountInCents(row.amount)*(row.cardRefund?-1:1));
}

function financeTransactionTotal(items) {
  return items.reduce((sum,item)=>sum+(item.kind==='single' && item.row.status==='Cancelada' ? 0 : item.amount),0);
}

function financeTransactions(rows,income,cards=[],invoices=[]) {
  const order = {date:(a,b)=>(a.date||'').localeCompare(b.date||''),value:(a,b)=>amountInCents(b.amount)-amountInCents(a.amount),
    category:(a,b)=>(a.category||'').localeCompare(b.category||'','pt-BR')};
  const day = today();
  const nextWeek = parse(day);
  nextWeek.setDate(nextWeek.getDate()+7);
  const matchesStatus = (status,date) => !financeStatus || financeStatus===status ||
    status==='Prevista' && date && (financeStatus==='late' && date<day ||
      financeStatus==='soon' && date>=day && date<=iso(nextWeek));
  const invoiceByKey = new Map(invoices.map(invoice=>[invoice.key,invoice]));
  const cardNames = new Map(cards.map(card=>[card.id,card.name]));
  const grouped = new Map();
  const standalone = [];
  for (const row of rows.filter(row=>Boolean(row.archived)===workspaceHidden.has('finance')&&(income||financeResponsibilityFilterMatches(row))).sort(order[financeOrder])) {
    if (!income && row.cardId) {
      // A compra conserva seu status original; quem determina a pendência é a fatura.
      // Faturas quitadas ou sem saldo são consultadas exclusivamente em Cartões.
      const invoice = invoiceByKey.get(JSON.stringify([row.cardId,row.date]));
      if (row.status==='Cancelada' || !invoice || invoice.total<=invoice.paid ||
          !matchesStatus('Prevista',invoice.date)) continue;
      const month = invoice.date.slice(0,7);
      const key = JSON.stringify([row.cardId,month]);
      if (!grouped.has(key)) grouped.set(key,{cardId:row.cardId,month,rows:[],invoices:new Map()});
      const group = grouped.get(key);
      group.rows.push(row);
      group.invoices.set(invoice.key,invoice);
    } else if (matchesStatus(row.status,row.date)) standalone.push(row);
  }
  const items = standalone.map(row=>({kind:'single',row,date:row.date,amount:amountInCents(row.amount)*(row.cardRefund?-1:1),category:row.category}));
  for (const group of grouped.values()) {
    const bills = [...group.invoices.values()];
    group.total=bills.reduce((sum,invoice)=>sum+Math.max(0,invoice.total-invoice.paid),0);
    group.paid=bills.reduce((sum,invoice)=>sum+invoice.paid,0);
    group.date=bills.map(invoice=>invoice.date).sort()[0]||'';
    items.push({kind:'card',group,date:group.date,amount:group.total,category:cardNames.get(group.cardId)||''});
  }
  items.sort(financeOrder==='value' ? (a,b)=>b.amount-a.amount : order[financeOrder]);
  const fixedItems = income ? [] : items.filter(item=>item.kind==='single' && isFixedExpense(item.row));
  const otherItems = income ? items : items.filter(item=>!fixedItems.includes(item));
  const total = financeTransactionTotal(items);
  const pendingEstimates = standalone.filter(row=>row.status!=='Cancelada' && row.amountKind==='variable' && !row.amountConfirmed && (row.amount==='' || row.amount==null));
  const estimated = pendingEstimates.reduce((sum,row)=>sum+amountInCents(row.estimatedAmount),0);
  const totalCard = `<section class="finance-list-total" aria-label="Total dos lançamentos exibidos"><div><span>Total de ${income?'receitas':'despesas'}</span><strong data-finance-list-total>${money(total)}</strong></div>
    <small>Valores do período e filtro selecionados. ${income?'':'Cartões pelo saldo integral em aberto, inclusive ao filtrar responsabilidade. '}Cancelamentos e estimativas sem valor confirmado não entram no total.${estimated ? ' Estimativa adicional: '+money(estimated)+'.' : ''}</small></section>`;
  const fixedGroup = fixedItems.length ? `<details class="finance-fold workspace-entry" data-ws-entry="expenses-fixed" open><summary>Despesas fixas · ${money(financeTransactionTotal(fixedItems))} · ${fixedItems.length} lançamento(s)</summary><ul>${fixedItems.map(item=>`<li>${financeCheck(item.row)}<div class="finance-row-name">${workspaceEntry(item.row)}</div><strong>${financeExpenseValue(item.row)}</strong></li>`).join('')}</ul></details>` : '';
  return `<h3>${income?'Receitas':'Despesas'}</h3><div class="rowbtn">
    ${workspaceButton(income?'Nova receita':'Nova despesa','create','','finance')}
    ${workspaceButton(workspaceHidden.has('finance')?'Ver ativos':'Ver arquivados','showArchive','','finance')}</div>
    <div class="finance-filters">
    <label>Situação<select id="financeStatus">${[['','Todas'],['Prevista','Pendentes'],['Realizada',income?'Recebidas':'Pagas'],
      ['late','Atrasadas'],['soon','Próximas do vencimento']].map(([key,label])=>`<option value="${key}" ${financeStatus===key?'selected':''}>${label}</option>`).join('')}</select></label>
    <label>Ordenar por<select id="financeOrder">${[['date','Data'],['value','Valor'],['category','Categoria']]
      .map(([key,label])=>`<option value="${key}" ${financeOrder===key?'selected':''}>${label}</option>`).join('')}</select></label>${income||(financeMonth||today().slice(0,7))<'2027-01'?'':financeResponsibilityFilterMarkup()}</div>
    ${totalCard}
    ${income?'':financeResponsibilityToggleMarkup()+((financeMonth||today().slice(0,7))>='2027-01'?financeResponsibilitySummaryMarkup(items.flatMap(item=>item.kind==='single'?[item.row]:item.group.rows),{title:'Minha parte dos lançamentos exibidos'}):'')}
    ${income?'':'<p class="muted">Aqui aparecem apenas faturas de cartão em aberto. Consulte as faturas pagas na aba Cartões.</p>'}
    ${fixedGroup}<div class="finance-agenda"><ul>${otherItems.map(item=>item.kind==='single'
      ? `<li>${financeCheck(item.row)}<div class="finance-row-name">${workspaceEntry(item.row)}</div><strong>${financeExpenseValue(item.row)}</strong></li>`
      : `<li><div class="finance-row-name"><details class="workspace-entry" data-ws-entry="${esc('card-group:'+item.group.cardId+':'+item.group.month)}">
        <summary><strong>💳 ${esc(cardNames.get(item.group.cardId)||'Cartão arquivado')}</strong>
        <small>${esc(item.group.month)} · ${item.group.rows.length} lançamento(s) · Em aberto${item.group.paid ? " · Pago parcialmente: "+money(item.group.paid) : ""} · Clique para ver as compras</small>
        ${financeInvoiceCompositionMarkup([...item.group.invoices.values()])}</summary>
        <div class="finance-agenda"><ul>${item.group.rows.map(row=>`<li><div class="finance-row-name">${workspaceEntry(row)}</div><strong>${money(amountInCents(row.amount)*(row.cardRefund?-1:1))}</strong></li>`).join('')}</ul></div>
        </details></div><strong>${money(item.amount)}</strong></li>`).join('')}</ul>
      ${items.length?'':'<p class="muted">Nenhum lançamento neste filtro.</p>'}</div>`;
}
async function settleFinance(id, checked, expectedToken) {
  if (location.origin === 'https://karolinemonteiro66-lgtm.github.io' &&
      (!sync || sync.user !== cloudUser?.id || !await checkWorkspaceAccess(sync.user))) { renderWorkspace(); return; }
  const row = workspaceRecords('finance').find(record=>record.id===id);
  if (!row || row.archived || row.cardId || amountInCents(row.amount)<=0) return renderWorkspace();
  if (checked && row.status==='Prevista') {
    row.quickSettlement = { id:uid(), previous:row.realized || '', day:today(), amount:row.amount };
    row.realized = row.quickSettlement.day;
    row.status = 'Realizada';
    financeUndo = { id, token:row.quickSettlement.id };
  } else if (!checked && row.status==='Realizada' && row.quickSettlement &&
      (!expectedToken || row.quickSettlement.id===expectedToken) &&
      row.realized===row.quickSettlement.day && row.amount===row.quickSettlement.amount) {
    row.status = 'Prevista';
    row.realized = row.quickSettlement.previous;
    delete row.quickSettlement;
    financeUndo = null;
  } else return renderWorkspace();
  row.updated = new Date().toISOString();
  save();
  if (!storageFailed) {
    $('financeFeedback').hidden = false;
    $('financeFeedbackText').textContent = checked ? (row.direction==='Receita'?'Receita recebida.':'Despesa paga.') : 'Baixa desfeita.';
    $('financeUndo').hidden = !financeUndo;
  }
}

function futureFinanceRows(record, parent) {
  const ledger = workspaceRecords('finance');
  const invoices = financeInvoices(ledger,workspaceRecords('cardPayment'));
  return ledger.filter(row=>row.series===parent && row.date>=today() && row.date>=record.date &&
    row.status==='Prevista' && !row.archived && !row.partialPayments?.length &&
    !invoices.some(invoice=>invoice.cardId===row.cardId && invoice.date===row.date && invoice.paid>0));
}

function financeAudit(ledger,invoices,cards) {
  const byCard = new Map(cards.map(card=>[card.id,card]));
  const issues = ledger.filter(row=>row.cardId && row.purchaseDate && row.date && !row.series && !row.invoiceOverride &&
    row.cadence!=='Parcelada' && row.status!=='Cancelada').flatMap(row=>{
    const card = byCard.get(row.cardId);
    if (!card) return [];
    const proposed = financeCardCycle(row.purchaseDate,card).due;
    if (proposed===row.date) return [];
    const original = invoices.find(invoice=>invoice.cardId===row.cardId && invoice.date===row.date);
    const protectedHistory = Boolean(original?.paid || row.date<today());
    return [{row,proposed,protectedHistory}];
  });
  return `<details class="finance-fold"><summary>Revisar vínculos de fatura · ${issues.length}</summary>
    <p>Comparação com a configuração atual do cartão. As datas registradas são mantidas até que você confirme um ajuste individual.</p>
    <ul>${issues.map(({row,proposed,protectedHistory})=>`<li>${esc(row.name)} · ${esc(row.date)} → ${esc(proposed)}
    ${protectedHistory?' · Histórico protegido':workspaceButton('Revisar','edit',row.id)}</li>`).join('')}</ul></details>`;
}

async function settleInvoice(key, undoId) {
  if (location.origin==='https://karolinemonteiro66-lgtm.github.io' &&
      (!sync || sync.user!==cloudUser?.id || !await checkWorkspaceAccess(sync.user))) return renderWorkspace();
  if (undoId) {
    const payment = workspaceRecords('cardPayment').find(row=>row.id===undoId && row.quickInvoice && row.status!=='Cancelada');
    if (payment) { payment.status = 'Cancelada'; save(); }
    return;
  }
  const payments = workspaceRecords('cardPayment');
  const invoice = financeInvoices(workspaceRecords('finance'),payments).find(row=>row.key===key);
  if (!invoice || invoice.total<=invoice.paid) return renderWorkspace();
  const round = payments.filter(row=>row.cardId===invoice.cardId && row.date===invoice.date && row.quickInvoice).length;
  data.workspace.push({
    id:'invoice-quick:'+key+':'+round,type:'cardPayment',name:'Pagamento integral da fatura',cardId:invoice.cardId,
    date:invoice.date,realized:today(),amount:((invoice.total-invoice.paid)/100).toFixed(2),quickInvoice:true,persisted:true
  });
  save();
}

function financePanel() {
  const month = financeMonth || today().slice(0,7);
  const ledger = workspaceRecords('finance');
  const cards = workspaceRecords('card');
  const invoices = financeInvoices(ledger,workspaceRecords('cardPayment'));
  const cashEntries = financeCashEntries(ledger,invoices);
  const rows = ledger.filter(record => record.date?.startsWith(month) || !record.cardId &&
    (record.realized?.startsWith(month) || record.purchaseDate?.startsWith(month) && !record.series));
  const monthLabel = parse(month+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}).replace(' de ',' ');
  const monthPicker = `<div class="finance-month">
    <button type="button" class="alt" data-finance-month="-1" aria-label="Mês anterior">←</button>
    <label class="finance-month-picker"><span aria-hidden="true">▦ ${esc(monthLabel)}</span><input aria-label="Mês de referência" id="workspaceFinanceMonth" type="month" value="${esc(month)}"></label>
    <button type="button" class="alt" data-finance-month="1" aria-label="Próximo mês">→</button>
    <button type="button" class="alt" data-finance-month="today">Hoje</button></div>`;
  const nav = `<nav class="rowbtn finance-nav" aria-label="Seções de finanças">${[
    ['overview','Visão geral'],['income','Receitas'],['expenses','Despesas'],['cards','Cartões'],['debts','Dívidas'],['goals','Metas']
  ].map(([key,label]) => `<button type="button" class="${key===financeSection?'':'alt'}" data-finance-section="${key}" aria-pressed="${key===financeSection}">${label}</button>`).join('')}</nav>`;
  if (financeSection === 'income' || financeSection === 'expenses') {
    const income = financeSection === 'income';
    return nav + monthPicker + financeTransactions(rows.filter(row=>income ? row.direction==='Receita' : row.direction!=='Receita'),income,cards,invoices);
  }
  if (financeSection === 'cards') return nav + monthPicker + financeResponsibilityToggleMarkup() + financeCardOverview(cards,invoices,month) + renderFinanceInvoices(invoices,cards,month) +
    `<div class="rowbtn">${workspaceButton('Cadastrar novo cartão','create','','card')}</div>
    <details><summary>Gerenciar cartões cadastrados</summary>${workspacePanel('card',{hideCreate:true})}</details>
    ${financeAudit(ledger,invoices,cards)}`;
  if (financeSection === 'debts') return nav + workspacePanel('debt');
  if (financeSection === 'goals') return nav + workspacePanel('goal');
  const totals = financeTotals(cashEntries,month,endOfFinanceMonth(month));
  const overdueIncome = cashEntries.filter(row=>row.direction==='Receita' && row.status==='Prevista' &&
    row.date && row.date<today() && row.date<=endOfFinanceMonth(month)).reduce((sum,row)=>sum+amountInCents(row.amount),0);
  const daily = financeDailyRows(cashEntries,month);
  const expenseCategories = new Map();
  const expenseBreakdown = new Map([['Fixo',0],['Variável',0],['Sem classificação',0]]);
  for (const row of ledger) {
    const date = row.cardId ? row.date : row.realized || row.date;
    if (row.direction === 'Despesa' && row.status !== 'Cancelada' && date?.startsWith(month)) {
      const nature = row.nature || 'Sem classificação';
      expenseBreakdown.set(nature,(expenseBreakdown.get(nature) || 0)+amountInCents(row.amount));
      const category = row.category || 'Sem categoria';
      expenseCategories.set(category,(expenseCategories.get(category) || 0)+amountInCents(row.amount));
    }
  }
  // Origem e mês de vencimento, sem contabilizar o pagamento da fatura novamente.
  const figure = (label,value) => `<div><span>${label}</span><strong>${money(value)}</strong></div>`;
  const monthExpenses = ledger.filter(row => row.direction==='Despesa' && row.status!=='Cancelada' &&
    !row.archived && row.date?.startsWith(month));
  const directExpenses = monthExpenses.filter(row=>!row.cardId);
  const fixedExpenses = directExpenses.filter(isFixedExpense);
  const otherExpenses = directExpenses.filter(row=>!isFixedExpense(row));
  const cardExpenses = monthExpenses.filter(row=>row.cardId);
  const sumExpense = list=>list.reduce((sum,row)=>sum+amountInCents(row.amount)*(row.cardRefund?-1:1),0);
  const fixedTotal = sumExpense(fixedExpenses);
  const otherTotal = sumExpense(otherExpenses);
  const cardTotal = sumExpense(cardExpenses);
  const pendingEstimate = directExpenses.filter(row=>row.amountKind==='variable' && !row.amountConfirmed &&
    (row.amount==='' || row.amount==null)).reduce((sum,row)=>sum+amountInCents(row.estimatedAmount),0);
  const cardsById = new Map(cards.map(card=>[card.id,card.name]));
  const cardGroups = new Map();
  const openInvoices = new Map(invoices.filter(invoice=>invoice.total>invoice.paid && invoice.date.startsWith(month))
    .map(invoice=>[invoice.key,invoice]));
  for (const row of cardExpenses) {
    const invoice = openInvoices.get(JSON.stringify([row.cardId,row.date]));
    if (!invoice) continue;
    if (!cardGroups.has(row.cardId)) cardGroups.set(row.cardId,{rows:[],invoices:new Map()});
    const group = cardGroups.get(row.cardId);
    group.rows.push(row);
    group.invoices.set(invoice.key,invoice);
  }
  const expenseGroup = (key,label,items,remaining,bills=[]) => `<details class="finance-fold workspace-entry" data-ws-entry="${esc('origin:'+month+':'+key)}" ${key==='fixed' ? 'open' : ''}>
    <summary>${esc(label)} · ${remaining==null ? money(sumExpense(items)) : "Em aberto: "+money(remaining)} · ${items.length} lançamento(s)${financeInvoiceCompositionMarkup(bills)}${financeResponsibilityOriginSummary(month,items)}</summary>
    <ul>${items.map(row=>`<li>${!row.cardId ? financeCheck(row) : ''}<div class="finance-row-name">${workspaceEntry(row)}</div><strong>${financeExpenseValue(row)}</strong></li>`).join('')}</ul>
    ${items.length?'':'<p class="muted">Nenhum lançamento.</p>'}</details>`;
  const expenseSummary = `<section class="finance-origin-summary"><h3>Despesas do mês por origem</h3><p class="muted">Abra o cartão de cada grupo para consultar ou editar os lançamentos; as despesas diretas podem ser baixadas aqui.</p>
    <div class="finance-detail">${figure('Despesas fixas fora do cartão',fixedTotal)}
    ${figure('Outras despesas fora do cartão',otherTotal)}${figure('Compras nos cartões',cardTotal)}
    ${figure('Total de despesas',fixedTotal+otherTotal+cardTotal)}</div>
    ${financeResponsibilityOverview(month,ledger)}
    ${pendingEstimate? `<p class="muted">Contas variáveis ainda sem valor confirmado: estimativa adicional de ${money(pendingEstimate)} (não incluída no total).</p>`:''}
    ${expenseGroup('fixed','Despesas fixas',fixedExpenses)}
    ${expenseGroup('other','Outras despesas',otherExpenses)}
    <p class="muted">O total de compras inclui faturas pagas; abaixo aparecem apenas os cartões em aberto. Histórico completo em Cartões.</p>
    ${[...cardGroups].map(([cardId,group])=>expenseGroup('card:'+cardId,'💳 '+(cardsById.get(cardId)||'Cartão arquivado'),group.rows,
      [...group.invoices.values()].reduce((sum,invoice)=>sum+Math.max(0,invoice.total-invoice.paid),0),[...group.invoices.values()])).join('')}
  </section>`;
  const projection = [1,2,3].map(offset=>{
    const target = datePlusMonths(month+'-01',offset).slice(0,7);
    const label = parse(target+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
    return [label,financeTotals(cashEntries,target,endOfFinanceMonth(target)).projected];
  });
  return nav + `<div class="rowbtn finance-quick">
    <button type="button" data-finance-add="Receita">Nova receita</button>
    <button type="button" class="alt" data-finance-add="Despesa">Nova despesa</button></div>
    <h3>Visão geral do mês</h3>${monthPicker}
    ${financeResponsibilityToggleMarkup()}
    <div class="finance-snapshot">
      <div class="finance-balance">
        ${figure('Saldo projetado no fim do mês',totals.projected)}
        ${figure('Saldo registrado',totals.balance)}
        ${figure('Saldo inicial',daily.opening)}
      </div>
      <section class="finance-flow income-flow"><h4>Entradas</h4>${figure('Recebido',totals.received)}${figure('A receber no mês',totals.expectedIncome)}<button type="button" class="alt finance-flow-link" data-finance-pending="income">Ver receitas pendentes →</button></section>
      <section class="finance-flow expense-flow"><h4>Saídas</h4>${figure('Pago',totals.paid)}${figure('A pagar no mês',totals.expectedExpense)}<button type="button" class="alt finance-flow-link" data-finance-pending="expenses">Ver despesas pendentes →</button></section>
    </div>
    ${expenseSummary}
    ${totals.overdue || overdueIncome ? `<div class="finance-alert">
      ${totals.overdue ? figure('Despesas em atraso',totals.overdue) : ''}
      ${overdueIncome ? figure('Receitas em atraso',overdueIncome) : ''}</div>` : ''}
    <details class="finance-fold"><summary>Valores em aberto de meses anteriores</summary>
      <div class="finance-detail">${figure('A receber',totals.priorIncome)}${figure('A pagar',totals.priorExpense)}</div>
    </details>
    <details class="finance-fold"><summary>Movimento por dia</summary>${renderFinanceDaily(daily)}</details>
    <details class="finance-fold"><summary>Análise do mês</summary>
      ${financeBars('Gastos por tipo',[...expenseBreakdown])}
      ${financeBars('Gastos por categoria',[...expenseCategories])}
      ${financeBars('Recebido e pago',[['Recebido',totals.received],['Pago',totals.paid]])}
      ${financeBalanceLine('Evolução do saldo registrado',[daily.opening,...daily.days.map(day=>day.balance)])}
    </details>
    <details class="finance-fold"><summary>Projeção dos próximos meses</summary>
      ${financeBalanceLine('Saldo projetado',[totals.projected,...projection.map(([,value])=>value)])}
      <div class="finance-detail">${projection.map(([label,value])=>figure(esc(label),value)).join('')}</div>${financeResponsibilityProjection(month,ledger)}</details>
    <details class="finance-fold"><summary>Categorias e formas de pagamento</summary>
      ${workspacePanel('financeCategory',{rows:financeOptions('financeCategory')})}
      ${workspacePanel('financeMethod',{rows:financeOptions('financeMethod')})}</details>
    <div class="rowbtn">${workspaceButton('Exportar financeiro','exportFinance')}</div>`;
}

function renderWorkspace() {
  if (!$('workspaceFollow')) return;
  const settings = workspaceRecords('workspaceSettings')[0] || {};
  $('workspaceFollow').closest('details').hidden = Boolean(settings.hideFollow);
  $('workspaceOpportunities').closest('details').hidden = Boolean(settings.hideOpportunities);
  const open = new Map([...document.querySelectorAll('.workspace-entry[data-ws-entry]')].map(node => [node.dataset.wsEntry,node.open]));
  if (tab==='areas' || tab==='trabalho') {
  const opportunities = workspaceRecords('opportunity').filter(row => !row.archived);
  if (tab==='areas') {
  const recruiterReturns = opportunities.filter(row=>row.date && !['Contratada','Reprovada','Descartada'].includes(row.status))
    .sort((a,b)=>a.date.localeCompare(b.date));
  $('workspaceFollow').innerHTML = workspacePanel('follow', {title:'Acompanhamentos'}) +
    (recruiterReturns.length ? `<h3>Retornos de oportunidades</h3><ul>${recruiterReturns.map(row=>
      `<li>${esc(row.date.split('-').reverse().join('/'))} · ${esc(row.companyName ? row.companyName + ' · ' : '')}${esc(row.name)}
      ${row.date<today()?' · Precisa cobrar':''} ${workspaceButton('Abrir oportunidade','edit',row.id)}</li>`).join('')}</ul>` : '');
  } else {
  const preferences = workspaceRecords('preferences')[0] || professionalDefaults;
  const comparison = opportunities.filter(row => workspaceComparison.has(row.id));
  $('workspaceOpportunities').innerHTML = `<details><summary>Preferências profissionais</summary><p>${workspaceTypes.preferences.fields.map(input =>
    esc(input.label + ' · ' + (input.kind === 'money' ? money(amountInCents(preferences[input.key])) : preferences[input.key] || ''))).join('<br>')}</p>
    ${workspaceButton('Editar preferências','preferences')}</details>
    <div class="miniStats"><span class="pill">${opportunities.filter(row=>row.applied).length} candidaturas</span>
    <span class="pill">${opportunities.filter(row=>row.interview).length} entrevistas</span>
    <span class="pill">${opportunities.filter(row=>['Proposta recebida','Em negociação','Contratada'].includes(row.status)).length} propostas</span></div>
    ${comparison.length ? `<div class="projectgrid">${comparison.map(row => `<div class="projectcard"><strong>${esc(row.companyName || row.name)}</strong>
      <p>${esc(row.name)} · ${esc(row.location || '')} · ${esc(money(amountInCents(row.amount)))}</p>
      <p>${esc(row.pros || '')} ${esc(row.cons || '')}</p></div>`).join('')}</div>` : ''}
    <details><summary>Importar oportunidades</summary><p class="muted">Arquivo JSON de registros identificados. O formato está no README.</p>
    <label>Escolher arquivo JSON<input id="workspaceOpportunityImport" type="file" accept=".json,application/json"></label></details>
    ${workspacePanel('opportunity',{title:'Oportunidades'})}`;
  $('workspaceCompanies').innerHTML = workspacePanel('company',{rows:companyDirectory(),title:'Cadastro de empresas'});
  const currentCompany = companyDirectory().find(item => item.key === company);
  $('workspaceCompanyDetails').hidden = !currentCompany || currentCompany.archived;
  if (currentCompany && !currentCompany.archived) {
    const operations = workspaceRecords('operations').filter(row => row.companyKey === currentCompany.key);
    const honoraria = workspaceRecords('finance').filter(row => row.companyKey === currentCompany.key);
    $('workspaceCompanyDetails').innerHTML = `<h2>Gestão · ${esc(currentCompany.name)}</h2>
      ${workspaceButton('Registrar honorário','fee')}${honoraria.map(workspaceEntry).join('')}${workspacePanel('operations',{rows:operations})}
      ${currentCompany.team ? workspacePanel('staff',{rows:workspaceRecords('staff').filter(row => row.companyKey === currentCompany.key)}) : ''}
      ${currentCompany.marketing ? '<p class="muted">Use publicações, relatórios e tráfego pago nas demandas desta empresa.</p>' : ''}`;
  }
  }
  }
  const showFinance = tab === 'financas' || (tab === 'areas' && area === 'Finanças' && !settings.hideFinance);
  $('workspaceFinance').hidden = !showFinance;
  if (showFinance) $('workspaceFinanceBody').innerHTML = financePanel();
  $('workspaceBaby').hidden = area !== 'Matteo' || Boolean(settings.hideBaby);
  if (tab==='areas' && area === 'Matteo') {
    const appointments = data.events.filter(event=>event.area==='Matteo' && !event.google?.cancelled)
      .sort((a,b)=>(a.date+(a.time || '')).localeCompare(b.date+(b.time || '')));
    $('workspaceBabyBody').innerHTML = `<h3>Compromissos do Matteo</h3>
      <button type="button" class="alt" data-matteo-calendar>Agendar para o Matteo</button>
      ${appointments.map(event=>item(event,'events')).join('') || '<p class="muted">Nenhum compromisso marcado como Matteo no calendário.</p>'}
      <p>Fase · ${esc(workspaceRecords('babySettings')[0]?.phase || 'Gestação')}</p>
      ${workspaceButton('Alterar fase','babySettings')}
      <p class="muted">Consultas, exames, vacinas e outros dados de saúde aguardam validação específica de segurança.</p>
      ${babyPlanningPanel()}`;
  }
  for (const node of document.querySelectorAll('.workspace-entry[data-ws-entry]')) if (open.has(node.dataset.wsEntry)) node.open = open.get(node.dataset.wsEntry);
  renderWorkspaceReminders();
}

function babyPlanningPanel() {
  const lists = workspaceTypes.baby.fields.find(input=>input.key==='category').choices;
  const rows = workspaceRecords('baby').filter(row=>!babySection || row.category===babySection);
  const budget = rows.filter(row=>!row.archived && ['Enxoval','Quarto','Chá de bebê'].includes(row.category));
  const expenses = workspaceRecords('finance').filter(row=>row.direction==='Despesa' && row.status==='Realizada' && !row.archived);
  const sources = new Set(budget.map(row=>row.source || row.id));
  const estimated = budget.reduce((sum,row)=>sum + amountInCents(row.amount),0);
  const paid = expenses.filter(row=>sources.has(row.source)).reduce((sum,row)=>sum + amountInCents(row.amount),0);
  return `<label for="workspaceBabyList">Lista do Matteo
    <select id="workspaceBabyList"><option value="">Todas</option>${lists.map(value=>
      `<option ${value===babySection?'selected':''}>${esc(value)}</option>`).join('')}</select></label>
    ${budget.length ? `<div class="miniStats"><span class="pill">Orçamento informado · ${money(estimated)}</span>
    <span class="pill">Pago no financeiro · ${money(paid)}</span></div>` : ''}
    ${workspacePanel('baby',{title:'Planejamento e memórias',rows})}`;
}

function renderWorkspaceReminders() {
  const time = new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  const day = today();
  const due = new Map();
  const candidates = [
    ...workspaceCalendar().map(event=>({ ...event, preferences:data.workspace.find(row=>row.id===event.workspaceId), key:event.workspaceId })),
    ...data.events.filter(event=>!event.google?.cancelled).map(event=>({...event,key:'event:'+event.id,preferences:event})),
    ...data.tasks.filter(task=>!task.done).map(task=>({...task,key:'task:'+task.id,preferences:task})),
    ...workspaceRecords('follow').filter(record=>record.checklist && record.followDate &&
      !record.archived && !['Resolvido','Cancelado'].includes(record.status)).map(record=>({
        name:'Cobrar · '+record.name, date:record.followDate,key:record.id,preferences:record
      }))
  ];
  for (const event of candidates) {
    const record = event.preferences;
    if (!record?.remind || !event.date) continue;
    const alertDay = parse(event.date);
    alertDay.setDate(alertDay.getDate() - Math.min(365,Math.max(0,Number(record.lead) || 0)));
    if (iso(alertDay) > day || (iso(alertDay) === day && time < (record.remindTime || '00:00'))) continue;
    if (event.date < day && !['follow','finance','operations'].includes(record.type)) continue;
    if (!due.has(event.key) || due.get(event.key).date > event.date) due.set(event.key,event);
  }
  $('workspaceReminders').hidden = !due.size;
  $('workspaceReminders').innerHTML = [...due.values()].map(event =>
    `<li>${esc(event.name)} · ${esc(event.date)}</li>`).join('');
}

function projectToFinance(source, mode) {
  const related = data.workspace.find(record => record.source === source.source && record.type === mode);
  if (related) return openWorkspace(mode,related);
  if (mode === 'goal') return openWorkspace('goal',null,source);
  return openWorkspace('finance',null,{...source, direction:'Despesa',date:today(),status:source.realized ? 'Realizada' : 'Prevista'});
}

async function workspaceClick(event) {
  const responsibility=event.target.closest('[data-finance-resp-action]');
  if(responsibility){event.preventDefault();return financeResponsibilityAction(responsibility);}
  if (event.target.closest('[data-matteo-calendar]')) {
    changeTab('calendario');
    $('eventArea').value = 'Matteo';
    $('eventName').focus();
    return;
  }
  const linked = event.target.closest('[data-record-open]');
  if (linked) {
    const id = linked.dataset.recordOpen;
    if (id.startsWith('work:')) {
      const task = data.work.find(row=>row.id===id.slice(5));
      if (task) company = task.company;
      changeTab('trabalho');
      return;
    }
    const source = data.workspace.find(row => row.id === id);
    if (source) openWorkspace(source.type,source);
    return;
  }
  if (event.target.id==='workspaceFinanceMonth' && event.target.showPicker) {
    try { event.target.showPicker(); } catch { /* O seletor nativo continua disponível. */ }
  }
  const navigation = event.target.closest('[data-finance-month]')?.dataset.financeMonth;
  if (navigation) {
    const month = financeMonth || today().slice(0,7);
    financeMonth = navigation==='today' ? today().slice(0,7) : datePlusMonths(month+'-01',Number(navigation)).slice(0,7);
    return renderWorkspace();
  }
  if (event.target.closest('#financeUndo') && financeUndo) return settleFinance(financeUndo.id,false,financeUndo.token);
  const optionType = event.target.closest('[data-finance-add-option]')?.dataset.financeAddOption;
  if (optionType) {
    const isMethod = optionType==='financeMethod';
    const name = prompt(isMethod?'Nome da forma de pagamento':'Nome da categoria')?.trim();
    if (!name) return;
    if (financeOptions(optionType).some(row=>financeOptionKey(row.name)===financeOptionKey(name))) return alert('Já existe uma opção com esse nome.');
    const classification = isMethod && confirm('Esta forma de pagamento usa cartão de crédito?')?'Crédito':'Pagamento direto';
    data.workspace.push({id:uid(),type:optionType,name,classification,persisted:true});
    save();
    if (!storageFailed) {
      const select = $(isMethod?'workspace-method':'workspace-category');
      select.add(new Option(name,name,true,true));
      updateFinanceFields();
    }
    return;
  }
  const quickEntry = event.target.closest('[data-finance-add]');
  if (quickEntry) return openWorkspace('finance',null,{direction:quickEntry.dataset.financeAdd});
  // Os atalhos de pendências reutilizam os filtros existentes, sem duplicar listas.
  const pendingSection = event.target.closest('[data-finance-pending]')?.dataset.financePending;
  if (['income','expenses'].includes(pendingSection)) {
    financeSection = pendingSection;
    financeStatus = 'Prevista';
    renderWorkspace();
    document.getElementById('financeStatus')?.focus();
    return;
  }
  const section = event.target.closest('[data-finance-section]');
  if (section) {
    financeSection = section.dataset.financeSection;
    renderWorkspace();
    document.querySelector(`[data-finance-section="${financeSection}"]`)?.focus();
    return;
  }
  const node = event.target.closest('[data-workspace-action]');
  if (!node) return;
  const { workspaceAction:action, record:id, type } = node.dataset;
  if (['archive','delete'].includes(action) && location.origin === 'https://karolinemonteiro66-lgtm.github.io' &&
      (!sync || sync.user !== cloudUser?.id || !await checkWorkspaceAccess(sync.user))) return;
  const record = data.workspace.find(row => row.id === id) || companyDirectory().find(row => row.id === id) ||
    [...financeOptions('financeCategory'),...financeOptions('financeMethod')].find(row=>row.id===id);
  if (action === 'create') {
    const seed = type === 'operations' || type === 'staff' ? {companyKey:company} : type === 'finance' ? {direction:financeSection==='income'?'Receita':'Despesa'} : {};
    if (type === 'baby' && babySection) seed.category = babySection;
    return openWorkspace(type,null,seed);
  }
  if (action==='financePartial' && record) {
    $('financePartialForm').dataset.id = record.id;
    $('financePartialDate').value = today();
    $('financePartialAmount').value = '';
    $('financePartialError').textContent = '';
    $('financePartialDialog').showModal();
    return;
  }
  if (action === 'edit' && record) return openWorkspace(record.type || 'company',record);
  if (action === 'archive' && record) {
    const archived = !record.archived;
    data.workspace = data.workspace.filter(row=>row.id!==id);
    data.workspace.push({...record,type:record.type || 'company',archived});
    return save();
  }
  if (action === 'delete' && record) {
    if (record.partialPayments?.length) return alert('Este lançamento tem baixas registradas. Arquive para manter o histórico.');
    if (data.workspace.some(row=>row.parent===id || row.source===id)) return alert('Este registro tem histórico ou lançamentos vinculados. Arquive para preservá-los.');
    if (confirm('Excluir este registro?')) { data.workspace = data.workspace.filter(row=>row.id!==id); save(); }
  }
  if (action === 'showArchive') {
    workspaceHidden.has(type) ? workspaceHidden.delete(type) : workspaceHidden.add(type);
    renderWorkspace();
  }
  if (action === 'compare') {
    workspaceComparison.has(id) ? workspaceComparison.delete(id) : workspaceComparison.add(id);
    renderWorkspace();
  }
  if (action === 'history') return openWorkspace('history',null,{
    parent:id,date:today(),
    ...(record?.type==='goal'?{category:'Contribuição',name:'Contribuição'}:
      record?.type==='debt'?{category:'Pagamento',name:'Parcela paga',amount:record.installment || ''}:{})
  });
  if (action === 'preferences') return openWorkspace('preferences',workspaceRecords('preferences')[0],professionalDefaults);
  if (action === 'workspaceSettings') return openWorkspace('workspaceSettings',workspaceRecords('workspaceSettings')[0]);
  if (action === 'babySettings') return openWorkspace('babySettings',workspaceRecords('babySettings')[0]);
  if (action==='cancelFinanceSeries' && record && record.cadence!=='Parcelada') {
    if (location.origin==='https://karolinemonteiro66-lgtm.github.io' &&
        (!sync || sync.user!==cloudUser?.id || !await checkWorkspaceAccess(sync.user))) return;
    const parent = record.series || record.id;
    const future = futureFinanceRows(record,parent);
    if (future.length && confirm(`Cancelar ${future.length} ocorrência(s) pendente(s), preservando o histórico?`)) {
      for (const row of future) row.status = 'Cancelada';
      save();
    }
    return;
  }
  if (action==='undoInvoice') return settleInvoice('',id);
  if (action === 'payInvoice') {
    const invoice = financeInvoices(workspaceRecords('finance'),workspaceRecords('cardPayment')).find(row=>row.key===id);
    if (!invoice || invoice.paid >= invoice.total) return;
    const card = workspaceRecords('card').find(row=>row.id===invoice.cardId);
    return openWorkspace('cardPayment',null,{name:'Pagamento de fatura · '+(card?.name || 'Cartão'),
      cardId:invoice.cardId,date:invoice.date,realized:today(),amount:((invoice.total-invoice.paid)/100).toFixed(2)});
  }
  if (action === 'fee') {
    const customer = companyDirectory().find(row=>row.key===company);
    return openWorkspace('finance',null,{ name:'Honorários · ' + customer.name,companyKey:company,
      category:'Honorários',direction:'Receita',date:today(),amount:customer.amount || '' });
  }
  if (action === 'toFinance') return projectToFinance({name:record.name,category:record.category,
    amount:amountInCents(record.paid) ? record.paid : record.amount,source:record.source || record.id,realized:amountInCents(record.paid) ? today() : ''},'finance');
  if (['wishPlan','wishGoal','wishPaid','wishBaby'].includes(action)) {
    const wish = data.wishes.find(row=>row.id===id);
    if (!wish) return;
    if (action === 'wishBaby') {
      const source = 'wish:' + id;
      const related = workspaceRecords('baby').find(row=>row.source===source);
      return openWorkspace('baby',related,{name:wish.name,url:wish.url,amount:wish.price,source,category:'Enxoval'});
    }
    return projectToFinance({name:wish.name,amount:wish.price,source:'wish:' + id,
      realized:action==='wishPaid'?today():''},action==='wishGoal'?'goal':'finance');
  }
  if (action === 'copy') {
    const entries = workspaceRecords('history').filter(row=>row.parent===id && !row.archived);
    const summary = [record.name,record.role, ...entries.map(row=>`${row.date || ''} ${row.category} · ${row.name} ${row.amount ? money(amountInCents(row.amount)) : ''}`)].filter(Boolean).join('\n');
    navigator.clipboard.writeText(summary).catch(() => alert('O navegador não permitiu copiar. Abra o histórico para copiar o texto.'));
  }
  if (action === 'exportFinance') {
    const records = data.workspace.filter(row=>['finance','debt','goal','card','cardPayment'].includes(row.type));
    const ids = new Set(records.map(row=>row.id));
    records.push(...workspaceRecords('history').filter(row=>ids.has(row.parent)));
    const url = URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));
    const download = Object.assign(document.createElement('a'),{href:url,download:`life-planner-financeiro-${today()}.json`});
    download.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
}

document.addEventListener('click',workspaceClick);
document.getElementById('financePartialCancel').onclick = ()=>$('financePartialDialog').close();
document.getElementById('financePartialForm').onsubmit = async event=>{
  event.preventDefault();
  if (location.origin==='https://karolinemonteiro66-lgtm.github.io' &&
      (!sync || sync.user!==cloudUser?.id || !await checkWorkspaceAccess(sync.user))) return;
  const row = workspaceRecords('finance').find(item=>item.id===event.target.dataset.id);
  const date = $('financePartialDate').value;
  const amount = amountInCents($('financePartialAmount').value);
  if (!row || row.archived || row.cardId || row.status!=='Prevista' || !date || date>today() ||
      amount<1 || amount>=remainingFinanceAmount(row)) {
    $('financePartialError').textContent = 'Informe uma data até hoje e um valor menor que o saldo em aberto. Para baixar o restante, use o checkbox.';
    return;
  }
  row.partialPayments = [...(row.partialPayments || []),{id:uid(),date,amount:(amount/100).toFixed(2)}];
  row.updated = new Date().toISOString();
  save();
  if (!storageFailed) $('financePartialDialog').close();
};

async function importOpportunities(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    if (location.origin === 'https://karolinemonteiro66-lgtm.github.io' &&
        (!sync || sync.user !== cloudUser?.id || !await checkWorkspaceAccess(sync.user))) {
      throw new Error('A central está disponível somente para a conta autorizada.');
    }
    if (file.size > 500000) throw new Error('Escolha um arquivo de até 500 KB.');
    const rows = JSON.parse(await file.text());
    if (!Array.isArray(rows) || rows.length > 100) throw new Error('Use uma lista de até 100 oportunidades.');
    const incoming = new Map();
    for (const row of rows) {
      if (!row || typeof row.sourceId !== 'string' || !/^[a-zA-Z0-9._:-]{1,160}$/.test(row.sourceId) ||
          typeof row.name !== 'string' || !row.name.trim() || typeof row.companyName !== 'string' || !row.companyName.trim()) {
        throw new Error('Cada oportunidade precisa de sourceId, name e companyName.');
      }
      const id = 'opportunity:import:' + row.sourceId;
      if (incoming.has(id)) throw new Error('Há identificadores repetidos no arquivo.');
      const values = Object.fromEntries(workspaceTypes.opportunity.fields.filter(input => typeof row[input.key]==='string')
        .map(input=>[input.key,row[input.key].trim().slice(0,4000)]));
      values.status = opportunityStages.includes(values.status) ? values.status : 'Identificada';
      if (values.url && !safeStoreUrl(values.url)) throw new Error('O arquivo contém um link inválido.');
      for (const key of ['found','applied','interview','date']) {
        if (values[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(values[key]) ||
          Number.isNaN(parse(values[key]).getTime()) || iso(parse(values[key])) !== values[key])) throw new Error('O arquivo contém uma data inválida.');
      }
      if (values.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(values.time)) throw new Error('O arquivo contém um horário inválido.');
      incoming.set(id,{...values,id,type:'opportunity',persisted:true,name:row.name.trim().slice(0,500)});
    }
    const known = new Set(data.workspace.map(row=>row.id));
    const additions = [...incoming.values()].filter(row=>!known.has(row.id));
    if (!additions.length) return alert('Todos os registros deste arquivo já existem.');
    if (!confirm(`Adicionar ${additions.length} oportunidade(s) ao LIFE PLANNER?`)) return;
    data.workspace.push(...additions);
    save();
  } catch (error) { alert(error.message); }
  finally { input.value = ''; }
}

document.getElementById('workspaceFields').addEventListener('input',event=>{
  if (workspaceEditor?.type==='finance' && ['date','purchaseDate','invoiceOverride','recurrenceEnd','amount','occurrences'].includes(event.target.name)) updateFinanceFields();
});

document.addEventListener('change',event => {
  const node = event.target;
  if (node.closest('#workspaceFields') && workspaceEditor?.type==='finance') updateFinanceFields();
  if (node.id === 'workspaceOpportunityImport') { importOpportunities(node); return; }
  if (node.id === 'workspaceBabyList') { babySection = node.value; renderWorkspace(); }
  if (node.dataset.payInvoice && node.checked) return settleInvoice(node.dataset.payInvoice);
  if (node.dataset.undoInvoice && !node.checked) return settleInvoice('',node.dataset.undoInvoice);
  if (node.dataset.financeCheck) return settleFinance(node.dataset.financeCheck,node.checked);
  if(node.id==='financeResponsibilityFilter'){financeResponsibilityFilter=node.value;return renderWorkspace();}
  if (node.id==='financeStatus' || node.id==='financeOrder') {
    if (node.id==='financeStatus') financeStatus = node.value;
    else financeOrder = node.value;
    return renderWorkspace();
  }
  if (node.id === 'workspaceFinanceMonth') { financeMonth = node.value; renderWorkspace(); }
  if (node.dataset.wsFilter) {
    const filters = workspaceFilter[node.dataset.type] ||= {};
    filters[node.dataset.wsFilter] = node.value;
    renderWorkspace();
  }
  if (node.dataset.workspaceChecklist) {
    const record = data.workspace.find(row => row.id === node.dataset.workspaceChecklist);
    if (!record) return;
    record.checkedDates = (record.checkedDates || []).filter(day=>day!==dailySelected);
    if (node.checked) record.checkedDates.push(dailySelected);
    save();
  }
});
document.addEventListener('DOMContentLoaded',() => {
  $('workspaceForm').onsubmit = saveWorkspace;
  $('workspaceCancel').onclick = () => $('workspaceDialog').close();
  let current = today();
  const update = () => {
    if (current !== today()) {
      const resumeCurrent = iso(monday(anchor)) === iso(monday(parse(current)));
      current = today();
      if (resumeCurrent) anchor = monday(parse(current));
      render();
    } else renderWorkspaceReminders();
  };
  setInterval(update,30000);
  window.addEventListener('focus',update);
});


