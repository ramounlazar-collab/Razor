/** Performance / return math. Pure, no side effects. */

/** Percentage change from base to current. null if inputs missing/invalid. */
export function pctChange(current: number | null | undefined, base: number | null | undefined): number | null {
  if (current == null || base == null || !Number.isFinite(current) || !Number.isFinite(base) || base === 0) {
    return null;
  }
  return (current / base - 1) * 100;
}

/**
 * Upside (+) / downside (−) to price target, in % of current price.
 * Computed in a single currency — callers pass values already in the same unit.
 */
export function upsideToPtPct(price: number | null | undefined, priceTarget: number | null | undefined): number | null {
  return pctChange(priceTarget, price);
}

/**
 * Active-vs-benchmark spread (percentage points) since added: the name's
 * since-added return minus the benchmark's return over the same window.
 */
export function activeSpread(
  nameReturnPct: number | null | undefined,
  benchmarkReturnPct: number | null | undefined,
): number | null {
  if (nameReturnPct == null || benchmarkReturnPct == null) return null;
  if (!Number.isFinite(nameReturnPct) || !Number.isFinite(benchmarkReturnPct)) return null;
  return nameReturnPct - benchmarkReturnPct;
}

/** Rebase a series of closes to 100 at the first point (for overlay charts). */
export function rebaseTo100(points: Array<{ date: string; close: number }>): Array<{ date: string; value: number }> {
  if (points.length === 0) return [];
  const base = points[0].close;
  if (!base) return points.map((p) => ({ date: p.date, value: 0 }));
  return points.map((p) => ({ date: p.date, value: (p.close / base) * 100 }));
}

export interface RebasedPoint {
  date: string;
  name: number | null;
  benchmark: number | null;
}

/**
 * Build a chart series with both the name and benchmark rebased to 100 at the
 * first date where the name has data. Benchmark is matched by date; gaps null.
 */
export function rebasePair(
  nameHist: Array<{ date: string; close: number }>,
  benchHist: Array<{ date: string; close: number }>,
): RebasedPoint[] {
  if (nameHist.length === 0) return [];
  const nameBase = nameHist[0].close;
  const benchMap = new Map(benchHist.map((p) => [p.date, p.close]));
  // Benchmark base = its close on (or first after) the name's first date.
  const startDate = nameHist[0].date;
  let benchBase: number | null = null;
  for (const p of benchHist) {
    if (p.date >= startDate) {
      benchBase = p.close;
      break;
    }
  }
  return nameHist.map((p) => {
    const benchClose = benchMap.get(p.date) ?? null;
    return {
      date: p.date,
      name: nameBase ? (p.close / nameBase) * 100 : null,
      benchmark: benchClose != null && benchBase ? (benchClose / benchBase) * 100 : null,
    };
  });
}
