/** Server-side persistence for alert thresholds (small JSON file in data/). */
import fs from "node:fs";
import path from "node:path";
import { AlertThresholds, DEFAULT_THRESHOLDS } from "./alerts";

const settingsPath =
  process.env.SETTINGS_PATH || path.join(process.cwd(), "data", "settings.json");

export function getThresholds(): AlertThresholds {
  try {
    const raw = fs.readFileSync(settingsPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<AlertThresholds>;
    return {
      ptProximityPct: numberOr(parsed.ptProximityPct, DEFAULT_THRESHOLDS.ptProximityPct),
      highLowProximityPct: numberOr(parsed.highLowProximityPct, DEFAULT_THRESHOLDS.highLowProximityPct),
      earningsWithinDays: numberOr(parsed.earningsWithinDays, DEFAULT_THRESHOLDS.earningsWithinDays),
    };
  } catch {
    return DEFAULT_THRESHOLDS;
  }
}

export function saveThresholds(t: AlertThresholds): void {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(t, null, 2), "utf8");
}

function numberOr(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
