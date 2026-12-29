function appointmentSections(events, currentStart, shownStart, now, horizon) {
  const weekEnd = start => {
    const end = parse(start);
    end.setDate(end.getDate() + 6);
    return iso(end);
  };
  const currentEnd = weekEnd(currentStart);
  const shownEnd = weekEnd(shownStart);
  const result = { week: [], priority: [], later: [], displaced: [] };
  const ordered = [...events].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  for (const event of ordered) {
    if (event.date >= shownStart && event.date <= shownEnd) result.week.push(event);
    else if (event.date >= now && event.important) result.priority.push(event);
    else if (event.date > currentEnd && event.date <= horizon) result.later.push(event);
    else if (event.date >= now && event.date <= currentEnd) result.displaced.push(event);
  }
  return result;
}

function homeAppointments() {
  const horizon = parse(today());
  horizon.setDate(horizon.getDate() + 30);
  const sections = appointmentSections(calendarEvents(), iso(monday(parse(today()))), iso(monday(anchor)), today(), iso(horizon));
  // Mais adiante é a lista de compromissos. Vencimentos e recebimentos
  // financeiros continuam no calendário e em Finanças, sem ocupar essa lista.
  const financialIds = new Set(workspaceRecords('finance').map(record=>record.id));
  sections.later = sections.later.filter(event=>!event.workspaceId || !financialIds.has(event.workspaceId));
  return sections;
}

function calendarEvents() {
  return [...data.events.filter(event=>!event.google?.cancelled), ...workspaceCalendar()];
}

function calendarItem(event) {
  if (!event.workspaceId) return item(event, 'events');
  return `<div class="item"><div class="content"><strong>${esc(event.name)}</strong><span>${esc(event.date)} ${esc(event.time || '')} · ${esc(areaLabel(event.area))}</span></div><button class="alt" type="button" data-record-open="${esc(event.workspaceId)}">Abrir</button></div>`;
}

const compactWeek = matchMedia('(max-width: 750px)');

function renderWeek(events) {
  const start = monday(anchor);
  const end = new Date(start);
  end.setDate(start.getDate()+6);
  $('weekTitle').textContent = `Minha semana · ${fmt(start)} – ${fmt(end)}`;
  const days = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map((name,index)=>{
    const day = new Date(start);
    day.setDate(start.getDate()+index);
    const date = iso(day);
    const appointments = events.filter(event=>event.date===date);
    const tasks = data.tasks.filter(task=>task.date===date && !task.done);
    return `<div data-weekday="${date}" role="button" tabindex="0" class="day ${date===today()?'today':''}">
      <b>${name} ${fmt(day)}</b>${appointments.map(event=>`<div class="event">${event.important?'★ ':''}${esc(event.time || '')} ${esc(event.name)}
      ${event.description?`<small class="event-detail">${esc(event.description)}</small>`:''}</div>`).join('')}
      ${tasks.map(task=>`<div class="event">☐ ${esc(task.name)}</div>`).join('')}</div>`;
  });
  $('week').innerHTML = days.join('');
}

compactWeek.addEventListener('change',()=>renderWeek(homeAppointments().week));
