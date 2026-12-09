

# Auftrag: „Geldhelfer“ – privater, Ende-zu-Ende-verschlüsselter Finanzplaner als PWA

Du baust in diesem (leeren) Projektordner die komplette Web-App **Geldhelfer**. Lies diesen Auftrag vollständig, bevor du beginnst. Arbeite die Phasen in der angegebenen Reihenfolge ab und prüfe nach jeder Phase mit `npm run check`, `npm test` und `npm run build`, dass alles fehlerfrei ist. Stelle nur dann Rückfragen, wenn du wirklich blockiert bist; triff sonst sinnvolle Entscheidungen und dokumentiere sie in `docs/DECISIONS.md`.

---

## 1. Ziel und Rahmen

- Privater Finanzplaner für **max. 3 Personen** (Besitzer + 1–2 Freunde), nicht öffentlich nutzbar.
- Hosting: **GitHub Pages** (öffentliches Repository → Code ist öffentlich, es dürfen **niemals** echte Daten oder Geheimnisse ins Repo).
- Backend: **Firebase im kostenlosen Spark-Plan** – nur **Authentication (E-Mail/Passwort)** und **Cloud Firestore**. **Keine** Cloud Functions, kein Storage, kein Analytics.
- **Zero-Knowledge:** Alle Finanzdaten werden **im Browser** verschlüsselt. Firestore sieht ausschließlich Chiffretext. Die App ist der einzige Ort, an dem Daten lesbar sind.
- Marktdaten (Wechselkurse, Wertpapierkurse) holt eine **GitHub Action** und legt sie als statische Datei `data/market.json` in die ausgelieferte Seite.
- Sprache der gesamten Oberfläche: **Deutsch**. Zahlen-/Datumsformat `de-DE`, Währung EUR.
- Muss auf **MacBook (Safari/Chrome)** und **iPhone (Safari, iOS 16.4+)** sehr gut bedienbar sein und sich als **WebApp (PWA)** installieren lassen („Zum Home-Bildschirm“).
- Die App gibt **keine Anlageberatung** und empfiehlt keine konkreten Produkte (keine ISINs/Anbieter). Sie erklärt Anlageformen allgemein und gibt regelbasierte nächste Schritte. Ein entsprechender Hinweis steht im Wissensbereich, im Assistenten und im Footer der Einstellungen.

## 2. Technik-Stack (verbindlich)

- **Vite** + **Svelte 5** (Runes-API) + **TypeScript** (strict). Kein SvelteKit, sondern eine reine SPA.
- Routing per **Hash-Router** (`#/dashboard` …), damit GitHub Pages keine 404-Fehler bei Deep Links liefert. Einen kleinen eigenen Router schreiben, keine Router-Bibliothek nötig.
- **Firebase JS SDK** (modular, aktuelle v11-/v12-Linie): `firebase/app`, `firebase/auth`, `firebase/firestore`.
  - Auth-Persistenz: `indexedDBLocalPersistence` (wichtig für iOS-Standalone-Modus).
  - Firestore mit `persistentLocalCache` (offline lesbar; es liegt ohnehin nur Chiffretext im Cache).
- **Web Crypto API** (`crypto.subtle`) für alle Kryptografie – keine Krypto-Bibliotheken.
- **Papa Parse** für CSV.
- **Chart.js** (+ `chartjs-chart-sankey` für das Geldfluss-Diagramm). Charts in einer Svelte-Komponente kapseln, Farben aus CSS-Variablen lesen (Light/Dark).
- **vite-plugin-pwa** (Workbox, `generateSW`, `registerType: 'prompt'` mit „Update verfügbar“-Hinweis).
- **@vite-pwa/assets-generator** (devDependency) erzeugt alle Icons aus einer SVG-Vorlage.
- **Vitest** für Unit-Tests.
- Node 22, npm. Installiere jeweils die aktuellen stabilen Versionen per `npm install` (nicht aus dem Gedächtnis pinnen) und prüfe, dass `vite-plugin-pwa` mit der installierten Vite-Version kompatibel ist.
- Möglichst wenige weitere Abhängigkeiten. Keine CDN-Skripte, keine Google Fonts, keine Tracker.

npm-Skripte: `dev`, `build`, `preview`, `check` (svelte-check + tsc), `test` (vitest run), `icons` (Icon-Generierung), `market` (lokaler Testlauf des Marktdaten-Skripts).

## 3. Projektstruktur (Vorschlag, darf sinnvoll abweichen)

```
geldhelfer/
├─ .github/workflows/deploy.yml
├─ scripts/fetch-market-data.mjs
├─ public/
│  ├─ data/market.json          # wird von der Action überschrieben; Startversion mit Beispielstruktur
│  ├─ data/config.json          # Basiszins, Steuer-Parameter, Rendite-Szenarien
│  └─ icon.svg                  # Quelle für Icons
├─ src/
│  ├─ main.ts, App.svelte
│  ├─ config/firebase.ts        # firebaseConfig + ALLOWED_UIDS-Hinweis
│  ├─ lib/crypto/               # kdf.ts, vault.ts, recovery.ts, hmac.ts
│  ├─ lib/store/                # verschlüsselte Firestore-Ablage, Repository-Funktionen
│  ├─ lib/csv/                  # parser.ts, detect.ts, profiles.ts, rules.ts, recurring.ts
│  ├─ lib/calc/                 # livingCosts.ts, forecast.ts, goals.ts, simulate.ts, tax.ts, rebalance.ts, assistant.ts
│  ├─ lib/money.ts              # Cent-Arithmetik, Formatierung
│  ├─ lib/router.ts
│  ├─ routes/                   # eine Svelte-Datei pro Seite
│  ├─ components/               # UI-Bausteine
│  └─ styles/                   # tokens.css, base.css
├─ tests/                       # Vitest
├─ firestore.rules
├─ docs/DECISIONS.md
├─ .gitignore                   # inkl. *.csv, *.geldhelfer-backup, .env*
└─ README.md
```

