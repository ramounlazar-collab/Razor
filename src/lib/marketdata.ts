/**
 * Market data layer — the ONLY place the app talks to a market-data provider.
 *
 * Backed by yahoo-finance2 (no API key required). The exported types and
 * function signatures are identical to the previous FMP layer so nothing
 * downstream changes.
 * - Server-side only. Never import this from a client component.
 * - In-memory response cache with TTLs (quotes 5 min; profile/calendar/
 *   historical 24 h) to be polite to Yahoo and keep the UI snappy.
 * - Failures never throw to callers: helpers return null / empty so the UI can
 *   render an explicit "data unavailable" state instead of invented numbers.
 */
import YahooFinance from "yahoo-finance2";

const QUOTE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const LONG_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (profile, calendar, historical)

// ── Types (unchanged consumer-facing shape) ───────────────────────────────
export interface Quote {
  symbol: string;
  name: string | null;
  price: number | null;
  changesPercentage: number | null; // day change % (already a percentage)
  change: number | null;
  dayLow: number | null;
  dayHigh: number | null;
  yearHigh: number | null; // 52-week high
  yearLow: number | null; // 52-week low
  previousClose: number | null;
  open: number | null;
  exchange: string | null;
  timestamp: number | null;
}

export interface Profile {
  symbol: string;
  companyName: string | null;
  currency: string | null;
  exchangeShortName: string | null;
  exchange: string | null;
  industry: string | null;
  sector: string | null;
  country: string | null;
  description: string | null;
}

export interface HistPoint {
  date: string; // YYYY-MM-DD
  close: number;
}

export interface EarningsRow {
  symbol: string;
  date: string; // report date YYYY-MM-DD
  epsEstimated: number | null;
  revenueEstimated: number | null;
  fiscalDateEnding: string | null;
}

export interface BenchmarkInfo {
  symbol: string; // the symbol actually in use
  label: string; // human label
  isFallback: boolean; // retained for the UI; always false now (^AXJO direct)
  quote: Quote | null;
}

// ── yahoo-finance2 client (singleton across hot reloads) ───────────────────
const globalForYf = globalThis as unknown as { __yf?: InstanceType<typeof YahooFinance> };
const yf =
  globalForYf.__yf ??
  new YahooFinance({
    // Suppress the console survey/RIP notices; keep validation non-fatal.
    suppressNotices: ["yahooSurvey", "ripHistorical"],
    validation: { logErrors: false, logOptionsErrors: false },
  });
globalForYf.__yf = yf;

// validateResult:false guards against Yahoo adding/changing fields — a schema
// drift returns data instead of throwing.
const MODULE_OPTS = { validateResult: false } as const;

// ── In-memory cache (survives dev hot reloads) ─────────────────────────────
interface CacheEntry {
  expires: number;
  value: unknown;
}
const globalForCache = globalThis as unknown as { __mdCache?: Map<string, CacheEntry> };
const cache = globalForCache.__mdCache ?? new Map<string, CacheEntry>();
globalForCache.__mdCache = cache;

function getCached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  if (hit) cache.delete(key);
  return undefined;
}
function setCached(key: string, value: unknown, ttl: number) {
  cache.set(key, { value, expires: Date.now() + ttl });
}

/** Clear cached quotes/FX/benchmark so the next read hits Yahoo. */
export function invalidateQuotes() {
  for (const key of cache.keys()) {
    if (key.startsWith("quote:") || key.startsWith("forex:") || key.startsWith("benchmark:")) {
      cache.delete(key);
    }
  }
}

// Map app-internal symbols to Yahoo conventions. ASX (.AX) and US tickers are
// already Yahoo-native; FX uses the "=X" suffix.
function toYahooSymbol(symbol: string): string {
  if (symbol.toUpperCase() === "AUDUSD") return "AUDUSD=X";
  return symbol;
}

function toIsoDate(d: Date | string | number): string {
  return new Date(d).toISOString().slice(0, 10);
}

// ── Raw Yahoo shapes (subset we read) ──────────────────────────────────────
interface RawYQuote {
  symbol: string;
  shortName?: string;
  longName?: string;
  regularMarketPrice?: number;
  regularMarketChangePercent?: number;
  regularMarketChange?: number;
  regularMarketDayLow?: number;
  regularMarketDayHigh?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  regularMarketPreviousClose?: number;
  regularMarketOpen?: number;
  fullExchangeName?: string;
  exchange?: string;
  regularMarketTime?: Date | string;
  currency?: string;
}

