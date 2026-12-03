import { expect, test } from '@playwright/test';

const at = '2026-12-02T13:57:00.565Z';
const results = {
  version: 1,
  deck: { id: 'd1', title: 'Rückschau-Test' },
  code: 'ABCDE',
  startedAt: at,
  savedAt: at,
  participants: 1,
  slides: [
    { nr: 1, id: 't', type: 'title', data: { title: 'Start', subtitle: '' }, responses: [] },
    { nr: 2, id: 'a', type: 'open', data: { question: 'Was läuft gut?' }, responses: [{ pid: 'p1', name: 'Mia', at, answer: 'Ruhige Atmosphäre' }] },
  ],
};

test('Rückschau: Datei laden, blättern, PDF-Bericht ohne Namen', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('liveslides.lang', 'de');
    (window as any).__printed = 0;
    window.print = () => { (window as any).__printed++; };
  });
  await page.goto('/#/review');
  await page.locator('input[type=file]').setInputFiles({ name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(results)) });
  await expect(page.locator('.stage')).toContainText('Start');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.stage .card')).toHaveText('Ruhige Atmosphäre');
  await page.getByRole('button', { name: /Ergebnisse als PDF/ }).click();
  await page.getByRole('button', { name: 'PDF erstellen' }).click();
  expect(await page.evaluate(() => (window as any).__printed)).toBe(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.report')).toBeVisible();
  await expect(page.locator('.report')).toContainText('Ruhige Atmosphäre');
  await expect(page.locator('.report')).not.toContainText('Mia');
  await expect(page.locator('#app')).toBeHidden();
});