## 4. Sicherheit und Verschlüsselung (höchste Priorität)

### 4.1 Schlüsselmodell
1. Beim **ersten Einrichten** des Tresors erzeugt die App ein zufälliges **Master-Secret** (32 Byte).
2. Aus dem Master-Secret werden per **HKDF-SHA-256** zwei Schlüssel abgeleitet:
   - `dataKey`: AES-GCM-256 (nicht extrahierbar) zum Ver-/Entschlüsseln aller Dokumente
   - `macKey`: HMAC-SHA-256 (nicht extrahierbar) für Duplikat-Prüfwerte und Dokument-IDs
3. Das Master-Secret wird **zweimal eingewickelt** (AES-GCM) und gespeichert:
   - mit einem **KEK aus der Tresor-Passphrase**: PBKDF2-SHA-256, **600.000 Iterationen**, 16 Byte zufälliges Salt
   - mit einem **KEK aus dem Wiederherstellungsschlüssel**: 20 zufällige Bytes, dem Nutzer einmalig als Base32 in 4er-Gruppen angezeigt (zum Ausdrucken/Abschreiben), gleiches KDF-Verfahren
4. Die Tresor-Passphrase ist **getrennt** vom Login-Passwort (mind. 12 Zeichen, Stärke-Anzeige, Bestätigungsfeld). Der Nutzer muss beim Einrichten bestätigen, dass er den Wiederherstellungsschlüssel notiert hat.
5. **Passphrase ändern** = Master-Secret neu einwickeln, Daten bleiben unverändert. **Wiederherstellen** = mit Wiederherstellungsschlüssel entsperren und neue Passphrase setzen.
6. Entschlüsselte Schlüssel existieren **nur im Arbeitsspeicher**. Nichts davon in localStorage, sessionStorage oder IndexedDB.
7. **Auto-Sperre** nach Inaktivität (Standard 10 Minuten, einstellbar 1–60) und sofort beim Klick auf „Sperren“. Beim Sperren werden alle entschlüsselten Daten und Schlüssel aus dem Speicher verworfen und die Ansicht auf den Sperrbildschirm gesetzt. Wenn die App länger als die Sperrzeit im Hintergrund war (`visibilitychange`), wird ebenfalls gesperrt.

### 4.2 Firestore-Datenmodell
```
users/{uid}/meta/vault   { v:1, kdf:{name:'PBKDF2',hash:'SHA-256',iterations:600000},
                           pass:{salt, iv, wrapped}, recovery:{salt, iv, wrapped}, createdAt }
users/{uid}/docs/{docId} { v:1, iv, ct, updatedAt }   // ct = AES-GCM(JSON), Base64
```
- `docId` = erste 32 Hex-Zeichen von `HMAC(macKey, logischerName)`, damit Firestore auch keine Struktur (z. B. Monatsnamen) sieht.
- Logische Dokumente: `settings`, `categories`, `rules`, `accounts`, `fixedCosts`, `budgets`, `goals`, `holdings`, `balances`, `importProfiles`, `dedupe`, sowie Buchungen **monatsweise** `tx-YYYY-MM` (hält Dokumente klein, Firestore-Limit 1 MiB).
- Eine verschlüsselte `index`-Liste speichert, welche `tx-`Monate existieren.
- Schreibkonflikte: letzte Schreibung gewinnt ist ausreichend (ein Nutzer pro Tresor). `updatedAt` mitführen.

### 4.3 Security Rules (`firestore.rules`, identisch in der README)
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
Zusätzlich prüft die App nach dem Login die UID gegen `ALLOWED_UIDS` aus `src/config/firebase.ts` und meldet sich mit einem verständlichen Hinweis ab, wenn sie nicht erlaubt ist (die Regeln sind der eigentliche Schutz, das hier ist nur Komfort).

### 4.4 Login
- Nur **Anmelden** mit E-Mail/Passwort, **keine Registrierung** in der UI (Konten legt der Besitzer in der Firebase-Konsole an). „Passwort vergessen“ per `sendPasswordResetEmail`.
- Ablauf: Login → (falls kein `meta/vault`) Tresor einrichten → sonst Tresor entsperren → App.

### 4.5 Härtung
- **Content-Security-Policy** als `<meta http-equiv>` in `index.html`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com; frame-src https://*.firebaseapp.com; worker-src 'self'; manifest-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'`. Prüfe im Build/Preview, dass Firebase-Login und Firestore damit funktionieren, und passe die Liste bei Bedarf minimal an (in DECISIONS.md begründen).
- Svelte-Templating verwenden, **niemals `{@html}`** mit importierten oder nutzergenerierten Inhalten.
- `<meta name="referrer" content="no-referrer">`.
- Keine Konsolen-Logs mit Finanzdaten.
- Keine Analytics, keine externen Requests außer Firebase und der eigenen `data/*.json`.

## 5. Datenschutz beim CSV-Import (verbindlich)

Die Bankdatei **verlässt nie das Gerät** und wird **nie** gespeichert.

