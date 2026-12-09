/**
 * Einfache Erklärungen für alle Begriffe der App. Wird von den Info-Buttons (ⓘ) und vom Glossar genutzt.
 * Sprache: kurz, ohne Fachjargon, mit „Wozu brauche ich das?“ und – wo sinnvoll – einem Richtwert.
 */

export interface GlossaryEntry {
  id: string;
  term: string;
  /** Was ist das? (1–2 Sätze) */
  what: string;
  /** Wozu brauche ich das? */
  why: string;
  /** Richtwert / Faustregel, falls es einen gibt */
  good?: string;
  /** Weiterführender Wissensartikel oder App-Seite */
  link?: { path: string; label: string };
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'uebrig',
    term: 'Was am Monatsende übrig bleibt',
    what: 'Deine durchschnittlichen Einnahmen minus deine durchschnittlichen Lebenshaltungskosten. Früher hieß das hier „freie Sparrate“.',
    why: 'Das ist der Betrag, den du jeden Monat für Notgroschen, Sparziele oder einen Sparplan verwenden kannst, ohne dich einzuschränken. Ist er negativ, gibst du mehr aus, als du einnimmst.',
    good: 'Mindestens 10 % deiner Einnahmen, besser 20 %.',
    link: { path: '/living', label: 'Herleitung ansehen' },
  },
  {
    id: 'lebenshaltung',
    term: 'Lebenshaltungskosten',
    what: 'Was du im Durchschnitt pro Monat zum Leben ausgibst: Fixkosten (Miete, Versicherungen, Abos) plus variable Ausgaben (Lebensmittel, Freizeit, Shopping). Sparen und Umbuchungen zählen nicht dazu.',
    why: 'Die wichtigste Zahl für deine Planung: Daraus berechnet die App, wie groß dein Notgroschen sein sollte und was jeden Monat übrig bleibt.',
    good: 'Fixkosten möglichst unter 50 % deiner Einnahmen.',
    link: { path: '/living', label: 'Lebenshaltungskosten öffnen' },
  },
  {
    id: 'fixkosten',
    term: 'Fixkosten',
    what: 'Ausgaben, die regelmäßig und in fester Höhe anfallen – z. B. Miete, Strom, Handy, Versicherungen, Abos.',
    why: 'Fixkosten lassen sich kurzfristig kaum ändern. Wer sie kennt, weiß, wie viel Geld jeden Monat schon „verplant“ ist. Hier lohnt sich Sparen am meisten, weil jede Kündigung jeden Monat wirkt.',
    good: 'Faustregel: höchstens 50 % des Nettoeinkommens.',
    link: { path: '/fixed', label: 'Fixkosten verwalten' },
  },
  {
    id: 'variabel',
    term: 'Variable Ausgaben',
    what: 'Ausgaben, deren Höhe sich von Monat zu Monat ändert – z. B. Lebensmittel, Tanken, Restaurant, Kleidung, Freizeit.',
    why: 'Hier hast du den größten Spielraum im Alltag. Ein Budget hilft, diese Ausgaben im Griff zu behalten.',
    good: 'Faustregel: etwa 30 % des Nettoeinkommens für „Wünsche“.',
    link: { path: '/budget', label: 'Budget festlegen' },
  },
  {
    id: 'sparquote',
    term: 'Sparquote',
    what: 'Wie viel Prozent deiner Einnahmen du nicht für Lebenshaltung ausgegeben hast. Beispiel: 3.000 € Einnahmen, 2.700 € Ausgaben → 300 € übrig → Sparquote 10 %.',
    why: 'Die Sparquote zeigt auf einen Blick, ob du Vermögen aufbaust. Sie ist unabhängig von der Höhe des Einkommens vergleichbar.',
    good: '10–20 % sind gut, über 20 % sehr gut. Unter 0 % heißt: Du lebst vom Ersparten.',
  },
  {
    id: 'notgroschen',
    term: 'Notgroschen',
    what: 'Eine Geldreserve für Unerwartetes: kaputte Waschmaschine, Autoreparatur, Jobverlust. Liegt sicher und täglich verfügbar, meist auf einem Tagesgeldkonto.',
    why: 'Ohne Notgroschen musst du im Notfall den Dispo nutzen (teuer) oder Anlagen mit Verlust verkaufen. Er ist das Fundament jeder Geldanlage.',
    good: '3 bis 6 Monatsausgaben (Lebenshaltungskosten). Selbstständige eher 6–12.',
    link: { path: '/knowledge/notgroschen', label: 'Mehr zum Notgroschen' },
  },
  {
    id: 'reichweite',
    term: 'Reichweite',
    what: 'Wie viele Monate du mit deinem sofort verfügbaren Geld (Giro, Tagesgeld, Bargeld) leben könntest, wenn kein Geld mehr hereinkäme.',
    why: 'Zeigt, wie gut du gegen Notfälle abgesichert bist.',
    good: 'Mindestens 3 Monate.',
  },
  {
    id: 'nettovermoegen',
    term: 'Nettovermögen',
    what: 'Alles, was du besitzt (Kontostände, Depot), minus alles, was du schuldest (Kredite, offene Kreditkarte).',
    why: 'Die ehrlichste Zahl für deinen finanziellen Fortschritt. Steigt sie über die Monate, bist du auf einem guten Weg.',
    good: 'Wichtig ist die Richtung: Sie sollte über das Jahr gesehen steigen.',
    link: { path: '/wealth', label: 'Vermögen ansehen' },
  },
  {
    id: 'monatsende',
    term: 'Kontostand am Monatsende',
    what: 'Eine Vorhersage: heutiger Kontostand deiner Girokonten plus noch erwartete Einnahmen minus noch fällige Fixkosten und geschätzte Alltagsausgaben bis Monatsende.',
    why: 'Warnt dich früh, wenn das Konto ins Minus rutschen könnte – und zeigt, wie viel du gefahrlos zur Seite legen kannst.',
    good: 'Sollte über 0 € liegen, idealerweise mit etwas Puffer.',
    link: { path: '/forecast', label: 'Prognose öffnen' },
  },
  {
    id: 'budget',
    term: 'Budget',
    what: 'Ein selbst gesetztes Limit pro Kategorie und Monat, z. B. „400 € für Lebensmittel“.',
    why: 'Mit einem Budget entscheidest du vorher, wofür dein Geld da ist – statt hinterher überrascht zu sein. Die Balken zeigen dir, wie viel schon verbraucht ist.',
    good: 'Starte mit 3–5 Kategorien, in denen du am meisten ausgibst.',
    link: { path: '/budget', label: 'Budget öffnen' },
  },
  {
    id: 'geldfluss',
    term: 'Geldfluss-Diagramm',
    what: 'Zeigt als Ströme, wohin deine Einnahmen in einem Monat geflossen sind: in Fixkosten, variable Ausgaben, Sparen – und was übrig blieb.',
    why: 'Macht auf einen Blick sichtbar, welcher Teil deines Geldes wohin geht.',
  },
  {
    id: 'prognose',
    term: 'Prognose',
    what: 'Eine Vorschau auf die nächsten Wochen und Monate, berechnet aus deinen Verträgen (Fixkosten), Einnahmen und durchschnittlichen Ausgaben.',
    why: 'Hilft, Engpässe zu erkennen, bevor sie passieren – z. B. wenn im März mehrere Jahresbeiträge gleichzeitig fällig werden.',
    link: { path: '/forecast', label: 'Prognose öffnen' },
  },
  {
    id: 'sparziel',
    term: 'Sparziel',
    what: 'Ein „Topf“ für einen bestimmten Zweck mit Zielbetrag und optional Zieldatum – z. B. Urlaub 1.500 € bis Juli.',
    why: 'Die App rechnet aus, wie viel du dafür monatlich zurücklegen musst. So wird aus einem Wunsch ein Plan.',
    link: { path: '/goals', label: 'Sparziele öffnen' },
  },
  {
    id: 'kategorie',
    term: 'Kategorie',
    what: 'Eine Schublade für Buchungen, z. B. „Lebensmittel“ oder „Miete“. Jede Kategorie hat einen Typ: Einnahme, Fixkosten, Variabel, Sparen oder Umbuchung.',
    why: 'Nur kategorisierte Buchungen ergeben aussagekräftige Auswertungen. Unkategorisierte Ausgaben zählt die App als variabel.',
    link: { path: '/settings/categories', label: 'Kategorien verwalten' },
  },
  {
    id: 'umbuchung',
    term: 'Umbuchung (Transfer)',
    what: 'Geld, das nur zwischen deinen eigenen Konten wandert – z. B. vom Girokonto aufs Tagesgeld oder zur Kreditkarte.',
    why: 'Umbuchungen sind weder Einnahme noch Ausgabe. Würden sie mitgezählt, sähe es aus, als hättest du mehr ausgegeben oder eingenommen.',
  },
  {
    id: 'regel',
    term: 'Regel',
    what: 'Eine automatische Zuordnung: Enthält eine Buchung ein bestimmtes Wort (z. B. „REWE“), bekommt sie automatisch eine Kategorie (z. B. „Lebensmittel“).',
    why: 'Spart beim nächsten Import viel Arbeit – einmal festgelegt, wird jede passende Buchung automatisch einsortiert.',
    link: { path: '/settings/rules', label: 'Regeln verwalten' },
  },
  {
    id: 'csv',
    term: 'CSV-Datei',
    what: 'Eine einfache Tabellendatei, die du im Online-Banking deiner Bank herunterladen kannst (meist unter „Umsätze“ → „Export“ oder „Download“).',
    why: 'So kommen deine vergangenen Buchungen in die App, ohne dass du sie abtippen musst. Die Datei wird nur auf deinem Gerät gelesen.',
    link: { path: '/import', label: 'CSV importieren' },
  },
  {
    id: 'zahlformat',
    term: 'Zahlformat',
    what: 'Wie die Bank Beträge in die Datei schreibt: deutsch „-2,54“, englisch „-2.54“ oder in Cent ohne Komma „-254“.',
    why: 'Ist das Format falsch eingestellt, werden Beträge falsch gelesen (z. B. 254 € statt 2,54 €). Prüfe deshalb im Import immer die Beispielzeilen.',
  },
  {
    id: 'duplikat',
    term: 'Duplikat',
    what: 'Eine Buchung, die schon in der App gespeichert ist – z. B. weil sich zwei Kontoauszüge zeitlich überschneiden.',
    why: 'Die App erkennt Duplikate automatisch und überspringt sie, damit nichts doppelt gezählt wird.',
  },
  {
    id: 'saldo',
    term: 'Saldo / Kontostand',
    what: 'Wie viel Geld zu einem Zeitpunkt auf einem Konto ist.',
    why: 'Ein bekannter Kontostand ist der Startpunkt für alle Berechnungen von Vermögen, Notgroschen und Prognose.',
  },
  {
    id: 'liquide',
    term: 'Liquide (sofort verfügbar)',
    what: 'Geld, an das du innerhalb weniger Tage ohne Verlust herankommst: Girokonto, Tagesgeld, Bargeld. Festgeld und Aktien zählen nicht dazu.',
    why: 'Für Notfälle zählt nur liquides Geld.',
  },
  {
    id: 'verbindlichkeiten',
    term: 'Verbindlichkeiten',
    what: 'Schulden: Kredite, Ratenkäufe, offener Kreditkartensaldo, Dispo.',
    why: 'Teure Schulden (Dispo, Kreditkarte, Ratenkredit) kosten oft mehr Zinsen, als jede sichere Geldanlage bringt. Sie sollten zuerst getilgt werden.',
  },
  {
    id: 'tagesgeld',
    term: 'Tagesgeld',
    what: 'Ein Sparkonto mit Zinsen, auf das du jederzeit zugreifen kannst. Bis 100.000 € pro Bank gesetzlich abgesichert.',
    why: 'Der klassische Ort für den Notgroschen und für Geld, das du in den nächsten Jahren brauchst.',
    link: { path: '/knowledge/anlageformen', label: 'Anlageformen vergleichen' },
  },
  {
    id: 'festgeld',
    term: 'Festgeld',
    what: 'Geld wird für eine feste Zeit (z. B. 1 Jahr) zu einem festen Zins angelegt. Vorher kommst du nicht heran.',
    why: 'Für Geld, das du sicher erst zu einem bekannten Zeitpunkt brauchst – oft mit etwas mehr Zinsen als Tagesgeld.',
  },
  {
    id: 'depot',
    term: 'Depot',
    what: 'Ein Konto für Wertpapiere wie Aktien, ETFs oder Anleihen. Der Wert schwankt mit den Kursen.',
    why: 'Langfristig (10+ Jahre) bieten breit gestreute Aktien-ETFs historisch deutlich höhere Erträge als Sparkonten – mit zwischenzeitlichen Schwankungen.',
    link: { path: '/wealth/depot', label: 'Depot öffnen' },
  },
  {
    id: 'etf',
    term: 'ETF',
    what: 'Ein börsengehandelter Fonds, der einen Index nachbildet – z. B. die 1.500 größten Unternehmen der Welt. Mit einem ETF kaufst du alle auf einmal.',
    why: 'Günstig, breit gestreut und einfach – deshalb für viele Menschen der Standard für langfristiges Sparen.',
    link: { path: '/knowledge/anlageformen', label: 'Anlageformen vergleichen' },
  },
  {
    id: 'sparplan',
    term: 'Sparplan',
    what: 'Du legst jeden Monat automatisch einen festen Betrag an, z. B. 100 € in einen ETF.',
    why: 'Regelmäßig und automatisch sparen ist der einfachste Weg, Vermögen aufzubauen – ohne den „richtigen Zeitpunkt“ finden zu müssen.',
    link: { path: '/simulations/plan', label: 'Sparplan berechnen' },
  },
  {
    id: 'zinseszins',
    term: 'Zinseszins',
    what: 'Erträge, die wieder angelegt werden, bringen selbst wieder Erträge. Dadurch wächst Geld mit der Zeit immer schneller.',
    why: 'Deshalb ist früh anfangen oft wichtiger als hohe Beträge.',
    link: { path: '/knowledge', label: 'Zinseszins-Rechner' },
  },
  {
    id: 'rendite',
    term: 'Rendite',
    what: 'Der Ertrag einer Geldanlage pro Jahr in Prozent – Zinsen, Dividenden und Kursgewinne zusammen.',
    why: 'Mehr Rendite gibt es nie ohne mehr Risiko. Hohe versprochene Renditen ohne Risiko sind ein Warnsignal.',
  },
  {
    id: 'inflation',
    term: 'Inflation',
    what: 'Preise steigen über die Zeit. Dadurch kannst du dir für denselben Betrag später weniger kaufen.',
    why: 'Geld, das ohne Zinsen herumliegt, verliert jedes Jahr an Wert. Die Rechner zeigen deshalb auch „reale“ Werte (nach Inflation).',
    good: 'Langfristiges Ziel der EZB: 2 % pro Jahr.',
  },
  {
    id: 'entnahme',
    term: 'Entnahmeplan',
    what: 'Du entnimmst regelmäßig Geld aus deinem Vermögen, z. B. im Ruhestand – der Rest bleibt angelegt.',
    why: 'Der Rechner zeigt, wie lange ein Vermögen bei einer bestimmten monatlichen Entnahme reicht.',
    link: { path: '/simulations/withdrawal', label: 'Entnahme berechnen' },
  },
  {
    id: 'zielaufteilung',
    term: 'Zielaufteilung',
    what: 'Wie dein Depot aufgeteilt sein soll, z. B. 70 % Aktien-ETF und 30 % sichere Anlagen.',
    why: 'Die Aufteilung bestimmt, wie stark dein Vermögen schwankt. Die App zeigt dir, wenn die tatsächliche Aufteilung davon abweicht.',
  },
  {
    id: 'rebalancing',
    term: 'Rebalancing',
    what: 'Die tatsächliche Aufteilung wieder an die Zielaufteilung anpassen – am einfachsten, indem neues Geld in den Teil fließt, der zu klein geworden ist.',
    why: 'Hält das Risiko so, wie du es geplant hast.',
  },
  {
    id: 'sparerpauschbetrag',
    term: 'Sparerpauschbetrag',
    what: 'Bis 1.000 € Kapitalerträge pro Person und Jahr (Paare 2.000 €) sind steuerfrei.',
    why: 'Damit die Bank keine Steuern abzieht, musst du ihr einen Freistellungsauftrag geben.',
    link: { path: '/knowledge/steuern', label: 'Steuern einfach erklärt' },
  },
  {
    id: 'freistellungsauftrag',
    term: 'Freistellungsauftrag',
    what: 'Ein Formular bei deiner Bank, mit dem du festlegst, wie viel deines Sparerpauschbetrags dort genutzt werden soll.',
    why: 'Ohne Freistellungsauftrag zieht die Bank auf alle Zinsen und Erträge sofort Steuern ab.',
    link: { path: '/knowledge/steuern', label: 'Steuern einfach erklärt' },
  },
  {
    id: 'vorabpauschale',
    term: 'Vorabpauschale',
    what: 'Eine jährliche Steuer-Vorauszahlung auf Fonds und ETFs, die Erträge nicht ausschütten. Sie wird mit dem Freibetrag verrechnet.',
    why: 'Sorgt im Januar ggf. für eine kleine Abbuchung vom Verrechnungskonto. Der Rechner schätzt die Höhe.',
    link: { path: '/simulations/tax', label: 'Vorabpauschale schätzen' },
  },
  {
    id: 'teilfreistellung',
    term: 'Teilfreistellung',
    what: 'Bei Aktienfonds sind 30 % der Erträge steuerfrei, bei Mischfonds 15 %.',
    why: 'Senkt die Steuer auf Fonds-Erträge.',
    link: { path: '/knowledge/steuern', label: 'Steuern einfach erklärt' },
  },
  {
    id: 'ter',
    term: 'TER (laufende Kosten)',
    what: 'Die jährlichen Kosten eines Fonds in Prozent, z. B. 0,2 %. Sie werden automatisch vom Fondsvermögen abgezogen.',
    why: 'Kosten schmälern die Rendite jedes Jahr. Über Jahrzehnte macht schon 1 % Unterschied viel aus.',
    good: 'Breite Index-ETFs: meist unter 0,3 %.',
  },
  {
    id: 'zinstreppe',
    term: 'Zinstreppe',
    what: 'Geld wird auf mehrere Festgelder mit unterschiedlichen Laufzeiten verteilt (z. B. 1, 2 und 3 Jahre). Jedes Jahr wird ein Teil frei.',
    why: 'Kombiniert höhere Festgeld-Zinsen mit regelmäßiger Verfügbarkeit.',
  },
];

const byId = new Map(GLOSSARY.map((g) => [g.id, g]));

export function glossaryEntry(id: string): GlossaryEntry | undefined {
  return byId.get(id);
}
