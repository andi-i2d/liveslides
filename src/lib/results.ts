import type { Deck, Resp } from './types';
import { types } from '../slides';
import { leaderboardOf } from '../slides/quiz';
import { redactImages } from './assets';
import { snapshotClusters, type SavedCluster } from './cluster';

export interface ResultsMeta { code: string; startedAt: number; participants: number; savedAt?: number }

/** Alles, was nach einer Präsentation interessiert: Folien, Antworten je Folie, Rangliste, Sortierungen. */
export function buildResults(deck: Deck, all: Record<string, Resp[]>, meta: ResultsMeta) {
  return {
    version: 1,
    deck: { id: deck.id, title: deck.title },
    code: meta.code,
    startedAt: new Date(meta.startedAt).toISOString(),
    savedAt: new Date(meta.savedAt ?? Date.now()).toISOString(),
    participants: meta.participants,
    leaderboard: leaderboardOf(deck, all, types),
    clusters: snapshotClusters(deck),
    slides: deck.slides.map((s, i) => ({
      nr: i + 1,
      id: s.id,
      type: s.type,
      data: redactImages(s.data),
      responses: (all[s.id] ?? []).map((r) => ({ name: r.name, pid: r.pid, at: new Date(r.at).toISOString(), answer: redactImages(r.data) })),
    })),
  };
}

export interface LoadedResults {
  deck: Deck;
  all: Record<string, Resp[]>;
  meta: ResultsMeta;
  clusters: Record<string, SavedCluster>;
}

/** Ergebnisdatei wieder in Deck und Antworten zurückverwandeln (Rückschau). Wirft bei fremden Dateien. */
export function parseResults(j: any): LoadedResults {
  if (!j || j.version !== 1 || !j.deck || !Array.isArray(j.slides) || !j.slides.length) throw new Error('keine Ergebnisdatei');
  const all: Record<string, Resp[]> = {};
  const slides = j.slides.map((s: any) => {
    if (!s || typeof s.id !== 'string' || !(s.type in types) || !s.data || typeof s.data !== 'object') throw new Error('unbekannte Folie');
    all[s.id] = (Array.isArray(s.responses) ? s.responses : []).map((r: any) => ({
      pid: String(r.pid), name: String(r.name ?? ''), at: Date.parse(r.at), data: r.answer,
    }));
    return { id: s.id, type: s.type, data: s.data };
  });
  return {
    // eigene ID, damit die Rückschau nie den Zustand einer laufenden Präsentation berührt
    deck: { id: `review-${j.deck.id}-${j.code}`, title: String(j.deck.title ?? ''), slides },
    all,
    meta: { code: String(j.code ?? ''), startedAt: Date.parse(j.startedAt), savedAt: Date.parse(j.savedAt), participants: Number(j.participants) || 0 },
    clusters: j.clusters ?? {},
  };
}

/** Dateiname: „2026-11-24 18.05 Ergebnisse (CODE)“; der Präsentationstitel steht im Namen des Ordners. */
export function resultsFileName(code: string, startedAt: number) {
  const d = new Date(startedAt);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())} Ergebnisse (${code})`;
}

export const hasAnyResponse = (all: Record<string, Resp[]>) => Object.values(all).some((r) => r.length > 0);
