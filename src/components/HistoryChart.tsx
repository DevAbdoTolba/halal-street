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
import { formatNumber } from "@/lib/format";
import { SERIES } from "@/lib/history-math";

export function HistoryChart({
  data,
  hidden,
  logScale,
  currency,
}: {
  data: Array<Record<string, string | number>>;
  hidden: Record<string, boolean>;
  logScale: boolean;
  currency: "egp" | "usd";
}) {
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--faint)" }} minTickGap={28} axisLine={{ stroke: "var(--line)" }} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--faint)" }}
            axisLine={false}
            tickLine={false}
            width={72}
            scale={logScale ? "log" : "linear"}
            domain={logScale ? ["auto", "auto"] : [0, "auto"]}
            allowDataOverflow={false}
          />
          <Tooltip
            formatter={(value, name) => [
              `${formatNumber(typeof value === "number" ? value : Number(value))} ${currency === "egp" ? "ج.م" : "دولار"}`,
              String(name),
            ]}
          />
          <Legend />
          {SERIES.map((series) =>
            hidden[series.id] ? null : (
              <Line
                key={series.id}
                type="monotone"
                dataKey={series.id}
                name={series.label}
                stroke={series.color}
                dot={false}
                strokeWidth={2}
              />
            ),
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
