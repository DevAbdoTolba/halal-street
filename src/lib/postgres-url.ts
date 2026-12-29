// The web pool uses the provided URI. Advisory locks during setup need one
// direct server session, so remove only Neon's endpoint pooling suffix.
export function postgresUrl(raw: string, direct = false) {
  const uri = raw.trim();
  if (!uri) return "";
  if (!URL.canParse(uri) || !/^postgres(ql)?:\/\//i.test(uri)) {
    throw new Error("Expected a Postgres connection URI without shell quotes or a variable name.");
  }
  const parsed = new URL(uri);
  if (!parsed.hostname.endsWith(".neon.tech")) return uri;
  if (direct) parsed.hostname = parsed.hostname.replace(/^(ep-[a-z0-9-]+)-pooler\./, "$1.");
  parsed.searchParams.set("sslmode", "verify-full");
  return parsed.href;
}
