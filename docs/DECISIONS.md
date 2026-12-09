# Entscheidungen, Annahmen und Abweichungen

Stand: Dezember 2026. Diese Datei dokumentiert alle Entscheidungen, die der Auftrag offen ließ, und bewusste Abweichungen.

## Werkzeuge und Versionen

- **Node:** Lokal war Node 26 installiert; `package.json` verlangt `>=22`, der GitHub-Workflow nutzt Node 22 wie gefordert.
- **Abhängigkeiten** wurden per `npm install` in der aktuellen stabilen Version installiert: Vite 8, Svelte 5, vite-plugin-pwa 2 (Peer-Dependency erlaubt Vite 8 ausdrücklich), Vitest 5, Firebase JS SDK **13** (der Auftrag nennt „v11/v12-Linie“ – zum Zeitpunkt der Umsetzung war 13 die aktuelle stabile modulare Version; die verwendete API ist identisch).
- **TypeScript 6 statt 7:** `npm install typescript` lieferte TypeScript 7 (nativer Compiler). `svelte-check` unterstützt laut Peer-Dependency nur `^5 || ^6`, daher ist TypeScript 6 gepinnt.
- **workbox-window** ist explizit als devDependency installiert (Peer-Dependency von vite-plugin-pwa für `virtual:pwa-register`).
- **GitHub Actions** in den aktuellen Hauptversionen: checkout v7, setup-node v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5.

## Kryptografie

- **Master-Secret → HKDF-SHA-256** mit festem Salt `geldhelfer/hkdf/v1` und getrennten `info`-Strings für `dataKey` (AES-GCM-256) und `macKey` (HMAC-SHA-256). Beide Schlüssel sind nicht extrahierbar.
- **Einwickeln:** Das Master-Secret wird nicht per `wrapKey`, sondern mit AES-GCM direkt verschlüsselt (es existiert nur als Bytefolge). Additional Authenticated Data (`geldhelfer/vault/v1/pass` bzw. `/recovery`) verhindert ein Vertauschen der beiden Einwicklungen.
- **Dokumente:** AES-GCM mit zufälligem 96-Bit-IV pro Schreibvorgang. Als AAD wird `geldhelfer/doc/v1/<docId>` verwendet – ein Chiffretext lässt sich so nicht unbemerkt unter eine andere Dokument-ID kopieren. Die Bindung erfolgt bewusst *nicht* an die UID, damit Backups auch in ein anderes Konto eingespielt werden können.
- **Dokument-ID** = erste 32 Hex-Zeichen von `HMAC(macKey, "doc:" + logischerName)`.
- **Wiederherstellungsschlüssel:** 20 Zufallsbytes, Base32 (RFC 4648) in 8 Vierergruppen. Als PBKDF2-Eingabe dienen die rohen 20 Bytes. Beim Eingeben werden Leerzeichen/Bindestriche ignoriert und 0→O, 1→I, 8→B korrigiert.
- **Das Master-Secret bleibt nicht im Speicher**: Nach dem Entsperren existieren nur die nicht-extrahierbaren `CryptoKey`-Objekte. Für „Passphrase ändern“ und „Neuen Wiederherstellungsschlüssel“ muss daher die aktuelle Passphrase erneut eingegeben werden.
- **Passphrasen-Stärke:** Eigene, einfache Schätzung (Zeichenvorrat, Länge, Wiederholungen, häufige Wörter, Anzahl Wörter) statt einer Bibliothek wie zxcvbn (Abhängigkeiten minimieren). Mindestens Stufe „Mittel“ und 12 Zeichen.
- `kdf.iterations` wird aus dem Vault gelesen; Werte unter 100.000 werden als unsicher abgelehnt. Tests verwenden teilweise 100.000 Iterationen, um schneller zu laufen; ein Test prüft die Standardeinstellung 600.000.
- **Speicherlöschung:** Temporäre Byte-Puffer (Master-Secret, Wiederherstellungsbytes) werden nach Gebrauch mit Nullen überschrieben (Best-Effort, JavaScript bietet keine Garantie).

## Datenmodell

