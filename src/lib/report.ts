/**
 * Ergebnisse als Tabellen für das PDF (reine Funktionen, ohne Oberfläche).
 * Anders als das Beamerbild passt ein Bericht auch bei vielen Antworten vollständig auf die Seiten.
 */
import type { Deck, Resp, Slide } from './types';
import { avgVectors, ideaOf, ideasWithVotes, keyOf, rankScores, supportCounts } from '../slides/ideas';
import { SEP } from '../slides/gamelogic';
import { clusterState, collectIdeas, columns, groupIdeas, preTopic } from './cluster';

export interface Section {
  nr: number;
  title: string;
  note: string;
  head: string[];
  rows: (string | number)[][];
}

const clean = (a: unknown): string[] => (Array.isArray(a) ? a.map(String).filter((s) => s.trim()) : []);
const round = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
export const slideTitle = (s: Slide) => String(s.data?.question ?? s.data?.title ?? s.data?.statement ?? s.data?.topic ?? s.type);

function countBy(labels: string[], rs: Resp[], pick: (r: Resp) => unknown = (r) => r.data): (string | number)[][] {
  return labels.map((l, i) => [l, rs.filter((r) => pick(r) === i).length]);
}

function tallyTexts(texts: string[]): (string | number)[][] {
  const m = new Map<string, number>();
  for (const t of texts) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}

