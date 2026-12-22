// Regras puras para contas recorrentes de valor variável.
// Não altera registros existentes nem gera cobranças automaticamente.
(function (root) {
  'use strict';
  const validDate = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
    const [y,m,d] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(y,m-1,d));
    return dt.getUTCFullYear()===y && dt.getUTCMonth()===m-1 && dt.getUTCDate()===d;
  };
  function nextDueDate(firstDue, monthsAhead) {
    if (!validDate(firstDue) || !Number.isInteger(monthsAhead) || monthsAhead<0 || monthsAhead>120)
      throw new Error('Data ou intervalo inválido.');
    const [year,month,day] = firstDue.split('-').map(Number);
    const start = new Date(Date.UTC(year,month-1+monthsAhead,1));
    const last = new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
    return [start.getUTCFullYear(),String(start.getUTCMonth()+1).padStart(2,'0'),
      String(Math.min(day,last)).padStart(2,'0')].join('-');
  }
  function makeVariableOccurrence(series, monthOffset, existing) {
    if (!series || !series.id || !series.name || !validDate(series.firstDue))
      throw new Error('Série incompleta.');
    const date = nextDueDate(series.firstDue,monthOffset);
    const id = 'variable:'+series.id+':'+date.slice(0,7);
    const prior = (existing || []).find(row=>row.id===id);
    if (prior) return {record:prior,created:false};
    return {created:true,record:{
      id,seriesId:series.id,name:series.name,date,direction:series.direction || 'Despesa',
      category:series.category || '',status:'Prevista',amount:'',
      amountKind:'variable',amountConfirmed:false,
      estimatedAmount:series.estimatedAmount || '',notes:series.notes || ''
    }};
  }
  function confirmVariableAmount(record, amount) {
    if (!record || record.amountKind!=='variable' || !/^\d+(?:[.,]\d{1,2})?$/.test(String(amount)))
      throw new Error('Valor inválido.');
    return {...record,amount:String(amount).replace(',','.'),amountConfirmed:true};
  }
  function variableTotal(records) {
    return (records || []).filter(row=>row.amountKind==='variable' && row.amountConfirmed)
      .reduce((sum,row)=>sum+Math.round(Number(row.amount)*100),0);
  }
  const api={nextDueDate,makeVariableOccurrence,confirmVariableAmount,variableTotal};
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.LifePlannerVariableBills=api;
})(typeof globalThis!=='undefined'?globalThis:this);
