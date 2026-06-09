/**
 * FMP data layer — the ONLY place the app talks to Financial Modeling Prep.
 *
 * Everything market-data flows through here so the source can be swapped later.
 * - Server-side only. Never import this from a client component.
 * - In-memory response cache with TTLs (quotes 5 min; profiles/calendar/
 *   historical 24 h) to respect rate limits.
 * - Failures never throw to callers: helpers return null / empty so the UI can
 *   render an explicit "data unavailable" state instead of invented numbers.
 */

const BASE_URL = process.env.FMP_BASE_URL || "https://financialmodelingprep.com/api/v3";

const QUOTE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const LONG_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (profiles, calendar, historical)

// ── Types (subset of FMP payloads that the app consumes) ───────────────────
export interface Quote {
  symbol: string;
  name: string | null;
  price: number | null;
  changesPercentage: number | null; // day change %
  change: number | null;
  dayLow: number | null;
  dayHigh: number | null;
  yearHigh: number | null;
  yearLow: number | null;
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

// ── In-memory cache (survives dev hot reloads) ─────────────────────────────
interface CacheEntry {
  expires: number;
  value: unknown;
}
const globalForCache = globalThis as unknown as { __fmpCache?: Map<string, CacheEntry> };
const cache = globalForCache.__fmpCache ?? new Map<string, CacheEntry>();
globalForCache.__fmpCache = cache;

function getCached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  if (hit) cache.delete(key);
  return undefined;
}
function setCached(key: string, value: unknown, ttl: number) {
  cache.set(key, { value, expires: Date.now() + ttl });
}

/** Clear cached responses so the next read hits FMP. Used by manual refresh. */
export function invalidateQuotes() {
  for (const key of cache.keys()) {
    if (key.startsWith("quote:") || key.startsWith("forex:") || key.startsWith("benchmark:")) {
      cache.delete(key);
    }
  }
}

// ── Low-level fetch ────────────────────────────────────────────────────────
function apiKey(): string | null {
  return process.env.FMP_API_KEY?.trim() || null;
}

