import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, resolveProviders } from "@/lib/analytics-providers";

const VISITOR = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function middleware(request: NextRequest) {
  const existing = request.cookies.get("daftar_visitor")?.value ?? "";
  const id = VISITOR.test(existing) ? existing : crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.delete("x-daftar-visitor");
  headers.set("x-daftar-visitor", id);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(
    "Content-Security-Policy",
    contentSecurityPolicy(resolveProviders(process.env, request.headers.get("host") ?? undefined)),
  );
  if (!VISITOR.test(existing)) {
    response.cookies.set("daftar_visitor", id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      secure: request.nextUrl.protocol === "https:",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|og.jpg).*)"],
};
