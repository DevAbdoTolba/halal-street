import { sql } from "./db";

const MAX_NOTE = 4000;
const ITEM_ID = /^[a-z0-9-]{2,80}$/;

export type ReadingProgress = {
  item_id: string;
  scroll_pct: number;
  completed: boolean;
  last_read_at: string;
};

export type LibraryNote = {
  id: string;
  item_id: string | null;
  body: string;
  updated_at: string;
};

export function normalizeItemId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  return ITEM_ID.test(id) ? id : null;
}

export async function loadLibrary(owner: string): Promise<{ progress: ReadingProgress[]; notes: LibraryNote[] }> {
  const progress = await sql<ReadingProgress>(
    `select item_id, scroll_pct, completed, last_read_at::text as last_read_at
     from reading_progress where owner = $1 order by last_read_at desc`,
    [owner],
  );
  const notes = await sql<LibraryNote>(
    `select id::text as id, item_id, body, updated_at::text as updated_at
     from library_notes where owner = $1 order by updated_at desc`,
    [owner],
  );
  return {
    progress: progress.map((row) => ({
      item_id: row.item_id,
      scroll_pct: Number(row.scroll_pct),
      completed: Boolean(row.completed),
      last_read_at: row.last_read_at,
    })),
    notes,
  };
}

export async function saveProgress(
  owner: string,
  itemId: string,
  scrollPct: number,
  completed: boolean,
): Promise<string | null> {
  if (!(scrollPct >= 0) || scrollPct > 100) return "نسبة القراءة غير صالحة";
  await sql(
    `insert into reading_progress (owner, item_id, scroll_pct, completed, last_read_at)
     values ($1, $2, $3, $4, now())
     on conflict (owner, item_id) do update set
       scroll_pct = excluded.scroll_pct,
       completed = reading_progress.completed or excluded.completed,
       last_read_at = now()`,
    [owner, itemId, scrollPct, completed],
  );
  return null;
}

export async function createLibraryNote(owner: string, itemId: string | null, body: string): Promise<string | null> {
  const text = body.trim();
  if (!text) return "الملاحظة فارغة";
  if (text.length > MAX_NOTE) return "الملاحظة أطول من الحد المسموح";
  await sql("insert into library_notes (owner, item_id, body) values ($1, $2, $3)", [owner, itemId, text]);
  return null;
}

export async function updateLibraryNote(owner: string, id: string, body: string): Promise<string | null> {
  if (!/^\d+$/.test(id)) return "الملاحظة غير موجودة";
  const text = body.trim();
  if (!text) return "الملاحظة فارغة";
  if (text.length > MAX_NOTE) return "الملاحظة أطول من الحد المسموح";
  const rows = await sql<{ id: string }>(
    `update library_notes set body = $3, updated_at = now()
     where owner = $1 and id = $2::bigint
     returning id::text as id`,
    [owner, id, text],
  );
  return rows.length ? null : "الملاحظة غير موجودة";
}

export async function deleteLibraryNote(owner: string, id: string): Promise<void> {
  if (!/^\d+$/.test(id)) return;
  await sql("delete from library_notes where owner = $1 and id = $2::bigint", [owner, id]);
}