1. Datei per `<input type="file" accept=".csv,text/csv">` oder Drag-and-drop lesen (`File.arrayBuffer()`).
2. **Encoding:** erst UTF-8 (`fatal: true`) versuchen, bei Fehler `windows-1252`. BOM entfernen.
3. **Präambel überspringen:** Viele deutsche Banken (z. B. ING, DKB) schreiben Metadatenzeilen vor die Kopfzeile. Die Kopfzeile ist die erste Zeile, die mindestens ein Datums- und ein Betragsspalten-Schlüsselwort enthält.
4. **Trennzeichen** automatisch erkennen (`;`, `,`, Tab).
5. **Spalten-Erkennung** über Synonyme (case-insensitiv, Umlaute/ue normalisieren):
   - Datum: `Buchungstag`, `Buchungsdatum`, `Buchung`, `Datum`, `Valutadatum`, `Wertstellung`
   - Betrag: `Betrag`, `Umsatz`, `Betrag (EUR)`, `Amount`; alternativ zwei Spalten `Soll`/`Haben`
   - Gegenpartei: `Auftraggeber / Begünstigter`, `Beguenstigter/Zahlungspflichtiger`, `Name Zahlungsbeteiligter`, `Zahlungsempfänger*in`, `Empfänger`, `Auftraggeber`
   - Verwendungszweck: `Verwendungszweck`, `Buchungstext`, `Vorgang/Verwendungszweck`
   - Saldo (optional): `Saldo`, `Kontostand`
   - Gläubiger-ID/Mandatsreferenz (optional)
6. **Zuordnungs-Assistent:** Vorschau der ersten 5 Zeilen, Dropdown pro Pflichtfeld, Datumsformat (`TT.MM.JJJJ`, `TT.MM.JJ`, `JJJJ-MM-TT`) und Zahlformat (`1.234,56` / `1,234.56`) wählbar, Vorzeichen-Option („Ausgaben positiv“ umkehren). Die Zuordnung wird als **Importprofil** (pro Konto) verschlüsselt gespeichert und beim nächsten Import automatisch angewendet (Erkennung über die Kopfzeilen-Signatur).
7. **Beträge** als ganze **Cent** (Integer) parsen, keine Fließkommazahlen.
8. **Kategorisierung** über Regeln (siehe 7.4) auf Gegenpartei + Verwendungszweck.
9. **Duplikatschutz:** `HMAC(macKey, Konto-ID|Datum|Betrag|Gegenpartei|Verwendungszweck)` (Rohwerte normalisiert). Gespeichert wird nur der HMAC im Dokument `dedupe`.
10. **Erkennung wiederkehrender Zahlungen** (vor dem Verwerfen): gleiche Gegenpartei (über HMAC), Betrag ±10 %, Abstand ~monatlich/quartalsweise/jährlich, mind. 2 Vorkommen → als **Fixkosten-Vorschlag** anbieten. Der Nutzer vergibt den Namen selbst; vorbelegt ist nur das Regel-Label oder die Kategorie.
11. **Gespeichert pro Buchung nur:** `id` (= HMAC), `date` (ISO), `amount` (Cent, Ausgaben negativ), `accountId`, `categoryId`, `label` (aus der Regel oder leer, vom Nutzer editierbar), `note` (optional, vom Nutzer). **Nicht gespeichert:** Gegenpartei-Name, IBANs, BIC, Verwendungszweck, eigene Kontodaten, Mandatsreferenz.
12. Vor dem Speichern: **Importvorschau** (Anzahl neu / Duplikate / unkategorisiert, Summe Ein-/Ausgänge), Kategorien dort direkt korrigierbar. Optional „Regel aus dieser Korrektur erstellen“ – die Regel speichert nur das vom Nutzer gewählte Suchwort (z. B. „REWE“), nicht den Originaltext.
13. Nach dem Import Hinweis: „Du kannst die CSV-Datei jetzt löschen.“
14. Zusätzlich: **manuelle Buchung** erfassen und Buchungen bearbeiten/löschen.

## 6. Design

### 6.1 Stil
- Funktional, ruhig, hochwertig: viel Weißraum, klare Hierarchie, große, gut lesbare Zahlen.
- Farbwelt: **Grau-, Weiß- und Schwarztöne**, **eine Akzentfarbe Amber/Orange** für Hervorhebungen (aktive Navigation, Primär-Buttons, Fortschrittsbalken, wichtige Kennzahl, Fokusringe). Akzent sparsam einsetzen.
- **Light und Dark Mode** automatisch per `prefers-color-scheme`, zusätzlich manuell umschaltbar (System/Hell/Dunkel; die Auswahl darf unverschlüsselt in localStorage liegen, sie ist keine Finanzinformation).
- Schrift: System-Font-Stack (`-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif`), Zahlen mit `font-variant-numeric: tabular-nums`.
- Icons: eigene, schlichte Inline-SVGs (Strichstärke 1.75, abgerundete Enden), keine Icon-Font.

### 6.2 Design-Tokens (`src/styles/tokens.css`, als CSS-Variablen)
```
Hell:  --bg #F7F7F5  --surface #FFFFFF  --surface-2 #F0F0ED  --border #E4E4E0
       --text #111111  --text-2 #5C5C58  --text-3 #8A8A85
       --accent #F59E0B  --accent-strong #EA7A0A  --accent-soft #FEF3DC  --on-accent #111111
       --positive #2F7D4F  --negative #C2410C  --warning #B45309
Dunkel: --bg #0E0E0E  --surface #181818  --surface-2 #222222  --border #2E2E2E
       --text #F2F2F0  --text-2 #A8A8A3  --text-3 #75756F
       --accent #FBBF24  --accent-strong #F59E0B  --accent-soft #3A2A08  --on-accent #111111
       --positive #4ADE80  --negative #FB923C  --warning #FBBF24
Radius: 12px Karten, 10px Buttons/Inputs, 999px Chips. Abstände in 4er-Schritten.
Schatten: höchstens ein sehr dezenter Schatten für Karten im Hellmodus, keine im Dunkelmodus.
```
Kontrast mindestens WCAG AA (Text auf Akzent immer dunkel `--on-accent`). Fokus sichtbar (2px Akzent-Ring).

