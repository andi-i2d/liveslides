// Hält ein Supabase-Free-Projekt wach: Free-Projekte werden nach einer Woche mit zu wenig Datenbank-Aktivität pausiert.
// Dieses Skript stellt eine kleine echte Datenbank-Abfrage (SELECT auf die Tabelle `keepalive`, siehe supabase/keepalive.sql).
// Fehlt die Tabelle noch, wird wenigstens die API angestoßen (Auth-Health) und eine Warnung ausgegeben.
// Aufruf in GitHub Actions: node scripts/keepalive.mjs (Umgebung: SUPABASE_URL, SUPABASE_KEY = öffentlicher anon/publishable Key).
import { pathToFileURL } from 'node:url';

export class KeepAliveError extends Error {}

/** Führt die Abfrage aus. Liefert { mode: 'table' | 'api-only', status, warning? } oder wirft KeepAliveError. */
export async function keepAlive({ url, key, fetch: f = fetch }) {
  if (!url || !key) throw new KeepAliveError('SUPABASE_URL und SUPABASE_KEY fehlen (GitHub-Variablen VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY).');
  const base = String(url).trim().replace(/\/+$/, '');
  // Neue Publishable-Keys (sb_publishable_…) gehören nur in den apikey-Header; ältere anon-Keys sind JWTs und brauchen zusätzlich Authorization.
  const headers = { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) };

  let res;
  try {
    res = await f(`${base}/rest/v1/keepalive?select=pinged_at&limit=1`, { headers });
  } catch (e) {
    throw new KeepAliveError(`Das Supabase-Projekt ist nicht erreichbar (${e?.cause?.code ?? e?.message ?? e}). Vermutlich ist es bereits pausiert: im Dashboard auf „Restore project“ klicken.`);
  }
  if (res.ok) return { mode: 'table', status: res.status };

  if (res.status === 404) {
    // Tabelle fehlt (PostgREST: PGRST205): die API wenigstens anstupsen. /rest/v1/ ist mit dem öffentlichen Schlüssel gesperrt (401).
    const root = await f(`${base}/auth/v1/health`, { headers }).catch(() => null);
    if (root?.ok)
      return {
        mode: 'api-only',
        status: root.status,
        warning: 'Die Tabelle keepalive fehlt, es wurde nur die API angestoßen. Bitte supabase/keepalive.sql im SQL Editor des Supabase-Dashboards ausführen.',
      };
  }
  const body = (await res.text().catch(() => '')).slice(0, 200);
  if (res.status >= 500)
    throw new KeepAliveError(`Supabase antwortet mit HTTP ${res.status}. Das Projekt ist vermutlich pausiert oder gestört. ${body}`);
  if (res.status === 401 || res.status === 403)
    throw new KeepAliveError(`Supabase lehnt den Schlüssel ab (HTTP ${res.status}). Ist VITE_SUPABASE_ANON_KEY der öffentliche anon/publishable Key? ${body}`);
  throw new KeepAliveError(`Unerwartete Antwort: HTTP ${res.status}. ${body}`);
}

// Kommandozeile
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const r = await keepAlive({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY });
    console.log(`Supabase ist wach: ${r.mode === 'table' ? 'Datenbank-Abfrage' : 'nur API'} (HTTP ${r.status}).`);
    if (r.warning) console.log(`::warning::${r.warning}`);
  } catch (e) {
    console.error(`::error::${e.message}`);
    process.exit(1);
  }
}
