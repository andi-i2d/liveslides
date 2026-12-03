import { useEffect, useState } from 'preact/hooks';

export type Lang = 'de' | 'en';

const dict = {
  de: {
    'home.noBackend': 'Kein Supabase konfiguriert – Live-Teilnahme nur im selben Browser (Testmodus). Siehe README.',
    'home.join': 'Mitmachen',
    'home.code': 'Code, z. B. K4M9P',
    'home.joinBtn': 'Beitreten',
    'home.decks': 'Meine Präsentationen',
    'home.slides': 'Folien',
    'home.edit': 'Bearbeiten',
    'home.present': 'Präsentieren',
    'home.confirmDelete': 'Löschen?',
    'home.new': '+ Neue Präsentation',
    'home.import': 'Importieren (JSON)',
    'home.badFile': 'Datei konnte nicht gelesen werden.',
    'review.title': 'Rückschau',
    'review.link': 'Ergebnisse ansehen',
    'review.fromDrive': 'Aus Google Drive',
    'review.fromFile': 'Aus einer Datei',
    'review.pickFile': 'Ergebnisdatei wählen (JSON)',
    'review.open': 'Ansehen',
    'review.empty': 'Keine Ergebnisse in Drive gefunden.',
    'review.badFile': 'Das ist keine lesbare Ergebnisdatei.',
    'review.slide': 'Folie wählen',
    'pdf.title': 'Ergebnisse als PDF',
    'pdf.names': 'Namen mit ausgeben',
    'pdf.hint': 'Im Druckfenster als Ziel „Als PDF speichern“ wählen.',
    'pdf.print': 'PDF erstellen',
    'pdf.close': 'Schließen',
    'pdf.empty': 'Noch keine Ergebnisse vorhanden.',
    'pdf.participants': 'Teilnehmende',
    'editor.back': '← Start',
    'editor.add': '+ Folie hinzufügen …',
    'editor.deckTitle': 'Titel der Präsentation',
    'phone.title': 'Teilnehmeransicht',
    'phone.note': 'Vorschau: Eingaben werden nicht gesendet.',
    'phone.reset': 'Zurücksetzen',
    'editor.phone': '📱 Teilnehmeransicht',
    'present.dropWarn': '⚠ Foto-Drop: nicht angemeldet, Fotos werden nicht in Drive gespeichert',
    'editor.mode.present': 'Präsentierend',
    'editor.mode.presentHint': 'Zeigt Inhalte auf dem Beamer, ohne Eingaben vom Publikum.',
    'editor.mode.interactive': 'Interaktiv',
    'editor.mode.interactiveHint': 'Das Publikum macht per Handy mit: abstimmen, antworten, spielen, Fotos senden.',
    'editor.present': '▶ Präsentieren',
    'editor.export': 'Exportieren (JSON)',
    'join.youAre': 'Du bist',
    'image.url': 'Bild-URL',
    'image.fromComputer': 'Vom Rechner …',
    'image.fromDrive': 'Aus Drive …',
    'image.fromPhotos': 'Aus Google Fotos …',
    'image.photosWaiting': 'Wähle dein Foto im Fenster von Google Fotos. Hier geht es automatisch weiter.',
    'image.photosOpen': 'Google Fotos öffnen',
    'image.cancel': 'Abbrechen',
    'image.photosBlocked': 'Das Fenster wurde vom Browser blockiert.',
    'image.embedded': 'Bild eingebettet',
    'image.remove': 'Entfernen',
    'image.processing': 'Bild wird verkleinert …',
    'image.driveSearch': 'In Drive nach Bildern suchen',
    'image.search': 'Suchen',
    'image.close': 'Schließen',
    'image.choose': 'Wählen',
    'image.driveEmpty': 'Keine Bilder gefunden.',
    'editor.storageFull': 'Der Browser-Speicher ist voll: Die letzte Änderung wurde nicht gesichert. Bitte kleinere Bilder verwenden, Präsentationen löschen oder exportieren.',
    'join.nameHint': 'Das ist dein Namensvorschlag – du kannst ihn ändern.',
    'join.reroll': 'Anderer Vorschlag',
    'join.connecting': 'Verbinde …',
    'editor.notFound': 'Nicht gefunden.',
    'present.reveal': '👁 Auflösen',
    'present.hide': '🙈 Verbergen',
    'present.step': '⏭ Schritt',
    'present.code': 'Code',
    'join.title': 'Beitreten:',
    'join.name': 'Dein Name',
    'join.go': 'Los!',
    'join.wait': 'Warte auf den Präsentator …',
    'join.look': 'Schau auf den großen Bildschirm 👀',
    'err.title': 'Etwas ist schiefgelaufen.',
    'err.reload': 'Neu laden',
    'auth.title': 'Anmelden',
    'auth.sub': 'Melde dich mit deinem Google-Konto an. Präsentationen und Ergebnisse werden dann automatisch in Google Drive gespeichert.',
    'auth.signin': 'Mit Google anmelden',
    'auth.domain': 'Nur Konten von @',
    'auth.wrongDomain': 'Dieses Konto ist hier nicht zugelassen. Bitte mit einem Konto der Organisation anmelden.',
    'auth.error': 'Anmeldung fehlgeschlagen:',
    'auth.signout': 'Abmelden',
    'auth.joinHint': 'Du willst nur teilnehmen? Dafür brauchst du keine Anmeldung:',
    'cloud.saving': '☁ Speichert …',
    'cloud.saved': '☁ In Drive gespeichert',
    'cloud.error': '⚠ Drive-Fehler',
    'cloud.saveNow': 'Jetzt in Drive speichern',
    'cloud.load': 'Aus Google Drive laden',
    'cloud.loading': 'Lade …',
    'cloud.empty': 'Keine Präsentationen in Drive gefunden.',
    'cloud.import': 'Importieren',
    'qr.show': 'QR-Code',
    'qr.close': 'Zum Schließen klicken oder Taste Q',
    'a11y.prev': 'Vorherige Folie',
    'a11y.next': 'Nächste Folie',
    'a11y.close': 'Präsentation beenden',
    'a11y.fullscreen': 'Vollbild',
    'a11y.delete': 'Löschen',
    'a11y.lang': 'Sprache',
  },
  en: {
    'home.noBackend': 'No Supabase configured – live participation only works in the same browser (test mode). See README.',
    'home.join': 'Join',
    'home.code': 'Code, e.g. K4M9P',
    'home.joinBtn': 'Join',
    'home.decks': 'My presentations',
    'home.slides': 'slides',
    'home.edit': 'Edit',
    'home.present': 'Present',
    'home.confirmDelete': 'Delete?',
    'home.new': '+ New presentation',
    'home.import': 'Import (JSON)',
    'home.badFile': 'The file could not be read.',
    'review.title': 'Review',
    'review.link': 'View results',
    'review.fromDrive': 'From Google Drive',
    'review.fromFile': 'From a file',
    'review.pickFile': 'Choose results file (JSON)',
    'review.open': 'View',
    'review.empty': 'No results found in Drive.',
    'review.badFile': 'This is not a readable results file.',
    'review.slide': 'Choose slide',
    'pdf.title': 'Results as PDF',
    'pdf.names': 'Include names',
    'pdf.hint': 'In the print window choose “Save as PDF”.',
    'pdf.print': 'Create PDF',
    'pdf.close': 'Close',
    'pdf.empty': 'No results yet.',
    'pdf.participants': 'participants',
    'editor.back': '← Home',
    'editor.add': '+ Add slide …',
    'editor.deckTitle': 'Presentation title',
    'phone.title': 'Participant view',
    'phone.note': 'Preview: input is not sent.',
    'phone.reset': 'Reset',
    'editor.phone': '📱 Participant view',
    'present.dropWarn': '⚠ Photo drop: not signed in, photos are not saved to Drive',
    'editor.mode.present': 'Presenting',
    'editor.mode.presentHint': 'Shows content on the big screen, no input from the audience.',
    'editor.mode.interactive': 'Interactive',
    'editor.mode.interactiveHint': 'The audience joins on their phones: vote, answer, play, send photos.',
    'editor.present': '▶ Present',
    'editor.export': 'Export (JSON)',
    'join.youAre': 'You are',
    'image.url': 'Image URL',
    'image.fromComputer': 'From computer …',
    'image.fromDrive': 'From Drive …',
    'image.fromPhotos': 'From Google Photos …',
    'image.photosWaiting': 'Choose your photo in the Google Photos window. This page continues automatically.',
    'image.photosOpen': 'Open Google Photos',
    'image.cancel': 'Cancel',
    'image.photosBlocked': 'The browser blocked the window.',
    'image.embedded': 'Image embedded',
    'image.remove': 'Remove',
    'image.processing': 'Resizing image …',
    'image.driveSearch': 'Search Drive for images',
    'image.search': 'Search',
    'image.close': 'Close',
    'image.choose': 'Choose',
    'image.driveEmpty': 'No images found.',
    'editor.storageFull': 'Browser storage is full: the last change was not saved. Please use smaller images, delete presentations or export them.',
    'join.nameHint': 'This is your suggested name – feel free to change it.',
    'join.reroll': 'Another suggestion',
    'join.connecting': 'Connecting …',
    'editor.notFound': 'Not found.',
    'present.reveal': '👁 Reveal',
    'present.hide': '🙈 Hide',
    'present.step': '⏭ Step',
    'present.code': 'Code',
    'join.title': 'Join:',
    'join.name': 'Your name',
    'join.go': 'Go!',
    'join.wait': 'Waiting for the presenter …',
    'join.look': 'Look at the big screen 👀',
    'err.title': 'Something went wrong.',
    'err.reload': 'Reload',
    'auth.title': 'Sign in',
    'auth.sub': 'Sign in with your Google account. Presentations and results are then saved to Google Drive automatically.',
    'auth.signin': 'Sign in with Google',
    'auth.domain': 'Only accounts from @',
    'auth.wrongDomain': 'This account is not allowed here. Please sign in with an organisation account.',
    'auth.error': 'Sign-in failed:',
    'auth.signout': 'Sign out',
    'auth.joinHint': 'Just want to take part? No sign-in needed:',
    'cloud.saving': '☁ Saving …',
    'cloud.saved': '☁ Saved to Drive',
    'cloud.error': '⚠ Drive error',
    'cloud.saveNow': 'Save to Drive now',
    'cloud.load': 'Load from Google Drive',
    'cloud.loading': 'Loading …',
    'cloud.empty': 'No presentations found in Drive.',
    'cloud.import': 'Import',
    'qr.show': 'QR code',
    'qr.close': 'Click or press Q to close',
    'a11y.prev': 'Previous slide',
    'a11y.next': 'Next slide',
    'a11y.close': 'End presentation',
    'a11y.fullscreen': 'Fullscreen',
    'a11y.delete': 'Delete',
    'a11y.lang': 'Language',
  },
} as const;

export type Key = keyof (typeof dict)['de'];

const read = (): Lang => {
  if (typeof window !== 'undefined') {
    try {
      const s = localStorage.getItem('liveslides.lang');
      if (s === 'de' || s === 'en') return s;
    } catch { /* Speicher gesperrt */ }
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('de') ? 'de' : 'en';
};

let lang: Lang = read();
const subs = new Set<() => void>();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
  if (typeof window !== 'undefined') {
    try { localStorage.setItem('liveslides.lang', l); } catch { /* ignorieren */ }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = l;
  subs.forEach((f) => f());
}
export const t = (k: Key): string => dict[lang][k] ?? dict.de[k];

/** Hook: Komponente wird bei Sprachwechsel neu gerendert. */
export function useLang() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((x) => x + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return lang;
}

/** Fehlende Übersetzungen finden (für Tests). */
export const missingKeys = () => (Object.keys(dict.de) as Key[]).filter((k) => !(k in dict.en));
