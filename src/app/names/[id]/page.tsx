import Link from "next/link";
import { notFound } from "next/navigation";
import { getLatestThesis, getThesisHistory, getWatchlistItem, listNotes } from "@/db/queries";
import { getBenchmark, getHistorical, getProfile, getQuote, getAudUsd } from "@/lib/marketdata";
import { convertToAud, formatAud, formatNative } from "@/lib/currency";
import { pctChange, rebasePair, upsideToPtPct } from "@/lib/performance";
import { ThesisTabs } from "@/components/ThesisTabs";
import { NotesLog } from "@/components/NotesLog";
import { EditItemForm } from "@/components/EditItemForm";
import { PriceChart } from "@/components/PriceChart";
import { Signal } from "@/components/Signal";

export const dynamic = "force-dynamic";

export default async function NameDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id)) notFound();

  const item = getWatchlistItem(id);
  if (!item) notFound();

  const latestThesis = getLatestThesis(id);
  const thesisHistory = getThesisHistory(id);
  const notes = listNotes(id);

  const today = new Date().toISOString().slice(0, 10);
  const [quote, profile, benchmark, audUsd] = await Promise.all([
    getQuote(item.ticker),
    getProfile(item.ticker),
    getBenchmark(),
    getAudUsd(),
  ]);

  const [nameHist, benchHist] = await Promise.all([
    getHistorical(item.ticker, item.dateAdded, today),
    getHistorical(benchmark.symbol, item.dateAdded, today),
  ]);
  const chartData = rebasePair(nameHist, benchHist);

  const priceNative = quote?.price ?? null;
  const priceAud = convertToAud(priceNative, item.currency, audUsd);
  const ptAud = convertToAud(item.priceTarget, item.ptCurrency, audUsd);
  const upside = upsideToPtPct(priceAud, ptAud);
  const baseNative = item.priceAtAdd ?? (nameHist.length > 0 ? nameHist[0].close : null);
  const sinceAdded = pctChange(priceNative, baseNative);

  return (
    <div>
      <div className="toolbar">
        <Link href="/watchlist">← Watchlist</Link>
        <span className="spacer" />
      </div>

      <div className="section-header">
        <h2>
          {item.ticker} {item.companyName ? `· ${item.companyName}` : ""}
        </h2>
        <span className="sub">
          {item.exchange} · {item.currency}
          {item.rating ? ` · ${item.rating}` : ""}
          {item.priceTarget != null ? ` · PT ${formatNative(item.priceTarget, item.ptCurrency)}` : ""}
          {profile?.sector ? ` · ${profile.sector}` : ""}
        </span>
      </div>

      {item.notes && <p className="notice">Note: {item.notes}</p>}

      {/* Snapshot */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="label">Last price (native)</div>
          <div className="figure">
            {priceNative != null ? formatNative(priceNative, item.currency) : <span className="unavailable">data unavailable</span>}
          </div>
          <div className="figure sub">
            Day <Signal value={quote?.changesPercentage} />
          </div>
        </div>
        <div className="kpi-card">
          <div className="label">AUD-equivalent</div>
          <div className="figure">{priceAud != null ? formatAud(priceAud) : "—"}</div>
        </div>
        <div className="kpi-card">
          <div className="label">Upside / downside to PT</div>
          <div className="figure">
            <Signal value={upside} />
          </div>
        </div>
        <div className="kpi-card">
          <div className="label">Since added ({item.dateAdded})</div>
          <div className="figure">
            <Signal value={sinceAdded} />
          </div>
        </div>
      </div>

      {/* Price vs benchmark chart */}
      <div className="section-header">
        <h2>Price since added vs benchmark (rebased to 100)</h2>
        <span className="sub">Benchmark: {benchmark.label}</span>
      </div>
      <div className="card">
        <PriceChart data={chartData} nameLabel={item.ticker} benchmarkLabel={benchmark.symbol} />
      </div>

      {/* Details edit */}
      <div className="section-header">
        <h2>Details</h2>
      </div>
      <EditItemForm item={item} />

      {/* Thesis */}
      <div className="section-header">
        <h2>Thesis</h2>
      </div>
      <ThesisTabs watchlistItemId={id} latest={latestThesis ?? null} historyCount={thesisHistory.length} />

      {/* Notes */}
      <div className="section-header">
        <h2>Research notes log</h2>
      </div>
      <NotesLog watchlistItemId={id} notes={notes} />
    </div>
  );
}
