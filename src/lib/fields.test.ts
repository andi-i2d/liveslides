import { describe, expect, it } from 'vitest';
import { typeList, types } from '../slides';
import { fieldValue } from './fields';
import type { Field } from './types';

const list: Field = { key: 'categories', label: 'K', kind: 'list' };
const num: Field = { key: 'votes', label: 'V', kind: 'number' };
const txt: Field = { key: 'q', label: 'Q', kind: 'text' };

describe('Editor: fehlende Felder (ältere oder importierte Folien)', () => {
  it('nimmt den vorhandenen Wert, sonst den Standardwert, sonst einen leeren Wert passend zur Feldart', () => {
    expect(fieldValue(list, { categories: ['A'] }, { categories: ['X'] })).toEqual(['A']);
    expect(fieldValue(list, {}, { categories: ['X'] })).toEqual(['X']);
    expect(fieldValue(list, {}, {})).toEqual([]);
    expect(fieldValue(num, undefined)).toBe(0);
    expect(fieldValue(txt, {})).toBe('');
    expect(fieldValue(num, { votes: 0 }, { votes: 5 })).toBe(0); // 0 ist ein gültiger Wert
    expect(fieldValue(list, { categories: null }, {})).toEqual([]);
  });

  it('jede Folie, deren Daten kein einziges Feld enthalten, liefert für jedes Feld einen brauchbaren Wert (Listen: Array)', () => {
    for (const t of typeList) {
      const d = t.defaults();
      for (const f of t.fields) {
        const v = fieldValue(f, {}, d);
        if (f.kind === 'list') expect(Array.isArray(v), `${t.id}.${f.key}`).toBe(true);
        expect(v, `${t.id}.${f.key}`).not.toBeUndefined();
      }
    }
  });
});

describe('Ideenwand und Sortierwand mit Daten ohne die neuen Felder (wie Folie „Mitnahme“ der Präsentation)', () => {
  it('die Ideenwand zeigt sich mit nur Frage und Anzahl, auch mit Antworten, ohne Fehler', () => {
    const data = { question: 'Was nehme ich aus der Sitzung mit?', max: 10 }; // kein categories, kein votes
    const ctx: any = {
      responses: [
        { pid: 'p1', name: 'A', data: 'Eine Idee', at: 1 },
        { pid: 'p2', name: 'B', data: { up: 'p1:1' }, at: 2 }, // Stimme ohne Unterstützen: wird ignoriert
        { pid: 'p3', name: 'C', data: { t: 'Mit Kategorie', c: 2 }, at: 3 }, // Kategorie ohne Kategorienliste: ignoriert
      ],
    };
    expect(() => types.ideaboard.Stage({ data, ctx })).not.toThrow();
  });
  it('Standardwerte der Ideenwand: keine Kategorien, Unterstützen aus (alte Folien verhalten sich wie früher)', () => {
    const d = types.ideaboard.defaults();
    expect(d.categories).toEqual([]);
    expect(d.votes).toBe(0);
    expect(types.ideaboard.liveWhen?.({ votes: 0 })).toBe(false);
    expect(types.ideaboard.liveWhen?.({})).toBe(false);
    expect(types.ideaboard.liveWhen?.({ votes: 5 })).toBe(true);
  });
});
