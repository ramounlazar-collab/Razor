import Link from "next/link";
import { getMergedEarnings } from "@/lib/earnings";
import { listEarningsOverrides, listWatchlist } from "@/db/queries";
import { EarningsOverrideForm } from "@/components/EarningsOverrideForm";
import { deleteEarningsOverride } from "@/app/actions";
import { RefreshButton } from "@/components/RefreshButton";

export const dynamic = "force-dynamic";

const SOURCE_LABEL: Record<string, string> = {
  manual: "Manual override",
  fmp: "FMP calendar",
  none: "No date",
};

export default async function EarningsPage() {
  const merged = await getMergedEarnings();
  const overrides = listEarningsOverrides();
  const tickers = listWatchlist("active").map((i) => i.ticker);

  // Sort: known dates first, soonest at top; unknown dates last.
  const sorted = [...merged].sort((a, b) => {
    if (a.nextReportDate && b.nextReportDate) return a.nextReportDate.localeCompare(b.nextReportDate);
    if (a.nextReportDate) return -1;
    if (b.nextReportDate) return 1;
    return 0;
  });

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ margin: 0 }}>Earnings Calendar</h1>
        <span className="spacer" />
        <RefreshButton />
      </div>

      <p className="notice">
        Merged from the FMP earnings calendar for watchlist tickers plus manual overrides. FMP coverage of ASX names is
        patchy — use a manual override where the date is missing or wrong.
      </p>

      <div className="section-header">
        <h2>Upcoming reports</h2>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>Ticker</th>
            <th>Company</th>
            <th>Next report</th>
            <th className="num">Days until</th>
            <th>Period</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((e) => (
            <tr key={e.ticker}>
              <td>
                <Link href={`/names/${e.watchlistItemId}`}>{e.ticker}</Link>
              </td>
              <td>{e.companyName || <span className="muted">—</span>}</td>
              <td>{e.nextReportDate || <span className="unavailable">unknown</span>}</td>
              <td className="num">{e.daysUntil != null ? e.daysUntil : <span className="unavailable">—</span>}</td>
              <td>{e.periodLabel || <span className="muted">—</span>}</td>
              <td>
                <span className="badge">{SOURCE_LABEL[e.source]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="section-header">
        <h2>Manual overrides</h2>
      </div>
      <div className="toolbar">
        <EarningsOverrideForm tickers={tickers} />
      </div>
      {overrides.length === 0 ? (
        <p className="notice">No manual overrides.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Next report</th>
              <th>Period</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {overrides.map((o) => (
              <tr key={o.id}>
                <td>{o.ticker}</td>
                <td>{o.nextReportDate}</td>
                <td>{o.periodLabel || <span className="muted">—</span>}</td>
                <td>
                  <form action={deleteEarningsOverride} style={{ display: "inline" }}>
                    <input type="hidden" name="id" value={o.id} />
                    <button className="danger" type="submit">
                      Delete
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
