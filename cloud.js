// Supabase usa apenas a chave publicável no cliente.
const SUPABASE_URL='https://lbsfawogmoclhvuhxylq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_CK0-uED0ONso4slnM275Yw_fy8lrMMa';

const liveOrigin = 'https://karolinemonteiro66-lgtm.github.io';
const table = 'karol_os_data';
const refreshInterval = 30_000;

function requestTimeout() {
  if (AbortSignal.timeout) return AbortSignal.timeout(15_000);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 15_000);
  return controller.signal;
}
let sb;
let cloudUser;
let busy = false;
let timer;
let conflict = false;
let signingOut = false;
let importGeneration = 0;

function cloudStatus(short, detail = short) {
  $('status').textContent = short;
  $('cloudState').textContent = detail;
}

function controls() {
  $('googleLogin').disabled = !sb || !navigator.onLine || busy || signingOut;
  $('googleLogin').hidden = Boolean(cloudUser);
  $('googleLogout').hidden = !cloudUser;
  $('googleLogout').disabled = busy || signingOut || !navigator.onLine;
  $('cloudUpload').disabled = !cloudUser || busy || signingOut || !navigator.onLine || storageFailed;
  $('cloudDownload').disabled = $('cloudUpload').disabled;
}

function statusForState() {
  if (storageFailed) {
    cloudStatus('Verifique os dados locais', 'O armazenamento local precisa de atenção. Exporte um backup antes de continuar.');
  } else if (!navigator.onLine) {
    cloudStatus('Offline', 'Os registros continuam no aparelho. A sincronização será retomada quando a conexão voltar.');
  } else if (!cloudUser) {
    cloudStatus('Modo local', 'Entre com Google para ativar a sincronização entre aparelhos.');
  } else if (sync?.user !== cloudUser.id) {
    cloudStatus('Escolha os dados iniciais', 'Escolha se quer carregar os registros da nuvem ou enviar os deste aparelho.');
  } else if (conflict) {
    cloudStatus('Sincronização pausada', 'Há alterações locais e uma versão diferente na nuvem. Exporte um backup e escolha qual versão manter.');
  } else {
    cloudStatus(sync.dirty ? 'Alterações pendentes' : 'Google conectado');
  }
  controls();
}

function scheduleSync() {
  clearTimeout(timer);
  timer = setTimeout(syncCloud, 700);
}

async function readCloud(user) {
  const { data: record, error } = await sb.from(table)
    .select('payload,updated_at').eq('user_id', user)
    .abortSignal(requestTimeout()).maybeSingle();
  if (error) throw error;
  return record;
}

function readPayload(record) {
  const value = record?.payload;
  if (!value || !Array.isArray(value.events) || !Array.isArray(value.tasks) ||
      !Number.isFinite(Date.parse(record.updated_at))) {
    throw new Error('Os dados da nuvem têm um formato inesperado.');
  }
  return normalizeData(value);
}

async function writeCloud(user, snapshot, expectedVersion) {
  // Uma atualização só atinge a linha caso a revisão ainda seja a que lemos.
  const previousTime = Date.parse(expectedVersion);
  const time = Number.isFinite(previousTime) ? Math.max(Date.now(), previousTime + 1) : Date.now();
  const revision = new Date(time).toISOString();
  const fields = { payload: snapshot, updated_at: revision };
  if (expectedVersion === undefined) {
    const { data: record, error } = await sb.from(table)
      .insert({ ...fields, user_id: user }).select('updated_at')
      .abortSignal(requestTimeout()).single();
    if (error?.code === '23505') return null;
    if (error) throw error;
    return record;
  }

  const update = sb.from(table).update(fields).eq('user_id', user);
  const matching = expectedVersion === null
    ? update.is('updated_at', null)
    : update.eq('updated_at', expectedVersion);
  const { data: record, error } = await matching.select('updated_at')
    .abortSignal(requestTimeout()).maybeSingle();
  if (error) throw error;
  return record;
}

async function runCloud(action) {
  if (!cloudUser || busy || signingOut || !navigator.onLine || storageFailed) return;
  busy = true;
  controls();
  const user = cloudUser.id;
  try {
    await action(user);
  } catch (error) {
    console.warn('Sincronização do KAROL OS:', error.message);
    if (cloudUser?.id === user) {
      cloudStatus('Falha na sincronização', 'Os registros continuam no aparelho. Confira a conexão e tente novamente.');
    }
  } finally {
    busy = false;
    controls();
  }
}

function markConflict() {
  conflict = true;
  statusForState();
}

