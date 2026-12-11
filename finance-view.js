function remainingFinanceAmount(row) {
  return Math.max(0,amountInCents(row.amount)-(row.partialPayments || [])
    .reduce((sum,part)=>sum+amountInCents(part.amount),0));
}

function endOfFinanceMonth(month) {
  const date = parse(datePlusMonths(month + '-01',1));
  date.setDate(0);
  return iso(date);
}

function financeCardDue(purchase, closingDay, dueDay) {
  const month = purchase.slice(0,7);
  const closing = Math.min(Number(closingDay), Number(endOfFinanceMonth(month).slice(-2)));
  const offset = Number(purchase.slice(-2)) > closing ? 1 : 0;
  const dueOffset = Number(dueDay) <= Number(closingDay) ? 1 : 0;
  return datePlusMonths(month + '-' + pad(Number(dueDay)),offset + dueOffset);
}

function financeInvoices(ledger, payments) {
  const invoices = new Map();
  for (const row of [...ledger,...payments]) {
    if (!row.cardId || !row.date || row.status === 'Cancelada') continue;
    const key = JSON.stringify([row.cardId,row.date]);
    const invoice = invoices.get(key) || { key, cardId:row.cardId,date:row.date,charges:[],payments:[],total:0,paid:0 };
    const payment = row.type === 'cardPayment';
    invoice[payment ? 'payments' : 'charges'].push(row);
    invoice[payment ? 'paid' : 'total'] += amountInCents(row.amount);
    invoices.set(key,invoice);
  }
  return [...invoices.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

function financeCashEntries(ledger, invoices) {
  const entries = ledger.filter(row=>!row.cardId).flatMap(row=>{
    if (row.status==='Cancelada') return [row];
    const parts = row.partialPayments || [];
    const payments = parts.map(part=>({...row,realized:part.date,status:'Realizada',amount:part.amount}));
    const remaining = remainingFinanceAmount(row);
    return remaining>0 ? [...payments,{...row,amount:(remaining/100).toFixed(2)}] : payments;
  });
  for (const invoice of invoices) {
    for (const payment of invoice.payments) {
      entries.push({...payment,direction:'Despesa',status:'Realizada'});
    }
    if (invoice.total > invoice.paid) {
      entries.push({direction:'Despesa',date:invoice.date,status:'Prevista',
        amount:((invoice.total-invoice.paid)/100).toFixed(2)});
    }
  }
  return entries;
}

function financeDailyRows(rows, month) {
  const byDay = new Map();
  let opening = 0;
  const bucket = date => {
    if (!byDay.has(date)) byDay.set(date,{date,income:0,expense:0,expectedIncome:0,expectedExpense:0});
    return byDay.get(date);
  };
  for (const row of rows) {
    if (row.status === 'Cancelada') continue;
    const confirmed = row.status === 'Realizada' && row.realized;
    const date = confirmed ? row.realized : row.date;
    if (!date) continue;
    const amount = amountInCents(row.amount);
    const income = row.direction === 'Receita';
    if (confirmed && date.slice(0,7) < month) opening += income ? amount : -amount;
    if (!date.startsWith(month)) continue;
    bucket(date)[confirmed ? income ? 'income' : 'expense' : income ? 'expectedIncome' : 'expectedExpense'] += amount;
  }
  let balance = opening;
  const days = [...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(day=>{
    balance += day.income-day.expense;
    return {...day,balance};
  });
  return {opening,days};
}

function renderFinanceDaily(daily) {
  return `<section class="workspace-panel" aria-label="Movimento diário">
    <h3>Movimento por dia</h3><p class="muted">Saldo inicial do mês · ${money(daily.opening)}</p>
    ${daily.days.map(day=>`<div class="finance-day"><strong>${esc(fmt(parse(day.date)))}</strong><div class="miniStats">
      ${[['Entrou','income'],['Saiu','expense'],['Entrada prevista','expectedIncome'],['Saída prevista','expectedExpense'],['Saldo','balance']]
        .filter(([,key])=>day[key] || key==='balance').map(([label,key])=>`<span class="pill">${label} · ${money(day[key])}</span>`).join('')}
    </div></div>`).join('') || '<p class="muted">Nenhum movimento no mês.</p>'}</section>`;
}

function renderFinanceInvoices(invoices, cards, month) {
  const names = new Map(cards.map(card=>[card.id,card.name]));
  const due = invoices.filter(invoice=>invoice.date.startsWith(month) ||
    invoice.payments.some(payment=>payment.realized?.startsWith(month)));
  return `<section class="workspace-panel"><h3>Faturas do mês</h3>
    <p class="muted">As compras aparecem na fatura. O pagamento entra no saldo diário.</p>
    ${due.map(invoice=>`<details class="workspace-entry" data-ws-entry="${esc('invoice:'+invoice.key)}"><summary>
      <strong>${esc(names.get(invoice.cardId) || 'Cartão arquivado')} · ${esc(fmt(parse(invoice.date)))}</strong>
      <small>Total ${money(invoice.total)} · Pago ${money(invoice.paid)} · ${invoice.paid > invoice.total
        ? 'Crédito ' + money(invoice.paid-invoice.total) : 'Em aberto ' + money(invoice.total-invoice.paid)}</small></summary>
      <ul>${invoice.charges.map(row=>`<li>${esc(row.name)} · ${money(amountInCents(row.amount))} ${workspaceButton('Editar','edit',row.id)}</li>`).join('')}
      ${invoice.payments.map(row=>`<li>Pagamento em ${esc(fmt(parse(row.realized)))} · ${money(amountInCents(row.amount))} ${workspaceButton('Editar','edit',row.id)}</li>`).join('')}</ul>
      ${invoice.total>invoice.paid ? workspaceButton('Registrar pagamento','payInvoice',invoice.key) : ''}</details>`).join('') ||
      '<p class="muted">Nenhuma fatura no mês.</p>'}</section>`;
}
