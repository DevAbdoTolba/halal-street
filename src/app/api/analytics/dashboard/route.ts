import { getDashboard, parseRange } from "@/lib/analytics";
import { resolveProviders } from "@/lib/analytics-providers";
import { isRequestOwner, jsonError, ownerDenied, privateJson } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isRequestOwner(request))) return ownerDenied();
  try {
    const { filters, compare } = parseRange(new URL(request.url));
    const providers = resolveProviders(process.env, request.headers.get("host") ?? undefined);
    return privateJson({
      ...(await getDashboard(filters, compare)),
      providers: {
        active: providers.active,
        warnings: providers.warnings,
        respectDnt: providers.respectDnt,
        disableInDev: providers.disableInDev,
        blockedByDev: providers.blockedByDev,
      },
    });
  } catch {
    return jsonError("تعذر تحميل الإحصائيات.", 500);
  }
}
