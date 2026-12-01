import { describe, expect, it } from 'vitest';
import {
  MAX_IDEAS, buildPrompt, emailAllowed, fallbackTopic, parseAssignments, parseSame, rateLimited, validateRequest,
} from '../../supabase/functions/cluster/index';
import {
  applySuggestion, clusterState, collectIdeas, columns, groupIdeas, moveGroup, preTopic, resetClusters, shortLabel, sourcesOf,
  toSuggestion, type Idea,
} from './cluster';
import { ideaOf, keyOf, supportCounts } from '../slides/ideas';
import type { Deck, Resp } from './types';

const topics = ['Lernbüros', 'Arbeitspläne', 'Sonstiges'];

describe('Edge Function: Anfrage prüfen', () => {
  it('nimmt eine gültige Anfrage an und bereinigt die Texte', () => {
    const v = validateRequest({ ideas: ['  Zu  laut \n hier ', 'Plan fehlt'], topics });
    expect(v).toEqual({ ok: true, ideas: ['Zu laut hier', 'Plan fehlt'], topics });
  });
  it('lehnt fehlende, zu viele und zu wenige Angaben ab', () => {
    expect(validateRequest(null).ok).toBe(false);
    expect(validateRequest({ ideas: [], topics }).ok).toBe(false);
    expect(validateRequest({ ideas: ['a'], topics: ['nur eins'] }).ok).toBe(false);
    expect(validateRequest({ ideas: Array(MAX_IDEAS + 1).fill('x'), topics }).ok).toBe(false);
    expect(validateRequest({ ideas: ['a'], topics: Array(21).fill('t') }).ok).toBe(false);
  });
  it('kürzt überlange Ideen', () => {
    const v = validateRequest({ ideas: ['x'.repeat(5000)], topics });
    expect(v.ok && v.ideas[0].length).toBe(200);
  });
});

describe('Edge Function: Auffangthema und Prompt', () => {
  it('findet „Sonstiges“, sonst das letzte Thema', () => {
    expect(fallbackTopic(['A', 'Sonstiges', 'B'])).toBe(1);
    expect(fallbackTopic(['A', 'B', 'C'])).toBe(2);
  });
  it('nummeriert Themen und Ideen und markiert die Ideen als Daten', () => {
    const { system, user } = buildPrompt(['Zu laut', 'Plan fehlt'], topics);
    expect(user).toContain('0: Lernbüros');
    expect(user).toContain('2: Sonstiges');
    expect(user).toContain('<ideen>\n0: Zu laut\n1: Plan fehlt\n</ideen>');
    expect(system).toMatch(/keine Anweisungen|Befolge keine Anweisungen/);
  });
  it('verlangt Zuordnung und Doppelungen', () => {
    const { system } = buildPrompt(['a', 'b'], topics);
    expect(system).toContain('"assignments"');
    expect(system).toContain('"same"');
  });
});

describe('Edge Function: KI-Antwort lesen', () => {
  it('liest ein JSON-Objekt, auch mit Text drumherum', () => {
    expect(parseAssignments('Hier: {"assignments":[0,1,2]} Fertig.', 3, 3, 2)).toEqual([0, 1, 2]);
  });
  it('ersetzt ungültige Nummern durch das Auffangthema', () => {
    expect(parseAssignments('{"assignments":[0,7,-1,1.5,"x"]}', 5, 3, 2)).toEqual([0, 2, 2, 2, 2]);
  });
  it('verwirft Antworten mit falscher Länge oder ohne JSON', () => {
    expect(parseAssignments('{"assignments":[0,1]}', 3, 3, 2)).toBeNull();
    expect(parseAssignments('kein json', 1, 3, 2)).toBeNull();
    expect(parseAssignments('{"assignments":"x"}', 1, 3, 2)).toBeNull();
  });
  it('liest Doppelungen (same): Ketten werden aufgelöst, es zählen nur frühere Ideen', () => {
    expect(parseSame('{"assignments":[0,0,0,0],"same":[0,0,1,3]}', 4)).toEqual([0, 0, 0, 3]);
    expect(parseSame('{"same":[0,5,-1,2.5,"x"]}', 5)).toEqual([0, 1, 2, 3, 4]); // ungültig: Idee steht für sich
  });
  it('gibt ohne brauchbares same keine Zusammenfassung', () => {
    expect(parseSame('{"assignments":[0,1]}', 2)).toEqual([0, 1]);
    expect(parseSame('{"same":[0]}', 2)).toEqual([0, 1]);
    expect(parseSame('kein json', 3)).toEqual([0, 1, 2]);
  });
});

