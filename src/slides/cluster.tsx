import { useEffect, useState } from 'preact/hooks';
import type { SlideType } from '../lib/types';
import {
  applySuggestion, clusterState, collectIdeas, columns, groupIdeas, markConfirmed, moveGroup, preTopic, resetClusters, sourcesOf,
  subscribeCluster, suggestClusters, type Group, type Idea, type Scope,
} from '../lib/cluster';

const votesOf = (g: Group) => g.ideas.reduce((n, i) => n + i.votes, 0);

const clean = (a: string[]) => a.filter((s) => s.trim());
/** Farben je Quellfolie (gleiche Palette wie die Diagramme); die Legende nennt zusätzlich den Namen. */
const SRC_COLORS = ['#fc6933', '#2f6fb0', '#4a9d5b', '#e8556d', '#7a5bb5', '#1e8e8e', '#c2541d', '#4f5d75'];
const srcColor = (n: number) => SRC_COLORS[n % SRC_COLORS.length];
const CHUNK = 600; // so viele Ideen pro Anfrage (Grenze der Edge Function)

function ClusterBoard({ data, ctx }: { data: any; ctx: any }) {
  const [, force] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => subscribeCluster(() => force((x) => x + 1)), []);

  const slide = ctx.deck.slides.find((s: any) => s.data === data);
  const id = `${ctx.deck.id}:${slide?.id ?? 'cluster'}`;
  // Alte Folien ohne Einstellung zeigen wie früher alle Ideenwände davor; neue Folien nur die direkt davor.
  const scope: Scope = data.scope === 'previous' ? 'previous' : 'all';
  const topics = clean(data.topics ?? []);
  const ideas: Idea[] = slide ? collectIdeas(ctx.deck, slide.id, ctx.all, scope) : [];
  const sources = slide ? sourcesOf(ctx.deck, slide.id, scope) : [];
  const colored = sources.length > 1;
  const state = clusterState(id);
  const groups = groupIdeas(ideas, state.same);
  // Startzuordnung: die Kategorie, die die Person bei der Idee gewählt hat (gleicher Name wie ein Thema)
  const pre: Record<string, number> = {};
  for (const i of ideas) {
    const p = preTopic(topics, i.cat);
    if (p !== undefined) pre[i.key] = p;
  }
  const locked = new Set(Object.keys(pre).filter((k) => !state.manual.has(k)));
  // Innerhalb einer Spalte stehen die meistunterstützten Karten oben (bei Gleichstand in Eingangsreihenfolge)
  const cols = columns(groups, state.assign, topics.length, pre).map((c) => [...c].sort((a, b) => votesOf(b) - votesOf(a)));
  const ideasIn = (c: number) => cols[c].reduce((n, g) => n + g.ideas.length, 0);
  const sortedIdeas = ideas.length - ideasIn(0);

  const move = (key: string, col: number) => {
    const g = groups.find((x) => x.key === key);
    if (g) moveGroup(id, g, col === 0 ? null : col - 1);
    setSel(null);
  };

  const suggest = async () => {
    if (!ideas.length || busy) return;
    if (!state.confirmed) {
      const ok = window.confirm(
        `Die ${ideas.length} Ideentexte (ohne Namen) werden für den Vorschlag an eine KI (Anthropic) gesendet. Fortfahren?`,
      );
      if (!ok) return;
      markConfirmed(id);
    }
    setBusy(true);
    setMsg('');
    try {
      for (let i = 0; i < ideas.length; i += CHUNK) {
        const part = ideas.slice(i, i + CHUNK);
        const r = await suggestClusters(part.map((p) => p.text), topics);
        applySuggestion(id, part, r.assignments, r.same, locked);
      }
      setMsg('✓ Vorschlag übernommen – jetzt gemeinsam nachziehen');
    } catch (e: any) {
      setMsg('⚠ ' + String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const tip = (g: Group) => {
    const texts = [...new Set(g.ideas.map((i) => i.text))];
    const head = colored ? `${sources[g.ideas[0].src]?.label}: ` : '';
    return g.ideas.length > 1 ? `${g.ideas.length} Ideen:\n• ${texts.join('\n• ')}` : head + g.ideas[0].text;
  };

  return (
    <div class="cluster">
      <div class="cl-top">
        <h2>{data.title}</h2>
        <span class="cl-count">
          {ideas.length} Ideen{groups.length < ideas.length ? ` · ${groups.length} Karten` : ''} · {sortedIdeas} zugeordnet
        </span>
        {!ctx.readonly && (
          <>
            <button class="btn primary" disabled={busy || !ideas.length} onClick={suggest}>
              {busy ? '… KI arbeitet' : '🤖 KI-Vorschlag'}
            </button>
            <button class="btn" disabled={busy || !sortedIdeas} onClick={() => { resetClusters(id); setSel(null); setMsg(''); }}>↺ Zurücksetzen</button>
          </>
        )}
      </div>
      {msg && <p class={'cl-msg' + (msg.startsWith('⚠') ? ' err' : '')}>{msg}</p>}
      {colored && (
        <div class="cl-legend">
          {sources.map((s, n) => (
            <span class="cl-chip" title={s.question}>
              <i style={{ background: srcColor(n) }} />
              {s.label} <b>{ideas.filter((i) => i.src === n).length}</b>
            </span>
          ))}
        </div>
      )}
      {!ideas.length && <p class="hint">Noch keine Ideen: Die Karten kommen von der Ideenwand-Folie vor dieser Folie.</p>}
      <div class="cl-cols" style={{ gridTemplateColumns: `minmax(0, ${cols[0].length ? 1.6 : 0.6}fr) repeat(${topics.length}, minmax(0, 1fr))` }}>
        {['Unsortiert', ...topics].map((name, c) => (
          <div
            class={'cl-col' + (c === 0 ? ' unsorted' : '') + (over === c ? ' over' : '') + (sel ? ' target' : '')}
            onDragOver={(e) => { e.preventDefault(); setOver(c); }}
            onDragLeave={() => setOver((o) => (o === c ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              const key = e.dataTransfer?.getData('text/plain');
              if (key) move(key, c);
            }}
            onClick={() => { if (sel) move(sel, c); }}
          >
            <div class="cl-head">{name} <b>{ideasIn(c)}</b></div>
            <div class="cl-cards">
              {cols[c].map((g) => (
                <div
                  class={'cl-card' + (sel === g.key ? ' sel' : '') + (state.manual.has(g.key) ? ' manual' : '')}
                  draggable
                  style={colored ? { borderLeftColor: srcColor(g.ideas[0].src), background: srcColor(g.ideas[0].src) + '1f' } : undefined}
                  title={tip(g)}
                  onDragStart={(e) => { e.dataTransfer?.setData('text/plain', g.key); setSel(null); }}
                  onClick={(e) => { e.stopPropagation(); setSel(sel === g.key ? null : g.key); }}
                >
                  {(votesOf(g) > 0 || g.ideas.length > 1) && (
                    <div class="cl-badges">
                      {votesOf(g) > 0 && <span class="cl-n up">👍 {votesOf(g)}</span>}
                      {g.ideas.length > 1 && <span class="cl-n">×{g.ideas.length}</span>}
                    </div>
                  )}
                  {g.ideas[0].text}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p class="hint cl-help">
        Karte ziehen oder anklicken und dann eine Spalte anklicken. Gleiche Ideen sind zu einer Karte mit Zähler (×) zusammengefasst.
        Von Hand verschobene Karten (✋) und Ideen, bei denen die Person selbst eine Kategorie gewählt hat, ändert ein KI-Vorschlag nicht.
        Karten mit den meisten Unterstützungen (👍) stehen in jeder Spalte oben.
      </p>
    </div>
  );
}

export const clusterSlide: SlideType = {
  id: 'cluster',
  label: 'Sortierwand (KI-Vorschlag)',
  icon: '🗂️',
  category: 'Umfrage',
  interactive: false,
  defaults: () => ({
    title: 'Ideen clustern',
    scope: 'previous',
    topics: [
      'Lernbüros und Arbeitsplätze',
      'Arbeitspläne und Aufgaben',
      'Rückmeldung und Beurteilung',
      'Räume, Zeiten, Material',
      'Rolle der Lehrkräfte',
      'Selbstständigkeit der Schüler',
      'Absprachen im Team',
      'Sonstiges',
    ],
  }),
  fields: [
    { key: 'title', label: 'Titel', kind: 'text' },
    {
      key: 'scope',
      label: 'Ideen von',
      kind: 'select',
      options: [
        { value: 'previous', label: 'Nur der Ideenwand direkt davor (nach jeder Frage clustern)' },
        { value: 'all', label: 'Allen Ideenwänden davor (Gesamtübersicht)' },
      ],
    },
    { key: 'topics', label: 'Themen (Spalten, letztes = Sonstiges)', kind: 'list' },
  ],
  Stage: (p) => <ClusterBoard data={p.data} ctx={p.ctx} />,
};
