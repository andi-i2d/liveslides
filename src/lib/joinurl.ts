/**
 * Beitritts-Adresse der Teilnehmenden. Der Pfad kommt aus der Build-Einstellung (`BASE_URL`, auf GitHub Pages
 * `/liveslides/`), nicht aus dem Pfad der gerade offenen Seite: So stimmt der QR-Code auch dann, wenn der
 * Präsentator über `/liveslides` ohne Schrägstrich oder `/liveslides/index.html` geöffnet wurde.
 */
export const withSlash = (base: string) => (base.endsWith('/') ? base : base + '/');

/** Vollständige Adresse mit Code, z. B. https://andi-i2d.github.io/liveslides/#/join/ABCDE */
export const joinUrlFor = (origin: string, base: string, code: string) => `${origin}${withSlash(base)}#/join/${code}`;
