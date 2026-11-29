export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { recordDailyUpdate } = await import("./lib/keepalive");
  const run = () => {
    recordDailyUpdate().catch((err) => {
      console.error("keepalive", err instanceof Error ? err.message : err);
    });
  };

  run();
  setInterval(run, 60 * 60 * 1000);
}
