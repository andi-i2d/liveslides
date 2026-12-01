import type { Field } from './types';

/**
 * Wert eines Editor-Felds. Folien, die vor einem neuen Feld gespeichert wurden (oder per JSON importiert sind),
 * haben es nicht: dann gilt der Standardwert des Folientyps, sonst ein leerer Wert passend zur Feldart.
 * So stürzt der Editor bei fehlenden Feldern nicht ab (z. B. `.join` auf einer fehlenden Liste).
 */
export function fieldValue(f: Field, data: Record<string, any> | undefined, defaults: Record<string, any> = {}): any {
  const v = data?.[f.key];
  if (v !== undefined && v !== null) return v;
  const d = defaults[f.key];
  if (d !== undefined && d !== null) return d;
  return f.kind === 'list' ? [] : f.kind === 'number' ? 0 : '';
}
