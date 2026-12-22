// Motor independente de validação de escalas. Sem efeitos no banco ou no layout.
(function(root){
'use strict';
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
function minutes(time){if(!clock.test(time||''))throw Error('Horário inválido');const [h,m]=time.split(':').map(Number);return h*60+m;}
function normalizeShift(shift){
 if(!shift||!dayPattern.test(shift.date||'')||!shift.staffId||!shift.companyId)throw Error('Turno incompleto');
 const start=minutes(shift.start),end=minutes(shift.end);
 const finish=end<=start?end+1440:end;
 if(finish-start>24*60)throw Error('Turno acima de 24 horas');
 return {...shift,startMinute:start,endMinute:finish,durationMinutes:finish-start};
}
function overlaps(a,b){
 const x=normalizeShift(a),y=normalizeShift(b);
 const dateA=Date.parse(x.date+'T00:00:00Z'),dateB=Date.parse(y.date+'T00:00:00Z');
 if(!Number.isFinite(dateA)||!Number.isFinite(dateB))throw Error('Data inválida');
 const startA=dateA+x.startMinute*60000,endA=dateA+x.endMinute*60000;
 const startB=dateB+y.startMinute*60000,endB=dateB+y.endMinute*60000;
 return startA<endB&&startB<endA;
}
function validateSchedule(shifts,staff=[]){
 const errors=[],normalized=[],staffById=new Map(staff.map(s=>[s.id,s]));
 for(const shift of shifts||[]){
  try{normalized.push(normalizeShift(shift));}
  catch(e){errors.push({id:shift?.id||'',code:'invalid',message:e.message});}
 }
 for(let i=0;i<normalized.length;i++){
  const a=normalized[i],person=staffById.get(a.staffId);
  if(!person)errors.push({id:a.id,code:'unknown-staff',message:'Colaborador não cadastrado'});
  if(person?.unavailableDates?.includes(a.date))errors.push({id:a.id,code:'unavailable',message:'Colaborador indisponível'});
  for(let j=i+1;j<normalized.length;j++){
   const b=normalized[j];
   if(a.staffId===b.staffId&&overlaps(a,b))errors.push({id:a.id,otherId:b.id,code:'overlap',message:'Turnos sobrepostos'});
  }
 }
 return {valid:errors.length===0,errors,shifts:normalized};
}
const api={minutes,normalizeShift,overlaps,validateSchedule};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.LifePlannerSchedules=api;
})(typeof globalThis!=='undefined'?globalThis:this);
