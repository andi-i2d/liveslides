import { describe, expect, it } from 'vitest';
import { buildResults, parseResults } from './results';
import { reportOf } from './report';
import { clusterState, restoreClusters } from './cluster';
import type { Deck, Resp } from './types';

const at = Date.parse('2026-12-02T13:57:00.565Z');
const r = (pid: string, data: unknown, t = 0): Resp => ({ pid, name: `Name ${pid}`, data, at: at + t });
const deck: Deck = {
  id: 'd1',
  title: 'Test',
  slides: [
    { id: 'a', type: 'ideaboard', data: { question: 'Gut?', categories: ['Räume'], votes: 2 } },
    { id: 'c', type: 'cluster', data: { title: 'Sortieren', scope: 'all', topics: ['Räume', 'Sonstiges'] } },
    { id: 's', type: 'scale', data: { question: 'Zufrieden?', display: 'smileys', min: 1, max: 5 } },
    { id: 'leer', type: 'open', data: { question: 'Niemand?' } },
  ],
};
const all: Record<string, Resp[]> = {
  a: [r('p1', 'ruhig'), r('p2', { t: 'hell', c: 0 }, 1), r('p1', { up: `p2:${at + 1}` }, 2)],
  s: [r('p1', 2), r('p2', 3)],
};
const meta = { code: 'ABCDE', startedAt: at, participants: 2 };

describe('Rückschau und Bericht', () => {
  it('liest eine gespeicherte Datei samt Stimmen und Sortierung zurück', () => {
    clusterState('d1:c').assign[`a|p1|${at}`] = 1;
    const back = parseResults(JSON.parse(JSON.stringify(buildResults(deck, all, meta))));
    expect(back.all.a).toEqual(all.a);
    restoreClusters(back.deck.id, back.clusters);
    const [ideas, sorted] = reportOf(back.deck, back.all);
    expect(ideas.rows).toEqual([['hell', 'Räume', 1], ['ruhig', 'ohne Kategorie', 0]]);
    expect(sorted.rows).toEqual([['Räume', 'hell', 1], ['Sonstiges', 'ruhig', 0]]);
  });

  it('nennt Namen nur auf Wunsch und lässt leere Folien weg', () => {
    const plain = reportOf(deck, all);
    expect(JSON.stringify(plain)).not.toContain('Name p1');
    expect(plain.map((s) => s.title)).toEqual(['Gut?', 'Sortieren', 'Zufrieden?']);
    expect(reportOf(deck, all, true)[0].rows[0]).toContain('Name p2');
    expect(plain[2].note).toBe('2 Stimmen · Durchschnitt 2,5');
  });

  it('weist fremde Dateien ab', () => {
    expect(() => parseResults({ title: 'Deck', slides: [] })).toThrow();
  });
});
