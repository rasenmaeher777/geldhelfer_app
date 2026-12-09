/** Wissensartikel als strukturierte Daten – gerendert per Svelte-Templating, ohne {@html}. */

export interface InvestmentForm {
  name: string;
  safety: string;
  availability: string;
  return: string;
  purpose: string;
  notes: string[];
}

export type Block =
  | { type: 'h'; text: string }
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'forms'; items: InvestmentForm[] }
  | { type: 'note'; text: string };

export interface Article {
  id: string;
  title: string;
  summary: string;
  blocks: Block[];
}

export const STAND = 'Stand: Dezember 2026';
export const CHECK_HINT = 'Konditionen, Förderregeln und Gesetze ändern sich. Prüfe aktuelle Angaben, bevor du Entscheidungen triffst. Dies ist keine Anlage-, Steuer- oder Rechtsberatung; es werden keine Produkte oder Anbieter empfohlen.';

/** Kurzform für die Tabelle: Text bis zum ersten Gedankenstrich/Semikolon, ohne angeschnittene Klammern. */
function short(s: string): string {
  let t = s.split(/\s[–]\s|;/)[0]!.trim();
  if (t.includes('(') && !t.includes(')')) t = t.slice(0, t.indexOf('(')).trim();
  if (/\(.*\)/.test(t) && t.length > 40) t = t.replace(/\s*\(.*\)/, '');
  return t;
}

