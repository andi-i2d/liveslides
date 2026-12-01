import { useState } from 'preact/hooks';
import type { SlideType } from '../lib/types';
import { ideaOf, keyOf, merge, supportCounts } from './ideas';

const COLORS = ['#fc6933', '#1e8e8e', '#2f6fb0', '#e8556d', '#4a9d5b', '#146c7a', '#c2541d', '#4f5d75'];
const clean = (a: string[]) => (a ?? []).filter((s) => s.trim());
const MAX_LIST = 80; // so viele Ideen zeigt das Handy zum Unterstützen (neueste zuerst)

/**
 * Ideenwand: Teilnehmende hängen Ideen an. Sind Kategorien eingestellt, wählen sie je Idee eine aus einer
 * Auswahlliste (Standard „ohne Kategorie“) und können schon während der Sammlung Ideen anderer unterstützen
 * (👍, begrenzte Stimmen).
 * Antwortformat: Text (ohne Kategorie) oder `{ t, c }`; Unterstützung `{ up: <Schlüssel der Idee> }`.
 */
export const ideaBoard: SlideType = {
  id: 'ideaboard',
  label: 'Ideenwand',
  icon: '🗒️',
  category: 'Umfrage',
  interactive: true,
  multi: true,
  // Die Handys sehen die Ideen der anderen nur, wenn Unterstützen eingeschaltet ist (spart sonst Funkverkehr).
  liveWhen: (data) => Number(data?.votes) > 0,
  defaults: () => ({ question: 'Eure Ideen?', max: 3, categories: [], votes: 0 }),
  fields: [
    { key: 'question', label: 'Frage', kind: 'text' },
    { key: 'max', label: 'Ideen pro Person', kind: 'number' },
    { key: 'categories', label: 'Kategorien (Auswahlliste mit „ohne Kategorie“; leer = keine Auswahl)', kind: 'list' },
    { key: 'votes', label: 'Unterstützungen pro Person (0 = aus)', kind: 'number' },
  ],
  Stage: ({ data, ctx }) => {
    const cats = clean(data.categories);
    const votes = Number(data.votes) || 0;
    const counts = supportCounts(ctx.responses, votes);
    const items = ctx.responses.flatMap((r) => {
      const i = ideaOf(r.data, cats.length);
      return i ? [{ ...i, n: counts.get(keyOf(r)) ?? 0 }] : [];
    });
    return (
      <div class="col">
        <h2>{data.question}</h2>
        {cats.length > 0 && (
          <div class="cl-legend">
            {cats.map((c, n) => (
              <span class="cl-chip"><i style={{ background: COLORS[n % 8] }} />{c} <b>{items.filter((x) => x.cat === n).length}</b></span>
            ))}
            {items.some((x) => x.cat === null) && (
              <span class="cl-chip"><i style={{ background: '#b8bec6' }} />ohne Kategorie <b>{items.filter((x) => x.cat === null).length}</b></span>
            )}
          </div>
        )}
        <div class="cards">
          {items.map((it, i) => (
            <div class="card sticky" style={{ background: COLORS[i % 8] + '55', transform: `rotate(${((i * 7) % 5) - 2}deg)` }}>
              {it.cat !== null && <span class="idea-cat" style={{ background: COLORS[it.cat % 8] }}>{cats[it.cat]}</span>}
              {it.text}
              {it.n > 0 && <span class="idea-n">👍 {it.n}</span>}
            </div>
          ))}
        </div>
      </div>
    );
  },
  Player: ({ data, submit, mine, live, pid }) => {
    const [v, setV] = useState('');
    const [cat, setCat] = useState<number | null>(null);
    const cats = clean(data.categories);
    const votes = Number(data.votes) || 0;
    const all = merge(live, mine);
    const myIdeas = mine.filter((r) => ideaOf(r.data, 0)).length;
    const left = Number(data.max) - myIdeas;
    const counts = supportCounts(all, votes);
    const myUp = new Set(all.filter((r) => r.pid === pid && typeof (r.data as any)?.up === 'string').map((r) => (r.data as any).up as string));
    const votesLeft = votes - myUp.size;
    const canSend = !!v.trim();
    const send = () => {
      if (!canSend) return;
      // Ohne gewählte Kategorie bleibt die Antwort ein einfacher Text
      submit(cat !== null ? { t: v.trim(), c: cat } : v.trim());
      setV('');
      setCat(null); // jede Idee bekommt ihre Kategorie bewusst, Standard ist „ohne Kategorie“
    };
    const list = votes > 0
      ? all
          .flatMap((r) => { const i = ideaOf(r.data, cats.length); return i ? [{ r, ...i }] : []; })
          .sort((a, b) => b.r.at - a.r.at)
          .slice(0, MAX_LIST)
      : [];
    return (
      <>
        <h3>{data.question}</h3>
        {left > 0 ? (
          <>
            <textarea value={v} maxLength={140} onInput={(e) => setV((e.target as HTMLTextAreaElement).value)} />
            {cats.length > 0 && (
              <label class="idea-catpick">
                Kategorie
                <select
                  value={cat === null ? '' : String(cat)}
                  onChange={(e) => { const x = (e.target as HTMLSelectElement).value; setCat(x === '' ? null : Number(x)); }}
                >
                  <option value="">ohne Kategorie</option>
                  {cats.map((c, n) => <option value={String(n)}>{c}</option>)}
                </select>
              </label>
            )}
            <button class="btn primary" disabled={!canSend} onClick={send}>Aufhängen ({left} übrig)</button>
          </>
        ) : <p class="hint">✓ Alle Ideen gesendet</p>}
        {votes > 0 && (
          <>
            <h4>Ideen der anderen unterstützen</h4>
            <p class="hint">Noch {votesLeft} Unterstützung{votesLeft === 1 ? '' : 'en'} übrig</p>
            {list.length === 0 && <p class="hint">Sobald Ideen da sind, erscheinen sie hier.</p>}
            {list.map((it) => {
              const k = keyOf(it.r);
              const own = it.r.pid === pid;
              return (
                <div class="rank support">
                  <span class="grow">
                    {it.cat !== null && <span class="idea-cat" style={{ background: COLORS[it.cat % 8] }}>{cats[it.cat]}</span>}
                    {it.text}
                  </span>
                  <button class={'btn' + (myUp.has(k) ? ' on' : '')} disabled={own || myUp.has(k) || votesLeft <= 0} onClick={() => submit({ up: k })}>
                    👍 {counts.get(k) ?? 0}
                  </button>
                </div>
              );
            })}
          </>
        )}
      </>
    );
  },
};