/** Inhalt einer Folie als Tabelle, oder null, wenn es nichts zu berichten gibt. */
export function sectionOf(deck: Deck, slide: Slide, all: Record<string, Resp[]>, withNames: boolean): Section | null {
  const nr = deck.slides.indexOf(slide) + 1;
  const d = slide.data ?? {};
  const rs = all[slide.id] ?? [];
  const people = new Set(rs.map((r) => r.pid)).size;
  const make = (head: string[], rows: (string | number)[][], note = `${people} Personen`): Section | null =>
    rows.length ? { nr, title: slideTitle(slide), note, head, rows } : null;

  if (slide.type === 'cluster') {
    const topics = clean(d.topics);
    const ideas = collectIdeas(deck, slide.id, all, d.scope === 'previous' ? 'previous' : 'all');
    if (!ideas.length) return null;
    const state = clusterState(`${deck.id}:${slide.id}`);
    const pre: Record<string, number> = {};
    for (const i of ideas) {
      const p = preTopic(topics, i.cat);
      if (p !== undefined) pre[i.key] = p;
    }
    const cols = columns(groupIdeas(ideas, state.same), state.assign, topics.length, pre);
    const votes = (g: (typeof cols)[number][number]) => g.ideas.reduce((n, i) => n + i.votes, 0);
    const rows = [...topics, 'Unsortiert'].flatMap((topic, t) =>
      [...cols[t === topics.length ? 0 : t + 1]]
        .sort((a, b) => votes(b) - votes(a))
        .map((g) => [topic, g.ideas[0].text + (g.ideas.length > 1 ? ` (×${g.ideas.length})` : ''), votes(g)]),
    );
    return make(['Thema', 'Beitrag', '👍'], rows, `${ideas.length} Beiträge`);
  }

  if (!rs.length) return null;

  switch (slide.type) {
    case 'ideaboard': {
      const cats = clean(d.categories);
      const support = supportCounts(rs, Number(d.votes) || 0);
      const ideas = rs.flatMap((r) => {
        const i = ideaOf(r.data, cats.length);
        return i ? [{ r, ...i, n: support.get(keyOf(r)) ?? 0 }] : [];
      }).sort((a, b) => b.n - a.n);
      const rows = ideas.map((i) => [
        i.text,
        ...(cats.length ? [i.cat === null ? 'ohne Kategorie' : cats[i.cat]] : []),
        ...(Number(d.votes) > 0 ? [i.n] : []),
        ...(withNames ? [i.r.name] : []),
      ]);
      return make(
        ['Beitrag', ...(cats.length ? ['Kategorie'] : []), ...(Number(d.votes) > 0 ? ['👍'] : []), ...(withNames ? ['Name'] : [])],
        rows,
        `${ideas.length} Beiträge von ${new Set(ideas.map((i) => i.r.pid)).size} Personen`,
      );
    }
    case 'brainstorm':
    case 'qa':
      return make(
        ['Beitrag', '👍', ...(withNames ? ['Name'] : [])],
        ideasWithVotes(rs).map((i) => [i.text, i.votes, ...(withNames ? [i.name] : [])]),
      );
    case 'open':
      return make(['Antwort', ...(withNames ? ['Name'] : [])], rs.map((r) => [String(r.data), ...(withNames ? [r.name] : [])]));
    case 'wordcloud':
      return make(['Wort', 'Anzahl'], tallyTexts(rs.map((r) => String(r.data).trim().toLowerCase()).filter(Boolean)));
    case 'scale': {
      const smileys = d.display === 'smileys';
      const min = smileys ? 1 : Number(d.min);
      const max = smileys ? 5 : Number(d.max);
      const vals = rs.map((r) => Number(r.data));
      const rows = Array.from({ length: max - min + 1 }, (_, i) => [String(min + i), vals.filter((v) => v === min + i).length]);
      return make(['Wert', 'Stimmen'], rows, `${vals.length} Stimmen · Durchschnitt ${round(vals.reduce((a, b) => a + b, 0) / vals.length)}`);
    }
    case 'poll':
    case 'quiz':
    case 'pickaboo':
      return make(['Antwort', 'Stimmen'], countBy(clean(d.options), rs));
    case 'truefalse':
      return make(['Antwort', 'Stimmen'], countBy(['Wahr', 'Falsch'], rs));
    case 'emoji':
    case 'pumpkin':
      return make(['Auswahl', 'Stimmen'], countBy(clean(d.emojis), rs));
    case 'split':
    case 'radar': {
      const items = clean(slide.type === 'split' ? d.items : d.criteria);
      const avg = avgVectors(items.length, rs);
      const order = items.map((_, i) => i);
      if (slide.type === 'split') order.sort((a, b) => avg[b] - avg[a]);
      return make(['Eintrag', 'Durchschnitt'], order.map((i) => [items[i], round(avg[i])]));
    }
    case 'ranking': {
      const items = clean(d.items);
      const s = rankScores(items.length, rs);
      return make(['Eintrag', 'Punkte'], items.map((t, i) => [t, s[i]]).sort((a, b) => Number(b[1]) - Number(a[1])));
    }
    case 'matrix': {
      const items = clean(d.items).slice(0, 8);
      const rows = items.map((t, i) => {
        const xy = rs.flatMap((r) => (Array.isArray(r.data) && r.data[i] ? [r.data[i] as number[]] : []));
        const m = (k: number) => (xy.length ? round(xy.reduce((a, p) => a + p[k], 0) / xy.length) : '–');
        return [t, m(0), m(1)];
      });
      return make(['Eintrag', `${d.xLabel} (0–100)`, `${d.yLabel} (0–100)`], rows);
    }
    case 'retro': {
      const cols = clean(d.columns);
      const rows = ideasWithVotes(rs).map((i) => {
        const [c, ...t] = i.text.split(SEP);
        return [cols[Number(c)] ?? '', t.join(SEP), i.votes];
      });
      return make(['Spalte', 'Beitrag', '👍'], rows);
    }
    case 'mindmap':
      return make(['Beitrag'], rs.flatMap((r) => (typeof r.data === 'string' ? [[r.data.split(SEP).slice(1).join(SEP)]] : [])));
    default: {
      // übrige Typen: Texte auflisten, sonst nur die Beteiligung nennen
      const texts = rs.flatMap((r) => (typeof r.data === 'string' && !r.data.startsWith('[') && !r.data.startsWith('data:') ? [r.data] : []));
      if (texts.length === rs.length && withNames) return make(['Antwort', 'Name'], rs.map((r) => [String(r.data), r.name]));
      if (texts.length === rs.length) return make(['Antwort', 'Anzahl'], tallyTexts(texts));
      return make(['Beteiligung'], [[`${people} Personen haben teilgenommen`]]);
    }
  }
}

/** Alle Folien mit berichtbarem Inhalt, in Folienreihenfolge. */
export function reportOf(deck: Deck, all: Record<string, Resp[]>, withNames = false): Section[] {
  return deck.slides.flatMap((s) => {
    const x = sectionOf(deck, s, all, withNames);
    return x ? [x] : [];
  });
}