const FORMS: InvestmentForm[] = [
  {
    name: 'Girokonto',
    safety: 'Sehr sicher (gesetzliche Einlagensicherung bis 100.000 € pro Person und Bank)',
    availability: 'Sofort',
    return: 'Kaum oder keine Zinsen',
    purpose: 'Laufende Ausgaben',
    notes: ['Nur so viel Geld halten, wie für den laufenden Monat plus etwas Puffer nötig ist.'],
  },
  {
    name: 'Tagesgeld',
    safety: 'Sehr sicher – Einlagensicherung 100.000 € pro Person und Bank',
    availability: 'Täglich verfügbar',
    return: 'Variabler Zins, folgt grob dem Leitzins',
    purpose: 'Notgroschen, kurzfristige Rücklagen',
    notes: [
      'Neukunden-Aktionszinsen sind oft auf wenige Monate befristet – danach gilt der (meist niedrigere) Bestandskundenzins.',
      'Bei Banken aus dem EU-Ausland greift die Einlagensicherung des jeweiligen Landes (ebenfalls bis 100.000 €).',
    ],
  },
  {
    name: 'Festgeld / Zinstreppe',
    safety: 'Sicher (Einlagensicherung bis 100.000 € pro Person und Bank)',
    availability: 'Für die Laufzeit gebunden, vorzeitige Kündigung meist nicht möglich',
    return: 'Fester Zins für die gesamte Laufzeit',
    purpose: 'Ausgaben mit bekanntem Termin (z. B. in 1–5 Jahren)',
    notes: ['Bei einer Zinstreppe wird der Betrag auf mehrere Festgelder mit gestaffelten Laufzeiten verteilt – so wird regelmäßig Geld frei.'],
  },
  {
    name: 'Geldmarktfonds / Geldmarkt-ETF',
    safety: 'Keine Einlagensicherung, aber Sondervermögen (bei Pleite der Fondsgesellschaft geschützt); geringe Schwankung',
    availability: 'Börsentäglich handelbar',
    return: 'Nahe am kurzfristigen Leitzins, abzüglich Kosten',
    purpose: '„Parkplatz“ für Geld im Depot',
    notes: ['Der Ertrag ist nicht garantiert und kann bei sinkenden Zinsen schnell fallen.'],
  },
  {
    name: 'Staatsanleihen / Anleihen-ETF',
    safety: 'Abhängig von der Bonität der Schuldner; Kurse schwanken mit dem Zinsniveau',
    availability: 'Börsentäglich handelbar',
    return: 'Zinskupons plus/minus Kursveränderungen',
    purpose: 'Stabilisierender Anteil im Depot',
    notes: ['Steigen die Marktzinsen, fallen die Kurse bestehender Anleihen – je länger die Laufzeit, desto stärker.'],
  },
  {
    name: 'Breit gestreuter Aktien-ETF',
    safety: 'Schwankungsreich – Einbrüche von 30–50 % sind historisch vorgekommen',
    availability: 'Börsentäglich handelbar',
    return: 'Langfristig die höchste erwartete Rendite der hier genannten Anlagen – ohne Garantie',
    purpose: 'Langfristiger Vermögensaufbau, Anlagehorizont ab 10–15 Jahren',
    notes: ['Breite Streuung über viele Länder und Branchen senkt das Einzelrisiko, nicht aber das Marktrisiko.', 'Auf niedrige laufende Kosten (TER) achten.'],
  },
  {
    name: 'Einzelaktien',
    safety: 'Hohes Risiko bis hin zum Totalverlust',
    availability: 'Börsentäglich handelbar',
    return: 'Sehr unterschiedlich',
    purpose: 'Allenfalls kleine Beimischung',
    notes: ['Ein einzelnes Unternehmen kann scheitern – Streuung ist mit wenigen Titeln kaum möglich.'],
  },
  {
    name: 'Altersvorsorgedepot (ab 1.1.2027)',
    safety: 'Keine Garantie – Wert schwankt mit den Märkten',
    availability: 'Bis zum Rentenbeginn gebunden',
    return: 'ETF-Anlage plus staatliche Zulagen',
    purpose: 'Private Altersvorsorge mit Förderung',
    notes: [
      'Nachfolger der Riester-Förderung für neue Verträge.',
      'Ein Standarddepot darf höchstens 1,0 % Effektivkosten pro Jahr verursachen.',
      'Förderdetails (Zulagen, Höchstbeträge, Auszahlungsregeln) vor Abschluss aktuell prüfen.',
    ],
  },
  {
    name: 'Betriebliche Altersvorsorge (bAV) und vermögenswirksame Leistungen (VL)',
    safety: 'Je nach Durchführungsweg und Vertrag',
    availability: 'bAV: bis zur Rente gebunden; VL: meist 6–7 Jahre Sperrfrist',
    return: 'Abhängig vom Vertrag; lohnt v. a. mit Arbeitgeberzuschuss',
    purpose: 'Arbeitgeber-Leistungen mitnehmen',
    notes: [
      'Bei Entgeltumwandlung muss der Arbeitgeber in der Regel mindestens 15 % zuschießen, soweit er Sozialabgaben spart.',
      'Kosten und Flexibilität des angebotenen Vertrags genau ansehen.',
    ],
  },
  {
    name: 'Gold / Rohstoffe',
    safety: 'Deutliche Preisschwankungen',
    availability: 'Je nach Form (physisch, ETC) unterschiedlich',
    return: 'Keine laufenden Erträge (keine Zinsen, keine Dividenden)',
    purpose: 'Allenfalls Beimischung',
    notes: ['Physisches Gold ist nach einem Jahr Haltedauer in Deutschland steuerfrei; Lager- und Handelskosten beachten.'],
  },
  {
    name: 'Kryptowährungen',
    safety: 'Extrem schwankend, spekulativ, Totalverlust möglich',
    availability: 'Rund um die Uhr handelbar',
    return: 'Unvorhersehbar',
    purpose: 'Spekulation – nur mit Geld, dessen Verlust verkraftbar ist',
    notes: ['Verwahrung und Anbieter-Risiken beachten.'],
  },
  {
    name: 'Kapitallebens- und private Rentenversicherung',
    safety: 'Je nach Vertrag mit oder ohne Garantien',
    availability: 'Langfristig gebunden',
    return: 'Oft durch Kosten deutlich geschmälert',
    purpose: 'Spezielle Absicherungs- oder Vorsorgewünsche',
    notes: ['Kosten genau prüfen.', 'Eine vorzeitige Kündigung ist oft verlustreich – vor einer Kündigung bestehender Verträge Alternativen (Beitragsfreistellung) prüfen.'],
  },
  {
    name: 'Frühstart-Rente für Kinder',
    safety: 'Anlage in einem Vorsorgedepot, ohne Garantie',
    availability: 'Bis zum Rentenalter gebunden',
    return: 'Staatlicher Beitrag plus Marktentwicklung',
    purpose: 'Früher Start der Altersvorsorge für Kinder',
    notes: ['Geplant: 10 € pro Monat vom 6. bis zum 18. Lebensjahr in ein Vorsorgedepot, Start 2027, rückwirkend ab 2026.', 'Umsetzungsdetails vor Abschluss aktuell prüfen.'],
  },
];