async function fmpFetch<T>(pathWithQuery: string): Promise<T | null> {
  const key = apiKey();
  if (!key) {
    console.warn("[fmp] FMP_API_KEY is not set — returning no data.");
    return null;
  }
  const sep = pathWithQuery.includes("?") ? "&" : "?";
  const url = `${BASE_URL}${pathWithQuery}${sep}apikey=${encodeURIComponent(key)}`;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timeout);
    if (!res.ok) {
      console.warn(`[fmp] ${pathWithQuery} → HTTP ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    console.warn(`[fmp] ${pathWithQuery} failed:`, (err as Error).message);
    return null;
  }
}

// ── Quotes (batch) ─────────────────────────────────────────────────────────
/**
 * Batch quote for many symbols. Returns a map keyed by symbol; a symbol maps to
 * null if FMP returned nothing for it. Cached per-symbol so partial reuse works.
 */
export async function getQuotes(symbols: string[]): Promise<Record<string, Quote | null>> {
  const out: Record<string, Quote | null> = {};
  const missing: string[] = [];
  for (const s of symbols) {
    const cached = getCached<Quote | null>(`quote:${s}`);
    if (cached !== undefined) out[s] = cached;
    else missing.push(s);
  }
  if (missing.length > 0) {
    const joined = encodeURIComponent(missing.join(","));
    const raw = await fmpFetch<RawQuote[]>(`/quote/${joined}`);
    const bySymbol = new Map<string, RawQuote>();
    for (const q of raw ?? []) bySymbol.set(q.symbol, q);
    for (const s of missing) {
      const r = bySymbol.get(s);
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
  const raw = await fmpFetch<RawQuote[]>(`/quote/AUDUSD`);
  const price = raw?.[0]?.price ?? null;
  setCached("forex:AUDUSD", price, QUOTE_TTL_MS);
  return price;
}

// ── Benchmark: ^AXJO with STW.AX fallback ──────────────────────────────────
export interface BenchmarkInfo {
  symbol: string; // the symbol actually in use
  label: string; // human label
  isFallback: boolean; // true when ^AXJO unavailable and STW.AX used
  quote: Quote | null;
}

const PRIMARY_BENCHMARK = "^AXJO";
const FALLBACK_BENCHMARK = "STW.AX";

export async function getBenchmark(): Promise<BenchmarkInfo> {
  const cached = getCached<BenchmarkInfo>("benchmark:info");
  if (cached !== undefined) return cached;

  const primary = await getQuote(PRIMARY_BENCHMARK);
  let info: BenchmarkInfo;
  if (primary && primary.price != null) {
    info = { symbol: PRIMARY_BENCHMARK, label: "S&P/ASX 200 (^AXJO)", isFallback: false, quote: primary };
  } else {
    const fallback = await getQuote(FALLBACK_BENCHMARK);
    info = {
      symbol: FALLBACK_BENCHMARK,
      label: "SPDR S&P/ASX 200 ETF (STW.AX) — proxy",
      isFallback: true,
      quote: fallback,
    };
  }
  setCached("benchmark:info", info, QUOTE_TTL_MS);
  return info;
}

// ── Company profile ────────────────────────────────────────────────────────
export async function getProfile(symbol: string): Promise<Profile | null> {
  const cacheKey = `profile:${symbol}`;
  const cached = getCached<Profile | null>(cacheKey);
  if (cached !== undefined) return cached;
  const raw = await fmpFetch<RawProfile[]>(`/profile/${encodeURIComponent(symbol)}`);
  const r = raw?.[0];
  const value: Profile | null = r
    ? {
        symbol: r.symbol,
        companyName: r.companyName ?? null,
        currency: r.currency ?? null,
        exchangeShortName: r.exchangeShortName ?? null,
        exchange: r.exchange ?? null,
        industry: r.industry ?? null,
        sector: r.sector ?? null,
        country: r.country ?? null,
        description: r.description ?? null,
      }
    : null;
  setCached(cacheKey, value, LONG_TTL_MS);
  return value;
}

// ── Historical daily closes ────────────────────────────────────────────────
/** Daily closes between from and to (inclusive), ascending by date. */
export async function getHistorical(symbol: string, from: string, to: string): Promise<HistPoint[]> {
  const cacheKey = `hist:${symbol}:${from}:${to}`;
  const cached = getCached<HistPoint[]>(cacheKey);
  if (cached !== undefined) return cached;
  const raw = await fmpFetch<RawHistorical>(
    `/historical-price-full/${encodeURIComponent(symbol)}?from=${from}&to=${to}`,
  );
  const points: HistPoint[] = (raw?.historical ?? [])
    .filter((h) => typeof h.close === "number")
    .map((h) => ({ date: h.date, close: h.close }))
    .sort((a, b) => a.date.localeCompare(b.date)); // FMP returns newest-first
  setCached(cacheKey, points, LONG_TTL_MS);
  return points;
}

/** Close on date_added (or the first trading day on/after it). null if none. */
export async function getCloseOnOrAfter(symbol: string, date: string): Promise<number | null> {
  const today = new Date().toISOString().slice(0, 10);
  const points = await getHistorical(symbol, date, today);
  return points.length > 0 ? points[0].close : null;
}

// ── Earnings calendar ──────────────────────────────────────────────────────
/** Upcoming earnings rows in a date window, optionally filtered to symbols. */
export async function getEarningsCalendar(
  from: string,
  to: string,
  symbols?: string[],
): Promise<EarningsRow[]> {
  const cacheKey = `earnings:${from}:${to}`;
  let rows = getCached<EarningsRow[]>(cacheKey);
  if (rows === undefined) {
    const raw = await fmpFetch<RawEarnings[]>(`/earning_calendar?from=${from}&to=${to}`);
    rows = (raw ?? []).map((r) => ({
      symbol: r.symbol,
      date: r.date,
      epsEstimated: r.epsEstimated ?? null,
      revenueEstimated: r.revenueEstimated ?? null,
      fiscalDateEnding: r.fiscalDateEnding ?? null,
    }));
    setCached(cacheKey, rows, LONG_TTL_MS);
  }
  if (symbols && symbols.length > 0) {
    const set = new Set(symbols);
    return rows.filter((r) => set.has(r.symbol));
  }
  return rows;
}

// ── Raw FMP shapes & normalizers ───────────────────────────────────────────
interface RawQuote {
  symbol: string;
  name?: string;
  price?: number;
  changesPercentage?: number;
  change?: number;
  dayLow?: number;
  dayHigh?: number;
  yearHigh?: number;
  yearLow?: number;
  previousClose?: number;
  open?: number;
  exchange?: string;
  timestamp?: number;
}
interface RawProfile {
  symbol: string;
  companyName?: string;
  currency?: string;
  exchangeShortName?: string;
  exchange?: string;
  industry?: string;
  sector?: string;
  country?: string;
  description?: string;
}
interface RawHistorical {
  symbol?: string;
  historical?: Array<{ date: string; close: number }>;
}
interface RawEarnings {
  symbol: string;
  date: string;
  epsEstimated?: number;
  revenueEstimated?: number;
  fiscalDateEnding?: string;
}

function num(v: number | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function normalizeQuote(r: RawQuote): Quote {
  return {
    symbol: r.symbol,
    name: r.name ?? null,
    price: num(r.price),
    changesPercentage: num(r.changesPercentage),
    change: num(r.change),
    dayLow: num(r.dayLow),
    dayHigh: num(r.dayHigh),
    yearHigh: num(r.yearHigh),
    yearLow: num(r.yearLow),
    previousClose: num(r.previousClose),
    open: num(r.open),
    exchange: r.exchange ?? null,
    timestamp: num(r.timestamp),
  };
}
