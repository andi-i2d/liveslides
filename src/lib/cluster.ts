import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';
import { getToken } from './google';
import { ideaOf, keyOf, supportCounts } from '../slides/ideas';
import type { Deck, Resp } from './types';

/** Folientypen, deren Antworten freie Texte sind und sich clustern lassen. */
export const IDEA_TYPES = new Set(['ideaboard', 'open', 'wordcloud', 'brainstorm']);

/** Welche Ideenfolien eine Sortierwand zeigt: nur die direkt davor oder alle davor. */
export type Scope = 'previous' | 'all';

export interface Idea {
  /** stabiler Schlüssel: Folie + Gerät + Zeitstempel */
  key: string;
  text: string;
  /** Titel der Quellfolie (Frage) */
  from: string;
  /** laufende Nummer der Quellfolie unter den gezeigten Ideen-Folien (bestimmt die Farbe) */
  src: number;
  /** Name der Kategorie, die die Person bei der Idee gewählt hat (nur Ideenwand mit Kategorien) */
  cat?: string;
  /** Unterstützungen („👍“) der Teilnehmenden für diese Idee */
  votes: number;
}

export interface Source {
  id: string;
  /** Kurzname für die Legende: Text vor dem ersten Doppelpunkt („Frage A“), sonst der gekürzte Fragetext */
  label: string;
  question: string;
}

export function shortLabel(question: string): string {
  const q = question.trim();
  const head = q.split(':')[0].trim();
  if (q.includes(':') && head.length > 0 && head.length <= 16) return head;
  return q.length > 24 ? q.slice(0, 23).trimEnd() + '…' : q;
}

/**
 * Quellfolien der Sortierwand: die Ideen-Folien vor ihr, in Folienreihenfolge (auch wenn noch ohne Antworten).
 * Bei `previous` nur die letzte davon (die Ideenwand direkt davor).
 */
export function sourcesOf(deck: Deck, selfId: string, scope: Scope = 'all'): Source[] {
  const out: Source[] = [];
  for (const s of deck.slides) {
    if (s.id === selfId) break;
    if (!IDEA_TYPES.has(s.type)) continue;
    const question = String(s.data?.question ?? s.data?.title ?? '');
    out.push({ id: s.id, label: shortLabel(question), question });
  }
  return scope === 'previous' ? out.slice(-1) : out;
}

/**
 * Alle Texte der Quellfolien mit gewählter Kategorie und Unterstützungen. Antworten ohne Text (z. B. Stimmen
 * der Brainstorming-Folie oder Unterstützungen) und leere Einträge werden übersprungen. Namen gehören nie dazu.
 */
export function collectIdeas(deck: Deck, selfId: string, all: Record<string, Resp[]>, scope: Scope = 'all'): Idea[] {
  const out: Idea[] = [];
  sourcesOf(deck, selfId, scope).forEach((src, n) => {
    const slide = deck.slides.find((s) => s.id === src.id);
    const cats = (Array.isArray(slide?.data?.categories) ? (slide!.data.categories as string[]) : []).filter((c) => String(c).trim());
    const rs = all[src.id] ?? [];
    const support = supportCounts(rs, Number(slide?.data?.votes) || 0);
    for (const r of rs) {
      const i = ideaOf(r.data, cats.length);
      if (!i) continue;
      out.push({
        key: `${src.id}|${r.pid}|${r.at}`,
        text: i.text,
        from: src.question,
        src: n,
        ...(i.cat !== null ? { cat: String(cats[i.cat]) } : {}),
        votes: support.get(keyOf(r)) ?? 0,
      });
    }
  });
  return out;
}

/** Spalte (Themennummer), die zur gewählten Kategorie einer Idee passt: gleicher Name, sonst `undefined`. */
export function preTopic(topics: string[], cat?: string): number | undefined {
  if (!cat) return undefined;
  const n = normText(cat);
  const i = topics.findIndex((t) => normText(t) === n);
  return i >= 0 ? i : undefined;
}

