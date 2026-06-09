/**
 * Server-side assembly of enriched watchlist rows + dashboard aggregates.
 * Pulls everything through the market-data layer; never invents values.
 */
import { listWatchlist } from "@/db/queries";
import type { WatchlistItem } from "@/db/schema";
import {
  getAudUsd,
  getBenchmark,
  getHistorical,
  getQuote,
  getQuotes,
  type BenchmarkInfo,
  type HistPoint,
  type Quote,
} from "./marketdata";
import { convertToAud } from "./currency";
import { activeSpread, pctChange, upsideToPtPct } from "./performance";

export interface EnrichedRow {
  item: WatchlistItem;
  quote: Quote | null;
  priceNative: number | null;
  dayChangePct: number | null;
  priceAud: number | null;
  upsidePct: number | null; // to PT, currency-normalised (AUD basis)
  sinceAddedNativePct: number | null;
  sinceAddedAudPct: number | null;
  benchmarkPct: number | null; // benchmark return over the same since-added window
  spreadPct: number | null; // name AUD return − benchmark return
  baseNative: number | null; // price basis on date_added (stored or historical)
}

export interface DashboardData {
  rows: EnrichedRow[];
  benchmark: BenchmarkInfo;
  audUsd: number | null;
  lastUpdated: string; // ISO timestamp
}

/** First close on or after `date` in an ascending series; null if none. */
function closeOnOrAfter(points: HistPoint[], date: string): number | null {
  for (const p of points) {
    if (p.date >= date) return p.close;
  }
  return null;
}

export async function getDashboardData(status: "active" | "archived" = "active"): Promise<DashboardData> {
  const items = listWatchlist(status);
  const tickers = items.map((i) => i.ticker);

  const today = new Date().toISOString().slice(0, 10);
  const earliest = items.reduce((min, i) => (i.dateAdded < min ? i.dateAdded : min), today);

  // Batch the headline market data.
  const [quotes, audUsd, benchmark] = await Promise.all([
    getQuotes(tickers),
    getAudUsd(),
    getBenchmark(),
  ]);

  // Benchmark & FX history once, over the widest window, for since-added math.
  const [benchHist, fxHist] = await Promise.all([
    getHistorical(benchmark.symbol, earliest, today),
    getHistorical("AUDUSD", earliest, today),
  ]);
  const benchNow = benchmark.quote?.price ?? null;

  const rows: EnrichedRow[] = items.map((item) => {
    const quote = quotes[item.ticker] ?? null;
    const priceNative = quote?.price ?? null;
    const dayChangePct = quote?.changesPercentage ?? null;
    const priceAud = convertToAud(priceNative, item.currency, audUsd);

    // Upside to PT, normalised to AUD so PT currency differences don't distort.
    const ptAud = convertToAud(item.priceTarget, item.ptCurrency, audUsd);
    const upsidePct = upsideToPtPct(priceAud, ptAud);

    return {
      item,
      quote,
      priceNative,
      dayChangePct,
      priceAud,
      upsidePct,
      sinceAddedNativePct: null,
      sinceAddedAudPct: null,
      benchmarkPct: null,
      spreadPct: null,
      baseNative: item.priceAtAdd ?? null,
    } as EnrichedRow;
  });

  // Per-name since-added performance using stored price_at_add or historical close.
  await Promise.all(
    rows.map(async (row) => {
      const { item } = row;
      // Base native price on date_added: prefer the captured price, else FMP history.
      let baseNative = item.priceAtAdd ?? null;
      if (baseNative == null) {
        const nameHist = await getHistorical(item.ticker, item.dateAdded, today);
        baseNative = closeOnOrAfter(nameHist, item.dateAdded);
      }
      row.baseNative = baseNative;

      row.sinceAddedNativePct = pctChange(row.priceNative, baseNative);

      // AUD since-added uses FX both at the start and now.
      const fxAtAdd = closeOnOrAfter(fxHist, item.dateAdded);
      const baseAud = convertToAud(baseNative, item.currency, fxAtAdd);
      row.sinceAddedAudPct = pctChange(row.priceAud, baseAud);

      // Benchmark over the same window (benchmark is in AUD already).
      const benchBase = closeOnOrAfter(benchHist, item.dateAdded);
      row.benchmarkPct = pctChange(benchNow, benchBase);

      // Active-vs-benchmark spread on a like-for-like AUD basis.
      row.spreadPct = activeSpread(row.sinceAddedAudPct, row.benchmarkPct);
    }),
  );

  return { rows, benchmark, audUsd, lastUpdated: new Date().toISOString() };
}

export interface DashboardKpis {
  activeCount: number;
  avgUpsidePct: number | null;
  best: EnrichedRow | null;
  worst: EnrichedRow | null;
  audUsd: number | null;
}

export function computeKpis(data: DashboardData): DashboardKpis {
  const { rows } = data;
  const ratedUpsides = rows
    .filter((r) => r.item.rating && r.item.priceTarget != null && r.upsidePct != null)
    .map((r) => r.upsidePct as number);
  const avgUpsidePct =
    ratedUpsides.length > 0 ? ratedUpsides.reduce((a, b) => a + b, 0) / ratedUpsides.length : null;

  const withSpread = rows.filter((r) => r.spreadPct != null);
  let best: EnrichedRow | null = null;
  let worst: EnrichedRow | null = null;
  for (const r of withSpread) {
    if (!best || (r.spreadPct as number) > (best.spreadPct as number)) best = r;
    if (!worst || (r.spreadPct as number) < (worst.spreadPct as number)) worst = r;
  }

  return {
    activeCount: rows.length,
    avgUpsidePct,
    best,
    worst,
    audUsd: data.audUsd,
  };
}

export { getQuote };
