// Mantém a categoria gravada em instalações e backups anteriores.
function areaLabel(area) {
  return area === 'Saúde & bebê' ? 'Saúde' : area;
}

const opportunityStages = ['Identificada','Em análise','Aprovada para candidatura','Candidatura enviada','Aguardando retorno',
  'Entrevista agendada','Em processo seletivo','Proposta recebida','Em negociação','Contratada','Reprovada','Descartada'];
const followStages = ['Aguardando retorno','Retorno recebido','Precisa cobrar','Em andamento','Resolvido','Cancelado'];
const professionalDefaults = {
  contract: 'PJ', location: '100% remoto', activities: 'Administrativas, financeiras e de gestão',
  roles: 'Analista, coordenação e gestão', exclusive: 'Não exclusivo', contact: 'Sem atendimento ao público',
  amount: '5000.00', consulting: '2500.00', availability: 'Meio período ou por demanda',
  english: 'Intermediário, não fluente'
};

function workspaceRecords(type) {
  return data.workspace.filter(record => record.type === type);
}

function datePlusMonths(day, offset) {
  const [year, month, date] = day.split('-').map(Number);
  const target = new Date(year, month - 1 + offset, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date, last));
  return iso(target);
}

function amountInCents(value) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(String(value ?? ''));
  if (!match) return 0;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

function money(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function financeTotals(records, month, monthEnd) {
  const totals = { received: 0, paid: 0, expectedIncome: 0, expectedExpense: 0, balance: 0, pending: 0, overdue: 0, priorIncome: 0, priorExpense: 0 };
  for (const record of records.filter(record => record.status !== 'Cancelada')) {
    const value = amountInCents(record.amount);
    const income = record.direction === 'Receita';
    const confirmed = record.status === 'Realizada' && Boolean(record.realized);
    if (confirmed && record.realized <= monthEnd) totals.balance += income ? value : -value;
    if (confirmed && record.realized.startsWith(month)) totals[income ? 'received' : 'paid'] += value;
    if (!confirmed && record.date?.startsWith(month)) totals[income ? 'expectedIncome' : 'expectedExpense'] += value;
    if (!confirmed && record.date && record.date <= monthEnd) {
      totals.pending += income ? value : -value;
      if (record.date.slice(0,7) < month) totals[income ? 'priorIncome' : 'priorExpense'] += value;
      if (!income && record.date < today()) totals.overdue += value;
    }
  }
  totals.projected = totals.balance + totals.pending;
  return totals;
}

function workspaceCalendar() {
  const events = [];
  const add = (record, suffix, date, label, area, time = '') => {
    if (!date) return;
    events.push({ id: `workspace:${record.id}:${suffix}`, workspaceId: record.id, date, time,
      name: `${label}${record.name}`, important: Boolean(record.important), area, description: record.notes || '' });
  };
  for (const record of data.workspace.filter(record => !record.archived)) {
    if (record.type === 'opportunity' && !['Contratada', 'Reprovada','Descartada'].includes(record.status)) {
      add(record, 'interview', record.interview, 'Entrevista · ', 'Negócios', record.time);
      add(record, 'follow', record.date, 'Retorno · ', 'Negócios');
    }
    if (record.type === 'follow' && !['Resolvido', 'Cancelado'].includes(record.status)) {
      add(record, 'due', record.date, 'Retorno · ', record.area || 'Pessoal');
      if (!record.checklist && record.followDate !== record.date) add(record, 'chase', record.followDate, 'Cobrar · ', record.area || 'Pessoal');
    }
    if (record.type === 'finance' && !record.cardId && record.status === 'Prevista') add(record, 'due', record.date, '', 'Finanças');
    if (record.type === 'operations' && record.status !== 'Concluída') add(record, 'due', record.date, '', 'Negócios', record.time);
    if (record.type === 'baby' && record.date) add(record, 'due', record.date, '', 'Matteo', record.time);
  }
  for (const record of data.work.filter(record => !record.done)) {
    add({ ...record, id: 'work:' + record.id }, 'due', record.date, '', 'Negócios');
  }
  return events;
}

function workspaceChecklist(day) {
  return workspaceRecords('follow').filter(record =>
    record.checklist && !record.archived && !['Resolvido','Cancelado'].includes(record.status) && record.followDate === day);
}

function activeAreas() {
  const archived = (workspaceRecords('workspaceSettings')[0]?.areas || '').split('\n').map(name=>name.trim());
  const active = AREAS.filter(name=>!archived.includes(name) && !archived.includes(areaLabel(name)));
  return active.length ? active : [AREAS[0]];
}
