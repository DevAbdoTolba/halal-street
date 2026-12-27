export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startPriceScheduler } = await import("./lib/scheduler");
    const { resolveProviders, warnProviders } = await import("./lib/analytics-providers");
    warnProviders(resolveProviders(process.env));
    startPriceScheduler();
  }
}
