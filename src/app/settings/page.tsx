import { getThresholds } from "@/lib/settings";
import { saveSettings } from "@/app/actions";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const t = getThresholds();

  return (
    <div>
      <h1>Settings</h1>
      <div className="section-header">
        <h2>Alert thresholds</h2>
        <span className="sub">Used by the dashboard alerts panel.</span>
      </div>
      <form action={saveSettings} className="card">
        <div className="row">
          <div className="field">
            <label>Within X% of price target</label>
            <input name="ptProximityPct" type="number" step="any" min="0" defaultValue={t.ptProximityPct} />
          </div>
          <div className="field">
            <label>Within X% of 52-week high/low</label>
            <input name="highLowProximityPct" type="number" step="any" min="0" defaultValue={t.highLowProximityPct} />
          </div>
          <div className="field">
            <label>Earnings within N days</label>
            <input name="earningsWithinDays" type="number" step="1" min="0" defaultValue={t.earningsWithinDays} />
          </div>
        </div>
        <button type="submit">Save settings</button>
      </form>
      <p className="notice">
        Tip: set the PT threshold to 100% as a sanity check — every rated name should then appear under the
        “within-x%-of-PT” rule. Reset to 5% for normal use.
      </p>
    </div>
  );
}
