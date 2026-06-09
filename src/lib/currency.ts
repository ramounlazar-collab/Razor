/** Currency conversion and display formatting. Pure, no side effects. */

/**
 * Convert a native-currency value to AUD.
 * @param value  amount in `fromCurrency`
 * @param fromCurrency  e.g. "AUD" | "USD"
 * @param audUsd  USD per 1 AUD (FMP AUDUSD quote). null when FX unavailable.
 * @returns AUD value, or null if it cannot be computed.
 */
export function convertToAud(
  value: number | null | undefined,
  fromCurrency: string | null | undefined,
  audUsd: number | null | undefined,
): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  const cur = (fromCurrency || "").toUpperCase();
  if (cur === "AUD" || cur === "") return value;
  if (cur === "USD") {
    if (!audUsd || !Number.isFinite(audUsd) || audUsd === 0) return null;
    return value / audUsd; // USD / (USD per AUD) = AUD
  }
  // Unknown currency: cannot convert safely.
  return null;
}

/**
 * Convert between AUD and USD (the only currencies in scope).
 * @param audUsd  USD per 1 AUD. null when FX unavailable.
 */
export function convertCurrency(
  value: number | null | undefined,
  from: string | null | undefined,
  to: string | null | undefined,
  audUsd: number | null | undefined,
): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  const f = (from || "").toUpperCase();
  const t = (to || "").toUpperCase();
  if (f === t || f === "" || t === "") return value;
  if (!audUsd || !Number.isFinite(audUsd) || audUsd === 0) return null;
  if (f === "AUD" && t === "USD") return value * audUsd;
  if (f === "USD" && t === "AUD") return value / audUsd;
  return null;
}

const audFmt = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatAud(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return audFmt.format(value);
}

export function formatNative(value: number | null | undefined, currency: string | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const cur = (currency || "").toUpperCase();
  const symbol = cur === "USD" ? "US$" : cur === "AUD" ? "A$" : "";
  return `${symbol}${value.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPct(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-AU", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
