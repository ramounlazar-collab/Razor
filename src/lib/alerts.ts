/** Dashboard alert computation. Pure, no side effects. */

export type AlertType = "PT_PROXIMITY" | "PT_REACHED" | "EARNINGS_SOON" | "NEAR_52W_HIGH" | "NEAR_52W_LOW";

export interface Alert {
  type: AlertType;
  watchlistItemId: number;
  ticker: string;
  message: string;
}

export interface AlertInput {
  watchlistItemId: number;
  ticker: string;
  rating: string | null;
  price: number | null; // native currency
  priceTarget: number | null; // native PT currency (assumed same unit as price for proximity)
  yearHigh: number | null;
  yearLow: number | null;
  daysToEarnings: number | null; // null when unknown
}

export interface AlertThresholds {
  ptProximityPct: number; // a: within X% of PT
  highLowProximityPct: number; // d: within X% of 52-week high/low
  earningsWithinDays: number; // c: earnings within N days
}

export const DEFAULT_THRESHOLDS: AlertThresholds = {
  ptProximityPct: 5,
  highLowProximityPct: 2,
  earningsWithinDays: 7,
};

export function computeAlerts(inputs: AlertInput[], thresholds: AlertThresholds): Alert[] {
  const alerts: Alert[] = [];
  for (const it of inputs) {
    // (b) PT reached / exceeded — checked first; it supersedes proximity.
    if (it.price != null && it.priceTarget != null && it.priceTarget > 0 && it.price >= it.priceTarget) {
      alerts.push({
        type: "PT_REACHED",
        watchlistItemId: it.watchlistItemId,
        ticker: it.ticker,
        message: `Price target reached/exceeded (price ≥ PT).`,
      });
    } else if (
      // (a) within X% of PT (proximity relative to PT)
      it.price != null &&
      it.priceTarget != null &&
      it.priceTarget > 0 &&
      (Math.abs(it.price - it.priceTarget) / it.priceTarget) * 100 <= thresholds.ptProximityPct
    ) {
      const dist = (Math.abs(it.price - it.priceTarget) / it.priceTarget) * 100;
      alerts.push({
        type: "PT_PROXIMITY",
        watchlistItemId: it.watchlistItemId,
        ticker: it.ticker,
        message: `Within ${dist.toFixed(1)}% of price target (threshold ${thresholds.ptProximityPct}%).`,
      });
    }

    // (c) earnings within N days
    if (it.daysToEarnings != null && it.daysToEarnings >= 0 && it.daysToEarnings <= thresholds.earningsWithinDays) {
      alerts.push({
        type: "EARNINGS_SOON",
        watchlistItemId: it.watchlistItemId,
        ticker: it.ticker,
        message: `Earnings in ${it.daysToEarnings} day${it.daysToEarnings === 1 ? "" : "s"}.`,
      });
    }

    // (d) within X% of 52-week high or low
    if (it.price != null && it.yearHigh != null && it.yearHigh > 0) {
      const dist = (Math.abs(it.price - it.yearHigh) / it.yearHigh) * 100;
      if (dist <= thresholds.highLowProximityPct) {
        alerts.push({
          type: "NEAR_52W_HIGH",
          watchlistItemId: it.watchlistItemId,
          ticker: it.ticker,
          message: `Within ${dist.toFixed(1)}% of 52-week high.`,
        });
      }
    }
    if (it.price != null && it.yearLow != null && it.yearLow > 0) {
      const dist = (Math.abs(it.price - it.yearLow) / it.yearLow) * 100;
      if (dist <= thresholds.highLowProximityPct) {
        alerts.push({
          type: "NEAR_52W_LOW",
          watchlistItemId: it.watchlistItemId,
          ticker: it.ticker,
          message: `Within ${dist.toFixed(1)}% of 52-week low.`,
        });
      }
    }
  }
  return alerts;
}
