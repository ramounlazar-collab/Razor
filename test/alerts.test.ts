import { test } from "node:test";
import assert from "node:assert/strict";
import { computeAlerts, DEFAULT_THRESHOLDS, type AlertInput } from "../src/lib/alerts.ts";

const base: AlertInput = {
  watchlistItemId: 1,
  ticker: "JHX.AX",
  rating: "BUY",
  price: 5.0,
  priceTarget: 6.5,
  yearHigh: 7.0,
  yearLow: 4.0,
  daysToEarnings: null,
};

test("PT proximity fires within threshold and not outside it", () => {
  // price 6.4 vs PT 6.5 → ~1.5% away → within 5%.
  const near = computeAlerts([{ ...base, price: 6.4 }], DEFAULT_THRESHOLDS);
  assert.ok(near.some((a) => a.type === "PT_PROXIMITY"));

  // price 5.0 vs PT 6.5 → ~23% away → not within 5%.
  const far = computeAlerts([{ ...base, price: 5.0 }], DEFAULT_THRESHOLDS);
  assert.ok(!far.some((a) => a.type === "PT_PROXIMITY"));
});

test("100% PT threshold makes every rated name appear (sanity check)", () => {
  const loose = { ...DEFAULT_THRESHOLDS, ptProximityPct: 100 };
  const names: AlertInput[] = [
    { ...base, watchlistItemId: 1, ticker: "A", price: 5, priceTarget: 6.5 },
    { ...base, watchlistItemId: 2, ticker: "B", price: 10, priceTarget: 12 },
    { ...base, watchlistItemId: 3, ticker: "C", price: 2.2, priceTarget: 2.0 },
  ];
  const alerts = computeAlerts(names, loose);
  const flagged = new Set(alerts.filter((a) => a.type === "PT_PROXIMITY" || a.type === "PT_REACHED").map((a) => a.ticker));
  assert.deepEqual([...flagged].sort(), ["A", "B", "C"]);
});

test("PT reached supersedes proximity when price >= PT", () => {
  const a = computeAlerts([{ ...base, price: 6.6, priceTarget: 6.5 }], DEFAULT_THRESHOLDS);
  assert.ok(a.some((x) => x.type === "PT_REACHED"));
  assert.ok(!a.some((x) => x.type === "PT_PROXIMITY"));
});

test("earnings within N days fires", () => {
  const a = computeAlerts([{ ...base, daysToEarnings: 3 }], DEFAULT_THRESHOLDS);
  assert.ok(a.some((x) => x.type === "EARNINGS_SOON"));
  const b = computeAlerts([{ ...base, daysToEarnings: 30 }], DEFAULT_THRESHOLDS);
  assert.ok(!b.some((x) => x.type === "EARNINGS_SOON"));
});

test("52-week high/low proximity fires within 2%", () => {
  const high = computeAlerts([{ ...base, price: 6.95, yearHigh: 7.0 }], DEFAULT_THRESHOLDS);
  assert.ok(high.some((x) => x.type === "NEAR_52W_HIGH"));
  const low = computeAlerts([{ ...base, price: 4.05, yearLow: 4.0 }], DEFAULT_THRESHOLDS);
  assert.ok(low.some((x) => x.type === "NEAR_52W_LOW"));
});
