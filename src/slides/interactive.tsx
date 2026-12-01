import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Resp, SlideType } from '../lib/types';

export function tally(n: number, rs: Resp[]) {
  const c = Array<number>(n).fill(0);
  for (const r of rs) if (typeof r.data === 'number' && c[r.data] !== undefined) c[r.data]++;
  return c;
}

/** Fünf Gesichter von unzufrieden (1) bis zufrieden (5), für die Skala-Folie. */
export const SMILEYS = ['😞', '🙁', '😐', '🙂', '😄'];

/**
 * Smileys mit Stimmenzahl für den Beamer. Trifft eine neue Stimme ein, hüpft genau dieser Smiley
 * (der Schlüssel `hops[i]` startet die CSS-Animation neu). Beim ersten Anzeigen hüpft nichts.
 */
export function SmileyRow({ counts }: { counts: number[] }) {
  const prev = useRef<number[] | null>(null);
  const [hops, setHops] = useState<number[]>(() => counts.map(() => 0));
  useEffect(() => {
    const p = prev.current;
    prev.current = counts;
    if (!p) return;
    if (counts.some((c, i) => c > (p[i] ?? 0))) {
      setHops((h) => h.map((n, i) => (counts[i] > (p[i] ?? 0) ? n + 1 : n)));
    }
  }, [counts.join(',')]);
  // Größe relativ zum größten Zähler: bleibt bei beliebig vielen Stimmen in der Zeile
  const max = Math.max(1, ...counts);
  return (
    <div class="emojis">
      {SMILEYS.map((f, i) => (
        <div class="em">
          <span
            key={hops[i]}
            class={hops[i] ? 'face hop' : 'face'}
            style={{ fontSize: `${3 + (counts[i] / max) * 2.2}em` }}
          >
            {f}
          </span>
          <b>{counts[i]}</b>
        </div>
      ))}
    </div>
  );
}

export function Bars({
  options,
  counts,
  correct,
  compact,
}: {
  options: string[];
  counts: number[];
  correct?: number;
  /** schmalere Balken, damit viele Zeilen auf eine Folie passen (Standard: ab 7 Zeilen) */
  compact?: boolean;
}) {
  const max = Math.max(1, ...counts);
  const slim = compact ?? options.length > 6;
  return (
    <div class={'bars' + (slim ? ' compact' : '')}>
      {options.map((o, i) => (
        <div class={'bar' + (correct === i ? ' ok' : '')}>
          <span class="lbl">{o}</span>
          <span class="fill" style={{ width: `${(counts[i] / max) * 100}%` }} />
          <span class="n">{counts[i]}</span>
        </div>
      ))}
    </div>
  );
}

/** Reihenfolge der Einträge nach Wert absteigend; bei Gleichstand bleibt die ursprüngliche Reihenfolge. */
export function rankOrder(counts: number[]): number[] {
  return counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a] || a - b);
}

/**
 * Balken, die live nach Wert sortiert sind: der größte steht oben, Zeilen rutschen weich an ihren
 * neuen Platz. Die ersten `top` Zeilen mit mindestens einem Punkt sind hervorgehoben.
 */
export function SortedBars({
  options,
  counts,
  top = 3,
  format,
}: {
  options: string[];
  counts: number[];
  top?: number;
  /** Anzeige des Werts (sortiert wird immer nach dem ungerundeten Wert) */
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...counts);
  const slim = options.length > 6;
  const order = rankOrder(counts);
  const rows = useRef(new Map<number, HTMLElement>());
  const tops = useRef(new Map<number, number>());
  // FLIP: alte und neue Position vergleichen und die Differenz weich ausgleichen
  useLayoutEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    rows.current.forEach((el, i) => {
      const y = el.offsetTop;
      const before = tops.current.get(i);
      if (!reduce && before !== undefined && before !== y && typeof el.animate === 'function') {
        el.animate([{ transform: `translateY(${before - y}px)` }, { transform: 'translateY(0)' }], { duration: 450, easing: 'ease' });
      }
      tops.current.set(i, y);
    });
  }, [order.join(','), options.length]);
  return (
    <div class={'bars sorted' + (slim ? ' compact' : '')}>
      {order.map((i, rank) => (
        <div
          key={i}
          ref={(el) => { if (el) rows.current.set(i, el); else rows.current.delete(i); }}
          class={'bar' + (rank < top && counts[i] > 0 ? ' top' : '')}
        >
          <span class="lbl">{options[i]}</span>
          <span class="fill" style={{ width: `${(counts[i] / max) * 100}%` }} />
          <span class="n">{format ? format(counts[i]) : counts[i]}</span>
        </div>
      ))}
    </div>
  );
}

/** Auswahl-Buttons auf dem Handy (Poll & Quiz). */
export function Choice({
  options,
  submit,
  mine,
}: {
  options: string[];
  submit: (d: number) => void;
  mine: Resp[];
}) {
  const done = mine.length > 0;
  return (
    <div class="choices">
      {options.map((o, i) => (
        <button class={'choice' + (mine[0]?.data === i ? ' picked' : '')} disabled={done} onClick={() => submit(i)}>
          {o}
        </button>
      ))}
      {done && <p class="hint">✓ Antwort gesendet</p>}
    </div>
  );
}

export const poll: SlideType = {
  id: 'poll',
  label: 'Umfrage',
  icon: '📊',
  category: 'Umfrage',
  interactive: true,
  defaults: () => ({ question: 'Eure Frage?', options: ['Option A', 'Option B', 'Option C'] }),
  fields: [
    { key: 'question', label: 'Frage', kind: 'text' },
    { key: 'options', label: 'Antworten', kind: 'list' },
  ],
  Stage: ({ data, ctx }) => (
    <div class="col">
      <h2>{data.question}</h2>
      <Bars options={data.options} counts={tally(data.options.length, ctx.responses)} />
    </div>
  ),
  Player: ({ data, submit, mine }) => (
    <>
      <h3>{data.question}</h3>
      <Choice options={data.options} submit={submit} mine={mine} />
    </>
  ),
};

