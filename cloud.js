// Supabase usa apenas a chave publicável no cliente.
const SUPABASE_URL='https://lbsfawogmoclhvuhxylq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_CK0-uED0ONso4slnM275Yw_fy8lrMMa';

const liveOrigin = 'https://karolinemonteiro66-lgtm.github.io';
const refreshInterval = 20_000;
const pageSize = 100;
let sb;
let cloudUser;
let timer;
let busy = false;
let signingOut = false;
let cloudError = '';
let lastCloudCheck;
let syncRequested = false;
let shownConflicts;
let workspaceAccess;
let workspaceAccessRequest;
async function checkWorkspaceAccess(user) {
  if (workspaceAccess === user) return true;
  if (!sb || !navigator.onLine || cloudUser?.id !== user) return false;
  if (workspaceAccessRequest) return workspaceAccessRequest;
  workspaceAccessRequest = sb.rpc('karol_workspace_enabled').abortSignal(requestTimeout())
    .then(({data:allowed,error}) => {
      if (!error && allowed && cloudUser?.id === user) workspaceAccess = user;
      return workspaceAccess === user;
    }).finally(() => { workspaceAccessRequest = undefined; });
  return workspaceAccessRequest;
}


function statusForState() {
  const conflicts = Object.keys(sync?.conflicts ?? {}).length;
  const pending = sync?.queue.length ?? 0;
  let short = 'Modo local';
  let detail = 'Entre com Google para sincronizar seus registros automaticamente.';
  if (storageFailed) {
    short = 'Verifique o armazenamento';
    detail = 'Os dados em memória podem ser exportados pelo botão de backup.';
  } else if (!navigator.onLine) {
    short = 'Offline';
    detail = 'Os registros ficam no aparelho. Alterações pendentes serão enviadas ao reconectar.';
  } else if (sb && cloudUser && sync && sync.user !== cloudUser.id) {
    short = 'Outra conta neste aparelho';
    detail = 'Saia e entre com a conta vinculada aos registros locais para sincronizar.';
  } else if (cloudError) {
    short = 'Sincronização indisponível';
    detail = cloudError;
  } else if (cloudUser) {
    short = conflicts ? `${conflicts} registro(s) para revisar` :
      busy || pending || !lastCloudCheck ? 'Sincronizando…' : 'Sincronizado';
    detail = conflicts ? 'Revise os registros abaixo. Os demais continuam sincronizando.' :
      pending ? `${pending} alteração(ões) pendente(s) neste aparelho.` : short;
  } else if (!sb) {
    short = 'Modo de prévia';
    detail = 'A prévia mantém os registros neste navegador.';
  }
  $('status').textContent = short;
  $('cloudState').textContent = detail;
  $('cloudAccount').textContent = cloudUser?.email ? 'Conta Google · ' + cloudUser.email : '';
  $('cloudLastCheck').textContent = lastCloudCheck
    ? 'Última leitura confirmada · ' + lastCloudCheck.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}) : '';
  $('cloudSyncNow').hidden = !cloudUser;
  $('cloudSyncNow').disabled = busy || !navigator.onLine || sync && sync.user !== cloudUser?.id;
  $('googleLogin').hidden = Boolean(cloudUser);
  $('googleLogin').disabled = !sb || !navigator.onLine || busy || signingOut;
  $('googleLogout').hidden = !cloudUser;
  $('googleLogout').disabled = signingOut || !navigator.onLine;
  showConflicts();
}

function showConflicts() {
  const list = $('syncConflicts');
  const conflicts = sync?.conflicts ?? {};
  const signature = JSON.stringify(conflicts);
  if (shownConflicts === signature) return;
  shownConflicts = signature;
  const open = new Set([...list.querySelectorAll('details[open]')].map(panel => panel.dataset.key));
  list.replaceChildren();
  const entries = Object.entries(conflicts);
  list.hidden = !entries.length;
  for (const [key, versions] of entries) {
    const panel = document.createElement('details');
    panel.dataset.key = key;
    panel.open = open.has(key);
    const title = document.createElement('summary');
    const current = versions.local ?? versions.remote;
    title.textContent = current?.name || current?.title || current?.text || 'Registro para revisar';
    panel.append(title);
    const merged = conflictChoices(versions);
    for (const [side, caption] of [['local', 'Usar versão deste aparelho'], ['remote', 'Usar versão sincronizada']]) {
      const choice = document.createElement('div');
      const fields = document.createElement('pre');
      const record = merged[side];
      fields.textContent = record === null ? 'Registro excluído' : JSON.stringify(record, null, 2);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = caption;
      button.onclick = () => resolveConflict(key, side);
      choice.append(fields, button);
      panel.append(choice);
    }
    list.append(panel);
  }
}

