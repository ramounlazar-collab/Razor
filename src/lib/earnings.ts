/**
 * Merged earnings view: Yahoo calendarEvents earnings dates for watchlist
 * tickers plus manual rows from earnings_overrides. Manual override WINS on
 * conflict (Yahoo's ASX earnings dates are unreliable).
 */
import { listEarningsOverrides, listWatchlist } from "@/db/queries";
import { getEarningsCalendar } from "./marketdata";
import { daysBetween } from "./cgt";

export interface MergedEarnings {
  ticker: string;
  companyName: string | null;
  watchlistItemId: number;
  nextReportDate: string | null; // ISO date
  periodLabel: string | null;
  source: "manual" | "fmp" | "none";
  daysUntil: number | null;
}

export async function getMergedEarnings(): Promise<MergedEarnings[]> {
  const items = listWatchlist("active");
  const overrides = listEarningsOverrides();
  const overrideByTicker = new Map(overrides.map((o) => [o.ticker, o]));

  const today = new Date().toISOString().slice(0, 10);
  const horizon = new Date();
  horizon.setMonth(horizon.getMonth() + 6);
  const to = horizon.toISOString().slice(0, 10);

  const tickers = items.map((i) => i.ticker);
  const calendar = await getEarningsCalendar(today, to, tickers);

  // Earliest upcoming FMP date per ticker.
  const fmpNext = new Map<string, string>();
  for (const row of calendar) {
    if (row.date < today) continue;
    const cur = fmpNext.get(row.symbol);
    if (!cur || row.date < cur) fmpNext.set(row.symbol, row.date);
  }

  return items.map((item) => {
    const override = overrideByTicker.get(item.ticker);
    let nextReportDate: string | null;
    let periodLabel: string | null;
    let source: MergedEarnings["source"];

    if (override) {
      nextReportDate = override.nextReportDate;
      periodLabel = override.periodLabel;
      source = "manual";
    } else if (fmpNext.has(item.ticker)) {
      nextReportDate = fmpNext.get(item.ticker)!;
      periodLabel = null;
      source = "fmp";
    } else {
      nextReportDate = null;
      periodLabel = null;
      source = "none";
    }

    const daysUntil = nextReportDate ? daysBetween(today, nextReportDate) : null;
    return {
      ticker: item.ticker,
      companyName: item.companyName,
      watchlistItemId: item.id,
      nextReportDate,
      periodLabel,
      source,
      daysUntil,
    };
  });
}