/** Wordcloud: Größe nach Häufigkeit. */
export const wordcloud: SlideType = {
  id: 'wordcloud',
  label: 'Wortwolke',
  icon: '☁️',
  category: 'Umfrage',
  interactive: true,
  multi: true,
  defaults: () => ({ question: 'Was fällt euch dazu ein?', max: 3 }),
  fields: [
    { key: 'question', label: 'Frage', kind: 'text' },
    { key: 'max', label: 'Einträge pro Person', kind: 'number' },
  ],
  Stage: ({ data, ctx }) => {
    const m = new Map<string, number>();
    for (const r of ctx.responses) {
      const w = String(r.data).trim().toLowerCase();
      if (w) m.set(w, (m.get(w) ?? 0) + 1);
    }
    const top = Math.max(1, ...m.values());
    return (
      <div class="col">
        <h2>{data.question}</h2>
        <div class="cloud">
          {[...m].map(([w, n]) => (
            <span style={{ fontSize: `${1.2 + (n / top) * 3}rem` }}>{w}</span>
          ))}
        </div>
      </div>
    );
  },
  Player: ({ data, submit, mine }) => {
    const [v, setV] = useState('');
    const left = Number(data.max) - mine.length;
    return (
      <>
        <h3>{data.question}</h3>
        {left > 0 ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (v.trim()) {
                submit(v.trim());
                setV('');
              }
            }}
          >
            <input value={v} onInput={(e) => setV((e.target as HTMLInputElement).value)} maxLength={30} />
            <button class="btn">Senden</button>
            <p class="hint">Noch {left} Eintrag/Einträge</p>
          </form>
        ) : (
          <p class="hint">✓ Danke!</p>
        )}
      </>
    );
  },
};

export const openEnded: SlideType = {
  id: 'open',
  label: 'Offene Frage',
  icon: '💬',
  category: 'Umfrage',
  interactive: true,
  multi: true,
  defaults: () => ({ question: 'Eure Meinung?' }),
  fields: [{ key: 'question', label: 'Frage', kind: 'text' }],
  Stage: ({ data, ctx }) => (
    <div class="col">
      <h2>{data.question}</h2>
      <div class="cards">
        {ctx.responses.map((r) => (
          <div class="card">{String(r.data)}</div>
        ))}
      </div>
    </div>
  ),
  Player: ({ data, submit }) => {
    const [v, setV] = useState('');
    return (
      <>
        <h3>{data.question}</h3>
        <textarea value={v} onInput={(e) => setV((e.target as HTMLTextAreaElement).value)} maxLength={300} />
        <button
          class="btn"
          onClick={() => {
            if (v.trim()) {
              submit(v.trim());
              setV('');
            }
          }}
        >
          Senden
        </button>
      </>
    );
  },
};

export const scale: SlideType = {
  id: 'scale',
  label: 'Skala',
  icon: '🎚️',
  category: 'Umfrage',
  interactive: true,
  defaults: () => ({ question: 'Wie zufrieden seid ihr?', min: 1, max: 5, display: 'numbers' }),
  fields: [
    { key: 'question', label: 'Frage', kind: 'text' },
    {
      key: 'display',
      label: 'Anzeige',
      kind: 'select',
      options: [
        { value: 'numbers', label: 'Zahlen (Minimum bis Maximum)' },
        { value: 'smileys', label: '5 Smileys (Werte 1 bis 5)' },
      ],
    },
    { key: 'min', label: 'Minimum (nur Zahlen)', kind: 'number' },
    { key: 'max', label: 'Maximum (nur Zahlen)', kind: 'number' },
  ],
  Stage: ({ data, ctx }) => {
    const vals = ctx.responses.map((r) => Number(r.data));
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    if (data.display === 'smileys') {
      const counts = SMILEYS.map((_, i) => vals.filter((v) => v === i + 1).length);
      return (
        <div class="col">
          <h2>{data.question}</h2>
          <p class="sub">Ø {avg.toFixed(1)} ({vals.length} Stimmen)</p>
          <SmileyRow counts={counts} />
        </div>
      );
    }
    const steps = Array.from({ length: data.max - data.min + 1 }, (_, i) => String(data.min + i));
    const counts = steps.map((_, i) => vals.filter((v) => v === data.min + i).length);
    return (
      <div class="col">
        <h2>{data.question}</h2>
        <p class="sub">Ø {avg.toFixed(2)} ({vals.length} Stimmen)</p>
        <Bars options={steps} counts={counts} compact={steps.length > 6} />
      </div>
    );
  },
  Player: ({ data, submit, mine }) => {
    const smileys = data.display === 'smileys';
    const steps = smileys ? [1, 2, 3, 4, 5] : Array.from({ length: data.max - data.min + 1 }, (_, i) => data.min + i);
    return (
      <>
        <h3>{data.question}</h3>
        <div class="choices row">
          {steps.map((s) => (
            <button
              class={'choice' + (smileys ? ' big' : '') + (mine[0]?.data === s ? ' picked' : '')}
              disabled={mine.length > 0}
              onClick={() => submit(s)}
            >
              {smileys ? SMILEYS[s - 1] : s}
            </button>
          ))}
        </div>
        {mine.length > 0 && <p class="hint">✓ Antwort gesendet</p>}
      </>
    );
  },
};
