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
- **Auto-Sperre:** Prüfung alle 10 Sekunden + bei `visibilitychange`. Beim Sperren werden `db` auf leere Standardwerte gesetzt und die `Repository`-Instanz (hält die Schlüssel) verworfen. Der Hash-Pfad wird zurückgesetzt, damit nach dem Entsperren die Übersicht erscheint.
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
