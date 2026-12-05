const collections = [
  'events', 'tasks', 'ideas', 'notes', 'work', 'wishes', 'dailyItems',
  'fitness', 'projects', 'dailyOnce', 'fitnessChecks', 'fitnessCustom', 'workspace'
];

function recordKey(collection, id) {
  return JSON.stringify([collection, id]);
}

function normalizeRecord(collection, record) {
  if (collection === 'fitnessChecks' &&
      (typeof record.date !== 'string' || typeof record.name !== 'string')) {
    throw new Error('Registro de atividade inválido.');
  }
  const id = collection === 'fitnessChecks' ? `${record.date}|${record.name}`
    : record.id ?? crypto.randomUUID();
  if (typeof id !== 'string' || !id.length || [...id].length > 512) {
    throw new Error('Identificador de registro inválido.');
  }
  return { ...record, id };
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

function sameValue(a, b) {
  return a === b || JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

function mapRecords(payload) {
  const rows = new Map();
  for (const collection of collections) {
    for (const record of payload[collection] ?? []) {
      const key = recordKey(collection, record.id);
      if (rows.has(key)) throw new Error('O backup contém registros duplicados.');
      rows.set(key, record);
    }
  }
  return rows;
}

function makeOperation(key, base, next, restore = false) {
  return { key, id: crypto.randomUUID(), base, next, restore };
}

function prepareChanges(state, before, after, allowRecheck = false) {
  if (!state) return null;
  const next = structuredClone(state);
  const previous = mapRecords(before);
  const current = mapRecords(after);
  for (const key of new Set([...previous.keys(), ...current.keys()])) {
    const oldRecord = previous.get(key) ?? null;
    const newRecord = current.get(key) ?? null;
    if (sameValue(oldRecord, newRecord)) continue;
    if (next.conflicts[key]) {
      next.conflicts[key].local = newRecord;
    } else {
      const prior = next.queue.filter(item => item.key === key).pop();
      const recheck = allowRecheck && newRecord && oldRecord === null &&
        JSON.parse(key)[0] === 'fitnessChecks' &&
        (prior ? prior.next === null : next.versions[key] < 0);
      next.queue.push(makeOperation(key, oldRecord, newRecord, Boolean(recheck)));
    }
  }
  return next;
}

function initialSync(user, payload) {
  return prepareChanges({ user, schema: 1, cursor: 0, versions: {}, queue: [], conflicts: {} }, {}, payload);
}

function setLocalRecord(payload, key, record) {
  const [collection, id] = JSON.parse(key);
  const records = payload[collection];
  const index = records.findIndex(item => item.id === id);
  if (index < 0 && record) return { ...payload, [collection]: [...records, record] };
  if (index < 0) return payload;
  const next = records.slice();
  next.splice(index, 1, ...(record ? [record] : []));
  return { ...payload, [collection]: next };
}

const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const agreed = value => ({ local: value, remote: value, conflict: false });

function mergeValues(base, local, remote, field) {
  if (sameValue(local, remote)) return agreed(remote);
  if (sameValue(base, local)) return agreed(remote);
  if (sameValue(base, remote)) return agreed(local);

  if (field === 'checkedDates' && [base, local, remote].every(Array.isArray) &&
      [base, local, remote].every(list => list.every(value => typeof value === 'string'))) {
    const retained = base.filter(day => local.includes(day) && remote.includes(day));
    const added = [...local, ...remote].filter(day => !base.includes(day));
    return agreed([...new Set([...retained, ...added])].sort());
  }

  if (field === 'steps' && [base, local, remote].every(Array.isArray) &&
      [base, local, remote].every(list => list.every(item => isObject(item) && typeof item.id === 'string') &&
        new Set(list.map(item => item.id)).size === list.length)) {
    const index = list => Object.fromEntries(list.map(item => [item.id, item]));
    const result = mergeValues(index(base), index(local), index(remote));
    return { ...result, local: Object.values(result.local), remote: Object.values(result.remote) };
  }

  if ([base, local, remote].every(isObject)) {
    let conflict = false;
    const localFields = [];
    const remoteFields = [];
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local), ...Object.keys(base)])) {
      const value = object => Object.hasOwn(object, key) ? object[key] : undefined;
      const merged = mergeValues(value(base), value(local), value(remote), key);
      conflict ||= merged.conflict;
      if (merged.local !== undefined) localFields.push([key, merged.local]);
      if (merged.remote !== undefined) remoteFields.push([key, merged.remote]);
    }
    return { local: Object.fromEntries(localFields), remote: Object.fromEntries(remoteFields), conflict };
  }

  return { local, remote, conflict: true };
}

function conflictChoices({base, local, remote, revision}) {
  // Uma cópia anterior à vinculação não pode restaurar por conta própria um ID excluído.
  if (revision > 0 && base === null && remote === null && local !== null) {
    return { local, remote, conflict: true };
  }
  return mergeValues(base, local, remote);
}
