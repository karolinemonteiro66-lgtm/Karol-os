const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({console,document:{addEventListener(){},getElementById(){return {addEventListener(){}}}},location:{origin:'http://test.local'}});
const source = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
vm.runInContext(`
const pad=n=>String(n).padStart(2,'0'), iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const parse=s=>new Date(s+'T12:00:00'), today=()=> '2027-01-10', fmt=d=>iso(d), esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const safeStoreUrl=()=>'', uid=()=> 'token', storageFailed=false;
let data={workspace:[]}, saved=0;
const save=()=>saved++, $=()=>({}), renderWorkspaceTest=()=>{};
`,context);
for(const file of ['workspace-model.js','finance-view.js','finance-responsibility.js','workspace-ui.js']) vm.runInContext(source(file),context,{filename:file});
(async()=>{
  const result = await vm.runInContext(`(async()=>{
    const date='2027-01-15';
    const make=(id,amount,nature,extra={})=>({id,name:id,type:'finance',direction:'Despesa',status:'Prevista',date,amount,nature,persisted:true,...extra});
    data.workspace=[
      {id:'a',type:'card',name:'Cartão A',closingDay:5,dueDay:15},
      {id:'b',type:'card',name:'Cartão B',closingDay:5,dueDay:15},
      make('Fixa','100','Fixo'),make('Variável','30','Variável'),
      make('Estimativa','','Variável',{amountKind:'variable',estimatedAmount:'60'}),
      make('Compra A','50','Fixo',{cardId:'a'}),make('Compra B','20','Variável',{cardId:'a'}),
      make('Estorno','10','Variável',{cardId:'a',cardRefund:true}),
      make('Compra C','15','Variável',{cardId:'b'}),
      make('Cancelada','500','Fixo',{cardId:'a',status:'Cancelada'}),
      make('Arquivada','500','Fixo',{archived:true}),
      make('Outro mês','500','Fixo',{cardId:'a',date:'2027-02-15'}),
      {id:'payment',type:'cardPayment',name:'Pagamento',cardId:'a',date,realized:date,amount:'10'}
    ];
    financeMonth='2027-01';
    const overview=financePanel();
    financeSection='expenses';
    const expenses=financePanel();
    financeOrder='value';
    const sorted=financePanel();
    financeSection='cards';
    const cards=financePanel();
    // A quitação de B não muda a situação das compras gravadas nem afeta outro cartão.
    data.workspace.push({id:'pay-b',type:'cardPayment',name:'Pagamento B',cardId:'b',date,realized:date,amount:'15'});
    data.workspace.push(make('Fatura A dia 5','25','Fixo',{cardId:'a',date:'2027-01-05'}));
    data.workspace.push({id:'pay-a-early',type:'cardPayment',name:'Pagamento A dia 5',cardId:'a',date:'2027-01-05',realized:date,amount:'25'});
    data.workspace.push(make('Direta paga','5','Fixo',{status:'Realizada',realized:date}));
    financeSection='expenses'; financeStatus='';
    const afterPaid=financePanel();
    financeStatus='Prevista'; const pending=financePanel();
    financeStatus='Realizada'; const paidFilter=financePanel();
    financeStatus='soon'; const soon=financePanel();
    financeStatus='late'; const late=financePanel();
    financeStatus=''; financeSection='overview'; const overviewAfterPaid=financePanel();
    financeSection='cards'; const history=financePanel();
    // Desfazer pagamento deve trazer de volta a fatura ao filtro Pendente.
    data.workspace.find(row=>row.id==='pay-b').status='Cancelada';
    financeSection='expenses'; financeStatus='Prevista'; const reopened=financePanel();
    financeMonth='2027-02'; const nextMonth=financePanel();
    financeMonth='2027-01'; data.workspace.push(make('Fatura vencida','9','Variável',{cardId:'a',date:'2027-01-03'}));
    financeStatus='late'; const actualLate=financePanel();
    await settleFinance('Fixa',true);
    const paid=data.workspace.find(r=>r.id==='Fixa').status;
    await settleFinance('Fixa',false);
    const undone=data.workspace.find(r=>r.id==='Fixa').status;
    // O formato das seis séries mensais cadastrado no Planner: apenas dados fictícios de teste.
    const bills = ['Água','Luz','Internet móvel','Internet casa','Convênio','Mensalidade'].map((name,index) =>
      make(name,index<3?'':'20',index<3?'Variável':'Fixo',{date:'2027-02-20',category:'DESPESA FIXA',
        cadence:'Mensal',series:'parent-'+index,amountKind:index<3?'variable':'fixed',
        estimatedAmount:index===0?'30':'',amountConfirmed:index>=3}));
    data.workspace=bills.concat(make('Outra avulsa','10','Variável',{date:'2027-02-20'}));
    financeMonth='2027-02'; financeSection='overview'; financeStatus='';
    const fixedOverview=financePanel();
    financeSection='expenses'; const fixedList=financePanel();
    financeStatus='Realizada'; const fixedPaid=financePanel();
    data.workspace.push(make('Cancelada direta','999','Fixo',{date:'2027-02-20',status:'Cancelada'}));
    financeStatus=''; const canceledDirect=financePanel();
    data.workspace.push(make('Receita prevista','200','Variável',{date:'2027-02-20',direction:'Receita'}),
      make('Receita recebida','300','Fixo',{date:'2027-02-20',direction:'Receita',status:'Realizada',realized:'2027-02-20'}),
      make('Receita cancelada','999','Fixo',{date:'2027-02-20',direction:'Receita',status:'Cancelada'}),
      make('Receita arquivada','50','Fixo',{date:'2027-02-20',direction:'Receita',archived:true}),
      make('Receita outro mês','500','Fixo',{date:'2027-03-20',direction:'Receita'}));
    financeSection='income'; const incomeAll=financePanel();
    financeStatus='Prevista'; const incomePending=financePanel();
    financeStatus='Realizada'; const incomePaid=financePanel();
    financeStatus=''; workspaceHidden.add('finance'); const incomeArchive=financePanel(); workspaceHidden.delete('finance');
    data.workspace.push({id:'install-card',type:'card',name:'Cartão de teste parcelado'},
      make('first-install','10','Variável',{name:'Compra parcelada inicial',date:'2027-02-20',cardId:'install-card',cadence:'Parcelada',occurrences:4}),
      make('next-install:1','12','Variável',{name:'Compra parcelada seguinte',date:'2027-02-20',cardId:'install-card',series:'next-install',cadence:'Parcelada',occurrences:6}),
      make('single-install','8','Variável',{name:'Compra única',date:'2027-02-20',cardId:'install-card',cadence:'Única',occurrences:1}),
      make('monthly-install:1','8','Fixo',{name:'Conta mensal',date:'2027-02-20',cardId:'install-card',series:'monthly-install',cadence:'Mensal',occurrences:12}),
      make('malformed-install','8','Variável',{name:'Parcelada sem índice válido',date:'2027-02-20',cardId:'install-card',series:'other',cadence:'Parcelada',occurrences:6}),
      make('unique-credit','3','Variável',{date:'2027-02-20',cardId:'install-card',cardRefund:true,cadence:'Única'}),
      make('install-credit','2','Variável',{date:'2027-02-20',cardId:'install-card',cardRefund:true,cadence:'Parcelada',occurrences:4}),
      make('cancelled-install','999','Variável',{date:'2027-02-20',cardId:'install-card',status:'Cancelada',cadence:'Parcelada',occurrences:4}),
      make('second-invoice','7','Variável',{date:'2027-02-25',cardId:'install-card',cadence:'Única'}),
      make('outside-invoice','100','Variável',{date:'2027-03-20',cardId:'install-card',cadence:'Parcelada',occurrences:5}),
      {id:'install-payment',type:'cardPayment',cardId:'install-card',date:'2027-02-20',realized:'2027-02-21',amount:'5'});

    financeSection='expenses'; const installmentExpenses=financePanel();
    financeSection='cards'; const installmentCards=financePanel();
    financeSection='overview'; const installmentOverview=financePanel();
    // A composição não muda quando a fatura é quitada, apenas desaparece de Despesas.
    data.workspace.push({id:'install-payment-rest',type:'cardPayment',cardId:'install-card',date:'2027-02-20',realized:'2027-02-22',amount:'36'});
    financeSection='cards'; const installmentPaidCards=financePanel();
    financeSection='expenses'; const installmentPaidExpenses=financePanel();
    return {overview,expenses,sorted,cards,afterPaid,pending,paidFilter,soon,late,overviewAfterPaid,history,reopened,nextMonth,actualLate,paid,undone,saved,fixedOverview,fixedList,fixedPaid,canceledDirect,incomeAll,incomePending,incomePaid,incomeArchive,installmentExpenses,installmentCards,installmentOverview,installmentPaidCards,installmentPaidExpenses};
  })()`,context);
  const norm=s=>s.replace(/\u00a0/g,' ');
  const overview=norm(result.overview);
  for(const [label,amount] of [['Despesas fixas fora do cartão','100,00'],['Outras despesas fora do cartão','30,00'],['Compras nos cartões','75,00'],['Total de despesas','205,00']]){
    assert.ok(overview.includes(`<span>${label}</span><strong>R$ ${amount}</strong>`),label);
  }
  assert.match(overview,/estimativa adicional de R\$ 60,00/);
  assert.doesNotMatch(overview,/A receber e a pagar neste mês/);
  assert.match(overview,/data-finance-pending="income"/);
  assert.match(overview,/data-finance-pending="expenses"/);
  assert.equal((overview.match(/data-finance-check="Fixa"/g)||[]).length,1);
  assert.doesNotMatch(overview,/data-finance-check="Estimativa"/);
  assert.match(overview,/origin:2027-01:card:a/);
  assert.match(overview,/Cartão A · Em aberto: R\$ 50,00 · 3 lançamento/);
  assert.match(result.expenses,/card-group:a:2027-01/);
  assert.match(result.expenses,/card-group:b:2027-01/);
  assert.doesNotMatch(result.expenses,/Outro mês/);
  assert.doesNotMatch(result.expenses,/Arquivada/);
  assert.ok(result.sorted.indexOf('card-group:a:')<result.sorted.indexOf('card-group:b:'));
  assert.match(result.cards,/Cartão A/);
  for (const view of [result.afterPaid,result.pending]) {
    assert.match(view,/card-group:a:2027-01/);
    assert.doesNotMatch(view,/card-group:b:2027-01|Fatura A dia 5|Compra C|Cancelada/);
    assert.match(norm(view),/Pago parcialmente: R\$ 10,00/);
    assert.match(norm(view),/<strong>R\$ 50,00<\/strong><\/li>/);
  }
  assert.match(result.afterPaid,/Direta paga/);
  assert.doesNotMatch(result.pending,/Direta paga/);
  assert.match(result.paidFilter,/Direta paga/);
  assert.doesNotMatch(result.paidFilter,/card-group:/);
  assert.match(result.soon,/card-group:a:2027-01/);
  assert.doesNotMatch(result.soon,/card-group:b:2027-01|Fatura A dia 5/);
  assert.doesNotMatch(result.late,/card-group:/);
  assert.match(result.actualLate,/Fatura vencida/);
  assert.doesNotMatch(result.actualLate,/Compra A|Fatura A dia 5/);
  assert.doesNotMatch(result.overviewAfterPaid,/origin:2027-01:card:b|Fatura A dia 5/);
  assert.match(norm(result.overviewAfterPaid),/Compras nos cartões<\/span><strong>R\$ 100,00/);
  assert.match(result.history,/Cartão B/);
  assert.match(norm(result.history),/Paga · Total R\$ 15,00 · Pago R\$ 15,00/);
  assert.match(result.reopened,/card-group:b:2027-01/);
  assert.match(result.nextMonth,/card-group:a:2027-02/);
  assert.equal(result.paid,'Realizada');
  assert.equal(result.undone,'Prevista');
  assert.equal(result.saved,2);
  for (const html of [result.fixedOverview,result.fixedList]){
    assert.match(norm(html),/Despesas fixas · R\$ 60,00 · 6 lançamento/);
    assert.match(html,/Estimado: R\$[^0-9]*30,00/);
    assert.match(html,/A definir/);
    assert.match(html,/Outra avulsa/);
  }
  assert.match(result.fixedOverview,/origin:2027-02:fixed" open/);
  assert.doesNotMatch(result.fixedPaid,/Despesas fixas ·/);

  const totalOf=(html)=>norm(html).match(/data-finance-list-total>R\$ ([\d.,]+)<\/strong>/)?.[1];
  const expectations={expenses:'195,00',sorted:'195,00',afterPaid:'185,00',pending:'180,00',paidFilter:'5,00',late:'0,00',actualLate:'9,00',reopened:'195,00',nextMonth:'500,00',fixedList:'70,00',fixedPaid:'0,00',canceledDirect:'70,00',incomeAll:'500,00',incomePending:'200,00',incomePaid:'300,00',incomeArchive:'50,00'};
  for(const [key,wanted] of Object.entries(expectations)) assert.equal(totalOf(result[key]),wanted,key+' total');
  assert.match(norm(result.fixedList),/Estimativa adicional: R\$ 30,00/);
  assert.match(norm(result.cards),/data-finance-invoice-total>R\$ 75,00<\/strong>/);
  assert.match(norm(result.cards),/data-finance-invoice-paid>R\$ 10,00<\/strong>/);
  assert.match(norm(result.cards),/data-finance-invoice-open>R\$ 65,00<\/strong>/);
  assert.match(norm(result.history),/data-finance-invoice-total>R\$ 100,00<\/strong>/);
  assert.match(norm(result.history),/data-finance-invoice-paid>R\$ 50,00<\/strong>/);
  assert.match(norm(result.history),/data-finance-invoice-open>R\$ 50,00<\/strong>/);
  for(const html of [result.installmentExpenses,result.installmentCards]){
    assert.match(html,/Compra parcelada inicial(?:<\/strong>)?\s*<span class="finance-installment-badge" aria-label="Parcela 1 de 4">1\/4<\/span>/);
    assert.match(html,/Compra parcelada seguinte(?:<\/strong>)?\s*<span class="finance-installment-badge" aria-label="Parcela 2 de 6">2\/6<\/span>/);
    assert.doesNotMatch(html,/Compra única(?:<\/strong>)?\s*<span class="finance-installment-badge"/);
    assert.doesNotMatch(html,/Conta mensal(?:<\/strong>)?\s*<span class="finance-installment-badge"/);
    assert.doesNotMatch(html,/Parcelada sem índice válido(?:<\/strong>)?\s*<span class="finance-installment-badge"/);
    assert.doesNotMatch(html,/NaN\/6/);
  }
  assert.match(result.installmentExpenses,/workspace-entry finance-installment-entry" data-ws-entry="next-install:1"/);
  assert.match(result.installmentCards,/finance-installment-row">Compra parcelada seguinte/);
  const composition=(html,date)=>norm(html).match(new RegExp('data-invoice-composition="\\[&quot;install-card&quot;,&quot;'+date+'&quot;\\]"[\\s\\S]*?data-invoice-single>R\\$ ([\\d.,]+)<\\/b>[\\s\\S]*?data-invoice-installments>R\\$ ([\\d.,]+)<\\/b>'))?.slice(1);
  for(const html of [result.installmentExpenses,result.installmentCards,result.installmentOverview,result.installmentPaidCards]){
    assert.deepEqual(composition(html,'2027-02-20'),['13,00','28,00'],'composição da fatura original não mistura baixas');
    assert.deepEqual(composition(html,'2027-02-25'),['7,00','0,00'],'vencimento separado');
    assert.equal(composition(html,'2027-03-20'),undefined,'outro mês excluído');
  }
  assert.equal(composition(result.installmentPaidExpenses,'2027-02-20'),undefined,'fatura quitada não aparece em Despesas');
  assert.deepEqual(composition(result.installmentPaidExpenses,'2027-02-25'),['7,00','0,00']);
  // Metadados separados, não alteram compras, status, faturas e valores.
  const responsibility=await vm.runInContext(`(async()=>{
    const make=(id,amount,extra={})=>({id,name:id,type:'finance',direction:'Despesa',status:'Prevista',date:'2027-02-15',amount,...extra});
    const rows=[make('mine','10'),make('half','10.01',{cardId:'a',series:'same',cadence:'Parcelada',occurrences:4}),make('caio','20',{cardId:'a'}),
      make('refund','2',{cardId:'a',cardRefund:true}),make('unknown','8'),make('unknownrefund','1',{cardId:'a',cardRefund:true}),
      make('otherpayer','6'),make('payerunknown','4'),make('cancel','999',{status:'Cancelada'}),make('archive','999',{archived:true}),
      make('past','800',{date:'2026-12-15'}),make('same:2','12',{date:'2027-03-15',cardId:'a',series:'same',cadence:'Parcelada',occurrences:4}),
      make('other:2','13',{date:'2027-03-15',series:'other',cardId:'a'}),make('estimate','',{amountKind:'variable',estimatedAmount:'30'})];
    const original=JSON.stringify(rows);
    const assignments={mine:{owner:'mine'},half:{owner:'shared',payer:'karol',receipts:[{id:'r1',amount:'2',date:'2027-01-10'}]},
      caio:{owner:'caio',payer:'karol'},refund:{owner:'caio',payer:'karol'},otherpayer:{owner:'shared',payer:'other'},
      payerunknown:{owner:'shared',payer:'unknown'},estimate:{owner:'shared'}};
    data.workspace=rows.concat({id:'workspaceSettings',type:'workspaceSettings',financeResponsibility:{enabled:true,assignments}},
      {id:'a',type:'card',name:'Cartão teste'},{id:'p',type:'cardPayment',cardId:'a',date:'2027-02-15',realized:'2027-02-10',amount:'5'});
    const monthRows=financeResponsibilityMonthRows(rows,'2027-02'),totals=financeResponsibilityTotals(monthRows);
    const half=financeResponsibilityParts(rows[1]), limit=financeResponsibilityReceiptLimit(rows[1],rows);
    const defaultTransfer={enabled:true,caioTransfersToKarol:true,assignments:{half:{owner:'shared'},caio:{owner:'caio'},otherpayer:{owner:'shared',payer:'other'}}};
    const defaultHalf=financeResponsibilityParts(rows[1],defaultTransfer),defaultCaio=financeResponsibilityParts(rows[2],defaultTransfer),defaultOther=financeResponsibilityParts(rows.find(x=>x.id==='otherpayer'),defaultTransfer),defaultReview=financeResponsibilityParts(rows.find(x=>x.id==='unknown'),defaultTransfer);
    const targets=financeResponsibilitySeriesTargets(rows[1],rows,financeInvoices(rows,workspaceRecords('cardPayment'))).map(r=>r.id);
    const integral=financeInvoices(rows,workspaceRecords('cardPayment')).find(inv=>inv.cardId==='a'&&inv.date==='2027-02-15');
    financeMonth='2027-02';financeSection='overview';financeStatus='';const overview=financePanel();
    financeMonth='2026-12';const december=financePanel();financeMonth='2027-01';const january=financePanel();financeMonth='2027-03';const march=financePanel();financeMonth='2027-02';
    financeSection='expenses';financeResponsibilityFilter='caio';const filtered=financePanel();
    const untouched=JSON.stringify(rows)===original;
    const settings=workspaceRecords('workspaceSettings')[0];settings.financeResponsibility.enabled=false;
    financeSection='overview';const disabled=financePanel();
    return {totals,half,limit,targets,defaultHalf,defaultCaio,defaultOther,defaultReview,integral:integral.total,paid:integral.paid,overview,december,january,march,filtered,disabled,untouched};
  })()`,context);
  assert.equal(responsibility.defaultHalf.expected,500,'metade vira repasse por padrão autorizado');assert.equal(responsibility.defaultCaio.expected,2000,'Caio integral vira repasse');
  assert.equal(responsibility.defaultOther.expected,0,'exceção explícita preservada');assert.equal(responsibility.defaultReview.expected,0,'não classificada não vira repasse');
  assert.equal(responsibility.half.mine,501,'centavo ímpar preservado');assert.equal(responsibility.half.caio,500);
  assert.equal(responsibility.totals.gross,5501);
  assert.equal(responsibility.totals.mine,2801);
  assert.equal(responsibility.totals.caio,2800);
  assert.equal(responsibility.totals.expected,2300);
  assert.equal(responsibility.totals.received,200);
  assert.equal(responsibility.totals.pending,2100);
  assert.equal(responsibility.totals.unallocated,-100);
  assert.equal(responsibility.totals.estimateMine,1500);
  assert.equal(responsibility.totals.estimateCaio,1500);
  assert.equal(responsibility.limit,300);
  assert.deepEqual(Array.from(responsibility.targets),['same:2']);
  assert.equal(responsibility.integral,2701);assert.equal(responsibility.paid,500);
  assert.match(responsibility.overview,/data-finance-resp-total="mine"/);
  assert.match(responsibility.overview,/Meu saldo orçamentário/);
  const ordered=(html,labels)=>labels.map(label=>html.indexOf(label));
  const required=['finance-snapshot','Despesas do mês por origem','Valores em aberto de meses anteriores','Movimento por dia','Análise do mês','Projeção dos próximos meses','Categorias e formas de pagamento'];
  for(const html of [responsibility.december,responsibility.january,responsibility.overview,responsibility.march]){
    const positions=ordered(html,required);
    assert.ok(positions.every((n,i)=>n>=0&&(!i||n>positions[i-1])),'mesma estrutura e ordem de dezembro em todos os meses');
  }
  assert.doesNotMatch(responsibility.december,/finance-resp-summary|finance-resp-projection|Divisão integral dos lançamentos/);
  for(const html of [responsibility.january,responsibility.overview,responsibility.march]){
    assert.ok(html.indexOf('finance-snapshot')<html.indexOf('finance-resp-summary'),'visão original no topo');
    assert.ok(html.indexOf('Despesas do mês por origem')<html.indexOf('finance-resp-summary'),'divisão no bloco de despesas');
    assert.ok(html.indexOf('Projeção dos próximos meses')<html.indexOf('finance-resp-projection'),'projeção pessoal junto à original');
  }
  assert.match(responsibility.overview,/Divisão integral dos lançamentos/);
  assert.match(responsibility.filtered,/data-finance-resp-total="caio"/);
  assert.doesNotMatch(responsibility.disabled,/data-finance-resp-total=/);
  assert.equal(responsibility.untouched,true);
  console.log('PASS: totais por origem, faturas sem dupla contagem, agrupamento mensal, estorno, estimativas separadas, ordenação, baixa/desfazer e totais sob filtros de despesas e receitas.');
})().catch(error=>{console.error(error);process.exitCode=1;});