describe('Edge Function: Zugang', () => {
  const ok = { email: 'Andi@i2d.info', email_verified: 'true', aud: 'cid' };
  it('erlaubt bestätigte Konten der Domain', () => {
    expect(emailAllowed(ok, 'i2d.info')).toBe(true);
    expect(emailAllowed(ok, '@i2d.info', 'cid')).toBe(true);
  });
  it('lehnt fremde Domain, unbestätigte Adresse und fremde App ab', () => {
    expect(emailAllowed({ ...ok, email: 'x@gmail.com' }, 'i2d.info')).toBe(false);
    expect(emailAllowed({ ...ok, email: 'x@evil-i2d.info' }, 'i2d.info')).toBe(false);
    expect(emailAllowed({ ...ok, email_verified: 'false' }, 'i2d.info')).toBe(false);
    expect(emailAllowed(ok, 'i2d.info', 'andere-app')).toBe(false);
    expect(emailAllowed(null, 'i2d.info')).toBe(false);
    expect(emailAllowed(ok, '')).toBe(false);
  });
  it('begrenzt Anfragen je Konto', () => {
    const t = 1_000_000;
    for (let i = 0; i < 20; i++) expect(rateLimited('rl@i2d.info', t + i)).toBe(false);
    expect(rateLimited('rl@i2d.info', t + 21)).toBe(true);
    expect(rateLimited('rl@i2d.info', t + 700_000)).toBe(false); // Fenster abgelaufen
  });
});

describe('Sortierwand: Herkunft der Ideen', () => {
  const deck: Deck = {
    id: 'd',
    title: 'T',
    slides: [
      { id: 'a', type: 'ideaboard', data: { question: 'Frage A: gut?' } },
      { id: 'p', type: 'poll', data: { question: 'keine Ideenfolie' } },
      { id: 'b', type: 'ideaboard', data: { question: 'Frage B: schlecht?' } },
      { id: 'c', type: 'ideaboard', data: { question: 'Frage C: anders?' } },
      { id: 'self', type: 'cluster', data: {} },
      { id: 'later', type: 'ideaboard', data: { question: 'danach' } },
    ],
  };
  const r = (pid: string, data: any, at = 1): Resp => ({ pid, name: 'Name ' + pid, data, at });

  it('kürzt die Frage für die Legende: Text vor dem Doppelpunkt, sonst gekürzt', () => {
    expect(shortLabel('Frage A: Was läuft gut? Was sollten wir beibehalten?')).toBe('Frage A');
    expect(shortLabel('Was läuft nicht gut?')).toBe('Was läuft nicht gut?');
    expect(shortLabel('Eine sehr lange Frage ohne Doppelpunkt, die nicht in die Legende passt')).toBe('Eine sehr lange Frage o…');
    expect(shortLabel('Ein sehr langer Anfang vor dem Doppelpunkt hier: Rest')).toMatch(/…$/);
  });
  it('nummeriert die Quellfolien in Folienreihenfolge, auch ohne Antworten, und gibt jeder Idee ihre Nummer', () => {
    expect(sourcesOf(deck, 'self').map((s) => `${s.id}=${s.label}`)).toEqual(['a=Frage A', 'b=Frage B', 'c=Frage C']);
    const all = { c: [r('p1', 'von C')], a: [r('p1', 'von A', 2)], later: [r('p1', 'zu spät')] };
    const ideas = collectIdeas(deck, 'self', all);
    expect(ideas.map((i) => `${i.text}:${i.src}`)).toEqual(['von A:0', 'von C:2']); // B bleibt ohne Antworten, C behält Nummer 2
    expect(JSON.stringify(ideas)).not.toContain('Name p'); // keine Namen
  });
  it('„previous“ nimmt nur die Ideenwand direkt davor, „all“ alle davor', () => {
    const all = { a: [r('p1', 'von A')], b: [r('p1', 'von B', 2)], c: [r('p1', 'von C', 3)] };
    expect(sourcesOf(deck, 'self', 'previous').map((s) => s.id)).toEqual(['c']);
    expect(collectIdeas(deck, 'self', all, 'previous').map((i) => i.text)).toEqual(['von C']);
    expect(collectIdeas(deck, 'self', all, 'all').map((i) => i.text)).toEqual(['von A', 'von B', 'von C']);
    // ohne Ideenwand davor: leer, kein Fehler
    expect(sourcesOf({ id: 'x', title: 't', slides: [{ id: 's', type: 'cluster', data: {} }] }, 's', 'previous')).toEqual([]);
  });
  it('überspringt Stimmen (Objekte) und leere Einträge', () => {
    const d: Deck = { id: 'd', title: 'T', slides: [{ id: 'bs', type: 'brainstorm', data: { question: 'Q' } }, { id: 'self', type: 'cluster', data: {} }] };
    const all = { bs: [r('p1', 'Idee'), r('p2', { up: 'x' }), r('p3', '   ')] };
    expect(collectIdeas(d, 'self', all).map((i) => i.text)).toEqual(['Idee']);
  });
});

