import { ensureReady } from "@/lib/ready";
import { ownerKey, privateJson, requireViewer } from "@/lib/viewer";
import { historyFor, snapshot } from "@/lib/valuations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const owner = ownerKey(identity);
  const account = new URL(request.url).searchParams.get("account") === "real" ? "real" : "paper";
  if (account === "real") await snapshot(owner, account, "initial");
  return privateJson(await historyFor(owner, account));
}
