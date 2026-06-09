import Link from "next/link";
import { computeKpis, getDashboardData } from "@/lib/dashboard";
import { getMergedEarnings } from "@/lib/earnings";
import { getThresholds } from "@/lib/settings";
import { computeAlerts, type AlertInput } from "@/lib/alerts";
import { convertCurrency, formatAud, formatPct, formatNumber } from "@/lib/currency";
import { WatchlistTable } from "@/components/WatchlistTable";
import { RefreshButton } from "@/components/RefreshButton";
import { Signal } from "@/components/Signal";

export const dynamic = "force-dynamic";

const ALERT_TITLES: Record<string, string> = {
  PT_REACHED: "PT reached",
  PT_PROXIMITY: "Near PT",
  EARNINGS_SOON: "Earnings soon",
  NEAR_52W_HIGH: "Near 52w high",
  NEAR_52W_LOW: "Near 52w low",
};

export default async function DashboardPage() {
  const data = await getDashboardData("active");
  const kpis = computeKpis(data);
  const thresholds = getThresholds();
  const earnings = await getMergedEarnings();
  const daysToEarnings = new Map(earnings.map((e) => [e.ticker, e.daysUntil]));

  // Build alert inputs in native currency (PT converted to the name's currency).
  const alertInputs: AlertInput[] = data.rows.map((r) => ({
    watchlistItemId: r.item.id,
    ticker: r.item.ticker,
    rating: r.item.rating,
    price: r.priceNative,
    priceTarget: convertCurrency(r.item.priceTarget, r.item.ptCurrency, r.item.currency, data.audUsd),
    yearHigh: r.quote?.yearHigh ?? null,
    yearLow: r.quote?.yearLow ?? null,
    daysToEarnings: daysToEarnings.get(r.item.ticker) ?? null,
  }));
  const alerts = computeAlerts(alertInputs, thresholds);

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ margin: 0 }}>Dashboard</h1>
        <span className="spacer" />
        <span className="timestamp">Last updated {new Date(data.lastUpdated).toLocaleString("en-AU")}</span>
        <RefreshButton />
      </div>

      <p className="notice">
        Benchmark: <strong>{data.benchmark.label}</strong>
        {data.benchmark.isFallback && " — ^AXJO unavailable on this FMP plan, using STW.AX proxy."}
        {data.audUsd == null && " · FX unavailable — AUD conversions disabled."}
      </p>

      {/* ── KPI cards ─────────────────────────────────────────────────────── */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="label">Active names</div>
          <div className="figure">{kpis.activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="label">Avg upside to PT (rated)</div>
          <div className="figure">{kpis.avgUpsidePct != null ? formatPct(kpis.avgUpsidePct) : "—"}</div>
        </div>
        <div className="kpi-card">
          <div className="label">Best vs benchmark</div>
          <div className="figure">
            {kpis.best ? (
              <>
                {kpis.best.item.ticker} <Signal value={kpis.best.spreadPct} />
              </>
            ) : (
              "—"
            )}
          </div>
        </div>
        <div className="kpi-card">
          <div className="label">Worst vs benchmark</div>
          <div className="figure">
            {kpis.worst ? (
              <>
                {kpis.worst.item.ticker} <Signal value={kpis.worst.spreadPct} />
              </>
            ) : (
              "—"
            )}
          </div>
        </div>
        <div className="kpi-card">
          <div className="label">AUDUSD spot</div>
          <div className="figure">{kpis.audUsd != null ? formatNumber(kpis.audUsd, 4) : "—"}</div>
        </div>
      </div>

      {/* ── Alerts panel ──────────────────────────────────────────────────── */}
      <div className="section-header">
        <h2>Alerts</h2>
        <span className="sub">
          Within {thresholds.ptProximityPct}% of PT · PT reached · earnings ≤ {thresholds.earningsWithinDays}d · within{" "}
          {thresholds.highLowProximityPct}% of 52w high/low
        </span>
      </div>
      <div className="card">
        {alerts.length === 0 ? (
          <p className="notice">No alerts at current thresholds.</p>
        ) : (
          <ul className="alert-list">
            {alerts.map((a, i) => (
              <li key={i}>
                <span className="badge">{ALERT_TITLES[a.type] ?? a.type}</span>
                <Link href={`/names/${a.watchlistItemId}`}>
                  <strong>{a.ticker}</strong>
                </Link>
                <span>{a.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ── Watchlist table ───────────────────────────────────────────────── */}
      <div className="section-header">
        <h2>Watchlist</h2>
      </div>
      <WatchlistTable rows={data.rows} benchmarkLabel={data.benchmark.label} showActions />
    </div>
  );
}
