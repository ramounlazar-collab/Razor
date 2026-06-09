import { test } from "node:test";
import assert from "node:assert/strict";
import { activeSpread, pctChange, rebasePair, upsideToPtPct } from "../src/lib/performance.ts";
import { convertToAud, convertCurrency } from "../src/lib/currency.ts";

const near = (a: number | null, b: number, eps = 1e-9) => assert.ok(a != null && Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("pctChange handles normal and invalid inputs", () => {
  near(pctChange(110, 100), 10);
  near(pctChange(90, 100), -10);
  assert.equal(pctChange(100, 0), null);
  assert.equal(pctChange(null, 100), null);
});

test("upside to PT is positive when PT above price", () => {
  near(upsideToPtPct(5, 6), 20);
  near(upsideToPtPct(6, 5), (5 / 6 - 1) * 100);
});

test("active spread subtracts benchmark return", () => {
  assert.equal(activeSpread(15, 10), 5);
  assert.equal(activeSpread(5, 12), -7);
  assert.equal(activeSpread(null, 10), null);
});

test("convertToAud: AUD passthrough, USD divides by AUDUSD", () => {
  assert.equal(convertToAud(10, "AUD", 0.65), 10);
  assert.equal(convertToAud(6.5, "USD", 0.65), 10);
  assert.equal(convertToAud(10, "USD", null), null);
});

test("convertCurrency between AUD and USD", () => {
  assert.equal(convertCurrency(10, "AUD", "USD", 0.65), 6.5);
  assert.equal(convertCurrency(6.5, "USD", "AUD", 0.65), 10);
  assert.equal(convertCurrency(10, "AUD", "AUD", 0.65), 10);
});

test("rebasePair rebases both series to 100 at the start", () => {
  const name = [
    { date: "2026-01-02", close: 5.0 },
    { date: "2026-01-03", close: 5.5 },
  ];
  const bench = [
    { date: "2026-01-02", close: 8000 },
    { date: "2026-01-03", close: 8200 },
  ];
  const out = rebasePair(name, bench);
  near(out[0].name, 100);
  near(out[0].benchmark, 100);
  near(out[1].name, 110);
  near(out[1].benchmark, 102.5, 1e-6);
});