- Zusätzlich zu den genannten logischen Dokumenten gibt es `index` (Liste der vorhandenen `tx-YYYY-MM`-Monate).
- **`balances`** enthält Saldo-Einträge der Konten (`entries`) **und** die monatlichen Nettovermögen-Schnappschüsse (`snapshots`), damit kein weiteres Dokument nötig ist.
- **Firestore-Ladevorgang:** Beim Entsperren wird die gesamte `docs`-Sammlung einmal geladen und entschlüsselt (bei max. 3 Nutzern und Monatsdokumenten problemlos). Danach arbeitet die App mit einem reaktiven In-Memory-Zustand.
- **Schreibstrategie:** Jede Änderung schreibt sofort das betroffene Dokument (pro Dokument serialisiert, letzte Schreibung gewinnt). Schreibvorgänge blockieren die Oberfläche nicht; offline landen sie in der Firestore-Warteschlange (Statusanzeige „Offline – Änderungen werden später gesendet“).
- **Fixkosten-Beträge** werden immer positiv gespeichert, die Richtung steht in `direction` (`expense`/`income`).

## Sitzung, Sperre, Login

- **Demo-Modus nur in der Entwicklung:** `npm run dev` + `?demo` startet einen In-Memory-Tresor ohne Firebase (zum Ausprobieren der Oberfläche). Der Code wird im Produktions-Build über `import.meta.env.DEV` vollständig entfernt.
- **Nicht konfiguriertes Firebase:** Enthält `src/config/firebase.ts` noch Platzhalter, zeigt die App einen Hinweis statt eines kaputten Logins.
- **Auto-Sperre:** Prüfung alle 10 Sekunden + bei `visibilitychange`. Beim Sperren werden `db` auf leere Standardwerte gesetzt und die `Repository`-Instanz (hält die Schlüssel) verworfen. Der Hash-Pfad wird per `resetRoute()` ohne Verlaufseintrag zurückgesetzt (und der Router-Zustand neu gelesen, da `replaceState` kein `hashchange` auslöst), damit nach dem Entsperren die Übersicht erscheint.
- **Backup-Import / Alle Daten löschen** sperren anschließend den Tresor und laden die Vault-Metadaten neu (nach einem Import gilt die Passphrase des Backups).
- `ALLOWED_UIDS`-Prüfung: Ist die UID nicht erlaubt, wird sofort abgemeldet und ein Hinweis angezeigt.

## Oberfläche

- **Routen werden per dynamischem Import nachgeladen** (Code-Splitting). Firebase wird erst nach dem Start geladen.
- **Modale Dialoge** nutzen das native `<dialog>`-Element; auf iPhone-Breite werden sie als Bottom Sheet dargestellt.
- **Theme-Umschaltung** wird in `main.ts` vor dem ersten Rendern angewendet. Ein Inline-Skript im `<head>` wäre wegen `script-src 'self'` nicht erlaubt.
- **Konten** haben keinen eigenen Navigationspunkt (nicht in der vorgegebenen Navigation); sie sind unter **Vermögen → Konten** zu finden.
- **Kategorien, Regeln, Importprofile** liegen unter Einstellungen (`#/settings/categories` usw.).
- **Mobile Tab-Leiste:** Übersicht · Buchungen · Planen (Hub für Budget, Fixkosten, Prognose, Sparziele, Lebenshaltung, Simulationen) · Vermögen · Mehr (Import, Wissen, Einstellungen).

## Sicherheit / Härtung

- CSP exakt wie vorgegeben. Firebase-Login per E-Mail/Passwort und Firestore (WebChannel über `firestore.googleapis.com`) kommen mit der Liste aus; es wird kein Popup/Redirect-Login genutzt (`frame-src` bleibt trotzdem wie vorgegeben gesetzt). Die Auth-Initialisierung erfolgt mit `initializeAuth` **ohne** `popupRedirectResolver`, damit kein iframe zu `*.firebaseapp.com` geladen wird.
- Der Service Worker cacht nur gleich-originige Dateien; Firebase-Anfragen gehen an fremde Origins und werden von Workbox nicht angefasst.

## Berechnungen (Planung)

