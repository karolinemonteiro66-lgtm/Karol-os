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
for(const file of ['workspace-model.js','finance-view.js','workspace-ui.js']) vm.runInContext(source(file),context,{filename:file});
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
    return {overview,expenses,sorted,cards,afterPaid,pending,paidFilter,soon,late,overviewAfterPaid,history,reopened,nextMonth,actualLate,paid,undone:data.workspace.find(r=>r.id==='Fixa').status,saved};
  })()`,context);
  const norm=s=>s.replace(/\u00a0/g,' ');
  const overview=norm(result.overview);
  for(const [label,amount] of [['Despesas fixas fora do cartão','100,00'],['Outras despesas fora do cartão','30,00'],['Compras nos cartões','75,00'],['Total de despesas','205,00']]){
    assert.ok(overview.includes(`<span>${label}</span><strong>R$ ${amount}</strong>`),label);
  }
  assert.match(overview,/estimativa adicional de R\$ 60,00/);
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
  console.log('PASS: totais por origem, faturas sem dupla contagem, agrupamento mensal, estorno, estimativas separadas, ordenação e baixa/desfazer.');
})().catch(error=>{console.error(error);process.exitCode=1;});

