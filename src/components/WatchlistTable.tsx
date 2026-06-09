import Link from "next/link";
import type { EnrichedRow } from "@/lib/dashboard";
import { formatAud, formatNative, formatPct } from "@/lib/currency";
import { Signal } from "./Signal";

export function WatchlistTable({
  rows,
  benchmarkLabel,
  showActions = false,
}: {
  rows: EnrichedRow[];
  benchmarkLabel: string;
  showActions?: boolean;
}) {
  if (rows.length === 0) {
    return <p className="notice">No names in this view.</p>;
  }
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Ticker</th>
          <th>Company</th>
          <th>Rating</th>
          <th className="num">PT</th>
          <th className="num">Last (native)</th>
          <th className="num">Day %</th>
          <th className="num">AUD price</th>
          <th className="num">Upside/PT</th>
          <th className="num">Since added (native)</th>
          <th className="num">Since added (AUD)</th>
          <th className="num">Benchmark</th>
          <th className="num">Spread</th>
          {showActions && <th>Actions</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const dataUnavailable = r.quote == null || r.priceNative == null;
          return (
            <tr key={r.item.id}>
              <td>
                <Link href={`/names/${r.item.id}`}>{r.item.ticker}</Link>
              </td>
              <td>{r.item.companyName || <span className="muted">—</span>}</td>
              <td>
                {r.item.rating ? <span className="badge rating">{r.item.rating}</span> : <span className="muted">—</span>}
              </td>
              <td className="num">
                {r.item.priceTarget != null
                  ? formatNative(r.item.priceTarget, r.item.ptCurrency)
                  : <span className="muted">—</span>}
              </td>
              <td className="num">
                {dataUnavailable ? (
                  <span className="unavailable">data unavailable</span>
                ) : (
                  formatNative(r.priceNative, r.item.currency)
                )}
              </td>
              <td className="num">
                <Signal value={r.dayChangePct} />
              </td>
              <td className="num">{r.priceAud != null ? formatAud(r.priceAud) : <span className="unavailable">—</span>}</td>
              <td className="num">
                <Signal value={r.upsidePct} />
              </td>
              <td className="num">
                <Signal value={r.sinceAddedNativePct} />
              </td>
              <td className="num">
                <Signal value={r.sinceAddedAudPct} />
              </td>
              <td className="num" title={benchmarkLabel}>
                {r.benchmarkPct != null ? formatPct(r.benchmarkPct) : <span className="unavailable">—</span>}
              </td>
              <td className="num">
                <Signal value={r.spreadPct} />
              </td>
              {showActions && (
                <td>
                  <Link href={`/names/${r.item.id}`}>Open</Link>
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
