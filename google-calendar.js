(() => {
  'use strict';
  // O identificador de cliente web é público. O segredo permanece no Google Cloud.
  const officialClient = location.origin === 'https://karolinemonteiro66-lgtm.github.io'
    ? '332130510603-07ok1rig7038kcq8420rouufannsf9fc.apps.googleusercontent.com' : '';
  const scope = 'https://www.googleapis.com/auth/calendar.app.created';
  const base = 'https://www.googleapis.com/calendar/v3';
  const timezone = 'America/Sao_Paulo';
  const settingsKey = 'karol-google-calendar-settings';
  let credentials;
  let popup;
  let state;
  let expiry = 0;
  let running = false;
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(settingsKey) || '{}'); } catch {}
  const notify = message => { $('googleCalendarStatus').textContent = message; };

  function storeSettings() {
    settings.client = officialClient || $('calendarClientId').value.trim();
    settings.calendar = $('calendarSelectedId').value.trim();
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  }

  function connect() {
    storeSettings();
    if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(settings.client || '')) {
      return notify('Informe o ID de cliente OAuth do Google Calendar.');
    }
    state = crypto.randomUUID();
    const authorization = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authorization.search = new URLSearchParams({
      client_id:settings.client, redirect_uri:new URL('./google-calendar-auth.html',location.href).href,
      response_type:'token', scope, state, prompt:'consent', include_granted_scopes:'false'
    });
    popup = window.open(authorization, 'karol-google-calendar', 'popup,width=540,height=720');
    notify(popup ? 'Aguardando autorização do Google.' : 'Permita abrir a janela de autorização para continuar.');
  }

  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== popup || !state || event.data?.state !== state) return;
    state = undefined;
    popup = undefined;
    const response = event.data;
    if (!response.token || !String(response.scope).split(' ').includes(scope)) {
      notify('A autorização para o calendário exclusivo não foi concedida.');
      return;
    }
    credentials = response.token;
    expiry = Date.now() + Math.max(0,Number(response.expires) - 30) * 1000;
    notify(settings.calendar
      ? 'Conta conectada nesta sessão. Toque em Sincronizar agora.'
      : 'Conta conectada nesta sessão. Toque em Criar calendário exclusivo.');
  });

  async function request(path, options = {}) {
    if (!credentials || Date.now() >= expiry) throw new Error('Conecte a conta Google novamente.');
    const response = await fetch(base + path,{
      ...options,
      headers:{Authorization:'Bearer ' + credentials,'Content-Type':'application/json',...options.headers}
    });
    if (!response.ok) {
      if (response.status === 401) credentials = undefined;
      throw Object.assign(new Error(`Google Agenda respondeu HTTP ${response.status}.`),{status:response.status});
    }
    return response.json();
  }

  async function createCalendar() {
    if (running) return;
    running = true;
    try {
      storeSettings();
      if (settings.calendar) return notify('Já há um calendário selecionado. Limpe o ID para criar outro.');
      const result = await request('/calendars',{method:'POST',body:JSON.stringify({summary:'LIFE PLANNER',timeZone:timezone})});
      $('calendarSelectedId').value = result.id;
      storeSettings();
      notify('Calendário exclusivo criado e selecionado.');
    } catch (error) { notify(error.message); }
    finally { running = false; }
  }

  function localFields(event) {
    return { name:event.name || '', description:event.description || '', date:event.date, time:event.time || '',
      endDate:event.endDate || '', endTime:event.endTime || '' };
  }

  function remoteFields(event) {
    function parts(value) {
      const entries = new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',
        hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
      return Object.fromEntries(entries.map(part => [part.type,part.value]));
    }
    function extract(point) {
      if (!point?.dateTime) return [point?.date || '', ''];
      const {year,month,day,hour,minute} = parts(point.dateTime);
      return [`${year}-${month}-${day}`,`${hour}:${minute}`];
    }
    const [date,time] = extract(event.start);
    const [endDate,endTime] = extract(event.end);
    return {name:event.summary || 'Compromisso do Google',description:event.description || '',date,time,endDate,endTime};
  }

  function eventBody(event) {
    const result = { summary:event.name,description:event.description || '' };
    if (!event.time) {
      const end = parse(event.date); end.setDate(end.getDate()+1);
      return {...result,start:{date:event.date},end:{date:event.endDate > event.date ? event.endDate : iso(end)}};
    }
    const [hour,minute] = event.time.split(':').map(Number);
    const endMinutes = hour * 60 + minute + 60;
    const next = parse(event.date);
    if (endMinutes >= 1440) next.setDate(next.getDate()+1);
    const calculatedEnd = `${iso(next)}T${pad(Math.floor((endMinutes%1440)/60))}:${pad(endMinutes%60)}:00`;
    const start = `${event.date}T${event.time}:00`;
    const proposedEnd = `${event.endDate}T${event.endTime}:00`;
    return {...result,start:{dateTime:start,timeZone:timezone},
      end:{dateTime:event.endDate && event.endTime && proposedEnd > start ? proposedEnd : calculatedEnd,timeZone:timezone}};
  }

  async function stableId(value) {
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest),part=>part.toString(16).padStart(2,'0')).join('');
  }

  async function synchronize() {
    if (running) return;
    running = true;
    let updated = 0, conflicts = 0, recurring = 0, removed = 0;
    const review = $('googleCalendarReview');
    review.replaceChildren();
    const pendingReview = event => {
      const entry = document.createElement('li');
      entry.textContent = event.name || event.summary || 'Compromisso sem título';
      review.append(entry);
      conflicts++;
    };
    try {
      storeSettings();
      if (!settings.calendar) return notify('Informe o ID do calendário exclusivo.');
      notify('Sincronizando calendário exclusivo…');
      const calendar = settings.calendar;
      const path = '/calendars/' + encodeURIComponent(calendar) + '/events';
      const timeMin = parse(today()); timeMin.setDate(timeMin.getDate()-30);
      const timeMax = parse(today()); timeMax.setDate(timeMax.getDate()+365);
      let pageToken;
      const remote = new Map();
      do {
        const params = new URLSearchParams({timeMin:timeMin.toISOString(),timeMax:timeMax.toISOString(),
          showDeleted:'true',singleEvents:'true',maxResults:'250'});
        if (pageToken) params.set('pageToken',pageToken);
        const page = await request(path+'?'+params);
        for (const event of page.items || []) remote.set(event.id,event);
        pageToken = page.nextPageToken;
      } while (pageToken);

      const outbound = new Map();
      for (const event of data.events.filter(row=>row.googleSync && !row.google)) {
        outbound.set('karol' + await stableId(event.id),event.id);
      }
      for (const event of remote.values()) {
        const readOnly = Boolean(event.recurringEventId || event.recurrence);
        if (readOnly) recurring++;
        const id = 'google:' + await stableId(calendar + '|' + event.id);
        const local = data.events.find(row=>row.google?.calendar===calendar && row.google?.id===event.id) ||
          data.events.find(row=>row.id===id || row.id===outbound.get(event.id));
        if (event.status === 'cancelled') {
          if (local) {
            if (!local.google) { pendingReview(local); continue; }
            if (!sameValue(localFields(local),local.google?.base)) { pendingReview(local); continue; }
            if (!local.google.cancelled) { local.google = {...local.google,cancelled:true}; save(); removed++; }
          }
          continue;
        }
        const fields = remoteFields(event);
        if (!fields.date) continue;
        if (readOnly) {
          if (local && sameValue(localFields(local),fields) && !local.google?.cancelled) continue;
          const metadata = { id:event.id,calendar,base:fields,readOnly:true };
          if (local) Object.assign(local,fields,{google:metadata});
          else data.events.push({id,...fields,area:'Pessoal',google:metadata});
          save();
          updated++;
          continue;
        }
        if (local) {
          if (!local.google) {
            if (['name','date','time','description'].some(key=>localFields(local)[key]!==fields[key])) {
              pendingReview(local); continue;
            }
            Object.assign(local,fields,{google:{id:event.id,calendar,base:fields}});
            save();
            updated++;
            continue;
          }
          const changes = mergeValues(local.google?.base,localFields(local),fields);
          if (changes.conflict) { pendingReview(local); continue; }
          if (!sameValue(changes.local,fields)) {
            let result;
            try {
              result = await request(path+'/'+encodeURIComponent(event.id),{method:'PATCH',
                headers:{'If-Match':event.etag},body:JSON.stringify(eventBody(changes.local))});
            } catch (error) {
              if (error.status !== 412) throw error;
              pendingReview(local);
              continue;
            }
            if (!data.events.includes(local)) { pendingReview(local); continue; }
            const resolved = remoteFields(result);
            Object.assign(local,resolved,{google:{id:event.id,calendar,base:resolved}});
          } else {
            if (sameValue(localFields(local),fields) && !local.google?.cancelled && sameValue(local.google?.base,fields)) continue;
            Object.assign(local,fields,{google:{id:event.id,calendar,base:fields}});
          }
        } else {
          data.events.push({id,...fields,area:'Pessoal',google:{id:event.id,calendar,base:fields}});
        }
        save();
        updated++;
      }

      for (const local of data.events.filter(row=>row.googleSync && !row.google)) {
        const id = 'karol' + await stableId(local.id);
        if (!data.events.includes(local)) continue;
        let result;
        try {
          result = await request(path,{method:'POST',body:JSON.stringify({id,...eventBody(local)})});
        } catch (error) {
          if (error.status !== 409) throw error;
          result = await request(path+'/'+id);
          const existing = remoteFields(result);
          if (result.status === 'cancelled' || ['name','date','time','description'].some(key=>localFields(local)[key]!==existing[key])) {
            pendingReview(local); continue;
          }
        }
        if (!data.events.includes(local)) { pendingReview(local); continue; }
        const fields = remoteFields(result);
        Object.assign(local,fields,{google:{id,calendar,base:fields}});
        save();
        updated++;
      }
      notify(`${updated} alterado(s), ${removed} cancelado(s) no Google, ${conflicts} divergência(s) preservada(s), ${recurring} ocorrência(s) recorrente(s) de leitura.`);
    } catch (error) {
      notify(error.message);
    } finally { running = false; }
  }

  $('calendarClientId').value = officialClient || settings.client || '';
  $('googleCalendarTechnicalSettings').open = !officialClient;
  if (officialClient) {
    $('calendarClientId').closest('label').hidden = true;
    notify('Toque em Conectar Google Agenda para autorizar o calendário exclusivo.');
  }
  $('calendarSelectedId').value = settings.calendar || '';
  $('googleCalendarConnect').onclick = connect;
  $('googleCalendarCreate').onclick = createCalendar;
  $('googleCalendarSync').onclick = synchronize;
  $('googleCalendarDisconnect').onclick = async () => {
    const token = credentials;
    credentials = undefined;
    expiry = 0;
    if (!token) return notify('Sessão desconectada deste navegador.');
    try {
      const body = new URLSearchParams({token});
      const result = await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',body});
      notify(result.ok ? 'Acesso revogado no Google.' : 'Sessão local encerrada. Revogue o acesso na conta Google, se desejar.');
    } catch { notify('Sessão local encerrada. A revogação no Google não pôde ser confirmada.'); }
  };
})();
