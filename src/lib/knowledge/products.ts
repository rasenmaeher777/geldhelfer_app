/**
 * Konten und Anlageformen für die Wissens-Übersicht – einfach erklärt, mit Bewertung 1–5.
 * Allgemeine Einordnung, keine Produkt- oder Anbieterempfehlung.
 */

export interface Product {
  id: string;
  name: string;
  icon: string;
  color: 'accent' | 'green' | 'teal' | 'blue' | 'violet' | 'red';
  /** Wofür ist das da? (ein Satz) */
  purpose: string;
  /** Wie viel Geld gehört hier hin? */
  howMuch: string;
  /** Für welchen Zeitraum */
  horizon: string;
  /** 1 = gering, 5 = hoch */
  safety: 1 | 2 | 3 | 4 | 5;
  access: 1 | 2 | 3 | 4 | 5;
  returnChance: 1 | 2 | 3 | 4 | 5;
  /** Stufe in der Geld-Pyramide */
  level: 1 | 2 | 3 | 4 | 5;
  caution?: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 'giro', name: 'Girokonto', icon: 'bank', color: 'accent',
    purpose: 'Dein Alltagskonto: Gehalt kommt an, Miete und Einkäufe gehen ab.',
    howMuch: 'Etwa ein Monatsbedarf plus kleiner Puffer – mehr bringt keine Zinsen.',
    horizon: 'Jetzt / diesen Monat', safety: 5, access: 5, returnChance: 1, level: 1,
  },
  {
    id: 'tagesgeld', name: 'Tagesgeld', icon: 'piggy', color: 'green',
    purpose: 'Sicherer Parkplatz mit Zinsen – ideal für den Notgroschen.',
    howMuch: '3–6 Monatsausgaben als Notgroschen plus Geld für Ziele der nächsten 1–3 Jahre.',
    horizon: 'Jederzeit verfügbar', safety: 5, access: 5, returnChance: 2, level: 2,
  },
  {
    id: 'festgeld', name: 'Festgeld', icon: 'lock', color: 'teal',
    purpose: 'Fester Zins für eine feste Zeit – für Geld mit bekanntem Termin.',
    howMuch: 'Was du sicher erst in 1–5 Jahren brauchst (z. B. Auto, Umzug).',
    horizon: '1–5 Jahre', safety: 5, access: 2, returnChance: 2, level: 3,
  },
  {
    id: 'geldmarkt', name: 'Geldmarkt-ETF', icon: 'coin', color: 'teal',
    purpose: 'Tagesgeld-ähnliche Verzinsung im Depot, schwankt kaum.',
    howMuch: 'Alternative für Rücklagen, wenn du ohnehin ein Depot hast.',
    horizon: 'Monate bis wenige Jahre', safety: 4, access: 4, returnChance: 2, level: 3,
    caution: 'Keine gesetzliche Einlagensicherung, dafür Sondervermögen.',
  },
  {
    id: 'aktien-etf', name: 'Breit gestreuter Aktien-ETF', icon: 'trending', color: 'blue',
    purpose: 'Langfristig Vermögen aufbauen – du bist an Hunderten Unternehmen weltweit beteiligt.',
    howMuch: 'Nur Geld, das du mindestens 10 Jahre nicht brauchst – nach Notgroschen und Zielen.',
    horizon: '10+ Jahre', safety: 2, access: 4, returnChance: 4, level: 4,
    caution: 'Kann zwischendurch 30–50 % fallen. Wer dann verkauft, macht Verluste.',
  },
  {
    id: 'anleihen', name: 'Anleihen-ETF', icon: 'shield', color: 'blue',
    purpose: 'Sicherer Baustein im Depot, schwankt weniger als Aktien.',
    howMuch: 'Ein Teil des langfristigen Geldes, wenn du weniger Schwankung willst.',
    horizon: '3+ Jahre', safety: 3, access: 4, returnChance: 2, level: 4,
  },
  {
    id: 'bav', name: 'Betriebliche Altersvorsorge / VL', icon: 'shield', color: 'violet',
    purpose: 'Altersvorsorge über den Arbeitgeber – oft mit Zuschuss.',
    howMuch: 'Mindestens so viel, dass du den vollen Arbeitgeber-Zuschuss bekommst.',
    horizon: 'Bis zur Rente', safety: 4, access: 1, returnChance: 3, level: 4,
    caution: 'Kosten und Bedingungen genau prüfen; Geld ist bis zur Rente gebunden.',
  },
  {
    id: 'aktien', name: 'Einzelaktien', icon: 'star', color: 'red',
    purpose: 'Anteile an einzelnen Unternehmen.',
    howMuch: 'Wenn überhaupt: kleiner Anteil (z. B. unter 10 %) neben einem breiten ETF.',
    horizon: '10+ Jahre', safety: 1, access: 4, returnChance: 4, level: 5,
    caution: 'Ein einzelnes Unternehmen kann pleitegehen – hohes Risiko.',
  },
  {
    id: 'gold', name: 'Gold', icon: 'coin', color: 'accent',
    purpose: 'Krisen-Beimischung, bringt keine Zinsen oder Dividenden.',
    howMuch: 'Höchstens kleiner Anteil (z. B. 5–10 %).',
    horizon: '10+ Jahre', safety: 2, access: 4, returnChance: 2, level: 5,
  },
  {
    id: 'krypto', name: 'Kryptowährungen', icon: 'bolt', color: 'red',
    purpose: 'Spekulation mit sehr starken Schwankungen.',
    howMuch: 'Nur „Spielgeld“, dessen Totalverlust du verkraften kannst.',
    horizon: 'Unklar', safety: 1, access: 4, returnChance: 3, level: 5,
    caution: 'Totalverlust möglich. Kein innerer Wert, keine Einlagensicherung.',
  },
  {
    id: 'versicherung', name: 'Kapitallebens- / private Rentenversicherung', icon: 'shield', color: 'violet',
    purpose: 'Kombination aus Versicherung und Sparen.',
    howMuch: 'Vor Abschluss Kosten genau vergleichen – oft teurer als Alternativen.',
    horizon: 'Jahrzehnte', safety: 4, access: 1, returnChance: 1, level: 4,
    caution: 'Frühe Kündigung führt oft zu Verlusten.',
  },
];