### 6.3 Layout und Responsivität
- **iPhone (< 768px):** einspaltig, **untere Tab-Leiste** mit 5 Einträgen (Übersicht, Buchungen, Planen, Vermögen, Mehr), großzügige Touch-Ziele (≥ 44px), `env(safe-area-inset-*)` für Notch und Home-Indikator, kein horizontales Scrollen, Eingabefelder mind. 16px Schriftgröße (verhindert Auto-Zoom in iOS), `inputmode="decimal"` für Beträge. Modale Dialoge als Bottom Sheet.
- **Tablet/MacBook (≥ 768px):** linke **Seitenleiste** mit allen Bereichen, Inhalt max. ~1200px breit, Karten im 2–3-spaltigen Raster.
- Seitenkopf mit Titel und ggf. Monatsauswahl (← Dezember 2026 →).
- Leere Zustände mit kurzer Erklärung und einem klaren nächsten Schritt (z. B. „Importiere deine erste CSV-Datei“).
- Ladezustände als dezente Skeletons, Fehler als verständliche Meldungen auf Deutsch.
- Bewegungen kurz (150–200ms) und `prefers-reduced-motion` respektieren.
- Beträge: Ausgaben in `--text` mit Minuszeichen, Einnahmen in `--positive`; Farbe nie als einziger Bedeutungsträger.