function resolveConflict(key, side) {
  const conflict = sync?.conflicts[key];
  if (!conflict) return;
  try {
    const state = structuredClone(sync);
    const merged = conflictChoices(conflict)[side];
    delete state.conflicts[key];
    if (!sameValue(merged, conflict.remote)) {
      const operation = makeOperation(key, conflict.remote, merged, conflict.remote === null);
      operation.revision = conflict.revision;
      state.queue.push(operation);
    }
    persistLocal(setLocalRecord(data, key, merged), state);
    render();
    statusForState();
    scheduleSync();
  } catch (error) {
    alert(error.message);
  }
}

function scheduleSync(delay = 450) {
  clearTimeout(timer);
  timer = setTimeout(syncCloud, delay);
}

function requestTimeout() {
  if (AbortSignal.timeout) return AbortSignal.timeout(15_000);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 15_000);
  return controller.signal;
}

function stillCurrent(user) {
  return cloudUser?.id === user && sync?.user === user &&
    !storageFailed && localStorage.getItem(key) === savedRaw;
}

function recordVersion(row) {
  return Number(row?.revision ?? 0);
}

function rememberVersion(state, key, row) {
  state.versions[key] = recordVersion(row) * (row?.payload ? 1 : -1);
}

async function pushOperation(user, operation) {
  const [collection, id] = JSON.parse(operation.key);
  const version = operation.revision ?? Math.abs(sync.versions[operation.key] ?? 0);
  const { data: result, error } = await sb.rpc('karol_apply', {
    p_user: user, p_operation: operation.id, p_collection: collection, p_record: id,
    p_revision: version, p_base: operation.base, p_next: operation.next, p_restore: operation.restore
  }).abortSignal(requestTimeout());
  if (!stillCurrent(user) || sync.queue[0]?.id !== operation.id) return false;
  if (error) throw error;

  const state = structuredClone(sync);
  const row = result.row;
  const revision = recordVersion(row);
  const remote = row?.payload ?? null;
  const key = operation.key;
  let payload = data;

  if (result.status === 'stale' && !sameValue(remote, operation.next)) {
    const merged = mergeValues(operation.base, operation.next, remote);
    const resurrection = revision > 0 && remote === null && operation.next !== null &&
      operation.base === null && (!operation.restore || version !== revision);
    if (!merged.conflict && !resurrection) {
      state.queue[0] = {
        ...operation, base: remote, next: merged.local, revision,
        intentBase: Object.hasOwn(operation, 'intentBase') ? operation.intentBase : operation.base
      };
      rememberVersion(state, key, row);
      persistLocal(payload, state);
      return true;
    }
    const local = mapRecords(data).get(key) ?? null;
    state.queue = state.queue.filter(item => item.key !== key);
    const base = Object.hasOwn(operation, 'intentBase') ? operation.intentBase : operation.base;
    state.conflicts[key] = { base, local, remote, revision };
  } else {
    state.queue.shift();
    if (!state.queue.some(item => item.key === key)) payload = setLocalRecord(data, key, remote);
  }
  rememberVersion(state, key, row);
  persistLocal(payload, state);
  return true;
}

async function pullPage(user) {
  const cursor = sync.cursor;
  const { data: rows, error } = await sb.from('karol_records')
    .select('collection,record_id,payload,revision,change_id')
    .eq('user_id', user).gt('change_id', cursor).order('change_id').limit(pageSize)
    .abortSignal(requestTimeout());
  if (!stillCurrent(user) || sync.cursor !== cursor) return null;
  if (error) throw error;
  if (!rows.length) return {more:false};
  const state = structuredClone(sync);
  let payload = data;
  const queued = new Set(state.queue.map(item => item.key));

  for (const row of rows) {
    const key = recordKey(row.collection, row.record_id);
    const revision = recordVersion(row);
    state.cursor = Number(row.change_id);
    if (revision < Math.abs(state.versions[key] ?? 0)) continue;
    if (queued.has(key)) continue; // O RPC revalida base e revisão antes de gravar.
    rememberVersion(state, key, row);
    if (state.conflicts[key]) {
      const conflict = state.conflicts[key];
      conflict.remote = row.payload;
      conflict.revision = revision;
      const choices = conflictChoices(conflict);
      if (!choices.conflict) {
        delete state.conflicts[key];
        payload = setLocalRecord(payload, key, choices.local);
        if (!sameValue(choices.local, row.payload)) {
          state.queue.push(makeOperation(key, row.payload, choices.local));
        }
      }
    } else {
      payload = setLocalRecord(payload, key, row.payload);
    }
  }
  persistLocal(normalizeData(payload), state);
  return {more:rows.length === pageSize};
}

