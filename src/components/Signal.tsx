import { formatPct } from "@/lib/currency";

/**
 * Renders a numeric value coloured green/red by sign — the ONLY place
 * functional red/green is allowed (day change, upside/downside to PT,
 * unrealised gain/loss, active-vs-benchmark spread). Zero/neutral is uncoloured.
 */
export function Signal({
  value,
  render,
  digits = 1,
}: {
  value: number | null | undefined;
  render?: (v: number) => string;
  digits?: number;
}) {
  if (value == null || !Number.isFinite(value)) {
    return <span className="unavailable">—</span>;
  }
  const cls = value > 0 ? "pos" : value < 0 ? "neg" : "";
  const text = render ? render(value) : formatPct(value, digits);
  return <span className={cls}>{text}</span>;
}
