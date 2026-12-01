import type { Resp } from '../lib/types';

export const keyOf = (r: Resp) => `${r.pid}:${r.at}`;

/** Ideen (Text) und Stimmen ({up: key}) trennen und Stimmen je Idee zählen. Pro Person zählt jede Idee max. 1×. */
export function ideasWithVotes(rs: Resp[]) {
  const votes = new Map<string, Set<string>>();
  for (const r of rs) {
    const k = (r.data as any)?.up;
    if (typeof k === 'string') {
      if (!votes.has(k)) votes.set(k, new Set());
      votes.get(k)!.add(r.pid);
    }
  }
  return rs
    .filter((r) => typeof r.data === 'string')
    .map((r) => ({ key: keyOf(r), text: r.data as string, name: r.name, pid: r.pid, votes: votes.get(keyOf(r))?.size ?? 0 }))
    .sort((a, b) => b.votes - a.votes);
}

/**
 * Text und Kategorie einer Idee der Ideenwand. Eine Idee ist ein Text (ohne Kategorien) oder `{ t, c }` mit der
 * Nummer der gewählten Kategorie. Unterstützungen (`{ up }`) und alles andere sind keine Ideen (null).
 * Eine ungültige Kategorienummer gilt als „keine Kategorie“.
 */
export function ideaOf(data: unknown, catCount = 0): { text: string; cat: number | null } | null {
  const raw = typeof data === 'string' ? data : typeof (data as any)?.t === 'string' ? (data as any).t : null;
  if (raw === null) return null;
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const c = (data as any)?.c;
  return { text, cat: Number.isInteger(c) && c >= 0 && c < catCount ? c : null };
}

/**
 * Unterstützungen je Idee (Schlüssel `keyOf`). Es zählen nur Stimmen auf vorhandene Ideen, nicht auf die eigene,
 * je Person und Idee höchstens eine, und je Person höchstens `maxVotes` (in der Reihenfolge des Eingangs).
 * `maxVotes` 0 schaltet das Unterstützen ab.
 */
export function supportCounts(rs: Resp[], maxVotes: number): Map<string, number> {
  const out = new Map<string, number>();
  if (!(maxVotes > 0)) return out;
  const owner = new Map<string, string>();
  for (const r of rs) if (ideaOf(r.data, 0)) owner.set(keyOf(r), r.pid);
  const used = new Map<string, Set<string>>(); // Person → unterstützte Ideen
  for (const r of rs) {
    const up = (r.data as any)?.up;
    if (typeof up !== 'string' || !owner.has(up) || owner.get(up) === r.pid) continue;
    const mine = used.get(r.pid) ?? used.set(r.pid, new Set()).get(r.pid)!;
    if (mine.has(up) || mine.size >= maxVotes) continue;
    mine.add(up);
    out.set(up, (out.get(up) ?? 0) + 1);
  }
  return out;
}

/** Alle Antworten, die ein Handy kennt: Live-Liste vom Präsentator plus eigene (noch nicht zurückgespiegelte). */
export function merge(live: Resp[], mine: Resp[]) {
  const m = new Map<string, Resp>();
  for (const r of [...live, ...mine]) m.set(`${r.pid}:${r.at}:${JSON.stringify(r.data)}`, r);
  return [...m.values()];
}

/** Borda-Punkte: Platz 1 von n gibt n Punkte, letzter Platz 1. */
export function rankScores(n: number, rs: Resp[]) {
  const s = Array<number>(n).fill(0);
  for (const r of rs) (r.data as number[]).forEach((item, pos) => { if (s[item] !== undefined) s[item] += n - pos; });
  return s;
}

/** Mittelwert pro Position über Antworten, die number[] sind. */
export function avgVectors(n: number, rs: Resp[]) {
  const sum = Array<number>(n).fill(0);
  let c = 0;
  for (const r of rs) {
    if (!Array.isArray(r.data)) continue;
    c++;
    for (let i = 0; i < n; i++) sum[i] += Number((r.data as any[])[i]) || 0;
  }
  return c ? sum.map((v) => v / c) : sum;
}
