"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteParcel, updateParcel } from "@/app/actions";
import { formatAud, formatNumber } from "@/lib/currency";

export interface ParcelRow {
  id: number;
  ticker: string;
  units: number;
  acquisitionDate: string;
  costBaseAud: number;
  notes: string | null;
  priceAud: number | null;
  marketValueAud: number | null;
  unrealisedGainAud: number | null;
  holdingDays: number;
  eligibilityDate: string;
  isDiscountEligible: boolean;
  daysUntilEligible: number;
}

type SortKey = "unrealised" | "eligibility";

export function ParcelsTable({ rows }: { rows: ParcelRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("unrealised");
  const [editId, setEditId] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const sorted = [...rows].sort((a, b) => {
    if (sortKey === "unrealised") {
      const av = a.unrealisedGainAud ?? -Infinity;
      const bv = b.unrealisedGainAud ?? -Infinity;
      return bv - av; // largest gain first
    }
    return a.eligibilityDate.localeCompare(b.eligibilityDate); // soonest eligible first
  });

  function onEditSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await updateParcel(fd);
      setEditId(null);
      router.refresh();
    });
  }

  function onDelete(id: number) {
    const fd = new FormData();
    fd.set("id", String(id));
    startTransition(async () => {
      await deleteParcel(fd);
      router.refresh();
    });
  }

  if (rows.length === 0) return <p className="notice">No parcels yet.</p>;

  return (
    <div>
      <div className="toolbar">
        <span>Sort by:</span>
        <button className={sortKey === "unrealised" ? "" : "secondary"} onClick={() => setSortKey("unrealised")}>
          Unrealised gain
        </button>
        <button className={sortKey === "eligibility" ? "" : "secondary"} onClick={() => setSortKey("eligibility")}>
          Discount-eligibility date
        </button>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>Ticker</th>
            <th className="num">Units</th>
            <th>Acquired</th>
            <th className="num">Cost base (AUD)</th>
            <th className="num">Market value (AUD)</th>
            <th className="num">Unrealised G/L (AUD)</th>
            <th className="num">Holding (days)</th>
            <th>Discount eligible</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.id}>
              <td>{p.ticker}</td>
              <td className="num">{formatNumber(p.units, 0)}</td>
              <td>{p.acquisitionDate}</td>
              <td className="num">{formatAud(p.costBaseAud)}</td>
              <td className="num">
                {p.marketValueAud != null ? formatAud(p.marketValueAud) : <span className="unavailable">data unavailable</span>}
              </td>
              <td className="num">
                {p.unrealisedGainAud != null ? (
                  <span className={p.unrealisedGainAud > 0 ? "pos" : p.unrealisedGainAud < 0 ? "neg" : ""}>
                    {formatAud(p.unrealisedGainAud)}
                  </span>
                ) : (
                  <span className="unavailable">—</span>
                )}
              </td>
              <td className="num">{p.holdingDays}</td>
              <td>
                {p.isDiscountEligible ? (
                  <span className="badge">Eligible</span>
                ) : (
                  <span title={`Eligible ${p.eligibilityDate}`}>
                    {p.eligibilityDate} · {p.daysUntilEligible}d
                  </span>
                )}
              </td>
              <td>
                <button className="secondary" onClick={() => setEditId(editId === p.id ? null : p.id)}>
                  Edit
                </button>{" "}
                <button className="danger" onClick={() => onDelete(p.id)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {editId != null &&
        (() => {
          const p = rows.find((r) => r.id === editId)!;
          return (
            <form onSubmit={onEditSubmit} className="card" style={{ marginTop: "1rem" }}>
              <h3>Edit parcel #{p.id}</h3>
              <input type="hidden" name="id" value={p.id} />
              <div className="row">
                <div className="field">
                  <label>Ticker</label>
                  <input name="ticker" defaultValue={p.ticker} required />
                </div>
                <div className="field">
                  <label>Units</label>
                  <input name="units" type="number" step="any" defaultValue={p.units} required />
                </div>
                <div className="field">
                  <label>Acquisition date</label>
                  <input name="acquisitionDate" type="date" defaultValue={p.acquisitionDate} required />
                </div>
                <div className="field">
                  <label>Cost base (AUD, incl. brokerage)</label>
                  <input name="costBaseAud" type="number" step="any" defaultValue={p.costBaseAud} required />
                </div>
              </div>
              <div className="field">
                <label>Notes</label>
                <input name="notes" defaultValue={p.notes ?? ""} />
              </div>
              <div className="toolbar">
                <button type="submit" disabled={pending}>
                  Save
                </button>
                <button type="button" className="secondary" onClick={() => setEditId(null)}>
                  Cancel
                </button>
              </div>
            </form>
          );
        })()}
    </div>
  );
}
