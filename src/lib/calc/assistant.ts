import { addMonths, formatMonth, monthOf, type IsoDate } from '../dates';
import type { Account, Goal, Settings } from '../types';
import { isLiabilityAccount } from './common';

export type StepStatus = 'open' | 'done' | 'na' | 'later';

export interface Step {
  id: 'debt' | 'emergency' | 'midterm' | 'employer' | 'etf' | 'allowance';
  title: string;
  detail: string;
  status: StepStatus;
  /** automatisch ermittelt oder vom Nutzer gesetzt */
  manual: boolean;
  article: string;
  question?: boolean;
}

export interface AssistantInput {
  accounts: Account[];
  balances: Map<string, number>;
  emergencyCurrent: number;
  emergencyTarget: number;
  livingKnown: boolean;
  freeSavings: number;
  goals: { goal: Goal; remaining: number }[];
  settings: Settings;
  today: IsoDate;
  fmt: (c: number) => string;
}

export function runAssistant(i: AssistantInput): Step[] {
  const steps: Step[] = [];
  const manual = (id: Step['id']) => i.settings.checklist[id];

  // 1. Teure Schulden
  const debts = i.accounts.filter((a) => !a.archived && (isLiabilityAccount(a) || a.type === 'giro') && (i.balances.get(a.id) ?? 0) < 0);
  const debtSum = debts.reduce((s, a) => s + (i.balances.get(a.id) ?? 0), 0);
  const dispo = debts.some((a) => a.type === 'giro');
  steps.push({
    id: 'debt',
    title: 'Teure Schulden zuerst tilgen',
    detail: debts.length
      ? `${debts.map((a) => a.name).join(', ')}: zusammen ${i.fmt(-debtSum)} im Minus${dispo ? ' (Dispo-Nutzung)' : ''}. Dispo- und Kreditkartenzinsen sind meist höher als jede sichere Rendite.`
      : 'Keine Kreditkarten-, Kredit- oder Dispo-Salden im Minus erkannt.',
    status: debts.length ? 'open' : 'done',
    manual: false,
    article: 'grundprinzipien',
  });

  // 2. Notgroschen
  const gap = i.emergencyTarget - i.emergencyCurrent;
  let emergencyDetail: string;
  if (!i.livingKnown) emergencyDetail = 'Importiere Buchungen oder lege Fixkosten an, damit das Notgroschen-Ziel berechnet werden kann.';
  else if (gap <= 0) emergencyDetail = `Ziel von ${i.fmt(i.emergencyTarget)} erreicht.`;
  else if (i.freeSavings > 0) {
    const months = Math.ceil(gap / i.freeSavings);
    emergencyDetail = `Es fehlen ${i.fmt(gap)} bis ${i.fmt(i.emergencyTarget)}. Mit deiner freien Sparrate von ${i.fmt(i.freeSavings)}/Monat wäre das Ziel in etwa ${months} ${months === 1 ? 'Monat' : 'Monaten'} (etwa ${formatMonth(addMonths(monthOf(i.today), months))}) erreicht. Geeignet: Tagesgeld.`;
  } else emergencyDetail = `Es fehlen ${i.fmt(gap)} bis ${i.fmt(i.emergencyTarget)}. Aktuell bleibt keine freie Sparrate – prüfe Fixkosten und variable Ausgaben.`;
  steps.push({
    id: 'emergency',
    title: 'Notgroschen auf Tagesgeld aufbauen',
    detail: emergencyDetail,
    status: !i.livingKnown ? 'open' : gap <= 0 ? 'done' : 'open',
    manual: false,
    article: 'anlageformen',
  });

  // 3. Größere Ausgaben in 1–5 Jahren
  const horizon = addMonths(monthOf(i.today), 60);
  const mid = i.goals.filter((g) => g.goal.kind !== 'emergency' && g.goal.targetDate && monthOf(g.goal.targetDate) <= horizon && g.remaining > 0);
  steps.push({
    id: 'midterm',
    title: 'Bekannte Ausgaben der nächsten 1–5 Jahre sicher parken',
    detail: mid.length
      ? `${mid.map((g) => g.goal.name).join(', ')}: Geld mit festem Termin gehört eher auf Tages- oder Festgeld bzw. in eine Zinstreppe als in schwankende Anlagen.`
      : 'Keine Sparziele mit Zieldatum in den nächsten 5 Jahren.',
    status: mid.length ? 'open' : 'na',
    manual: false,
    article: 'grundprinzipien',
  });

  // 4. Arbeitgeber-Leistungen
  const eb = i.settings.employerBenefits;
  steps.push({
    id: 'employer',
    title: 'Arbeitgeber-Leistungen prüfen',
    detail: eb === 'unknown'
      ? 'Zahlt dein Arbeitgeber vermögenswirksame Leistungen oder einen Zuschuss zur betrieblichen Altersvorsorge?'
      : eb === 'yes'
        ? 'Nutze die Leistungen deines Arbeitgebers – ein Zuschuss ist geschenktes Geld. Prüfe Kosten und Bedingungen des Vertrags.'
        : 'Dein Arbeitgeber bietet keine solchen Leistungen an.',
    status: eb === 'no' ? 'na' : 'open',
    manual: false,
    article: 'anlageformen',
    question: eb === 'unknown',
  });

  // 5. ETF-Sparplan
  const prereq = steps.slice(0, 3).every((s) => s.status === 'done' || s.status === 'na' || manual(s.id));
  steps.push({
    id: 'etf',
    title: 'Langfristig: breit gestreuten ETF-Sparplan erwägen',
    detail: i.freeSavings <= 0
      ? 'Aktuell bleibt keine freie Sparrate.'
      : prereq
        ? `Für Geld, das du 10–15 Jahre oder länger nicht brauchst, kann ein breit gestreuter Aktien-ETF-Sparplan sinnvoll sein (Schwankungen von 30–50 % sind möglich). Ab 1.1.2027 lohnt ein Blick auf das neue Altersvorsorgedepot mit staatlichen Zulagen.`
        : 'Erst sinnvoll, wenn Schulden getilgt, der Notgroschen steht und kurzfristige Ziele abgesichert sind.',
    status: i.freeSavings <= 0 ? 'na' : prereq ? 'open' : 'later',
    manual: false,
    article: 'anlageformen',
  });

  // 6. Freistellungsaufträge
  const allowance = i.settings.jointAssessment ? '2.000 €' : '1.000 €';
  steps.push({
    id: 'allowance',
    title: 'Freistellungsaufträge verteilen',
    detail: `Verteile deinen Sparerpauschbetrag (${allowance}) per Freistellungsauftrag auf die Banken, bei denen du Zinsen oder Erträge erwartest – sonst wird Abgeltungsteuer einbehalten.`,
    status: 'open',
    manual: false,
    article: 'steuern',
  });

  // Manuelle Markierungen anwenden
  for (const s of steps) {
    const m = manual(s.id);
    if (m) { s.status = m; s.manual = true; }
  }
  return steps;
}

export const firstOpen = (steps: Step[]) => steps.find((s) => s.status === 'open') ?? null;
