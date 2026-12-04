export async function register() {
  // La condición en positivo permite que la compilación «edge» descarte los módulos de Node.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Solo donde hay push (el servidor publicado): así una copia local no gasta los recordatorios.
    if (process.env.NEXT_PHASE !== "phase-production-build" && process.env.FIREBASE_SERVICE_ACCOUNT) {
      const { sendEventReminders } = await import("./lib/reminders");
      const remind = () => {
        sendEventReminders().catch((err) => {
          console.error("recordatorios", err instanceof Error ? err.message : err);
        });
      };
      remind();
      setInterval(remind, 60 * 1000);
    }
  }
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