export const ARTICLES: Article[] = [
  {
    id: 'notgroschen',
    title: 'Der Notgroschen – dein finanzielles Sicherheitsnetz',
    summary: 'Wie viel, wo und wie schnell? Die wichtigste Rücklage einfach erklärt.',
    blocks: [
      { type: 'p', text: 'Der Notgroschen ist Geld, das nur für echte Notfälle da ist: die Waschmaschine geht kaputt, das Auto muss in die Werkstatt, das Einkommen fällt eine Zeit lang weg. Ohne Reserve landest du in solchen Momenten schnell im teuren Dispo – oder musst Geldanlagen ausgerechnet dann verkaufen, wenn sie gerade wenig wert sind.' },
      { type: 'h', text: 'Wie viel?' },
      { type: 'list', items: [
        'Faustregel: 3 bis 6 Monatsausgaben (deine Lebenshaltungskosten, nicht dein Einkommen).',
        'Eher 6 Monate: Alleinverdiener, Kinder, unsicherer Job, Haus- oder Autobesitz.',
        'Selbstständige: eher 6 bis 12 Monate.',
        'Die App rechnet dein persönliches Ziel automatisch aus (Faktor in den Einstellungen).',
      ] },
      { type: 'h', text: 'Wo?' },
      { type: 'p', text: 'Auf einem eigenen Tagesgeldkonto: sicher (Einlagensicherung bis 100.000 € pro Bank), täglich verfügbar und mit etwas Zinsen. Getrennt vom Girokonto, damit du ihn nicht aus Versehen im Alltag ausgibst. Nicht in Aktien oder Krypto – dort kann der Wert genau im Notfall gefallen sein.' },
      { type: 'h', text: 'Wie baue ich ihn auf?' },
      { type: 'list', items: [
        'Einen Dauerauftrag direkt nach Gehaltseingang einrichten – so wird zuerst gespart, dann ausgegeben.',
        'Startbetrag: was am Monatsende übrig bleibt (siehe Startseite). Schon 50 € pro Monat sind ein Anfang.',
        'Unerwartetes Geld (Steuererstattung, Bonus) ganz oder teilweise in den Notgroschen.',
        'Nach einer Entnahme: wieder auffüllen, bevor du für andere Ziele sparst.',
      ] },
      { type: 'note', text: 'Urlaub, neue Möbel oder ein Geschenk sind keine Notfälle – dafür lohnen sich eigene Sparziele.' },
    ],
  },
  {
    id: 'anlageformen',
    title: 'Übersicht der Anlageformen',
    summary: 'Sicherheit, Verfügbarkeit, Ertrag und typischer Zweck – von Girokonto bis Aktien-ETF.',
    blocks: [
      { type: 'p', text: 'Jede Anlageform hat einen Zweck. Die wichtigste Frage ist nicht „Was bringt am meisten?“, sondern „Wann brauche ich das Geld – und wie viel Schwankung halte ich aus?“' },
      {
        type: 'table',
        head: ['Anlageform', 'Sicherheit', 'Verfügbarkeit', 'Typischer Zweck'],
        rows: FORMS.map((f) => [f.name, short(f.safety), short(f.availability), f.purpose]),
      },
      { type: 'forms', items: FORMS },
    ],
  },
  {
    id: 'grundprinzipien',
    title: 'Grundprinzipien',
    summary: 'Notgroschen zuerst, Streuung, Kosten, Anlagehorizont, Zinseszins, Inflation, Sparplan, Rebalancing, Zinstreppe.',
    blocks: [
      { type: 'h', text: 'Reihenfolge: erst absichern, dann anlegen' },
      { type: 'list', items: [
        'Teure Schulden (Dispo, Kreditkarte, Ratenkredite) zuerst tilgen – deren Zinsen übersteigen fast immer jede sichere Rendite.',
        'Notgroschen: drei bis sechs Monatsausgaben auf Tagesgeld. Er verhindert, dass du in einer Krise Anlagen mit Verlust verkaufen musst.',
        'Geld für bekannte Ausgaben der nächsten Jahre sicher parken (Tagesgeld, Festgeld, Zinstreppe).',
        'Erst danach: langfristig anlegen.',
      ] },
      { type: 'h', text: 'Streuung' },
      { type: 'p', text: 'Wer über viele Unternehmen, Branchen und Länder streut, reduziert das Risiko, dass ein einzelner Ausfall das Vermögen stark trifft. Ein breit gestreuter Index-ETF enthält Hunderte bis Tausende Unternehmen.' },
      { type: 'h', text: 'Kosten' },
      { type: 'p', text: 'Laufende Kosten (TER bei ETFs, Effektivkosten bei Versicherungen und Fonds) wirken wie eine negative Rendite – jedes Jahr. Schon 1 % Unterschied macht über 30 Jahre einen großen Teil des Endvermögens aus.' },
      { type: 'h', text: 'Anlagehorizont und Risiko' },
      { type: 'p', text: 'Aktien schwanken kurzfristig stark. Je länger der Anlagehorizont, desto besser können Kurseinbrüche ausgesessen werden. Geld, das in wenigen Jahren gebraucht wird, gehört nicht in Aktien.' },
      { type: 'h', text: 'Zinseszins' },
      { type: 'p', text: 'Erträge, die wieder angelegt werden, erwirtschaften selbst Erträge. Deshalb ist früh anfangen oft wichtiger als hohe Beträge. Probiere es im Sparplan-Rechner unter „Simulationen“ aus.' },
      { type: 'h', text: 'Inflation' },
      { type: 'p', text: 'Steigende Preise verringern die Kaufkraft. Bei 2 % Inflation ist ein Betrag nach 35 Jahren nur noch etwa halb so viel wert. Die Simulationen zeigen deshalb auch „real“ (inflationsbereinigte) Werte.' },
      { type: 'h', text: 'Sparplan oder Einmalanlage' },
      { type: 'p', text: 'Ein Sparplan investiert regelmäßig kleine Beträge und glättet den Einstiegszeitpunkt. Eine Einmalanlage ist statistisch oft etwas besser, weil das Geld früher investiert ist – fühlt sich bei einem Einbruch direkt danach aber schlechter an. Wichtig ist, überhaupt dabeizubleiben.' },
      { type: 'h', text: 'Rebalancing' },
      { type: 'p', text: 'Durch Kursbewegungen verschiebt sich die Aufteilung (z. B. mehr Aktien als geplant). Rebalancing bringt sie zurück – am einfachsten, indem neue Sparraten gezielt in die untergewichteten Teile fließen. Verkäufe lösen ggf. Steuern aus.' },
      { type: 'h', text: 'Zinstreppe' },
      { type: 'p', text: 'Statt einen Betrag komplett auf ein Festgeld zu legen, wird er auf mehrere Festgelder mit z. B. 1, 2, 3, 4 und 5 Jahren Laufzeit verteilt. Jedes Jahr wird ein Teil frei – für eine geplante Ausgabe oder zur Wiederanlage.' },
    ],
  },
  {
    id: 'steuern',
    title: 'Steuern auf Kapitalerträge',
    summary: 'Sparerpauschbetrag, Freistellungsauftrag, Abgeltungsteuer, Vorabpauschale und Teilfreistellung.',
    blocks: [
      { type: 'h', text: 'Sparerpauschbetrag und Freistellungsauftrag' },
      { type: 'p', text: 'Kapitalerträge (Zinsen, Dividenden, Gewinne) bis 1.000 € pro Person und Jahr sind steuerfrei, bei Zusammenveranlagung 2.000 €. Damit die Bank keine Steuer einbehält, erteilst du ihr einen Freistellungsauftrag. Er lässt sich auf mehrere Banken aufteilen – die Summe darf den Pauschbetrag nicht übersteigen.' },
      { type: 'h', text: 'Abgeltungsteuer' },
      { type: 'p', text: 'Erträge über dem Freibetrag werden mit 25 % Abgeltungsteuer belastet, dazu 5,5 % Solidaritätszuschlag auf die Steuer und ggf. Kirchensteuer (8 % in Bayern und Baden-Württemberg, sonst 9 %). Mit Kirchensteuer sinkt der Abgeltungsteuersatz leicht, weil die Kirchensteuer als Sonderausgabe berücksichtigt wird.' },
      { type: 'h', text: 'Vorabpauschale' },
      { type: 'p', text: 'Bei thesaurierenden (und gering ausschüttenden) Fonds wird jedes Jahr ein fiktiver Mindestertrag besteuert – die Vorabpauschale. Sie wird zu Beginn des Folgejahres fällig und später beim Verkauf angerechnet.' },
      { type: 'list', items: [
        'Basisertrag = Wert zum Jahresanfang × Basiszins × 0,7',
        'Vorabpauschale = Basisertrag, höchstens aber der tatsächliche Wertzuwachs im Jahr plus Ausschüttungen – abzüglich der Ausschüttungen; nie unter 0',
        'Basiszins 2026: 3,20 % (er wird jährlich im Januar veröffentlicht)',
      ] },
      { type: 'p', text: 'Beispiel: 10.000 € Fondswert zum Jahresanfang, Basiszins 3,2 %, Aktienfonds: Basisertrag = 10.000 × 3,2 % × 0,7 = 224 €. Nach 30 % Teilfreistellung sind 156,80 € steuerpflichtig – ohne Freibetrag etwa 41,36 € Steuer inklusive Soli.' },
      { type: 'h', text: 'Teilfreistellung' },
      { type: 'table', head: ['Fondsart', 'steuerfrei'], rows: [['Aktienfonds (mind. 51 % Aktien)', '30 %'], ['Mischfonds (mind. 25 % Aktien)', '15 %'], ['Sonstige Fonds (z. B. Anleihen, Geldmarkt)', '0 %']] },
      { type: 'note', text: 'Die Teilfreistellung gleicht aus, dass auf Fondsebene bereits Steuern anfallen können. Sie gilt für Ausschüttungen, Vorabpauschale und Veräußerungsgewinne.' },
    ],
  },
];

export function findArticle(id: string): Article | undefined {
  return ARTICLES.find((a) => a.id === id);
}

/** Volltext eines Artikels für die Suche. */
export function articleText(a: Article): string {
  const parts: string[] = [a.title, a.summary];
  for (const b of a.blocks) {
    if (b.type === 'p' || b.type === 'h' || b.type === 'note') parts.push(b.text);
    else if (b.type === 'list') parts.push(...b.items);
    else if (b.type === 'table') parts.push(...b.head, ...b.rows.flat());
    else if (b.type === 'forms') for (const f of b.items) parts.push(f.name, f.safety, f.availability, f.return, f.purpose, ...f.notes);
  }
  return parts.join(' ');
}