- **Lebenshaltungskosten** = Fixkosten (aus Verträgen, auf Monat umgerechnet) + variable Ausgaben (Ø der letzten Monate, Fenster einstellbar). Buchungen, die einem Vertrag zugeordnet sind, zählen **nicht** zusätzlich als variabel (keine Doppelzählung). Verträge ohne Kategorie bekommen einen eigenen Schlüssel, damit sie nicht mit unkategorisierten Buchungen kollidieren.
- **Unkategorisierte Ausgaben** zählen als variabel (lieber zu vorsichtig als zu optimistisch).
- **Kategorien vom Typ „Sparen“** (Sparplan, Dauerauftrag aufs Tagesgeld) zählen nicht zur Lebenshaltung – weder als Vertrag noch als Buchung.
- **Sparquote** = (Einnahmen − fixe − variable Ausgaben) ÷ Einnahmen des Monats. Buchungen in Kategorien vom Typ „Sparen“ und „Umbuchung“ zählen nicht als Ausgabe; ohne Einnahmen wird keine Quote angezeigt.
- **Monatsende-Prognose:** Kontostand + noch fällige Verträge − restliche variable Ausgaben, wobei die restlichen variablen Ausgaben = max(0, min(Tagesrate × Resttage, Ø-Variabel − bereits ausgegeben)).
- **12-Monats-Prognose:** Sparziel-Raten können optional als Abfluss vom Girokonto gerechnet werden (Schalter). Jahres-/Quartalszahlungen erscheinen im Fälligkeitsmonat; Monate mit negativem Stand werden hervorgehoben.
- **Assistent „Nächster Schritt“:** Statuswerte offen/erledigt/nicht relevant/später. „Später“ bedeutet: Voraussetzungen (die ersten drei Schritte: teure Schulden, Notgroschen, mittelfristige Rücklagen) sind noch nicht erfüllt – der Investitions-Schritt wird erst danach aktiv. Manuelle Häkchen liegen in `settings.checklist`.
- **Fixkosten-Vorschläge** aus der Wiederkehr-Erkennung liegen verschlüsselt im zusätzlichen Dokument `suggestions` (verworfene Vorschläge bleiben verworfen).
- **Nettovermögen:** Jedes Konto mit negativem Saldo (z. B. Kreditkarte, Dispo, Kredit als negativer Stand) zählt als Verbindlichkeit, positive Salden plus Depotwert als Vermögen.
- **Schnappschüsse:** Beim ersten Öffnen der Übersicht in einem Monat wird automatisch ein Nettovermögen-Schnappschuss gespeichert (manuell aktualisierbar unter Vermögen → Verlauf). Rückwirkende Schnappschüsse für vergangene Monate werden nicht berechnet.

## Vermögen und Rechner

- **Marktdaten-Skript** ohne Abhängigkeiten (eingebautes `fetch`). Alpha Vantage `GLOBAL_QUOTE` liefert keine Währung; sie wird aus dem Börsensuffix geraten (`.DE`, `.PA`, … → EUR, `.L` → GBP, sonst USD) und kann in der Watchlist als `SYMBOL:WÄHRUNG` überschrieben werden. Symbole werden im Log nicht ausgegeben (Watchlist ist privat). Bei Limit (`Note`/`Information`) bricht das Skript ab und behält alle bisherigen Kurse.
- **Kurswahl:** Liegen Markt- und manueller Kurs vor, gewinnt der jüngere. Fremdwährungen werden über EZB-Referenzkurse umgerechnet; fehlt der Kurs, zählt die Position nicht zum Depotwert und wird markiert.
- **Rebalancing** verteilt nur die nächste Sparrate (Käufe): zuerst werden Untergewichtungen gefüllt, ein Rest wird nach Zielgewichten verteilt; reicht die Rate nicht, proportional zu den Lücken. Verbleibende Übergewichte werden nur als Info gezeigt.
- **Simulationen:** monatliche Verzinsung mit r/12, Einzahlung am Monatsende, Entnahme am Monatsanfang. „Real“ = nominal ÷ (1 + Inflation)^Jahre. Szenarien kommen aus `config.json` und können pro Nutzer überschrieben werden (`settings.scenarios`, verschlüsselt).
- **Vorabpauschale:** Basisertrag = Wert Jahresanfang × Basiszins × 0,7; begrenzt auf Wertzuwachs + Ausschüttungen, minus Ausschüttungen; danach Teilfreistellung, Sparerpauschbetrag, Abgeltungsteuer + Soli. Mit Kirchensteuer wird die Abgeltungsteuer als Ertrag ÷ (4 + KiSt-Satz) berechnet. Vereinfachung: kein unterjähriger Kauf (Zwölftelung), keine Verlustverrechnung.
- Typen und Standardwerte für `market.json`/`config.json` liegen in `src/lib/marketData.ts` (ohne Svelte-Runes), damit Berechnungen ohne Svelte testbar sind.

