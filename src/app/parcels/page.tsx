import { listParcels, getWatchlistItemByTicker } from "@/db/queries";
import { getQuotes, getAudUsd } from "@/lib/marketdata";
import { convertToAud } from "@/lib/currency";
import { computeParcel, daysUntilReform, REFORM_DATE } from "@/lib/cgt";
import { ParcelForm } from "@/components/ParcelForm";
import { ParcelsTable, type ParcelRow } from "@/components/ParcelsTable";
import { RefreshButton } from "@/components/RefreshButton";

export const dynamic = "force-dynamic";

function currencyForTicker(ticker: string): string {
  const item = getWatchlistItemByTicker(ticker);
  if (item) return item.currency;
  return ticker.toUpperCase().endsWith(".AX") ? "AUD" : "USD";
}

export default async function ParcelsPage() {
  const parcels = listParcels();
  const today = new Date().toISOString().slice(0, 10);

  const tickers = Array.from(new Set(parcels.map((p) => p.ticker)));
  const [quotes, audUsd] = await Promise.all([getQuotes(tickers), getAudUsd()]);

  const rows: ParcelRow[] = parcels.map((p) => {
    const currency = currencyForTicker(p.ticker);
    const priceNative = quotes[p.ticker]?.price ?? null;
    const priceAud = convertToAud(priceNative, currency, audUsd);
    const c = computeParcel(p.units, p.acquisitionDate, p.costBaseAud, priceAud, today);
    return {
      id: p.id,
      ticker: p.ticker,
      units: p.units,
      acquisitionDate: p.acquisitionDate,
      costBaseAud: p.costBaseAud,
      notes: p.notes,
      priceAud,
      marketValueAud: c.marketValueAud,
      unrealisedGainAud: c.unrealisedGainAud,
      holdingDays: c.holdingDays,
      eligibilityDate: c.eligibilityDate,
      isDiscountEligible: c.isDiscountEligible,
      daysUntilEligible: c.daysUntilEligible,
    };
  });

  const daysToReform = daysUntilReform(today);

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ margin: 0 }}>CGT Parcels</h1>
        <span className="spacer" />
        <RefreshButton />
      </div>

      {/* ── Proposed reform watch banner ──────────────────────────────────── */}
      <div className="banner">
        <h3>PROPOSED reform watch — 50% CGT discount</h3>
        <p>
          <strong>{daysToReform >= 0 ? `${daysToReform} days` : `${Math.abs(daysToReform)} days ago`}</strong> until{" "}
          <strong>1 July 2027</strong> ({REFORM_DATE}).
        </p>
        <p>
          A <strong>PROPOSED</strong> replacement of the current 50% CGT discount has been flagged to commence 1 July
          2027. Parcels realised <strong>before</strong> that date fall under the <strong>current</strong> rules
          (12-month, 50% discount). All reform-related figures here are labelled <strong>PROPOSED</strong> and are
          planning context only.
        </p>
        <p className="disclaimer">
          This is not tax advice. Eligibility and any reform are subject to change — consult a registered tax adviser
          before acting.
        </p>
      </div>

      <div className="toolbar">
        <ParcelForm />
      </div>

      <p className="notice">
        Market value, unrealised gain/loss and discount eligibility are computed at the live price (converted to AUD).
        Where a live price is unavailable, the value-dependent cells show “data unavailable”.
      </p>

      <ParcelsTable rows={rows} />
    </div>
  );
}