async function syncCloud() {
  if (!cloudUser || sync?.user !== cloudUser.id || conflict) return;
  await runCloud(async user => {
    const raw = savedRaw;
    const baseline = sync;
    const record = await readCloud(user);
    if (cloudUser?.id !== user || sync?.user !== user || storageFailed) return;
    if (raw !== savedRaw) {
      scheduleSync();
      return;
    }

    if (!record || record.updated_at !== baseline.version) {
      if (baseline.dirty || !record) {
        markConflict();
        return;
      }
      persistLocal(readPayload(record), { user, version: record.updated_at, dirty: false });
      render();
    } else if (baseline.dirty) {
      const snapshot = data;
      const written = await writeCloud(user, snapshot, baseline.version);
      if (cloudUser?.id !== user || storageFailed || sync?.user !== user ||
          sync.version !== baseline.version) return;
      if (!written) {
        markConflict();
        return;
      }
      persistLocal(data, { user, version: written.updated_at, dirty: raw !== savedRaw });
    }
    if (sync.dirty) {
      cloudStatus('Alterações pendentes');
      scheduleSync();
    } else {
      cloudStatus('Sincronizado');
    }
  });
}

$('cloudUpload').onclick = () => runCloud(async user => {
  const current = await readCloud(user);
  if (cloudUser?.id !== user || storageFailed) return;
  if (!confirm(current
    ? 'Substituir os registros da nuvem pelos deste aparelho? Exporte um backup antes de continuar.'
    : 'Enviar os registros deste aparelho para iniciar a sincronização?')) return;
  const raw = savedRaw;
  const generation = importGeneration;
  const written = await writeCloud(user, data, current?.updated_at);
  if (cloudUser?.id !== user || storageFailed) return;
  if (!written) {
    markConflict();
    return;
  }
  // Uma importação feita durante a requisição exige nova escolha do usuário.
  if (generation !== importGeneration) return;
  const dirty = raw !== savedRaw;
  persistLocal(data, { user, version: written.updated_at, dirty });
  conflict = false;
  cloudStatus(dirty ? 'Alterações pendentes' : 'Sincronizado');
  if (dirty) scheduleSync();
});

$('cloudDownload').onclick = () => runCloud(async user => {
  const raw = savedRaw;
  const record = await readCloud(user);
  if (cloudUser?.id !== user || storageFailed) return;
  if (!record) {
    cloudStatus('Nuvem sem registros', 'Use “Enviar dados deste aparelho” para iniciar a sincronização.');
    return;
  }
  if (raw !== savedRaw) {
    cloudStatus('Os registros locais mudaram', 'Tente carregar novamente depois de salvar suas alterações.');
    return;
  }
  const payload = readPayload(record);
  if (!confirm('Substituir os registros deste aparelho pelos da nuvem? Exporte um backup antes de continuar.')) return;
  persistLocal(payload, { user, version: record.updated_at, dirty: false });
  conflict = false;
  render();
  cloudStatus('Sincronizado');
});

function startCloud() {
  if (location.origin !== liveOrigin || !['/Karol-os/', '/Karol-os/index.html'].includes(location.pathname)) {
    cloudStatus('Modo de prévia', 'A prévia usa apenas os dados locais deste navegador. A conta Google e a nuvem ficam disponíveis no endereço oficial.');
    return;
  }
  try {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    sb.auth.onAuthStateChange((_event, session) => {
      const previous = cloudUser?.id;
      cloudUser = session?.user;
      if (_event !== 'INITIAL_SESSION' && cloudUser?.id === previous) return;
      conflict = false;
      statusForState();
      scheduleSync();
    });

    $('googleLogin').onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: liveOrigin + '/Karol-os/' }
      });
      if (error) cloudStatus('Falha ao entrar', 'Não foi possível abrir o login com Google. Tente novamente.');
    };

    $('googleLogout').onclick = async () => {
      if (sync?.user === cloudUser?.id && sync?.dirty &&
          !confirm('Há alterações pendentes neste aparelho. Sair e manter essas alterações locais?')) return;
      signingOut = true;
      controls();
      try {
        const { error } = await sb.auth.signOut({ scope: 'local' });
        if (error) throw error;
      } catch {
        cloudStatus('Falha ao sair', 'Não foi possível encerrar a sessão. Tente novamente.');
      } finally {
        signingOut = false;
        controls();
      }
    };

    window.addEventListener('karol-save', () => {
      if (sync?.user && sync.user === cloudUser?.id) {
        statusForState();
        scheduleSync();
      }
    });
    window.addEventListener('karol-import', () => {
      importGeneration++;
      conflict = false;
      statusForState();
    });
    window.addEventListener('karol-local-update', () => {
      if (!sync) importGeneration++;
      conflict = false;
      statusForState();
      scheduleSync();
    });
    window.addEventListener('offline', statusForState);
    window.addEventListener('online', () => {
      statusForState();
      scheduleSync();
    });
    window.addEventListener('focus', scheduleSync);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleSync();
    });
    setInterval(() => {
      if (!document.hidden) syncCloud();
    }, refreshInterval);
    controls();
  } catch {
    cloudStatus('Nuvem indisponível', 'Use o modo local e tente abrir o aplicativo novamente quando estiver online.');
  }
}

startCloud();
