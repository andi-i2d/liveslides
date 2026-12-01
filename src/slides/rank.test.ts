import { describe, expect, it } from 'vitest';
import { rankOrder } from './interactive';

describe('rankOrder', () => {
  it('sortiert absteigend nach Wert', () => {
    expect(rankOrder([1, 5, 3])).toEqual([1, 2, 0]);
  });
  it('behält bei Gleichstand die ursprüngliche Reihenfolge', () => {
    expect(rankOrder([2, 2, 2])).toEqual([0, 1, 2]);
    expect(rankOrder([0, 3, 3, 1])).toEqual([1, 2, 3, 0]);
  });
  it('lässt die Reihenfolge unverändert, solange noch nichts gezählt ist', () => {
    expect(rankOrder([0, 0, 0, 0])).toEqual([0, 1, 2, 3]);
  });
  it('verändert die übergebene Liste nicht', () => {
    const c = [1, 4, 2];
    rankOrder(c);
    expect(c).toEqual([1, 4, 2]);
  });
});