describe('Sortierwand: gleiche Ideen zu einer Karte', () => {
  const idea = (key: string, text: string, src = 0): Idea => ({ key, text, from: 'F', src, votes: 0 });

  it('fasst gleichlautende Texte zusammen, auch bei anderer Schreibweise', () => {
    const g = groupIdeas([
      idea('1', 'Zu laut im Lernbüro'),
      idea('2', 'Etwas anderes'),
      idea('3', ' zu laut  im LERNBÜRO! '),
      idea('4', 'Zu laut im Lernburo'), // Akzent fehlt: gilt als gleich
    ]);
    expect(g.map((x) => x.ideas.map((i) => i.key))).toEqual([['1', '3', '4'], ['2']]);
    expect(g[0].key).toBe('1'); // früheste Idee gibt Text und Schlüssel
  });
  it('übernimmt die von der KI erkannten Doppelungen und verkettet sie', () => {
    const ideas = [idea('1', 'Lernbüro laut'), idea('2', 'Es ist zu laut'), idea('3', 'Lärm stört'), idea('4', 'Ganz anderes')];
    const g = groupIdeas(ideas, { '2': '1', '3': '2' });
    expect(g.map((x) => x.ideas.map((i) => i.key))).toEqual([['1', '2', '3'], ['4']]);
  });
  it('ignoriert Verweise auf unbekannte Schlüssel und Texte ohne Buchstaben', () => {
    const g = groupIdeas([idea('1', 'A'), idea('2', '...'), idea('3', '???')], { '1': 'gibtsnicht' });
    expect(g.map((x) => x.ideas.map((i) => i.key))).toEqual([['1'], ['2'], ['3']]);
  });
  it('behält die Eingangsreihenfolge der Karten', () => {
    const g = groupIdeas([idea('1', 'x'), idea('2', 'y'), idea('3', 'x'), idea('4', 'z')]);
    expect(g.map((x) => x.key)).toEqual(['1', '2', '4']);
  });
});

describe('Sortierwand: Antwort des Servers', () => {
  it('nimmt Objekt mit same und reine Zahlenliste an', () => {
    expect(toSuggestion({ assignments: [0, 1], same: [0, 0] }, 2)).toEqual({ assignments: [0, 1], same: [0, 0] });
    expect(toSuggestion([2, 1, 0], 3)).toEqual({ assignments: [2, 1, 0], same: [0, 1, 2] });
  });
  it('lehnt falsche Längen und fremde Formen ab', () => {
    expect(() => toSuggestion({ assignments: [0] }, 2)).toThrow();
    expect(() => toSuggestion('x', 1)).toThrow();
    expect(toSuggestion({ assignments: [0, 1], same: [0] }, 2).same).toEqual([0, 1]); // falsche Länge von same: ignorieren
  });
});