export interface PyramidLevel {
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  short: string;
  color: string;
  points: string[];
  tools: { path: string; label: string }[];
}

export const PYRAMID: PyramidLevel[] = [
  {
    level: 1, title: 'Überblick', short: 'Wissen, wohin das Geld fließt', color: '#F59E0B',
    points: [
      'Einnahmen müssen größer sein als Ausgaben – sonst wächst nichts.',
      'Kontoauszüge importieren und ansehen, wofür das Geld draufgeht.',
      'Fixkosten prüfen: Abos, Verträge, Versicherungen – was brauchst du wirklich?',
    ],
    tools: [{ path: '/review', label: 'Monatsrückblick' }, { path: '/fixed', label: 'Fixkosten' }, { path: '/budget', label: 'Budget' }],
  },
  {
    level: 2, title: 'Absichern', short: 'Schulden weg, Notgroschen aufbauen', color: '#16A34A',
    points: [
      'Teure Schulden (Dispo, Kreditkarte, Ratenkredit) zuerst tilgen.',
      'Notgroschen: 3–6 Monatsausgaben auf einem Tagesgeldkonto.',
      'Wichtige Risiken absichern (z. B. Privathaftpflicht).',
    ],
    tools: [{ path: '/goals', label: 'Notgroschen-Ziel' }, { path: '/wealth/accounts', label: 'Konten' }],
  },
  {
    level: 3, title: 'Planen', short: 'Für bekannte Ausgaben sparen', color: '#0D9488',
    points: [
      'Für Urlaub, Auto, Möbel & Co. eigene Sparziele anlegen.',
      'Dieses Geld bleibt sicher: Tagesgeld oder Festgeld.',
      'Monatsrate per Dauerauftrag automatisch zurücklegen.',
    ],
    tools: [{ path: '/goals', label: 'Sparziele' }, { path: '/forecast', label: 'Prognose' }],
  },
  {
    level: 4, title: 'Vermögen aufbauen', short: 'Langfristig für später', color: '#3B82F6',
    points: [
      'Arbeitgeber-Zuschüsse mitnehmen (bAV, vermögenswirksame Leistungen).',
      'Für 10+ Jahre: breit gestreuter ETF-Sparplan.',
      'Freistellungsauftrag stellen, damit Erträge bis 1.000 € steuerfrei bleiben.',
    ],
    tools: [{ path: '/simulations/plan', label: 'Sparplan-Rechner' }, { path: '/wealth/depot', label: 'Depot' }],
  },
  {
    level: 5, title: 'Extras', short: 'Nur mit kleinem Anteil', color: '#8B5CF6',
    points: [
      'Einzelaktien, Gold oder Krypto – wenn überhaupt, als kleine Beimischung.',
      'Nur Geld, dessen Verlust du verkraften kannst.',
    ],
    tools: [{ path: '/wealth/allocation', label: 'Aufteilung' }],
  },
];