function num(v: number | undefined | null): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function normalizeQuote(r: RawYQuote): Quote {
  return {
    symbol: r.symbol,
    name: r.shortName ?? r.longName ?? null,
    price: num(r.regularMarketPrice),
    changesPercentage: num(r.regularMarketChangePercent),
    change: num(r.regularMarketChange),
    dayLow: num(r.regularMarketDayLow),
    dayHigh: num(r.regularMarketDayHigh),
    yearHigh: num(r.fiftyTwoWeekHigh),
    yearLow: num(r.fiftyTwoWeekLow),
    previousClose: num(r.regularMarketPreviousClose),
    open: num(r.regularMarketOpen),
    exchange: r.fullExchangeName ?? r.exchange ?? null,
    timestamp: r.regularMarketTime ? Math.floor(new Date(r.regularMarketTime).getTime() / 1000) : null,
  };
}

// ── Quotes (batch) ─────────────────────────────────────────────────────────
export async function getQuotes(symbols: string[]): Promise<Record<string, Quote | null>> {
  const out: Record<string, Quote | null> = {};
  const missing: string[] = [];
  for (const s of symbols) {
    const cached = getCached<Quote | null>(`quote:${s}`);
    if (cached !== undefined) out[s] = cached;
    else missing.push(s);
  }
  if (missing.length > 0) {
    const bySymbol = new Map<string, RawYQuote>();
    try {
      const ySymbols = missing.map(toYahooSymbol);
      const res = (await yf.quote(ySymbols, {}, MODULE_OPTS)) as unknown as RawYQuote | RawYQuote[];
      const arr = Array.isArray(res) ? res : res ? [res] : [];
      for (const q of arr) if (q && q.symbol) bySymbol.set(q.symbol, q);
    } catch (err) {
      console.warn("[marketdata] quote batch failed:", (err as Error).message);
    }
    for (const s of missing) {
      const r = bySymbol.get(toYahooSymbol(s)) ?? bySymbol.get(s);
      const value = r ? normalizeQuote(r) : null;
      out[s] = value;
      setCached(`quote:${s}`, value, QUOTE_TTL_MS);
    }
  }
  return out;
}

export async function getQuote(symbol: string): Promise<Quote | null> {
  return (await getQuotes([symbol]))[symbol] ?? null;
}

// ── FX: AUDUSD (USD per 1 AUD) ─────────────────────────────────────────────
export async function getAudUsd(): Promise<number | null> {
  const cached = getCached<number | null>("forex:AUDUSD");
  if (cached !== undefined) return cached;
  let price: number | null = null;
  try {
    const res = (await yf.quote("AUDUSD=X", {}, MODULE_OPTS)) as unknown as RawYQuote;
    price = num(res?.regularMarketPrice);
  } catch (err) {
    console.warn("[marketdata] AUDUSD quote failed:", (err as Error).message);
  }
  setCached("forex:AUDUSD", price, QUOTE_TTL_MS);
  return price;
}

// ── Benchmark: ^AXJO (S&P/ASX 200), no fallback ────────────────────────────
const BENCHMARK_SYMBOL = "^AXJO";

export async function getBenchmark(): Promise<BenchmarkInfo> {
  const cached = getCached<BenchmarkInfo>("benchmark:info");
  if (cached !== undefined) return cached;
  const quote = await getQuote(BENCHMARK_SYMBOL);
  const info: BenchmarkInfo = {
    symbol: BENCHMARK_SYMBOL,
    label: "S&P/ASX 200 (^AXJO)",
    isFallback: false,
    quote,
  };
  setCached("benchmark:info", info, QUOTE_TTL_MS);
  return info;
}

// ── Company profile ────────────────────────────────────────────────────────
interface RawAssetProfile {
  industry?: string;
  sector?: string;
  country?: string;
  longBusinessSummary?: string;
}
interface RawPriceModule {
  currency?: string;
  exchangeName?: string;
  exchange?: string;
  shortName?: string;
  longName?: string;
}

