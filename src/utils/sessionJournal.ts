import { SessionLogEntry } from '../types/compendium';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createSessionLogEntry(input: {
  sessionNumber?: number;
  date?: string;
  title: string;
  summary: string;
  highlights?: string[];
}): SessionLogEntry {
  const now = new Date().toISOString();
  return {
    id: `slog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sessionNumber: input.sessionNumber,
    date: input.date?.trim() || getTodayIsoDate(),
    title: input.title.trim() || 'Registro de Sessão',
    summary: input.summary.trim(),
    highlights: (input.highlights || []).map((h) => h.trim()).filter(Boolean),
    createdAt: now,
    updatedAt: now,
  };
}

export function sortSessionLogs(logs?: SessionLogEntry[]): SessionLogEntry[] {
  if (!logs || logs.length === 0) return [];
  return [...logs].sort((a, b) => {
    const dateDiff = (b.date || '').localeCompare(a.date || '');
    if (dateDiff !== 0) return dateDiff;
    const numDiff = (b.sessionNumber || 0) - (a.sessionNumber || 0);
    if (numDiff !== 0) return numDiff;
    return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
  });
}

export function filterSessionLogs(logs: SessionLogEntry[] | undefined, query: string): SessionLogEntry[] {
  const sorted = sortSessionLogs(logs);
  const q = query.trim().toLowerCase();
  if (!q) return sorted;
  return sorted.filter((entry) => {
    const hay = [
      entry.title,
      entry.summary,
      entry.date,
      entry.sessionNumber ? `sessao ${entry.sessionNumber} #${entry.sessionNumber}` : '',
      ...(entry.highlights || []),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Mescla entradas do diário de dois dispositivos sem perder anotações criadas offline.
 */
export function mergeSessionLogs(
  localLogs?: SessionLogEntry[],
  remoteLogs?: SessionLogEntry[],
  deletedIds?: string[]
): { merged: SessionLogEntry[] | undefined; changedFromLocal: boolean; changedFromRemote: boolean } {
  const deletedSet = new Set(deletedIds || []);
  const loc = localLogs || [];
  const rem = remoteLogs || [];
  if (loc.length === 0 && rem.length === 0) {
    return { merged: undefined, changedFromLocal: false, changedFromRemote: false };
  }

  const map = new Map<string, SessionLogEntry>();
  let changedFromLocal = false;
  let changedFromRemote = false;

  const locMap = new Map(loc.map((item) => [item.id, item]));
  const remMap = new Map(rem.map((item) => [item.id, item]));
  const allIds = new Set([...locMap.keys(), ...remMap.keys()]);
  for (const id of allIds) {
    if (deletedSet.has(id)) {
      if (locMap.has(id)) changedFromLocal = true;
      if (remMap.has(id)) changedFromRemote = true;
      continue;
    }
    const l = locMap.get(id);
    const r = remMap.get(id);
    if (l && r) {
      const lTime = new Date(l.updatedAt || l.createdAt || 0).getTime() || 0;
      const rTime = new Date(r.updatedAt || r.createdAt || 0).getTime() || 0;
      if (rTime > lTime) {
        map.set(id, r);
        changedFromLocal = true;
      } else {
        map.set(id, l);
        if (lTime > rTime) changedFromRemote = true;
      }
    } else if (l) {
      map.set(id, l);
      changedFromRemote = true;
    } else if (r) {
      map.set(id, r);
      changedFromLocal = true;
    }
  }

  return {
    merged: sortSessionLogs(Array.from(map.values())),
    changedFromLocal,
    changedFromRemote,
  };
}
