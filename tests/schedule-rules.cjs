const assert=require('node:assert/strict');
const s=require('../schedule-rules.js');
assert.equal(s.normalizeShift({date:'2027-01-04',staffId:'a',companyId:'x',start:'17:40',end:'02:00'}).durationMinutes,500);
assert.equal(s.overlaps({date:'2027-01-04',staffId:'a',companyId:'x',start:'22:00',end:'02:00'},{date:'2027-01-05',staffId:'a',companyId:'x',start:'01:00',end:'08:00'}),true);
assert.equal(s.overlaps({date:'2027-01-04',staffId:'a',companyId:'x',start:'08:00',end:'12:00'},{date:'2027-01-04',staffId:'a',companyId:'x',start:'12:00',end:'18:00'}),false);
const shift={id:'1',date:'2027-01-04',staffId:'a',companyId:'x',start:'08:00',end:'17:00'};
assert.equal(s.validateSchedule([shift],[{id:'a',unavailableDates:['2027-01-04']}]).errors[0].code,'unavailable');
assert.equal(s.validateSchedule([shift],[{id:'a'}]).valid,true);
console.log('Escalas: testes concluídos');
