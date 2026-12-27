import { loadPortfolio } from "@/lib/portfolio";
import { ensureReady } from "@/lib/ready";
import { ownerKey, privateJson, requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await ensureReady();
  const portfolio = await loadPortfolio(ownerKey(identity));
  return privateJson({
    viewer: { name: identity.name || "مستخدم", simulated: identity.simulated },
    ...portfolio,
  });
}
