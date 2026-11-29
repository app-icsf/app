import { db } from "./db";

/** Inserta la fila del día en `updates`. Si hoy ya hay una, no duplica. */
export async function recordDailyUpdate() {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const already = await db.update.findFirst({
    where: { createdAt: { gte: start } },
    select: { id: true },
  });
  if (already) return already;
  return db.update.create({ data: { note: "keepalive" } });
}
