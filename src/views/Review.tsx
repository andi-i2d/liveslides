import { useEffect, useState } from 'preact/hooks';
import { types } from '../slides';
import { parseResults, type LoadedResults } from '../lib/results';
import { restoreClusters } from '../lib/cluster';
import { cloudListResults, cloudLoadResults } from '../lib/cloud';
import { useAuth } from '../lib/google';
import type { DriveFile } from '../lib/drive';
import { t, useLang } from '../lib/i18n';
import { PdfDialog } from './PdfDialog';

/** Rückschau: gespeicherte Ergebnisse in derselben Oberfläche wie beim Präsentieren ansehen. */
export function Review() {
  useLang();
  const [loaded, setLoaded] = useState<LoadedResults | null>(null);
  const [err, setErr] = useState('');
  const open = (json: unknown) => {
    try {
      const r = parseResults(json);
      restoreClusters(r.deck.id, r.clusters);
      setLoaded(r);
      setErr('');
    } catch {
      setErr(t('review.badFile'));
    }
  };
  return loaded
    ? <ReviewStage r={loaded} back={() => setLoaded(null)} />
    : <ReviewPicker open={open} err={err} setErr={setErr} />;
}

function ReviewPicker({ open, err, setErr }: { open: (json: unknown) => void; err: string; setErr: (s: string) => void }) {
  const auth = useAuth();
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setErr('');
    try {
      await task();
    } catch (e: any) {
      setErr(String(e?.message ?? e));
    }
    setBusy(false);
  };
  useEffect(() => {
    if (auth.user) run(async () => setFiles(await cloudListResults()));
  }, [auth.user?.email]);
  const fromFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    try {
      open(JSON.parse(await f.text()));
    } catch {
      setErr(t('review.badFile'));
    }
    input.value = '';
  };
  return (
    <div class="page">
      <a href="#/">← {t('editor.back')}</a>
      <h2>{t('review.title')}</h2>
      {err && <p class="warn" role="alert">{err}</p>}
      {auth.user && (
        <section>
          <h3>{t('review.fromDrive')}</h3>
          {busy && <p class="hint">{t('cloud.loading')}</p>}
          {files?.length === 0 && <p class="hint">{t('review.empty')}</p>}
          {files?.map((f) => (
            <div class="row-item">
              <span><b>{f.folder}</b><br /><small class="hint">{f.name.replace(/\.json$/, '')}</small></span>
              <span class="grow" />
              <button class="btn" disabled={busy} onClick={() => run(async () => open(await cloudLoadResults(f.id)))}>{t('review.open')}</button>
            </div>
          ))}
        </section>
      )}
      <section>
        <h3>{t('review.fromFile')}</h3>
        <label class="btn">
          {t('review.pickFile')}
          <input type="file" accept="application/json" hidden onChange={fromFile} />
        </label>
      </section>
    </div>
  );
}

function ReviewStage({ r, back }: { r: LoadedResults; back: () => void }) {
  const { deck, all, meta } = r;
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [step, setStep] = useState(0);
  const [pdf, setPdf] = useState(false);
  const last = deck.slides.length - 1;
  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(last, i)));
    setReveal(false);
    setStep(0);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (pdf || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) go(index + 1);
      if (['ArrowLeft', 'PageUp'].includes(e.key)) go(index - 1);
      if (e.key === 'r') setReveal((v) => !v);
      if (e.key === 'n') setStep((s) => s + 1);
      if (e.key === 'N') setStep((s) => Math.max(0, s - 1));
      if (e.key === 'f') document.documentElement.requestFullscreen?.();
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [index, pdf]);
  const slide = deck.slides[index];
  const type = types[slide.type];
  return (
    <div class="present review">
      <div class="stage" role="main">
        <type.Stage
          key={slide.id}
          data={slide.data}
          ctx={{ responses: all[slide.id] ?? [], all, deck, joinUrl: '', code: meta.code, reveal, step, next: () => setStep((s) => s + 1), readonly: true }}
        />
      </div>
      <footer class="bar">
        <button aria-label={t('a11y.close')} onClick={back}>✕</button>
        <button aria-label={t('a11y.prev')} onClick={() => go(index - 1)}>◀</button>
        <select aria-label={t('review.slide')} value={index} onChange={(e) => go(Number((e.target as HTMLSelectElement).value))}>
          {deck.slides.map((s, i) => (
            <option value={i}>{i + 1}. {String(s.data?.question ?? s.data?.title ?? types[s.type].label).slice(0, 40)}{all[s.id]?.length ? ` (${all[s.id].length})` : ''}</option>
          ))}
        </select>
        <button aria-label={t('a11y.next')} onClick={() => go(index + 1)}>▶</button>
        <button onClick={() => setReveal((v) => !v)} title="R">{reveal ? t('present.hide') : t('present.reveal')}</button>
        {type.steps && <button onClick={() => setStep((s) => s + 1)} title="N">{t('present.step')} {step + 1}</button>}
        <span class="grow" />
        <span>{t('review.title')} · {new Date(meta.startedAt).toLocaleDateString('de-DE')} · 👥 {meta.participants}</span>
        <button onClick={() => setPdf(true)}>📄 {t('pdf.title')}</button>
        <button aria-label={t('a11y.fullscreen')} onClick={() => document.documentElement.requestFullscreen?.()}>⛶</button>
      </footer>
      {pdf && <PdfDialog deck={deck} all={all} startedAt={meta.startedAt} participants={meta.participants} onClose={() => setPdf(false)} />}
    </div>
  );
}
