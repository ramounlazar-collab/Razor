"use client";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RebasedPoint } from "@/lib/performance";

// Chart series order per spec: navy (primary) → mid blue → light blue.
const NAVY = "#1F3864";
const MID_BLUE = "#2E5496";
const GRID = "#A6A6A6";
const TEXT = "#595959";

export function PriceChart({
  data,
  nameLabel,
  benchmarkLabel,
}: {
  data: RebasedPoint[];
  nameLabel: string;
  benchmarkLabel: string;
}) {
  if (data.length === 0) {
    return <p className="unavailable">Price history unavailable from FMP for this window.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={340}>
      <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: TEXT, fontSize: 11 }}
          stroke={GRID}
          minTickGap={40}
        />
        <YAxis
          tick={{ fill: TEXT, fontSize: 11 }}
          stroke={GRID}
          domain={["auto", "auto"]}
          label={{ value: "Rebased = 100", angle: -90, position: "insideLeft", fill: TEXT, fontSize: 11 }}
        />
        <Tooltip
          contentStyle={{ border: `1px solid ${GRID}`, borderRadius: 4, fontSize: 12 }}
          formatter={(v: number) => (v == null ? "—" : v.toFixed(1))}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: TEXT }} />
        <Line type="monotone" dataKey="name" name={nameLabel} stroke={NAVY} dot={false} strokeWidth={2} connectNulls />
        <Line
          type="monotone"
          dataKey="benchmark"
          name={benchmarkLabel}
          stroke={MID_BLUE}
          dot={false}
          strokeWidth={2}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
