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
  return appointmentSections(calendarEvents(), iso(monday(parse(today()))), iso(monday(anchor)), today(), iso(horizon));
}

function calendarEvents() {
  return [...data.events.filter(event=>!event.google?.cancelled), ...workspaceCalendar()];
}

function calendarItem(event) {
  if (!event.workspaceId) return item(event, 'events');
  return `<div class="item"><div class="content"><strong>${esc(event.name)}</strong><span>${esc(event.date)} ${esc(event.time || '')} · ${esc(areaLabel(event.area))}</span></div><button class="alt" type="button" data-record-open="${esc(event.workspaceId)}">Abrir</button></div>`;
}