/** Vergleichsform eines Textes: Groß-/Kleinschreibung, Akzente, Satzzeichen und Leerraum spielen keine Rolle. */
export const normText = (t: string) =>
  t.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Eine Karte: gleiche oder von der KI als gleich erkannte Ideen. `ideas[0]` ist die früheste und gibt Text und Schlüssel. */
export interface Group {
  key: string;
  ideas: Idea[];
}

/**
 * Fasst Ideen zu Karten zusammen: gleichlautende Texte (nach `normText`) immer, dazu die von der KI als
 * gleichbedeutend erkannten (`same`: Idee-Schlüssel → Schlüssel der ersten gleichen Idee). Reihenfolge = Eingang.
 */
export function groupIdeas(ideas: Idea[], same: Record<string, string> = {}): Group[] {
  const parent = new Map<string, string>(ideas.map((i) => [i.key, i.key]));
  const find = (k: string): string => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r)!;
    while (parent.get(k) !== r) { const n = parent.get(k)!; parent.set(k, r); k = n; }
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(rb, ra); // der erste (früher eingegangene) Schlüssel bleibt Wurzel, siehe unten
  };
  const order = new Map(ideas.map((i, n) => [i.key, n]));
  const seen = new Map<string, string>();
  for (const i of ideas) {
    const s = same[i.key];
    if (s && s !== i.key && parent.has(s)) union(s, i.key);
    const n = normText(i.text);
    if (n) {
      const first = seen.get(n);
      if (first) union(first, i.key);
      else seen.set(n, i.key);
    }
  }
  const groups = new Map<string, Idea[]>();
  for (const i of ideas) {
    const r = find(i.key);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(i);
  }
  return [...groups.values()]
    .map((g) => g.sort((a, b) => order.get(a.key)! - order.get(b.key)!))
    .map((g) => ({ key: g[0].key, ideas: g }))
    .sort((a, b) => order.get(a.key)! - order.get(b.key)!);
}

/** Zuordnung: Idee-Schlüssel → Themennummer; fehlt der Eintrag, ist die Idee unsortiert. */
export interface ClusterState {
  assign: Record<string, number>;
  /** von der KI erkannte Doppelungen: Idee-Schlüssel → Schlüssel der ersten gleichen Idee */
  same: Record<string, string>;
  /** von Hand verschobene Ideen: ein neuer KI-Vorschlag überschreibt sie nicht */
  manual: Set<string>;
  /** Hinweis zum Datenschutz wurde schon bestätigt */
  confirmed: boolean;
}

const states = new Map<string, ClusterState>();
const subs = new Set<() => void>();
export const clusterState = (id: string): ClusterState => {
  let s = states.get(id);
  if (!s) states.set(id, (s = { assign: {}, same: {}, manual: new Set(), confirmed: false }));
  return s;
};
export const subscribeCluster = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };
const notify = () => subs.forEach((f) => f());

/** Sortierung einer Wand für die Ergebnisdatei (damit Rückschau und PDF sie zeigen können). */
export interface SavedCluster { assign: Record<string, number>; same: Record<string, string>; manual: string[] }

export function snapshotClusters(deck: Deck): Record<string, SavedCluster> {
  const out: Record<string, SavedCluster> = {};
  for (const s of deck.slides) {
    if (s.type !== 'cluster') continue;
    const c = states.get(`${deck.id}:${s.id}`);
    if (c && (Object.keys(c.assign).length || Object.keys(c.same).length)) out[s.id] = { assign: c.assign, same: c.same, manual: [...c.manual] };
  }
  return out;
}

/** Gespeicherte Sortierung in den Speicher zurücklegen (Rückschau). `deckId` ist die ID des Rückschau-Decks. */
export function restoreClusters(deckId: string, saved: Record<string, SavedCluster> = {}) {
  for (const [slideId, c] of Object.entries(saved)) {
    states.set(`${deckId}:${slideId}`, { assign: { ...c.assign }, same: { ...c.same }, manual: new Set(c.manual), confirmed: false });
  }
}

