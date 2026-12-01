# Edge Function `cluster` (KI-Vorschlag für die Sortierwand)

Die Folie **Sortierwand (KI-Vorschlag)** sammelt die Texte der Ideenwände davor als Karten. Der Knopf „🤖 KI-Vorschlag“ ruft diese Funktion auf, die die Ideen den Themen zuordnet (`assignments`) und sinngleiche Ideen erkennt (`same`: Nummer der ersten gleichbedeutenden Idee), damit LiveSlides sie zu einer Karte mit Zähler zusammenfassen kann. Danach zieht die Gruppe am Beamer nach. Ohne diese Funktion funktioniert die Sortierwand weiter, nur ohne Vorschlag (alles von Hand).

## Was an die KI geht

- **Gesendet werden** nur die Ideentexte (je höchstens 200 Zeichen, höchstens 600 pro Anfrage) und die Themennamen.
- **Nie gesendet werden** Namen, Geräte-IDs oder Zeitstempel der Teilnehmenden.
- Der Browser fragt vor dem ersten Senden einer Sortierwand nach (Hinweis mit der Anzahl der Texte).
- Anbieter ist Anthropic (Claude API). Datenschutz (Information der Teilnehmenden, Auftragsverarbeitung, Aufbewahrung) liegt bei euch. Bitte vor dem Einsatz mit Schulleitung/Datenschutz klären, zum Beispiel ob die Ideentexte im Sinne der Datensparsamkeit ausreichend anonym sind.

## Schutz

- Nur angemeldete Konten der erlaubten Domain dürfen die Funktion nutzen: LiveSlides schickt das Google-Zugriffstoken im Header `x-google-token`, die Funktion prüft es bei Google (`tokeninfo`), verlangt eine bestätigte E-Mail-Adresse der Domain `ALLOWED_DOMAIN` und, wenn gesetzt, die Client-ID `GOOGLE_CLIENT_ID`.
- Höchstens 20 Anfragen je Konto in 10 Minuten.
- Der Schlüssel der KI steht nur als Secret hier, nie im Browser oder im Repository.
- Die Antwort der KI wird zu Zahlen validiert (Themennummern); freier Text der KI erreicht die Folie nie. Die Ideentexte sind im Prompt als Daten markiert (Schutz vor Anweisungen in Ideen).

## Einrichtung (ohne Kommandozeile, im Supabase-Dashboard)

1. Dashboard des Supabase-Projekts öffnen → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name: `cluster`. Den gesamten Inhalt von `index.ts` aus diesem Ordner einfügen. **Deploy**.
3. **Edge Functions → Secrets** (oder *Project Settings → Edge Functions*) → Secrets anlegen:

   | Name | Wert |
   |---|---|
   | `ANTHROPIC_API_KEY` | API-Schlüssel von console.anthropic.com (nur dort eintragen, nie in Chat oder Repository) |
   | `ALLOWED_DOMAIN` | `i2d.info` |
   | `GOOGLE_CLIENT_ID` | dieselbe Client-ID wie `VITE_GOOGLE_CLIENT_ID` (empfohlen) |
   | `CLUSTER_MODEL` | optional, Standard `claude-sonnet-5-5` (schneller und günstiger: `claude-haiku-5-5`) |
   | `ALLOWED_ORIGINS` | optional, Standard `https://andi-i2d.github.io,http://localhost:5173` |

4. In der Funktion die Option **Verify JWT** angeschaltet lassen (Standard). LiveSlides schickt den öffentlichen anon-Key mit.

## Einrichtung (mit Kommandozeile)

```
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase secrets set ALLOWED_DOMAIN=i2d.info GOOGLE_CLIENT_ID=<Client-ID>
npx supabase secrets set ANTHROPIC_API_KEY=<Schlüssel>      # Schlüssel nicht in den Verlauf schreiben
npx supabase functions deploy cluster
```

## Prüfen

In der Sortierwand auf „🤖 KI-Vorschlag“ klicken. Fehlermeldungen:

- „Die KI-Funktion ist noch nicht eingerichtet“: Funktion `cluster` nicht deployt (404).
- „Server nicht eingerichtet“: `ALLOWED_DOMAIN` oder `ANTHROPIC_API_KEY` fehlt.
- „Konto nicht erlaubt“: Anmeldung mit einem Konto außerhalb der Domain oder anderer Client-ID.
- „Anmeldung nötig“: im Browser neu anmelden.

## Kosten

Eine Anfrage mit 300 kurzen Ideen und 8 Themen sind grob 15.000 Eingabe- und 2.000 Ausgabe-Tokens, also wenige Cent. Ein Ausgabenlimit lässt sich in der Anthropic-Console setzen.