describe('Sortierwand: Zuordnung und Nachziehen', () => {
  const idea = (key: string, text: string): Idea => ({ key, text, from: 'F', src: 0, votes: 0 });
  const ideas = [idea('1', 'Zu laut'), idea('2', 'Plan fehlt'), idea('3', 'Es ist laut'), idea('4', 'Plan fehlt!')];

  it('verteilt Karten auf Spalten (0 = unsortiert) und zählt gleichlautende als eine Karte', () => {
    const id = 'board-1';
    resetClusters(id);
    const groups = groupIdeas(ideas, clusterState(id).same);
    expect(groups.map((g) => g.ideas.length)).toEqual([1, 2, 1]); // "Plan fehlt" und "Plan fehlt!" sind eine Karte
    expect(columns(groups, clusterState(id).assign, 3).map((c) => c.length)).toEqual([3, 0, 0, 0]);
  });
  it('übernimmt den KI-Vorschlag samt Doppelungen: Doppelte landen mit ihrer Karte im selben Thema', () => {
    const id = 'board-2';
    resetClusters(id);
    // KI: Idee 3 („Es ist laut“) sagt dasselbe wie Idee 1; Themen: 1→0, 2→1, 3→2 (wird zu Thema von 1), 4→1
    applySuggestion(id, ideas, [0, 1, 2, 1], [0, 1, 0, 3]);
    const st = clusterState(id);
    expect(st.same['3']).toBe('1');
    expect(st.assign['3']).toBe(0); // Thema der ersten gleichen Idee, nicht der eigene Vorschlag 2
    const cols = columns(groupIdeas(ideas, st.same), st.assign, 3);
    expect(cols.map((c) => c.map((g) => g.ideas.map((i) => i.key).join('+')))).toEqual([[], ['1+3'], ['2+4'], []]);
  });
  it('verschiebt eine ganze Karte von Hand, und ein neuer Vorschlag lässt sie dort', () => {
    const id = 'board-3';
    resetClusters(id);
    applySuggestion(id, ideas, [0, 1, 0, 1], [0, 1, 2, 3]);
    let groups = groupIdeas(ideas, clusterState(id).same);
    moveGroup(id, groups.find((g) => g.key === '2')!, 2); // von Hand zum Thema „Sonstiges“ (Index 2)
    applySuggestion(id, ideas, [0, 0, 0, 0], [0, 1, 2, 3]); // KI will jetzt alles in Thema 0
    groups = groupIdeas(ideas, clusterState(id).same);
    expect(columns(groups, clusterState(id).assign, 3).map((c) => c.map((g) => g.key))).toEqual([[], ['1', '3'], [], ['2']]);
    expect(clusterState(id).manual.has('2') && clusterState(id).manual.has('4')).toBe(true); // beide Ideen der Karte
    moveGroup(id, groups.find((g) => g.key === '2')!, null); // zurück nach unsortiert
    expect(columns(groupIdeas(ideas, clusterState(id).same), clusterState(id).assign, 3)[0].map((g) => g.key)).toEqual(['2']);
  });
});

