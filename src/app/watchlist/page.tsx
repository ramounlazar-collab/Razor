import { getDashboardData } from "@/lib/dashboard";
import { WatchlistTable } from "@/components/WatchlistTable";
import { AddNameForm } from "@/components/AddNameForm";
import { RefreshButton } from "@/components/RefreshButton";
import { setItemStatus, deleteWatchlistItem } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const active = await getDashboardData("active");
  const archived = await getDashboardData("archived");

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ margin: 0 }}>Watchlist</h1>
        <span className="spacer" />
        <span className="timestamp">Updated {new Date(active.lastUpdated).toLocaleString("en-AU")}</span>
        <RefreshButton />
      </div>

      <p className="notice">
        Benchmark in use: <strong>{active.benchmark.label}</strong>
        {active.benchmark.isFallback && " (^AXJO unavailable on this FMP plan — using proxy)"}
      </p>

      <div className="toolbar">
        <AddNameForm />
      </div>

      <div className="section-header">
        <h2>Active</h2>
      </div>
      <WatchlistTable rows={active.rows} benchmarkLabel={active.benchmark.label} />

      {/* Per-row management actions */}
      {active.rows.length > 0 && (
        <table className="data-table" style={{ marginTop: "0.75rem" }}>
          <thead>
            <tr>
              <th>Manage</th>
              <th>Added</th>
              <th>Note</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {active.rows.map((r) => (
              <tr key={r.item.id}>
                <td>{r.item.ticker}</td>
                <td>{r.item.dateAdded}</td>
                <td>{r.item.notes || <span className="muted">—</span>}</td>
                <td>
                  <form action={setItemStatus} style={{ display: "inline" }}>
                    <input type="hidden" name="id" value={r.item.id} />
                    <input type="hidden" name="status" value="archived" />
                    <button className="secondary" type="submit">
                      Archive
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {archived.rows.length > 0 && (
        <>
          <div className="section-header">
            <h2>Archived</h2>
          </div>
          <WatchlistTable rows={archived.rows} benchmarkLabel={archived.benchmark.label} />
          <table className="data-table" style={{ marginTop: "0.75rem" }}>
            <thead>
              <tr>
                <th>Manage</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {archived.rows.map((r) => (
                <tr key={r.item.id}>
                  <td>{r.item.ticker}</td>
                  <td>
                    <form action={setItemStatus} style={{ display: "inline", marginRight: "0.5rem" }}>
                      <input type="hidden" name="id" value={r.item.id} />
                      <input type="hidden" name="status" value="active" />
                      <button className="secondary" type="submit">
                        Restore
                      </button>
                    </form>
                    <form action={deleteWatchlistItem} style={{ display: "inline" }}>
                      <input type="hidden" name="id" value={r.item.id} />
                      <button className="danger" type="submit">
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