### 6.4 Name und Icon
- App-Name **„Geldhelfer“**, Kurzname „Geldhelfer“.
- Icon (`public/icon.svg`): schlichte Münze bzw. stilisiertes „G“ in Amber (#F59E0B) auf fast schwarzem Grund (#111111), abgerundetes Quadrat; muss als „maskable“ Icon funktionieren (wichtige Inhalte in der inneren 80 %-Safe-Zone).
- Daraus mit `@vite-pwa/assets-generator` erzeugen: favicon, `apple-touch-icon-180x180.png`, PWA-Icons 64/192/512, maskable 512.

## 7. Funktionen

Navigation (Seitenleiste bzw. Tab-Leiste + „Mehr“): **Übersicht · Buchungen · Import · Fixkosten · Budget · Prognose · Sparziele · Vermögen · Simulationen · Wissen · Einstellungen**.

### 7.1 Übersicht (Dashboard)
Karten:
- **Lebenshaltungskosten pro Monat** (Hauptkennzahl, Akzent) mit Aufteilung Fixkosten/variabel.
- **Freie Sparrate pro Monat** = Ø Nettoeinnahmen − Lebenshaltungskosten.
- **Notgroschen:** Ziel (Faktor × Lebenshaltung), aktueller Stand (Summe der als „Notgroschen“ markierten Konten), Fortschrittsbalken, **Reichweite** in Monaten (liquides Vermögen ÷ Lebenshaltung).
- **Nettovermögen** (Summe aller Konten + Depotwert − Verbindlichkeiten) mit kleinem Verlaufs-Chart.
- **Sparquote** des aktuellen und letzten Monats.
- **Nächster Schritt** vom Assistenten (7.10).
- **Kontostand-Prognose bis Monatsende** (Kurzform).
- Hinweis, falls `market.json` älter als 4 Tage ist.

### 7.2 Konten
Kontotypen: Girokonto, Tagesgeld, Festgeld, Depot, Bargeld, Kreditkarte, Kredit/Verbindlichkeit, Sonstiges. Felder: Name (frei, keine IBAN), Typ, Markierung „zählt zum Notgroschen“, „liquide“ ja/nein, Zinssatz (optional, manuell), Saldo-Einträge mit Datum (Verlauf). Saldo kann aus der CSV übernommen werden, falls vorhanden.

### 7.3 Buchungen
Liste nach Monat, Suche (in Label/Notiz/Kategorie), Filter (Konto, Kategorie, Ein-/Ausgang, unkategorisiert), Mehrfachauswahl zum Umkategorisieren, Bearbeiten, Löschen, manuelle Buchung. Umbuchungen zwischen eigenen Konten als Kategorie-Typ „Transfer“ markieren; sie zählen nicht als Einnahme/Ausgabe.

### 7.4 Kategorien und Regeln
- Kategorie-Typen: `income`, `fixed`, `variable`, `saving` (Sparen/Investieren), `transfer`.
- Standardkategorien (anpassbar, mit Farbe/Icon): Einkommen: Gehalt, Sonstige Einnahmen · Fix: Miete/Wohnen, Strom/Gas/Wasser, Internet/Telefon, Versicherungen, Abos & Mitgliedschaften, Kredite, Mobilität fix (Deutschlandticket/Leasing) · Variabel: Lebensmittel, Drogerie, Restaurant & Café, Mobilität (Tanken/ÖPNV/Taxi), Shopping, Freizeit & Hobby, Reisen, Gesundheit, Geschenke & Spenden, Bargeld, Sonstiges · Sparen: Sparen/Investieren · Transfer: Umbuchung.
- Regeln: „Wenn Gegenpartei oder Verwendungszweck enthält [Suchwort] (optional: und Betrag > / <) → Kategorie X, Label Y“. Reihenfolge per Drag-and-drop bzw. Pfeiltasten, erste passende Regel gewinnt.
- Vorinstallierte Beispielregeln: REWE, EDEKA, ALDI, LIDL, PENNY, NETTO, KAUFLAND → Lebensmittel; DM, ROSSMANN → Drogerie; DB, BVG, MVG, HVV → Mobilität; NETFLIX, SPOTIFY, DISNEY, APPLE.COM/BILL → Abos; LOHN, GEHALT, BEZUEGE → Gehalt; MIETE → Miete/Wohnen. Jeweils mit passendem Label (z. B. „Supermarkt“).
- „Alle Buchungen neu kategorisieren“ funktioniert nur beim Import (die Rohtexte werden ja nicht gespeichert). Erkläre das in der UI.

### 7.5 Fixkosten und Verträge
Liste mit Name, Betrag, Intervall (monatlich, quartalsweise, halbjährlich, jährlich), Fälligkeitstag/-monat, Kategorie, Konto, Kündigungsfrist/Laufzeitende (optional) und Notiz. Anzeige des **Monatswerts** (Jahresbetrag ÷ 12) und der Summe. Vorschläge aus der Wiederkehr-Erkennung annehmen/ablehnen. Auch wiederkehrende **Einnahmen** (Gehalt) hier pflegbar.

### 7.6 Lebenshaltungskosten (Berechnung, `lib/calc/livingCosts.ts`)
- Betrachtungszeitraum: die letzten **N vollen Monate** (Standard 6, einstellbar 3–12).
- `Fixkosten/Monat` = Summe aller aktiven Fixkosten-Ausgaben, auf Monat normalisiert.
- `Variabel/Monat` = Ø der Ausgaben mit Kategorie-Typ `variable` über N Monate (Monate ohne Daten nicht mitzählen; Hinweis, wenn < 3 Monate Daten vorhanden).
- Damit Fixkosten nicht doppelt zählen: Buchungen mit Kategorie-Typ `fixed` werden **nicht** zusätzlich gemittelt. Liegt für eine Fixkosten-Kategorie kein Vertrag vor, fließt stattdessen ihr Durchschnitt ein.
- `Lebenshaltung/Monat` = Fixkosten + Variabel.
- `Ø Nettoeinnahmen` = Ø der Buchungen mit Typ `income` über N Monate (oder aus wiederkehrenden Einnahmen, falls keine Buchungen da sind).
- `Freie Sparrate` = Ø Nettoeinnahmen − Lebenshaltung.
- `Notgroschen-Ziel` = Faktor × Lebenshaltung (Faktor 3–6, Standard 3, einstellbar).
- `Sparquote` = (Einnahmen − Ausgaben `fixed`+`variable`) ÷ Einnahmen.
- Eine eigene Seite „Lebenshaltung“ (über die Übersicht erreichbar) zeigt die Herleitung transparent: Tabelle je Kategorie mit Ø-Wert, Anteil, Trend gegenüber dem Vorzeitraum.

### 7.7 Budget und Sparquote
Monatliche Limits je Kategorie, Fortschrittsbalken (Akzent; ab 100 % `--negative`), Restbetrag, Sparquote, **Sankey-Diagramm** Einnahmen → Kategorien-Typen → Kategorien für den gewählten Monat, Donut der Ausgaben nach Kategorie.

### 7.8 Prognose (`lib/calc/forecast.ts`)
- **Bis Monatsende:** aktueller Saldo der Girokonten + noch fällige Fixkosten/Einnahmen dieses Monats (nach Fälligkeitstag) − anteilige variable Ausgaben (Ø-Tagesrate × Resttage, abzüglich bereits ausgegebener variabler Beträge, nicht unter 0).
- **12 Monate:** Monat für Monat Saldo-Verlauf aus wiederkehrenden Einnahmen, Fixkosten (inkl. quartalsweiser/jährlicher Zahlungen im richtigen Monat) und Ø variablen Ausgaben, plus geplante Sparraten als Abfluss. Liniendiagramm, Warnung, wenn ein Monat ins Minus läuft, und Hinweis auf große Jahreszahlungen („Im März fällt die Kfz-Versicherung an“).

### 7.9 Sparziele
Töpfe mit Name, Zielbetrag, Zieldatum, aktuellem Betrag (manuell oder einem Konto zugeordnet). Berechnet: benötigte Monatsrate = (Ziel − aktuell) ÷ Monate bis Zieldatum. Ein Standard-Topf „Notgroschen“ wird automatisch aus 7.6 befüllt. Summe der Raten wird gegen die freie Sparrate geprüft („Deine Ziele brauchen 420 €/Monat, frei sind 380 €“).

### 7.10 Assistent „Nächster Schritt“ (`lib/calc/assistant.ts`)
Prüft in dieser Reihenfolge und zeigt den **ersten offenen Punkt** groß und die übrigen als Checkliste (erledigt/offen/nicht zutreffend, Nutzer kann Punkte manuell abhaken):
1. Es gibt teure Schulden (Konto-Typ Kreditkarte/Kredit mit Saldo < 0 oder Dispo-Nutzung) → zuerst tilgen.
2. Notgroschen < Ziel → Notgroschen auf Tagesgeld aufbauen (mit Monatsrate bis Ziel).
3. Bekannte größere Ausgaben in 1–5 Jahren (Sparziele mit Zieldatum ≤ 5 Jahre) → Tages-/Festgeld oder Zinstreppe.
4. Arbeitgeber-Leistungen (vermögenswirksame Leistungen, Zuschuss zur bAV) prüfen (Ja/Nein-Abfrage).
5. Freie Sparrate > 0 und Ziele 1–3 erfüllt → langfristigen, breit gestreuten ETF-Sparplan erwägen; ab 1.1.2027 Altersvorsorgedepot prüfen.
6. Freistellungsaufträge (1.000 € pro Person, 2.000 € bei Zusammenveranlagung) sinnvoll auf Banken verteilen.
Jeder Punkt verlinkt in den passenden Wissensartikel. Immer mit Hinweis „Allgemeine Regel, keine Anlageberatung“.

### 7.11 Vermögen und Depot
- Positionen manuell: Name, Symbol (wie in `market.json`), Anlageklasse (Aktien-ETF, Anleihen-ETF, Geldmarkt, Einzelaktie, Gold/Rohstoffe, Krypto, Sonstiges), Stückzahl, Einstandswert (optional), Fondsart für die Steuer (Aktienfonds ≥ 51 % / Mischfonds / sonstiger Fonds / kein Fonds), ausschüttend/thesaurierend.
- Kurswert = Stück × Kurs aus `market.json` (in EUR umgerechnet über die Wechselkurse). Fehlt ein Kurs, kann der Nutzer ihn manuell eintragen (mit Datum).
- **Nettovermögen-Verlauf** (monatliche Schnappschüsse automatisch beim ersten Öffnen eines Monats speichern).
- **Aufteilung** nach Anlageklasse (Donut) vs. **Zielaufteilung** (vom Nutzer in % gesetzt).
- **Rebalancing-Vorschlag** (`rebalance.ts`): Wie sollte die nächste Sparrate von X € verteilt werden, um sich der Zielaufteilung zu nähern (nur Käufe, keine Verkäufe vorschlagen; Verkäufe nur als Info anzeigen).

### 7.12 Simulationen
- **Sparplan:** Startkapital, Monatsrate, Laufzeit, jährliche Dynamik (%), Inflation (Standard 2 %), drei Rendite-Szenarien aus `config.json` (vorsichtig/mittel/optimistisch, als **Annahmen** gekennzeichnet und editierbar). Monatliche Verzinsung, Ergebnis nominal und real (inflationsbereinigt), Linienchart mit drei Linien plus Einzahlungssumme.
- **Entnahmeplan:** Kapital, monatliche Entnahme, Rendite, Inflation → wie lange reicht das Geld.
- **Notgroschen-Rechner** und **Zinseszins/Tagesgeld-Rechner** (Zins aus Konto übernehmen).
- **Vorabpauschale-Schätzer** (`tax.ts`): Basisertrag = Wert zum Jahresanfang × Basiszins × 0,7; Vorabpauschale = min(Basisertrag, Wertzuwachs im Jahr + Ausschüttungen) − Ausschüttungen, nicht < 0; Teilfreistellung (Aktienfonds 30 %, Mischfonds 15 %, sonst 0 %); Steuer = 25 % + 5,5 % Soli (Kirchensteuer optional 8/9 %) auf den Teil über dem noch freien Sparerpauschbetrag. Alle Parameter aus `config.json`. Deutlich als **Schätzung** kennzeichnen.

### 7.13 Wissen
Gut lesbare Artikel (Markdown-ähnlich als Svelte-Komponenten oder strukturierte Daten), mit Suchfeld. Inhalte:
- **Übersicht der Anlageformen** als Tabelle/Karten mit Sicherheit, Verfügbarkeit, Ertrag, typischem Zweck:
  Girokonto (sehr sicher, sofort, kaum Zins, laufende Ausgaben) · Tagesgeld (Einlagensicherung 100.000 € pro Person und Bank, täglich verfügbar, variabler Zins, Neukunden-Aktionszinsen oft befristet, Notgroschen) · Festgeld/Zinstreppe (sicher, gebunden, fester Zins, Ausgaben mit Termin) · Geldmarktfonds/-ETF (keine Einlagensicherung, aber Sondervermögen; börsentäglich; nah am Leitzins; Parkplatz im Depot) · Staatsanleihen/Anleihen-ETF (Kurs schwankt mit Zinsen; stabiler Depotanteil) · breit gestreuter Aktien-ETF (Einbrüche von 30–50 % historisch möglich; langfristig höchste erwartete Rendite ohne Garantie; ab 10–15 Jahren) · Einzelaktien (Totalverlust möglich; kleine Beimischung) · Altersvorsorgedepot ab 1.1.2027 (Nachfolger der Riester-Förderung für neue Verträge, ETF-Anlage plus staatliche Zulagen, keine Garantie, Standarddepot mit max. 1,0 % Effektivkosten/Jahr, bis zur Rente gebunden) · Betriebliche Altersvorsorge und vermögenswirksame Leistungen (lohnt v. a. mit Arbeitgeberzuschuss) · Gold/Rohstoffe (keine laufenden Erträge, Beimischung) · Kryptowährungen (extrem schwankend, spekulativ) · Kapitallebens-/Rentenversicherung (Kosten genau prüfen, Kündigung oft verlustreich) · Frühstart-Rente für Kinder (10 €/Monat vom 6. bis 18. Lebensjahr in ein Vorsorgedepot, Start 2027, rückwirkend ab 2026).
- **Grundprinzipien:** Notgroschen zuerst, Streuung, Kosten (TER/Effektivkosten), Anlagehorizont und Risiko, Zinseszins, Inflation, Sparplan vs. Einmalanlage, Rebalancing, Zinstreppe.
- **Steuern:** Sparerpauschbetrag 1.000 €/2.000 €, Freistellungsauftrag, Abgeltungsteuer 25 % + Soli (+ Kirchensteuer), Vorabpauschale (Basiszins 2026: 3,20 %), Teilfreistellung.
- Jeder Artikel mit „Stand: Dezember 2026“ und dem Hinweis, Konditionen und Gesetze vor Entscheidungen zu prüfen. Keine Produkt- oder Anbieterempfehlungen.

### 7.14 Einstellungen
Profil (E-Mail anzeigen, Abmelden), Tresor (Passphrase ändern, neuen Wiederherstellungsschlüssel erzeugen, Auto-Sperre-Zeit), Darstellung (System/Hell/Dunkel), Kategorien, Regeln, Importprofile, Berechnungsparameter (N Monate, Notgroschen-Faktor, Zielaufteilung), **Backup exportieren** (eine Datei `geldhelfer-YYYY-MM-DD.geldhelfer-backup` = JSON mit allen verschlüsselten Dokumenten + Vault-Metadaten, also ohne Passphrase unlesbar), **Backup importieren** (mit Bestätigung, überschreibt), **Alle Daten löschen** (zweistufige Bestätigung mit Eingabe von „LÖSCHEN“), App-Version und Datenstand von `market.json`.

## 8. Marktdaten

### 8.1 `public/data/config.json` (manuell gepflegt, Startwerte)
```json
{
  "updated": "2026-12-09",
  "tax": { "basiszins": { "2025": 0.0253, "2026": 0.032 }, "abgeltung": 0.25, "soli": 0.055,
           "sparerpauschbetrag": { "single": 1000, "joint": 2000 },
           "teilfreistellung": { "aktienfonds": 0.3, "mischfonds": 0.15, "sonstige": 0 } },
  "scenarios": { "vorsichtig": 0.02, "mittel": 0.05, "optimistisch": 0.07, "inflation": 0.02 },
  "notes": "Rendite-Szenarien sind Annahmen, keine Prognosen."
}
```

### 8.2 `scripts/fetch-market-data.mjs` (Node 22, nur eingebautes `fetch`, keine Abhängigkeiten)
- **Wechselkurse:** `https://api.frankfurter.dev/v1/latest?base=EUR`; bei Fehler Fallback auf die EZB-XML `https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml` (einfaches Regex-Parsing reicht).
- **Kurse:** Alpha Vantage `GLOBAL_QUOTE` für jedes Symbol aus der Umgebungsvariable `WATCHLIST` (kommagetrennt, z. B. `SYMBOL1,SYMBOL2`), API-Key aus `ALPHA_VANTAGE_KEY`. Kostenloses Kontingent: **25 Anfragen/Tag, 5/Minute** → zwischen Anfragen **13 Sekunden warten**, max. 20 Symbole pro Lauf. Erkenne Limit-Antworten (`Note`/`Information`-Feld) und brich dann sauber ab.
- Schlägt ein Symbol fehl, den **vorherigen Wert** aus der bestehenden `market.json` behalten (mit altem Datum). Das Skript darf nur scheitern, wenn gar nichts geschrieben werden kann.
- Ohne `ALPHA_VANTAGE_KEY` nur Wechselkurse aktualisieren (kein Fehler).
- Ausgabeformat:
```json
{ "updated": "2026-12-09T18:35:00Z",
  "fx": { "base": "EUR", "date": "2026-12-09", "rates": { "USD": 1.08 } },
  "quotes": { "SYMBOL1": { "price": 101.23, "currency": "EUR", "date": "2026-12-09", "source": "alphavantage" } } }
```
- **Die Watchlist steht nie im Repo**, sondern nur im GitHub-Secret `WATCHLIST`. Stückzahlen oder Beträge kennt das Skript nie.
- Im README erklären: Mit Alpha Vantage `SYMBOL_SEARCH` vorher prüfen, unter welchem Symbol die eigenen ETFs geführt werden; die Abdeckung europäischer ETFs ist nicht garantiert.

### 8.3 `.github/workflows/deploy.yml` – EIN Workflow für Daten **und** Deployment
Wichtig: Commits, die eine Action mit dem `GITHUB_TOKEN` pusht, lösen **keine** weiteren Workflows aus. Deshalb holt derselbe Workflow die Daten und deployt danach selbst.
- Trigger: `push` auf `main`, `workflow_dispatch`, `schedule` werktags `30 18 * * 1-5`.
- Job 1 `market` (nur bei `schedule` oder `workflow_dispatch`): Checkout, Node 22, `node scripts/fetch-market-data.mjs` mit Secrets `ALPHA_VANTAGE_KEY` und `WATCHLIST`, Commit von `public/data/market.json` nur bei Änderung (`git diff --cached --quiet ||`), Push. `permissions: contents: write`.
- Job 2 `build` (läuft immer; `needs: market` mit `if: always() && (needs.market.result == 'success' || needs.market.result == 'skipped')`): Checkout von `main` (aktueller Stand inkl. neuem Commit), `npm ci`, `npm run check`, `npm test`, `npm run build`, `actions/upload-pages-artifact` mit `dist`.
- Job 3 `deploy`: `actions/deploy-pages`, `permissions: pages: write, id-token: write`, Environment `github-pages`.
- `concurrency: group: pages, cancel-in-progress: false`.
- Verwende die jeweils aktuellen Hauptversionen der offiziellen Actions (`actions/checkout`, `actions/setup-node`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`).

## 9. PWA-Anforderungen
- `vite.config.ts`: `base` = `'/geldhelfer/'` als Standard, überschreibbar per Umgebungsvariable `BASE_PATH` (README erklärt: muss dem Repo-Namen entsprechen; bei `<user>.github.io`-Repo `'/'`).
- Manifest: `name` und `short_name` „Geldhelfer“, `lang: 'de'`, `display: 'standalone'`, `start_url` und `scope` = base, `theme_color` passend zum Hintergrund (#111111), `background_color` #0E0E0E (bzw. per Media-Query-`<meta name="theme-color">` für hell/dunkel in `index.html`), Icons inkl. maskable.
- iOS: `apple-touch-icon` (180×180), `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, `<meta name="apple-mobile-web-app-title" content="Geldhelfer">`, `viewport-fit=cover`.
- Service Worker: App-Shell precachen; `data/market.json` und `data/config.json` mit **NetworkFirst** (Fallback Cache); Firebase-Anfragen **nicht** cachen. Beim neuen Deployment Banner „Neue Version verfügbar – Neu laden“.
- Installationshinweis in den Einstellungen: für iPhone Schritt-für-Schritt („Teilen → Zum Home-Bildschirm“), für Mac Safari („Ablage → Zum Dock hinzufügen“) bzw. Chrome (Installieren-Symbol).
- Offline: Die App startet offline, Login/Entsperren funktioniert mit gecachten Firestore-Daten, falls die Auth-Sitzung noch gültig ist; sonst verständlicher Offline-Hinweis.

## 10. README.md (umfangreich, auf Deutsch)
Gliederung:
1. Was ist Geldhelfer (kurz), Screenshots-Platzhalter, Datenschutzprinzip (Zero-Knowledge, CSV bleibt lokal).
2. **Firebase-Konfiguration** – dieser Abschnitt enthält die vollständige Konfiguration zum Ausfüllen:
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
   mit Erklärung, dass diese Web-Konfiguration öffentlich sein darf (Schutz über Security Rules), und Schritt-für-Schritt-Anleitung: Projekt anlegen (Spark-Plan, kein Zahlungsmittel nötig), Web-App registrieren, Werte kopieren, **Authentication → E-Mail/Passwort aktivieren**, Nutzer anlegen (Alias-E-Mail-Adressen empfohlen), UIDs kopieren, in `ALLOWED_UIDS` und `firestore.rules` eintragen, ggf. Registrierung neuer Nutzer in der Konsole deaktivieren (falls angeboten), **Firestore anlegen** (Produktionsmodus, Region `eur3` oder `europe-west3`), **Security Rules** einfügen (kompletter Rules-Text), **Authorized domains** um `<user>.github.io` ergänzen.
3. Lokale Entwicklung: Node 22, `npm install`, `npm run icons`, `npm run dev`, `npm test`.
4. **GitHub einrichten:** Repo anlegen (öffentlich), Settings → Pages → Source „GitHub Actions“, Secrets `ALPHA_VANTAGE_KEY` und `WATCHLIST` anlegen (optional), `BASE_PATH` prüfen, erster Push.
5. App auf iPhone und Mac installieren.
6. Erste Schritte in der App: Tresor einrichten, Wiederherstellungsschlüssel sichern, Konto anlegen, CSV importieren, Fixkosten prüfen.
7. Sicherheit: Was der Server sieht, was nicht; Passphrase vergessen = Daten ohne Wiederherstellungsschlüssel verloren; regelmäßige Backups.
8. Pflege: `config.json` jährlich (Basiszins im Januar), Datenquellen tauschen, Grenzen des kostenlosen Kontingents.
9. Haftungsausschluss: privates Werkzeug, keine Anlage-/Steuer-/Rechtsberatung.

## 11. Tests (Vitest, mindestens)
- Krypto: Ver-/Entschlüsseln-Roundtrip, falsche Passphrase schlägt fehl, Wiederherstellungsschlüssel entsperrt, Passphrase-Wechsel erhält Daten, HMAC deterministisch.
- CSV: deutsches Zahlformat (`-1.234,56` → `-123456`), `Soll/Haben`-Spalten, Präambel-Erkennung, Windows-1252-Umlaute, Semikolon/Komma, Datumsformate, Duplikaterkennung, Wiederkehr-Erkennung. Lege dafür **erfundene** Beispiel-CSVs in `tests/fixtures/` an (fiktive Namen, IBANs nur im Format `DE00 0000 …`).
- Berechnungen: Lebenshaltung (keine Doppelzählung von Fixkosten), Sparquote, Prognose mit Jahreszahlung, Sparziel-Rate, Sparplan-Simulation (Vergleich mit Formel), Vorabpauschale-Beispiel (Wert 10.000 €, Basiszins 3,2 %, Aktienfonds → Basisertrag 224 €, nach Teilfreistellung 156,80 € steuerpflichtig, ohne Freibetrag Steuer ≈ 41,36 €), Rebalancing.
- Geld-Utilities: Rundung, Formatierung.

## 12. Vorgehen in Phasen
1. **Phase 0 – Grundgerüst:** Projekt aufsetzen, Tokens/Basis-Styles, Layout (Seitenleiste/Tab-Leiste), Router, PWA inkl. Icons, Firebase-Init, Login, Tresor einrichten/entsperren/sperren, verschlüsselte Ablage, Security Rules, Backup-Export/-Import, README-Grundgerüst, Deploy-Workflow. Tests für Krypto.
2. **Phase 1 – Kern:** Konten, Kategorien, Regeln, CSV-Import mit Assistent und Profilen, Buchungen, Fixkosten inkl. Wiederkehr-Erkennung, Lebenshaltungskosten, Dashboard-Karten Lebenshaltung/Sparrate/Notgroschen.
3. **Phase 2 – Planung:** Budget, Sparquote, Sankey, Prognose, Sparziele, Assistent, Wissensbereich.
4. **Phase 3 – Vermögen:** Marktdaten-Skript, Depot, Nettovermögen-Verlauf, Zielaufteilung/Rebalancing, Simulationen, Steuer-Schätzer.
5. **Phase 4 – Feinschliff:** Responsiv auf 375px (iPhone) und 1440px (MacBook) prüfen (`npm run preview`, Browser-Responsive-Modus), Dark Mode prüfen, Barrierefreiheit (Labels, Fokus, Kontraste), leere Zustände, Fehlermeldungen, README vervollständigen.

Nach jeder Phase: `npm run check && npm test && npm run build` muss fehlerfrei laufen. Initialisiere ein Git-Repository und committe nach jeder Phase lokal mit einer aussagekräftigen Nachricht. **Nicht pushen.**

## 13. Definition of Done
- Alle Phasen umgesetzt, keine TypeScript-/Svelte-Fehler, alle Tests grün, Build erfolgreich.
- In Firestore liegen ausschließlich `meta/vault` und Dokumente mit `iv`/`ct`/`updatedAt` – keine Klartextfelder mit Finanzdaten.
- Keine CSV-Datei, keine echten Daten und keine Geheimnisse im Repository.
- App ist auf iPhone-Breite und Desktop-Breite sauber bedienbar und als PWA installierbar (Manifest und Service Worker im Build vorhanden).
- README erklärt die komplette Einrichtung inklusive Firebase-Konfiguration und Rules.
- `docs/DECISIONS.md` listet alle Annahmen und Abweichungen.
- Abschließend gibst du eine kurze Zusammenfassung aus: was gebaut wurde, was ich manuell erledigen muss (Firebase-Werte, UIDs, Secrets, Pages aktivieren) und welche Punkte du bewusst offen gelassen hast.