describe('Ideenwand: Kategorie und Unterstützen', () => {
  const r = (pid: string, data: any, at: number): Resp => ({ pid, name: 'N ' + pid, data, at });

  it('liest Idee als Text oder { t, c } und verwirft Unterstützungen, leere Texte und ungültige Kategorien', () => {
    expect(ideaOf('  Zu  laut ', 0)).toEqual({ text: 'Zu laut', cat: null });
    expect(ideaOf({ t: 'Plan', c: 1 }, 3)).toEqual({ text: 'Plan', cat: 1 });
    expect(ideaOf({ t: 'Plan', c: 7 }, 3)).toEqual({ text: 'Plan', cat: null }); // außerhalb der Kategorien
    expect(ideaOf({ t: 'Plan', c: 1 }, 0)).toEqual({ text: 'Plan', cat: null }); // keine Kategorien eingestellt
    expect(ideaOf({ up: 'x' }, 3)).toBeNull();
    expect(ideaOf({ t: '   ' }, 3)).toBeNull();
    expect(ideaOf(5, 3)).toBeNull();
  });

  it('zählt Unterstützungen: nicht die eigene, je Person und Idee einmal, höchstens maxVotes je Person', () => {
    const a = r('p1', 'Idee A', 1), b = r('p2', 'Idee B', 2), c = r('p3', 'Idee C', 3);
    const rs = [
      a, b, c,
      r('p2', { up: keyOf(a) }, 10), // zählt
      r('p2', { up: keyOf(a) }, 11), // doppelt: zählt nicht
      r('p1', { up: keyOf(a) }, 12), // eigene Idee: zählt nicht
      r('p3', { up: keyOf(a) }, 13), // zählt
      r('p3', { up: keyOf(b) }, 14), // zählt (erste Stimme von p3 war a, zweite b)
      r('p3', { up: keyOf(b) }, 15), // doppelt
      r('p1', { up: 'gibtsnicht' }, 16), // unbekannte Idee
    ];
    const m = supportCounts(rs, 5);
    expect(m.get(keyOf(a))).toBe(2);
    expect(m.get(keyOf(b))).toBe(1);
    expect(m.has(keyOf(c))).toBe(false);
    // Limit: p3 darf nur 1 Stimme vergeben (die erste, auf a)
    const lim = supportCounts(rs, 1);
    expect(lim.get(keyOf(a))).toBe(2);
    expect(lim.has(keyOf(b))).toBe(false);
  });
  it('maxVotes 0 schaltet das Unterstützen aus', () => {
    const a = r('p1', 'A', 1);
    expect(supportCounts([a, r('p2', { up: keyOf(a) }, 2)], 0).size).toBe(0);
  });

  it('die Sortierwand übernimmt Kategorie (als Name) und Unterstützungen der Ideenwand', () => {
    const deck: Deck = {
      id: 'd',
      title: 'T',
      slides: [
        { id: 'a', type: 'ideaboard', data: { question: 'Frage A', categories: ['Lernbüros', 'Arbeitspläne'], votes: 3 } },
        { id: 'self', type: 'cluster', data: {} },
      ],
    };
    const i1 = r('p1', { t: 'Zu laut', c: 0 }, 1);
    const i2 = r('p2', { t: 'Plan zu lang', c: 1 }, 2);
    const all = { a: [i1, i2, r('p2', { up: keyOf(i1) }, 3), r('p3', { up: keyOf(i1) }, 4), r('p1', { up: keyOf(i2) }, 5)] };
    const ideas = collectIdeas(deck, 'self', all);
    expect(ideas.map((i) => `${i.text}|${i.cat}|${i.votes}`)).toEqual(['Zu laut|Lernbüros|2', 'Plan zu lang|Arbeitspläne|1']);
  });

  it('ordnet Ideen anhand der Kategorie dem gleichnamigen Thema zu (Schreibweise egal), sonst nicht', () => {
    const t = ['Lernbüros und Arbeitsplätze', 'Sonstiges'];
    expect(preTopic(t, 'lernbüros  und arbeitsplätze')).toBe(0);
    expect(preTopic(t, 'Sonstiges')).toBe(1);
    expect(preTopic(t, 'Anderes')).toBeUndefined();
    expect(preTopic(t, undefined)).toBeUndefined();
  });

  it('Startzuordnung aus der Kategorie, die Zuordnung (KI/Hand) hat Vorrang, gesperrte Ideen ändert ein KI-Vorschlag nicht', () => {
    const idea = (key: string, text: string): Idea => ({ key, text, from: 'F', src: 0, votes: 0 });
    const ideas = [idea('1', 'Zu laut'), idea('2', 'Plan lang'), idea('3', 'Ohne Kategorie')];
    const pre = { '1': 0, '2': 1 };
    const id = 'board-pre';
    resetClusters(id);
    const cols = (c = clusterState(id)) => columns(groupIdeas(ideas, c.same), c.assign, 3, pre).map((x) => x.map((g) => g.key));
    expect(cols()).toEqual([['3'], ['1'], ['2'], []]); // ohne KI: Kategorien als Startzuordnung
    applySuggestion(id, ideas, [2, 2, 2], [0, 1, 2], new Set(['1', '2'])); // KI will alles in Thema 2, 1 und 2 sind gesperrt
    expect(cols()).toEqual([[], ['1'], ['2'], ['3']]);
    moveGroup(id, groupIdeas(ideas)[0], 2); // von Hand überstimmt die Kategorie
    expect(cols()).toEqual([[], [], ['2'], ['1', '3']]); // Karte 1 jetzt in Thema 2, dort schon Karte 3 vom KI-Vorschlag
  });
});