## Barrierefreiheit und Darstellung

- Automatisch geprüft mit Playwright (`e2e/`, siehe README → Tests) auf fünf Bildschirmgrößen mit axe (WCAG 2.2 AA) und einer eigenen Layoutprüfung (`auditLayout` in `e2e/utils.ts`). Weil `body` `overflow-x: hidden` setzt, wird nicht nur die Seitenbreite gemessen, sondern die Position jedes Elements.
- Scrollbare Tabellen stecken in `TableScroll` (fokussierbare, benannte Region), damit sie auch per Tastatur scrollbar sind.
- Inaktive Fixkosten werden mit `--text-3` gedämpft statt mit Transparenz (Transparenz unterschritt den AA-Kontrast).
- Tippflächen in Listen sind mindestens 32 px hoch (Ankreuzfelder über ein umschließendes Label, Links in Tabellen, „mehr“-Links).
- Globale Eingabefeld-Stile nutzen `:where()` (niedrige Spezifität), damit Komponenten sie überschreiben können. Vorher überdeckte das Lupen-Symbol den Text in Suchfeldern.
- Überschriften und lange Namen dürfen umbrechen (`overflow-wrap`, `hyphens: auto`). Lange Kategorien in Regel-Chips brechen um, Buchungs-Metazeilen werden auf dem Handy nach zwei Zeilen mit „…“ und Tooltip gekürzt.
- Zweispaltige Raster mit Tabellen oder Definitionslisten (Aufteilung, Anlageformen) bleiben neben der Seitenleiste bis 1100 px einspaltig.
- `--text-3` wurde für WCAG-AA-Kontrast nachgedunkelt (hell `#6E6E69` ≈ 4,8:1, dunkel `#8E8E88` ≈ 5,4:1).
- Schaltflächen dürfen auf schmalen Bildschirmen umbrechen (lange Beschriftungen wie „Neuen Wiederherstellungsschlüssel erzeugen“).
- Diagramme haben ein beschreibendes `aria-label` am umgebenden Element; die Werte stehen zusätzlich in Tabellen.

## Korrekturen aus den Rechentests

- **Gleicher Tag, mehrere Kontostände:** Der zuletzt erfasste gilt. Vorher entschied zufällig die ID.
- **Vertragsende vor Fälligkeit:** Ein Vertrag mit `endDate` vor dem Fälligkeitstag des Monats wird in Monatsende- und Jahresprognose nicht mehr gezählt (`isPaidInMonth`).
- **Entnahmeplan ohne Kapital** liefert 0 Monate statt einer Endlosrechnung.
- **Eingabe „-0,001“** ergibt 0 statt −0. Negative Prozente und Achsenwerte nutzen das typografische Minus (−); „−0 %“ wird als „0 %“ angezeigt.
- **Budget:** Ein Limit von 0 € zeigt keine negative Restsumme mehr; ein genau ausgeschöpftes Limit heißt „Limit ausgeschöpft“ statt „0,00 € über dem Limit“.

## Bewusst offen gelassen

- **Kein Ende-zu-Ende-Test gegen echtes Firebase** – ohne Projektwerte nicht möglich. Die CSP ist für E-Mail/Passwort-Login und Firestore ausgelegt; nach dem Eintragen der Werte einmal mit `npm run preview` prüfen (Browser-Konsole auf CSP-Fehler achten).
- Keine Mehrgeräte-Konfliktauflösung (letzte Schreibung gewinnt, wie vorgegeben).
- Keine automatische Kontostand-Synchronisation mit Banken (bewusst: nur CSV, kein FinTS/PSD2).
- Screenshots in der README sind Platzhalter (es sollen keine echten Daten ins Repo).
