"use client";

import { formatPct, NA } from "@/lib/format";

export function RatioBar({
  label,
  value,
  limit,
}: {
  label: string;
  value: number | null;
  limit: number;
}) {
  const scale = Math.max(limit * 1.6, value ?? limit, 1);
  const width = value == null ? 0 : Math.min(100, (value / scale) * 100);
  const over = value != null && value > limit;
  return (
    <div className="ratio">
      <header>
        <span>{label}</span>
        <strong>
          {value == null ? NA : formatPct(value)} / {formatPct(limit, 0)}
        </strong>
      </header>
      <div className="bar">
        <i className={over ? "over" : ""} style={{ width: `${width}%` }} />
        <span className="limit" style={{ insetInlineStart: `${Math.min(100, (limit / scale) * 100)}%` }} />
      </div>
    </div>
  );
}
