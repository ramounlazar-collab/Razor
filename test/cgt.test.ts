import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeParcel,
  daysUntilReform,
  discountEligibilityDate,
  holdingPeriodDays,
  REFORM_DATE,
} from "../src/lib/cgt.ts";

test("discount eligibility date is the day after the 12-month anniversary", () => {
  // Acceptance criterion 4: parcel acquired 15 Aug 2025.
  assert.equal(discountEligibilityDate("2025-08-15"), "2026-08-16");
});

test("parcel acquired 15 Aug 2025 is not yet eligible as at 9 Jun 2026", () => {
  const c = computeParcel(1000, "2025-08-15", 5000, 6.5, "2026-06-09");
  assert.equal(c.isDiscountEligible, false);
  assert.equal(c.eligibilityDate, "2026-08-16");
  assert.equal(c.daysUntilEligible, holdingPeriodDays("2026-06-09", "2026-08-16"));
  assert.ok(c.daysUntilEligible > 0);
});

test("parcel becomes eligible on/after the eligibility date", () => {
  const c = computeParcel(1000, "2025-08-15", 5000, 6.5, "2026-08-16");
  assert.equal(c.isDiscountEligible, true);
  assert.equal(c.daysUntilEligible, 0);
});

test("market value and unrealised gain compute at live AUD price", () => {
  const c = computeParcel(1000, "2025-08-15", 5000, 6.5, "2026-06-09");
  assert.equal(c.marketValueAud, 6500);
  assert.equal(c.unrealisedGainAud, 1500);
});

test("missing price yields data-unavailable (null) values, not invented numbers", () => {
  const c = computeParcel(1000, "2025-08-15", 5000, null, "2026-06-09");
  assert.equal(c.marketValueAud, null);
  assert.equal(c.unrealisedGainAud, null);
});

test("reform countdown targets 1 July 2027", () => {
  assert.equal(REFORM_DATE, "2027-07-01");
  // 9 Jun 2026 → 1 Jul 2027: 22 days to 1 Jul 2026 + 365 to 1 Jul 2027.
  assert.equal(daysUntilReform("2026-06-09"), 387);
});
