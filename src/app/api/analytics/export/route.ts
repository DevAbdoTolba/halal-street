import { exportRows, parseRange } from "@/lib/analytics";
import { isRequestOwner, ownerDenied } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  if (!(await isRequestOwner(request))) return ownerDenied();
  const { filters } = parseRange(new URL(request.url));
  const rows = await exportRows(filters);
  const header = [
    "occurred_at",
    "kind",
    "path",
    "referrer",
    "country",
    "device",
    "browser",
    "os",
    "screen",
    "language",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "event_name",
    "vital_name",
    "vital_value",
    "duration_ms",
  ];
  const lines = [header.join(",")];
  for (const row of rows) lines.push(header.map((key) => csvCell(row[key])).join(","));
  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=daftar-analytics.csv",
      "cache-control": "private, no-store",
    },
  });
}
