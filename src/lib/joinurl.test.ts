import { describe, expect, it } from 'vitest';
import { joinUrlFor, withSlash } from './joinurl';

describe('Beitritts-Adresse', () => {
  it('enthält den Pfad der Seite (GitHub Pages: /liveslides/) und den Code', () => {
    expect(joinUrlFor('https://andi-i2d.github.io', '/liveslides/', 'ABCDE')).toBe('https://andi-i2d.github.io/liveslides/#/join/ABCDE');
  });
  it('ergänzt einen fehlenden Schrägstrich und kommt mit der Wurzel (lokal) klar', () => {
    expect(withSlash('/liveslides')).toBe('/liveslides/');
    expect(joinUrlFor('http://localhost:5173', '/', 'XYZ12')).toBe('http://localhost:5173/#/join/XYZ12');
  });
  it('die Adresse zum Abtippen (ohne Protokoll und Code) nennt den Pfad, nicht nur den Host', () => {
    const shown = joinUrlFor('https://andi-i2d.github.io', '/liveslides', 'ABCDE').replace(/^https?:\/\//, '').replace(/#.*$/, '');
    expect(shown).toBe('andi-i2d.github.io/liveslides/');
  });
});
