# Geldhelfer

Privater Finanzplaner für bis zu drei Personen – als installierbare Web-App (PWA) für iPhone und Mac.
Geldhelfer importiert Kontoauszüge (CSV), erkennt Fixkosten, berechnet Lebenshaltungskosten und freie Sparrate,
plant Budget, Sparziele und Notgroschen, zeigt Vermögen und Depot und enthält Rechner für Sparplan, Entnahme und Vorabpauschale.

> **Screenshots:** _Platzhalter – hier eigene Screenshots einfügen (keine echten Daten!)._

## Inhalt

1. [Was ist Geldhelfer?](#1-was-ist-geldhelfer)
2. [Firebase-Konfiguration](#2-firebase-konfiguration)
3. [Lokale Entwicklung](#3-lokale-entwicklung)
4. [GitHub einrichten](#4-github-einrichten)
5. [App auf iPhone und Mac installieren](#5-app-auf-iphone-und-mac-installieren)
6. [Erste Schritte in der App](#6-erste-schritte-in-der-app)
7. [Sicherheit](#7-sicherheit)
8. [Pflege](#8-pflege)
9. [Haftungsausschluss](#9-haftungsausschluss)

---

## 1. Was ist Geldhelfer?

- **Zero-Knowledge:** Alle Finanzdaten werden im Browser mit AES-GCM-256 verschlüsselt, bevor sie gespeichert werden.
  Der Schlüssel entsteht aus deiner **Tresor-Passphrase**, die nie dein Gerät verlässt. Firebase sieht nur Chiffretext.
- **Die Bankdatei bleibt lokal:** Die CSV-Datei wird nur im Arbeitsspeicher gelesen und nie hochgeladen oder gespeichert.
  Von jeder Buchung werden nur Datum, Betrag, Konto, Kategorie, ein kurzes Label und eine optionale Notiz übernommen –
  **kein** Gegenkonto, keine IBAN/BIC, kein Verwendungszweck, keine Mandatsreferenz.
- **Kein Server-Code:** Statische Seite auf GitHub Pages + Firebase Authentication + Firestore (kostenloser Spark-Plan).
  Keine Analytics, keine Tracker, keine externen Schriften.
- **Keine Anlageberatung:** Die App rechnet mit deinen eigenen Annahmen und empfiehlt keine Produkte oder Anbieter.

## 2. Firebase-Konfiguration

Die Datei `src/config/firebase.ts` enthält die Web-Konfiguration und die Liste erlaubter Nutzer:

```ts
// src/config/firebase.ts
export const firebaseConfig = {
  apiKey: "DEIN_API_KEY",
  authDomain: "DEIN_PROJEKT.firebaseapp.com",
  projectId: "DEIN_PROJEKT",
  storageBucket: "DEIN_PROJEKT.firebasestorage.app",
  messagingSenderId: "DEINE_SENDER_ID",
  appId: "DEINE_APP_ID"
};
export const ALLOWED_UIDS = ["UID_BESITZER", "UID_FREUND_1", "UID_FREUND_2"];
```

**Diese Web-Konfiguration darf öffentlich im Repository stehen.** Sie identifiziert nur das Projekt und ist kein Passwort.
Geschützt werden die Daten durch die Security Rules (nur die eingetragenen UIDs dürfen ihre eigenen Dokumente lesen und schreiben)
und zusätzlich durch die Ende-zu-Ende-Verschlüsselung.

### Schritt für Schritt

1. **Projekt anlegen:** [console.firebase.google.com](https://console.firebase.google.com) → „Projekt hinzufügen“.
   Google Analytics **deaktivieren**. Das Projekt bleibt im **Spark-Plan** (kostenlos, kein Zahlungsmittel nötig).
2. **Web-App registrieren:** Projektübersicht → Symbol `</>` („Web“) → Namen vergeben (z. B. „Geldhelfer“),
   **kein** Firebase Hosting auswählen. Die angezeigten Werte (`apiKey`, `authDomain`, …) in `src/config/firebase.ts` übernehmen.
3. **Authentication aktivieren:** Build → Authentication → „Los geht’s“ → Anbietertab „E-Mail/Passwort“ → **aktivieren** → Speichern.
4. **Nutzer anlegen:** Authentication → Nutzer → „Nutzer hinzufügen“. Pro Person (max. 3) E-Mail und Passwort eintragen.
   Empfehlung: **Alias-Adressen** verwenden (z. B. `name+geld@…`), damit die Login-Adresse nicht deine Haupt-Mailadresse ist.
   Die App hat absichtlich keine Registrierung – Konten legst nur du in der Konsole an.
5. **UIDs kopieren:** In der Nutzerliste steht die „Nutzer-UID“. Alle UIDs in `ALLOWED_UIDS` (`src/config/firebase.ts`)
   **und** in `firestore.rules` eintragen (Platzhalter `UID_BESITZER`, `UID_FREUND_1`, `UID_FREUND_2` ersetzen, nicht benötigte entfernen).
6. **Registrierung sperren (falls angeboten):** Authentication → Einstellungen → Nutzeraktionen → „Registrierung aktivieren“ abschalten.
   Die Security Rules schützen ohnehin, aber so entstehen keine fremden Konten.
7. **Firestore anlegen:** Build → Firestore Database → „Datenbank erstellen“ → **Produktionsmodus** →
   Region `eur3 (Europa)` oder `europe-west3 (Frankfurt)`. Die Region lässt sich später nicht ändern.
8. **Security Rules einfügen:** Firestore → Regeln → den folgenden Text vollständig einfügen (mit deinen UIDs) → „Veröffentlichen“.
   Derselbe Text steht in `firestore.rules`.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function allowed(uid) {
      return request.auth != null
        && request.auth.uid == uid
        && uid in ['UID_BESITZER', 'UID_FREUND_1', 'UID_FREUND_2'];
    }
    match /users/{uid}/{document=**} {
      allow read, write: if allowed(uid);
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

9. **Autorisierte Domains:** Authentication → Einstellungen → Autorisierte Domains → `<dein-github-name>.github.io` hinzufügen.
   (`localhost` ist bereits eingetragen.)

Danach `src/config/firebase.ts` und `firestore.rules` committen. Solange Platzhalter drinstehen, zeigt die App einen Hinweis statt des Logins.

## 3. Lokale Entwicklung

Voraussetzung: **Node 22** oder neuer.

```bash
npm install
npm run icons    # erzeugt PWA-Icons aus public/icon.svg (bereits erzeugt im Repo)
npm run dev      # Entwicklungsserver, http://localhost:5173/geldhelfer/
npm test         # Vitest: Rechen- und Logiktests
npm run test:e2e # Playwright: Layout-, Darstellungs- und Barrierefreiheitstests im Browser
npm run test:all # beides
npm run check    # svelte-check + TypeScript (App, Skripte, E2E-Tests)
npm run build    # Produktions-Build nach dist/
npm run preview  # Build lokal ansehen (inkl. Service Worker)
npm run market   # Marktdaten lokal abrufen (siehe 8.)
```

**Demo-Modus ohne Firebase:** `npm run dev` und dann `http://localhost:5173/geldhelfer/?demo` öffnen. Der Tresor liegt dann nur
im Arbeitsspeicher und ist nach dem Neuladen weg. Der Demo-Modus existiert nur im Entwicklungsserver, nicht im Build.
Mit `?demo&seed` startet er direkt mit erfundenen Beispieldaten (`src/lib/demo/demoData.ts`, bewusst mit langen Namen und
Grenzfällen), mit `?demo&seed=empty` mit einem leeren, entsperrten Tresor.

### Tests

**Rechentests (`tests/`, Vitest):**

- `calc-reference.test.ts`: Referenzfälle, von Hand nachgerechnet (Rechenweg steht im Kommentar). Dazu gehören Lebenshaltung,
  Sparquote, Monatsende- und Jahresprognose, Vorabpauschale mit und ohne Kirchensteuer, Entnahme- und Sparpläne,
  Rebalancing und Nettovermögen.
- `invariants.test.ts`: Zufallstests mit festem Startwert, also reproduzierbar. Sie prüfen Eigenschaften, die immer gelten
  müssen, z. B. dass die Summe der Zeilen die Gesamtsumme ergibt, Rebalancing genau die Sparrate verteilt und Parsen und
  Formatieren verlustfrei sind.
- `precision.test.ts`: Cent-Genauigkeit, Rundung, Zahlen- und Datumsformate, Schaltjahre und Sommerzeit.

**Layouttests (`e2e/`, Playwright):** Sie laufen gegen den Demo-Modus auf fünf Geräten: 320 px (iPhone SE), 390 px
(iPhone), 768 px (Tablet), 1280 px (Laptop) und 1920 px im Dunkelmodus.

- `layout.spec.ts` prüft jede Ansicht, auch mit leerem Tresor, sowie Einrichten und Entsperren. Untersucht werden aus dem Bild
  ragende Elemente, abgeschnittener Text, Überlappungen, zu kleine Tippflächen und Schrift, Diagrammbreiten, Barrierefreiheit
  (axe, WCAG 2.2 AA) und JavaScript-Fehler.
- `responsive.spec.ts` verändert die Fensterbreite stufenlos von 320 bis 1920 px und prüft Navigation, Spaltenzahl,
  Diagramme, Dialoge (auf dem Handy als Bottom Sheet), Dunkelmodus, Tastaturbedienung und die Rechner-Ergebnisse in der
  Oberfläche.
- Playwright nutzt nur sein eigenes Chromium (einmalig `npx playwright install chromium`), nie das installierte
  Google Chrome, und lokal höchstens 2 Browser gleichzeitig. Screenshots aller Ansichten landen in `e2e/.shots/<gerät>/`, der
  Bericht in `e2e/.report/` (`npx playwright show-report e2e/.report`).

**Niemals echte Kontoauszüge ins Projekt legen.** `.gitignore` schließt `*.csv` (außer den erfundenen Test-Dateien in `tests/fixtures/`),
`*.geldhelfer-backup` und `.env*` aus.

## 4. GitHub einrichten

1. Repository anlegen (öffentlich – der Code enthält keine Geheimnisse), z. B. mit dem Namen `geldhelfer`.
2. **Settings → Pages → Build and deployment → Source: „GitHub Actions“** auswählen.
3. **Secrets (optional, für Kurse):** Settings → Secrets and variables → Actions → „New repository secret“:
   - `ALPHA_VANTAGE_KEY` – kostenloser Key von [alphavantage.co](https://www.alphavantage.co/support/#api-key)
   - `WATCHLIST` – kommagetrennte Symbole, z. B. `SYM1,SYM2.DE`; optional mit Währung `SYM3.L:GBP`.
     **Die Watchlist gehört nur in dieses Secret, nie ins Repository.** Ohne Key werden nur Wechselkurse aktualisiert.
4. **`BASE_PATH` prüfen:** Standard ist `/geldhelfer/`. Der Workflow setzt `BASE_PATH` automatisch auf `/<Repo-Name>/`.
   Heißt dein Repository `<user>.github.io`, muss die Basis `/` sein – dann im Workflow `BASE_PATH: /` eintragen.
5. **Erster Push** auf `main`:
   ```bash
   git remote add origin https://github.com/<user>/geldhelfer.git
   git push -u origin main
   ```
   Der Workflow `.github/workflows/deploy.yml` baut, testet und veröffentlicht die App unter `https://<user>.github.io/geldhelfer/`.
   Werktags um 18:30 UTC aktualisiert er zusätzlich `public/data/market.json` und deployt neu.

## 5. App auf iPhone und Mac installieren

- **iPhone (Safari):** Seite öffnen → Teilen-Symbol → „Zum Home-Bildschirm“ → „Hinzufügen“.
- **Mac (Safari 17+):** Seite öffnen → Menü „Ablage“ → „Zum Dock hinzufügen“.
- **Mac (Chrome/Edge):** Installieren-Symbol rechts in der Adressleiste anklicken.

Eine neue Version wird beim nächsten Öffnen erkannt; es erscheint ein Hinweis „Neue Version verfügbar – Neu laden“.
Die Anleitung steht auch in der App unter Einstellungen → Als App installieren.

## 6. Erste Schritte in der App

1. **Anmelden** mit der in der Firebase-Konsole angelegten E-Mail und dem Passwort.
2. **Tresor einrichten:** eine eigene Tresor-Passphrase wählen (mindestens 12 Zeichen, getrennt vom Login-Passwort).
3. **Wiederherstellungsschlüssel sichern:** Er wird **einmal** angezeigt. Ausdrucken oder abschreiben und sicher aufbewahren.
4. **Konto anlegen:** Vermögen → Konten (z. B. Girokonto, Tagesgeld) mit aktuellem Saldo.
5. **CSV importieren:** Import → Kontoauszug als CSV aus dem Online-Banking wählen → Spalten prüfen → Vorschau → Importieren.
   Das Spalten-Mapping wird als Profil gemerkt; beim nächsten Mal geht es mit einem Klick.
6. **Fixkosten prüfen:** Die App schlägt wiederkehrende Zahlungen vor. Übernehmen, anpassen oder verwerfen.
7. Danach zeigt die Übersicht Lebenshaltungskosten, freie Sparrate, Notgroschen und den nächsten sinnvollen Schritt.

## 7. Sicherheit

**Was der Server (Firebase) sieht:**
- deine Login-E-Mail und UID,
- `users/{uid}/meta/vault`: Salt, IV und die zweimal eingewickelten Schlüssel (ohne Passphrase nutzlos),
- `users/{uid}/docs/{id}`: zufällig aussehende IDs mit `iv`, `ct` (Chiffretext) und `updatedAt`,
- Anzahl und ungefähre Größe der Dokumente sowie Zeitpunkte von Änderungen.

**Was der Server nicht sieht:** Beträge, Kategorien, Konten, Buchungen, Ziele, Depot, Einstellungen – nicht einmal, welche Monate es gibt.

**Schlüssel:** Ein zufälliges Master-Secret wird mit PBKDF2-SHA-256 (600.000 Iterationen) aus der Passphrase **und** separat aus dem
Wiederherstellungsschlüssel eingewickelt. Entschlüsselte Schlüssel liegen nur im Arbeitsspeicher; die App sperrt sich nach Inaktivität
(Standard 10 Minuten, einstellbar) und beim Klick auf „Sperren“.

> **Passphrase vergessen und Wiederherstellungsschlüssel verloren = Daten unwiederbringlich verloren.**
> Niemand – auch nicht der Betreiber – kann sie entschlüsseln.

**Backups:** Einstellungen → Daten & Backup → „Backup exportieren“ erzeugt eine verschlüsselte Datei `*.geldhelfer-backup`.
Regelmäßig (z. B. monatlich) exportieren und getrennt aufbewahren. Ein Backup lässt sich nur mit der Passphrase von damals öffnen.

Weitere Härtung: strikte Content-Security-Policy, kein `{@html}` mit Nutzerdaten, `referrer: no-referrer`, keine Konsolen-Logs mit Finanzdaten.

## 8. Pflege

- **`public/data/config.json` jährlich prüfen:** Im **Januar** veröffentlicht das Bundesfinanzministerium den **Basiszins** für die
  Vorabpauschale – neuen Wert unter `tax.basiszins` mit der Jahreszahl ergänzen. Außerdem Sparerpauschbetrag, Teilfreistellung und
  die Standard-Szenarien bei Bedarf anpassen und `updated` setzen. Die App zeigt das Datum überall an, wo die Werte genutzt werden.
- **Kurse / Watchlist:** Mit der Alpha-Vantage-Funktion `SYMBOL_SEARCH` vorher prüfen, unter welchem Symbol deine ETFs geführt werden
  (`https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=…&apikey=…`). **Die Abdeckung europäischer ETFs ist nicht garantiert.**
  Fehlt ein Kurs, in der App einen manuellen Kurs pflegen – der jüngere von Markt- und manuellem Kurs gewinnt.
- **Kostenloses Kontingent:** Alpha Vantage erlaubt im Free Tier nur wenige Anfragen pro Minute und Tag. Das Skript fragt höchstens
  20 Symbole mit 13 Sekunden Abstand ab, erkennt das Limit und behält bei Fehlern die alten Werte. Firestore (Spark): 50.000 Lese- und
  20.000 Schreibvorgänge pro Tag – für drei Personen mehr als genug.
- **Datenquellen tauschen:** Alles steckt in `scripts/fetch-market-data.mjs`. Wechselkurse kommen von der Frankfurter API
  (EZB-Referenzkurse), Fallback ist die EZB-XML-Datei. Das Ausgabeformat von `market.json` muss gleich bleiben.
- **Abhängigkeiten aktualisieren:** `npm outdated`, dann `npm update`; danach `npm run check && npm run test:all && npm run build`.

## 9. Haftungsausschluss

Geldhelfer ist ein privates Werkzeug ohne Gewähr. Es bietet **keine Anlage-, Steuer- oder Rechtsberatung** und empfiehlt keine
Produkte, ISINs oder Anbieter. Alle Simulationen beruhen auf Annahmen; tatsächliche Renditen, Kosten und Steuern können erheblich
abweichen. Steuerberechnungen sind vereinfachte Schätzungen – maßgeblich ist die Abrechnung deiner Bank bzw. dein Steuerbescheid.
