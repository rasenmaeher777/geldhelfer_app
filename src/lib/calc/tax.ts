import type { AppConfig } from '../marketData';
import type { FundType } from '../types';

export interface VorabInput {
  /** Wert zum Jahresanfang (Cent) */
  valueStart: number;
  /** Wert zum Jahresende (Cent) */
  valueEnd: number;
  /** Ausschüttungen im Jahr (Cent) */
  distributions: number;
  basiszins: number;
  fundType: FundType;
  /** noch freier Sparerpauschbetrag (Cent) */
  allowanceLeft: number;
  /** Kirchensteuersatz 0, 0.08, 0.09 */
  churchRate: number;
  tax: AppConfig['tax'];
}

export interface VorabResult {
  basisertrag: number;
  vorabpauschale: number;
  teilfreistellung: number;
  taxable: number;
  allowanceUsed: number;
  taxableAfterAllowance: number;
  abgeltung: number;
  soli: number;
  church: number;
  totalTax: number;
}

const tfRate = (t: AppConfig['tax'], f: FundType) =>
  f === 'aktienfonds' ? t.teilfreistellung.aktienfonds : f === 'mischfonds' ? t.teilfreistellung.mischfonds : t.teilfreistellung.sonstige;

/**
 * Vorabpauschale-Schätzung (Cent, gerundet auf Cent):
 * Basisertrag = Wert Jahresanfang × Basiszins × 0,7
 * Vorabpauschale = max(0, min(Basisertrag, Wertzuwachs + Ausschüttungen) − Ausschüttungen)
 * Teilfreistellung je Fondsart, dann Sparerpauschbetrag, dann Abgeltungsteuer + Soli (+ KiSt).
 */
export function estimateVorabpauschale(i: VorabInput): VorabResult {
  const basisertrag = Math.round(i.valueStart * i.basiszins * 0.7);
  const gain = i.valueEnd - i.valueStart + i.distributions;
  const vorab = Math.max(0, Math.min(basisertrag, Math.max(0, gain)) - i.distributions);
  const tf = Math.round(vorab * tfRate(i.tax, i.fundType));
  const taxable = vorab - tf;
  const allowanceUsed = Math.min(Math.max(0, i.allowanceLeft), taxable);
  const rest = taxable - allowanceUsed;
  // Mit Kirchensteuer: ESt = Ertrag ÷ (4 + KiSt-Satz); ohne: 25 %
  const k = i.churchRate;
  const abgeltungRaw = k > 0 ? rest / (4 + k) : rest * i.tax.abgeltung;
  const abgeltung = Math.round(abgeltungRaw);
  const soli = Math.round(abgeltungRaw * i.tax.soli);
  const church = Math.round(abgeltungRaw * k);
  return {
    basisertrag, vorabpauschale: vorab, teilfreistellung: tf, taxable, allowanceUsed,
    taxableAfterAllowance: rest, abgeltung, soli, church, totalTax: abgeltung + soli + church,
  };
}
