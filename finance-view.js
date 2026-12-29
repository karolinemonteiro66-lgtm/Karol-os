// Parcelamento usa a série existente e seu índice oficial, nunca a descrição.
function financeInstallment(row) {
  const total = Number(row.occurrences);
  if (row.type!=='finance' || row.cadence!=='Parcelada' || !Number.isInteger(total) || total<=1) return null;
  if (!row.series) return {current:1,total};
  const prefix = row.series+':';
  const suffix = String(row.id||'').startsWith(prefix) ? row.id.slice(prefix.length) : '';
  if (!/^[0-9]+$/.test(suffix)) return null;
  const current = Number(suffix)+1;
  return Number.isInteger(current) && current>=1 && current<=total ? {current,total} : null;
}

function financeInstallmentBadge(row) {
  const part = financeInstallment(row);
  return part ? `<span class="finance-installment-badge" aria-label="Parcela ${part.current} de ${part.total}">${part.current}/${part.total}</span>` : '';
}

function financeInvoiceComposition(invoice) {
  return invoice.charges.reduce((total,row)=>{
    if (row.status==='Cancelada') return total;
    const installments = Number(row.occurrences);
    const parcelada = row.cadence==='Parcelada' && Number.isInteger(installments) && installments>1;
    total[parcelada?'installments':'single'] += amountInCents(row.amount)*(row.cardRefund?-1:1);
    return total;
  },{single:0,installments:0});
}

function financeInvoiceCompositionMarkup(invoices) {
  // A fatura pode ter mais de um vencimento no mesmo mês: cada subtotal mantém sua própria data.
  return [...invoices].sort((a,b)=>a.date.localeCompare(b.date)).map(invoice=>{
    const totals = financeInvoiceComposition(invoice);
    return `<span class="finance-invoice-composition" data-invoice-composition="${esc(invoice.key)}" aria-label="Composição da fatura antes dos pagamentos">
      <span class="finance-composition-caption">Compras da fatura${invoices.length>1?' · Venc. '+esc(fmt(parse(invoice.date))):''} (antes dos pagamentos)</span>
      <span class="finance-composition-single">Não parceladas <b data-invoice-single>${money(totals.single)}</b></span>
      <span class="finance-composition-installments">Parceladas <b data-invoice-installments>${money(totals.installments)}</b></span>
      ${financeResponsibilityInvoiceSummary(invoice)}
    </span>`;
  }).join('');
}

function remainingFinanceAmount(row) {
  return Math.max(0,amountInCents(row.amount)-(row.partialPayments || [])
    .reduce((sum,part)=>sum+amountInCents(part.amount),0));
}

function endOfFinanceMonth(month) {
  const date = parse(datePlusMonths(month + '-01',1));
  date.setDate(0);
  return iso(date);
}

function parseCardExceptions(value) {
  const exceptions = new Map();
  const valid = date=>/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parse(date).getTime()) && iso(parse(date))===date;
  for (const line of (value || '').split(/\r?\n/)) {
    const [closing,due,extra] = line.split(',').map(part=>part.trim());
    if (!closing || !due || extra || !valid(closing) || !valid(due) || due<closing) continue;
    exceptions.set(closing.slice(0,7),{closing,due});
  }
  return exceptions;
}

function financeCardCycle(purchase, card) {
  const month = purchase.slice(0,7);
  const closingDay = Number(card.closingDay);
  const dueDay = Number(card.dueDay);
  const exceptions = parseCardExceptions(card.cycleExceptions);
  const firstClose = exceptions.get(month)?.closing || datePlusMonths(month+'-'+pad(closingDay),0);
  const offset = purchase > firstClose || purchase === firstClose && card.closingRule==='Próxima fatura' ? 1 : 0;
  const closing = datePlusMonths(month+'-'+pad(closingDay),offset);
  const exception = exceptions.get(closing.slice(0,7));
  if (exception) return exception;
  const nextMonth = card.dueCycle==='Mês seguinte' || dueDay<=closingDay;
  const due = datePlusMonths(closing.slice(0,7)+'-'+pad(dueDay),Number(nextMonth));
  return { closing, due };
}

function financeCardDue(purchase, closingDay, dueDay) {
  return financeCardCycle(purchase,{closingDay,dueDay}).due;
}

