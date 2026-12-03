import { createPortal } from 'preact/compat';
import { useState } from 'preact/hooks';
import type { Deck, Resp } from '../lib/types';
import { reportOf } from '../lib/report';
import { t } from '../lib/i18n';

/**
 * „Ergebnisse als PDF“: Folien auswählen, dann den Druckdialog des Browsers öffnen („Als PDF speichern“).
 * Der Bericht liegt direkt unter <body>, damit beim Drucken nur er erscheint (siehe @media print).
 */
export function PdfDialog({ deck, all, startedAt, participants, onClose }: {
  deck: Deck; all: Record<string, Resp[]>; startedAt: number; participants: number; onClose: () => void;
}) {
  const [withNames, setWithNames] = useState(false);
  const [off, setOff] = useState<Set<number>>(new Set());
  const sections = reportOf(deck, all, withNames);
  const chosen = sections.filter((s) => !off.has(s.nr));
  const toggle = (nr: number) => {
    const next = new Set(off);
    if (!next.delete(nr)) next.add(nr);
    setOff(next);
  };
  const when = new Date(startedAt);
  const print = () => {
    const title = document.title;
    // Der Dokumenttitel ist in den Browsern der vorgeschlagene Dateiname
    document.title = `Ergebnisse ${deck.title} ${when.toLocaleDateString('de-DE')}`.replace(/[\\/:*?"<>|]/g, '-');
    window.print();
    document.title = title;
  };
  return createPortal(
    <div class="pdfroot">
      <div class="pdfdialog" role="dialog" aria-label={t('pdf.title')}>
        <h3>{t('pdf.title')}</h3>
        {sections.length === 0 && <p class="hint">{t('pdf.empty')}</p>}
        {sections.map((s) => (
          <label class="pdfpick">
            <input type="checkbox" checked={!off.has(s.nr)} onChange={() => toggle(s.nr)} />
            <span>{s.nr}. {s.title}</span>
          </label>
        ))}
        <label class="pdfpick">
          <input type="checkbox" checked={withNames} onChange={() => setWithNames(!withNames)} />
          <span>{t('pdf.names')}</span>
        </label>
        <p class="hint">{t('pdf.hint')}</p>
        <div class="row">
          <button class="btn primary" disabled={!chosen.length} onClick={print}>{t('pdf.print')}</button>
          <button class="btn" onClick={onClose}>{t('pdf.close')}</button>
        </div>
      </div>
      <div class="report">
        <h1>{deck.title}</h1>
        <p class="meta">{when.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })} · {participants} {t('pdf.participants')}</p>
        {chosen.map((s) => (
          <section>
            <h2>{s.title}</h2>
            <p class="meta">{s.note}</p>
            <table>
              <thead><tr>{s.head.map((h) => <th>{h}</th>)}</tr></thead>
              <tbody>{s.rows.map((r) => <tr>{r.map((c) => <td>{c}</td>)}</tr>)}</tbody>
            </table>
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}