/** Verschiebt eine ganze Karte (alle ihre Ideen) in ein Thema; `null` = zurück nach „Unsortiert“. */
export function moveGroup(id: string, g: Group, topic: number | null) {
  const s = clusterState(id);
  for (const i of g.ideas) {
    if (topic === null) delete s.assign[i.key];
    else s.assign[i.key] = topic;
    s.manual.add(i.key);
  }
  notify();
}
export function resetClusters(id: string) {
  states.set(id, { assign: {}, same: {}, manual: new Set(), confirmed: clusterState(id).confirmed });
  notify();
}
export function markConfirmed(id: string) { clusterState(id).confirmed = true; }

/**
 * Übernimmt einen KI-Vorschlag für `ideas` (in dieser Reihenfolge gesendet): Thema je Idee und erkannte
 * Doppelungen (`same[i]` = Index der ersten gleichen Idee). Doppelte bekommen das Thema ihrer Karte.
 * Von Hand verschobene Ideen und `locked` (Ideen mit von der Person gewählter Kategorie) bleiben unverändert.
 */
export function applySuggestion(id: string, ideas: Idea[], topicOf: number[], same?: number[], locked?: Set<string>) {
  const s = clusterState(id);
  ideas.forEach((idea, i) => {
    const root = same && Number.isInteger(same[i]) && same[i] >= 0 && same[i] <= i ? same[i] : i;
    if (root !== i) s.same[idea.key] = ideas[root].key;
    if (!s.manual.has(idea.key) && !locked?.has(idea.key) && Number.isInteger(topicOf[root])) s.assign[idea.key] = topicOf[root];
  });
  notify();
}

/**
 * Karten je Spalte: Index 0 = unsortiert, 1..n = Themen. Die Spalte einer Karte bestimmt ihre früheste Idee:
 * die Zuordnung (KI oder von Hand), sonst die von der Person gewählte Kategorie (`pre`).
 */
export function columns(groups: Group[], assign: Record<string, number>, topicCount: number, pre: Record<string, number> = {}): Group[][] {
  const cols: Group[][] = Array.from({ length: topicCount + 1 }, () => []);
  for (const g of groups) {
    const t = assign[g.key] ?? pre[g.key];
    cols[Number.isInteger(t) && t >= 0 && t < topicCount ? t + 1 : 0].push(g);
  }
  return cols;
}

export interface Suggestion {
  /** Themennummer je Idee */
  assignments: number[];
  /** je Idee die Nummer der ersten gleichbedeutenden Idee (oder die eigene) */
  same: number[];
}

/** Fragt die KI (über die Supabase Edge Function) nach Zuordnung und Doppelungen. Wirft verständliche Fehlertexte. */
export async function suggestClusters(ideas: string[], topics: string[], signal?: AbortSignal): Promise<Suggestion> {
  const mock = import.meta.env.DEV ? (globalThis as any).__LS_CLUSTER_MOCK : null;
  if (mock) return toSuggestion(await mock(ideas, topics), ideas.length);
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('Supabase ist nicht eingerichtet');
  const token = await getToken();
  let r: Response;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/cluster`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'x-google-token': token,
      },
      body: JSON.stringify({ ideas, topics }),
      signal,
    });
  } catch {
    throw new Error('Der Server ist nicht erreichbar');
  }
  const j: any = await r.json().catch(() => ({}));
  if (r.status === 404) throw new Error('Die KI-Funktion ist noch nicht eingerichtet (Edge Function „cluster“ fehlt)');
  if (!r.ok) throw new Error(String(j?.error ?? `Fehler ${r.status}`));
  return toSuggestion(j, ideas.length);
}

/** Prüft die Serverantwort (oder eine reine Zahlenliste) und ergänzt fehlende Doppelungen durch „keine“. */
export function toSuggestion(j: any, count: number): Suggestion {
  const assignments = Array.isArray(j) ? j : j?.assignments;
  if (!Array.isArray(assignments) || assignments.length !== count) throw new Error('Unerwartete Antwort des Servers');
  const same = Array.isArray(j?.same) && j.same.length === count ? j.same.map(Number) : assignments.map((_: unknown, i: number) => i);
  return { assignments: assignments.map(Number), same };
}