function financeInvoices(ledger, payments) {
  const invoices = new Map();
  for (const row of [...ledger,...payments]) {
    if (!row.cardId || !row.date || row.status === 'Cancelada') continue;
    const key = JSON.stringify([row.cardId,row.date]);
    const invoice = invoices.get(key) || { key, cardId:row.cardId,date:row.date,charges:[],payments:[],total:0,paid:0 };
    const payment = row.type === 'cardPayment';
    if (!payment && row.invoiceClosing) invoice.closing = row.invoiceClosing;
    invoice[payment ? 'payments' : 'charges'].push(row);
    invoice[payment ? 'paid' : 'total'] += amountInCents(row.amount)*(row.cardRefund && !payment ? -1 : 1);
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
  const byCard = new Map(cards.map(card=>[card.id,card]));
  const due = invoices.filter(invoice=>invoice.date.startsWith(month) ||
    invoice.payments.some(payment=>payment.realized?.startsWith(month)));
  const sums = due.reduce((total,invoice)=>({billed:total.billed+invoice.total,paid:total.paid+invoice.paid,open:total.open+Math.max(0,invoice.total-invoice.paid)}),{billed:0,paid:0,open:0});
  return `<section class="workspace-panel"><h3>Faturas do mês</h3>
    <p class="muted">As compras aparecem na fatura. O pagamento entra no saldo diário.</p>
    <section class="finance-list-total finance-invoice-total" aria-label="Total das faturas exibidas"><div><span>Total das faturas exibidas</span><strong data-finance-invoice-total>${money(sums.billed)}</strong></div>
      <div><span>Pago</span><strong data-finance-invoice-paid>${money(sums.paid)}</strong></div><div><span>Em aberto</span><strong data-finance-invoice-open>${money(sums.open)}</strong></div></section>
    ${due.map(invoice=>{
      const card = byCard.get(invoice.cardId);
      const pending = Math.max(0,invoice.total-invoice.paid);
      const status = pending ? invoice.date<today()?'Em atraso':'Em aberto' : invoice.total>0?'Paga':'Sem saldo a pagar';
      const quick = invoice.payments.filter(row=>row.quickInvoice).at(-1);
      const closing = invoice.closing || (card && datePlusMonths(invoice.date.slice(0,7)+'-'+pad(Number(card.closingDay)),
        card.dueCycle==='Mês seguinte' || Number(card.dueDay)<=Number(card.closingDay) ? -1 : 0));
      const title = card?.name || 'Cartão arquivado';
      return `<div class="finance-invoice-row">
      <details class="workspace-entry" data-ws-entry="${esc('invoice:'+invoice.key)}"><summary>
      <strong>${esc(title)} · ${esc(parse(invoice.date).toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))}</strong>
      <small>${status} · Total ${money(invoice.total)} · Pago ${money(invoice.paid)} · Em aberto ${money(pending)}</small>
      <small>${closing ? 'Fecha ' + esc(fmt(parse(closing))) + ' · ' : ''}Vence ${esc(fmt(parse(invoice.date)))}</small>
      ${financeInvoiceCompositionMarkup([invoice])}</summary>
      <ul>${invoice.charges.map(row=>`<li${financeInstallment(row)?' class="finance-installment-row"':''}>${esc(row.name)} ${financeInstallmentBadge(row)}${financeResponsibilityTag(row)} · ${money(amountInCents(row.amount)*(row.cardRefund?-1:1))}
      ${row.purchaseDate?' · Compra em '+esc(fmt(parse(row.purchaseDate))):''} ${workspaceButton('Editar','edit',row.id)}${financeResponsibilityControls(row)}</li>`).join('')}
      ${invoice.payments.map(row=>`<li>Pagamento em ${esc(fmt(parse(row.realized)))} · ${money(amountInCents(row.amount))}
      ${row.quickInvoice?workspaceButton('Desfazer pagamento rápido','undoInvoice',row.id):''}</li>`).join('')}</ul>
      ${pending ? workspaceButton('Registrar pagamento','payInvoice',invoice.key) : ''}</details>
      ${pending ? `<label class="finance-invoice-check"><input type="checkbox" class="finance-check" data-pay-invoice="${esc(invoice.key)}"> Marcar como paga</label>` : ''}
      ${!pending && quick ? `<label class="finance-invoice-check"><input type="checkbox" class="finance-check" checked data-undo-invoice="${esc(quick.id)}"> Paga · desmarcar</label>` : ''}
      </div>`;
    }).join('') ||
      '<p class="muted">Nenhuma fatura no mês.</p>'}</section>`;
}