async function syncCloud() {
  if (busy) { syncRequested = true; return; }
  if (signingOut || !cloudUser || !navigator.onLine || storageFailed ||
      (sync && sync.user !== cloudUser.id)) return;
  busy = true;
  cloudError = '';
  statusForState();
  const user = cloudUser.id;
  const previousData = data;
  try {
    if (!sync) {
      // Verifica a disponibilidade do esquema antes de vincular os registros locais.
      const { error } = await sb.from('karol_records').select('record_id')
        .eq('user_id', user).limit(1).abortSignal(requestTimeout());
      if (error) throw error;
      if (cloudUser?.id !== user || sync || storageFailed) return;
      persistLocal(data, initialSync(user, data));
    }
    if (sync.queue.some(operation => JSON.parse(operation.key)[0] === 'workspace')) {
      await checkWorkspaceAccess(user);
      if (stillCurrent(user) && workspaceAccess !== user) {
        const permitted = operation => JSON.parse(operation.key)[0] !== 'workspace';
        const firstBlocked = sync.queue.findIndex(operation => !permitted(operation));
        if (sync.queue.slice(firstBlocked + 1).some(permitted)) {
          persistLocal(data,{...sync,queue:[...sync.queue.filter(permitted),...sync.queue.filter(operation=>!permitted(operation))]});
        }
      }
    }
    for (let count = 0; count < 30 && stillCurrent(user) && sync.queue.length; count++) {
      if (JSON.parse(sync.queue[0].key)[0] === 'workspace' && workspaceAccess !== user) {
        cloudError = 'A central aguarda autorização desta conta. Os registros permanecem neste aparelho.';
        break;
      }
      if (!await pushOperation(user, sync.queue[0])) return;
    }
    if (!stillCurrent(user)) return;
    if (sync.queue.length && !cloudError) scheduleSync(25);
    else {
      const page = await pullPage(user);
      if (page && !page.more) lastCloudCheck = new Date();
      if (page?.more || (stillCurrent(user) && sync.queue.length && !cloudError)) scheduleSync(25);
    }
    if (data !== previousData) render();
  } catch (error) {
    if (cloudUser?.id !== user) return;
    cloudError = ['PGRST204', 'PGRST205', 'PGRST202', '42P01', '42501'].includes(error.code)
      ? 'A sincronização desta versão aguarda a configuração do banco. Os registros locais estão disponíveis.'
      : 'Os registros continuam no aparelho. Uma nova tentativa será feita automaticamente.';
    console.warn('Sincronização do LIFE PLANNER:', error.code || error.name);
  } finally {
    busy = false;
    statusForState();
    if (syncRequested) {
      syncRequested = false;
      scheduleSync();
    }
  }
}

function startCloud() {
  if (location.origin !== liveOrigin || !['/Karol-os/', '/Karol-os/index.html'].includes(location.pathname)) {
    statusForState();
    return;
  }
  try {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    sb.auth.onAuthStateChange((event, session) => {
      const previous = cloudUser?.id;
      cloudUser = session?.user;
      if (event === 'INITIAL_SESSION' || cloudUser?.id !== previous) {
        workspaceAccess = undefined;
        lastCloudCheck = undefined;
        cloudError = '';
        statusForState();
        scheduleSync();
      }
    });
    $('cloudSyncNow').onclick = syncCloud;
    $('googleLogin').onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: liveOrigin + '/Karol-os/' }
      });
      if (error) {
        cloudError = 'Não foi possível abrir o login com Google. Tente novamente.';
        statusForState();
      }
    };
    $('googleLogout').onclick = async () => {
      signingOut = true;
      statusForState();
      try {
        const { error } = await sb.auth.signOut({ scope: 'local' });
        if (error) throw error;
      } catch {
        cloudError = 'Não foi possível encerrar a sessão. Tente novamente.';
      } finally {
        signingOut = false;
        statusForState();
      }
    };
    for (const event of ['karol-save', 'karol-import', 'karol-local-update', 'online', 'focus']) {
      window.addEventListener(event, () => {
        statusForState();
        scheduleSync();
      });
    }
    window.addEventListener('offline', statusForState);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleSync();
    });
    setInterval(() => {
      if (!document.hidden) syncCloud();
    }, refreshInterval);
    statusForState();
  } catch {
    cloudError = 'O modo local permanece disponível. Reabra o aplicativo para tentar conectar.';
    statusForState();
  }
}

startCloud();
