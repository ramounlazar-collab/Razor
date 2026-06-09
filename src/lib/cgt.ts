/**
 * Australian CGT parcel calculations. Pure, no side effects.
 *
 * NOTE: planning context only — not tax advice. The 12-month CGT discount
 * eligibility is computed on the standard "held for at least 12 months"
 * basis (the discount applies to a CGT event occurring after the 12-month
 * anniversary of acquisition; the acquisition day itself is excluded).
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Proposed CGT reform commencement date this app counts down to. */
export const REFORM_DATE = "2027-07-01";

function parseDate(d: string): Date {
  // Treat as a UTC midnight date to avoid timezone drift in day math.
  return new Date(`${d}T00:00:00Z`);
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.floor((parseDate(toISO).getTime() - parseDate(fromISO).getTime()) / MS_PER_DAY);
}

/** Holding period in days, from acquisition to `asOf` (today by default). */
export function holdingPeriodDays(acquisitionDate: string, asOf: string): number {
  return daysBetween(acquisitionDate, asOf);
}

/**
 * Date on which the parcel first becomes eligible for the 50% CGT discount:
 * the day after the 12-month anniversary of acquisition (acquisition day
 * excluded). Returns ISO YYYY-MM-DD.
 */
export function discountEligibilityDate(acquisitionDate: string): string {
  const d = parseDate(acquisitionDate);
  const anniversary = new Date(Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate()));
  anniversary.setUTCDate(anniversary.getUTCDate() + 1); // day after the anniversary
  return anniversary.toISOString().slice(0, 10);
}

export interface CgtComputation {
  holdingDays: number;
  eligibilityDate: string;
  isDiscountEligible: boolean;
  daysUntilEligible: number; // 0 once eligible
  marketValueAud: number | null;
  unrealisedGainAud: number | null;
}

/**
 * Compute live CGT metrics for a parcel.
 * @param priceAud  current price per unit in AUD (already converted). null → values unavailable.
 */
export function computeParcel(
  units: number,
  acquisitionDate: string,
  costBaseAud: number,
  priceAud: number | null,
  asOf: string,
): CgtComputation {
  const holdingDays = holdingPeriodDays(acquisitionDate, asOf);
  const eligibilityDate = discountEligibilityDate(acquisitionDate);
  const isDiscountEligible = asOf >= eligibilityDate;
  const daysUntilEligible = isDiscountEligible ? 0 : Math.max(0, daysBetween(asOf, eligibilityDate));

  const marketValueAud = priceAud != null && Number.isFinite(priceAud) ? units * priceAud : null;
  const unrealisedGainAud = marketValueAud != null ? marketValueAud - costBaseAud : null;

  return { holdingDays, eligibilityDate, isDiscountEligible, daysUntilEligible, marketValueAud, unrealisedGainAud };
}

/** Days until the proposed reform commencement date (negative if past). */
export function daysUntilReform(asOf: string): number {
  return daysBetween(asOf, REFORM_DATE);
}