export async function getProfile(symbol: string): Promise<Profile | null> {
  const cacheKey = `profile:${symbol}`;
  const cached = getCached<Profile | null>(cacheKey);
  if (cached !== undefined) return cached;
  let value: Profile | null = null;
  try {
    const res = (await yf.quoteSummary(
      toYahooSymbol(symbol),
      { modules: ["assetProfile", "price"] },
      MODULE_OPTS,
    )) as unknown as { assetProfile?: RawAssetProfile; price?: RawPriceModule };
    const ap = res?.assetProfile;
    const pr = res?.price;
    if (ap || pr) {
      value = {
        symbol,
        companyName: pr?.longName ?? pr?.shortName ?? null,
        currency: pr?.currency ?? null,
        exchangeShortName: pr?.exchange ?? null,
        exchange: pr?.exchangeName ?? pr?.exchange ?? null,
        industry: ap?.industry ?? null,
        sector: ap?.sector ?? null,
        country: ap?.country ?? null,
        description: ap?.longBusinessSummary ?? null,
      };
    }
  } catch (err) {
    console.warn(`[marketdata] profile ${symbol} failed:`, (err as Error).message);
  }
  setCached(cacheKey, value, LONG_TTL_MS);
  return value;
}

// ── Historical daily closes ────────────────────────────────────────────────
interface RawChartQuote {
  date: Date | string;
  close: number | null;
}

export async function getHistorical(symbol: string, from: string, to: string): Promise<HistPoint[]> {
  const cacheKey = `hist:${symbol}:${from}:${to}`;
  const cached = getCached<HistPoint[]>(cacheKey);
  if (cached !== undefined) return cached;
  let points: HistPoint[] = [];
  try {
    const res = (await yf.chart(
      toYahooSymbol(symbol),
      { period1: from, period2: to, interval: "1d" },
      MODULE_OPTS,
    )) as unknown as { quotes?: RawChartQuote[] };
    points = (res?.quotes ?? [])
      .filter((q) => typeof q.close === "number")
      .map((q) => ({ date: toIsoDate(q.date), close: q.close as number }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (err) {
    console.warn(`[marketdata] chart ${symbol} failed:`, (err as Error).message);
  }
  setCached(cacheKey, points, LONG_TTL_MS);
  return points;
}

/** Close on date_added (or the first trading day on/after it). null if none. */
export async function getCloseOnOrAfter(symbol: string, date: string): Promise<number | null> {
  const today = new Date().toISOString().slice(0, 10);
  const points = await getHistorical(symbol, date, today);
  return points.length > 0 ? points[0].close : null;
}

// ── Earnings dates (per symbol via calendarEvents) ─────────────────────────
interface RawCalendarEvents {
  earnings?: {
    earningsDate?: Array<Date | string>;
    earningsAverage?: number;
    revenueAverage?: number;
  };
}

/**
 * Next earnings date per symbol, filtered to the [from, to] window. Yahoo has
 * no date-range calendar endpoint, so we query calendarEvents per symbol
 * (cached 24 h). `symbols` is required in practice; without it we return [].
 */
export async function getEarningsCalendar(
  from: string,
  to: string,
  symbols?: string[],
): Promise<EarningsRow[]> {
  if (!symbols || symbols.length === 0) return [];
  const rows: EarningsRow[] = [];
  await Promise.all(
    symbols.map(async (symbol) => {
      const cacheKey = `earn:${symbol}`;
      let row = getCached<EarningsRow | null>(cacheKey);
      if (row === undefined) {
        row = null;
        try {
          const res = (await yf.quoteSummary(
            toYahooSymbol(symbol),
            { modules: ["calendarEvents"] },
            MODULE_OPTS,
          )) as unknown as RawCalendarEvents;
          const e = res?.earnings;
          const dates = (e?.earningsDate ?? []).map((d) => toIsoDate(d)).sort();
          const next = dates.find((d) => d >= from) ?? dates[dates.length - 1] ?? null;
          if (next) {
            row = {
              symbol,
              date: next,
              epsEstimated: num(e?.earningsAverage),
              revenueEstimated: num(e?.revenueAverage),
              fiscalDateEnding: null,
            };
          }
        } catch (err) {
          console.warn(`[marketdata] calendarEvents ${symbol} failed:`, (err as Error).message);
        }
        setCached(cacheKey, row, LONG_TTL_MS);
      }
      if (row && row.date >= from && row.date <= to) rows.push(row);
    }),
  );
  return rows;
}
