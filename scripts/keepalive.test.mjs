import { describe, expect, it } from 'vitest';
import { KeepAliveError, keepAlive } from './keepalive.mjs';

const URL = 'https://abc.supabase.co/';
const res = (status, body = '') => new Response(body, { status });

/** Simulierter Server: Antworten je Pfad; zeichnet die Aufrufe auf. */
function fake(routes) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, headers: init.headers });
    const path = url.replace('https://abc.supabase.co', '');
    const r = routes[path];
    if (r instanceof Error) throw r;
    return r ?? res(404, '{"code":"PGRST205"}');
  };
  return { f, calls };
}

describe('Supabase wachhalten', () => {
  it('stellt eine echte Datenbank-Abfrage (SELECT auf keepalive) mit dem apikey', async () => {
    const t = fake({ '/rest/v1/keepalive?select=pinged_at&limit=1': res(200, '[{"pinged_at":"2026-12-01"}]') });
    const r = await keepAlive({ url: URL, key: 'sb_publishable_abc', fetch: t.f });
    expect(r).toEqual({ mode: 'table', status: 200 });
    expect(t.calls).toHaveLength(1);
    expect(t.calls[0].headers).toEqual({ apikey: 'sb_publishable_abc' }); // Publishable-Key: nur apikey, kein Bearer
  });

  it('ältere anon-Keys (JWT) senden zusätzlich Authorization', async () => {
    const t = fake({ '/rest/v1/keepalive?select=pinged_at&limit=1': res(200, '[]') });
    await keepAlive({ url: URL, key: 'eyJhbGciOi.xxx.yyy', fetch: t.f });
    expect(t.calls[0].headers).toEqual({ apikey: 'eyJhbGciOi.xxx.yyy', Authorization: 'Bearer eyJhbGciOi.xxx.yyy' });
  });

  it('fehlt die Tabelle, wird die API angestoßen und eine Warnung mit Anleitung geliefert (kein Fehler)', async () => {
    const t = fake({ '/auth/v1/health': res(200, '{}') });
    const r = await keepAlive({ url: URL, key: 'k', fetch: t.f });
    expect(r.mode).toBe('api-only');
    expect(r.warning).toContain('supabase/keepalive.sql');
    expect(t.calls.map((c) => c.url.replace('https://abc.supabase.co', ''))).toEqual(['/rest/v1/keepalive?select=pinged_at&limit=1', '/auth/v1/health']);
  });

  it('Tabelle fehlt UND API antwortet nicht → Fehler', async () => {
    const t = fake({ '/auth/v1/health': res(500) });
    await expect(keepAlive({ url: URL, key: 'k', fetch: t.f })).rejects.toBeInstanceOf(KeepAliveError);
  });

  it('pausiertes oder gestörtes Projekt (5xx) → verständlicher Fehler mit Hinweis auf Restore', async () => {
    const t = fake({ '/rest/v1/keepalive?select=pinged_at&limit=1': res(503, 'paused') });
    await expect(keepAlive({ url: URL, key: 'k', fetch: t.f })).rejects.toThrow(/pausiert/);
  });

  it('Projekt nicht erreichbar (Netzwerk/DNS) → Hinweis auf Pausierung', async () => {
    const t = fake({ '/rest/v1/keepalive?select=pinged_at&limit=1': Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }) });
    await expect(keepAlive({ url: URL, key: 'k', fetch: t.f })).rejects.toThrow(/ENOTFOUND.*pausiert/);
  });

  it('abgelehnter Schlüssel (401/403) → Hinweis auf den richtigen Schlüssel', async () => {
    const t = fake({ '/rest/v1/keepalive?select=pinged_at&limit=1': res(401, 'Invalid API key') });
    await expect(keepAlive({ url: URL, key: 'falsch', fetch: t.f })).rejects.toThrow(/Schlüssel/);
  });

  it('fehlende Konfiguration → klare Meldung, kein Netzwerkzugriff', async () => {
    const t = fake({});
    await expect(keepAlive({ url: '', key: '', fetch: t.f })).rejects.toThrow(/VITE_SUPABASE_URL/);
    expect(t.calls).toHaveLength(0);
  });

  it('URL mit abschließendem Schrägstrich und Leerzeichen wird bereinigt', async () => {
    const t = fake({ '/rest/v1/keepalive?select=pinged_at&limit=1': res(200, '[]') });
    await keepAlive({ url: '  https://abc.supabase.co///  ', key: 'k', fetch: t.f });
    expect(t.calls[0].url).toBe('https://abc.supabase.co/rest/v1/keepalive?select=pinged_at&limit=1');
  });
});
