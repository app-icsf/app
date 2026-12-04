import { db } from "./db";
import { sendPush } from "./push";
import { touchUsers } from "./local-cache";
import { dueReminders, eventClock, type ReminderKind } from "./event-time";

const TEXT: Record<ReminderKind, (title: string, time: string) => { title: string; body: string }> = {
  dia: (title, time) => ({ title: `Mañana: ${title}`, body: `Es mañana a las ${time} (centro de México). ¡Ve preparándote!` }),
  manana: (title, time) => ({ title: `Hoy: ${title}`, body: `Es hoy a las ${time} (centro de México). Aparta tu espacio.` }),
  quince: (title) => ({ title: `En 15 minutos: ${title}`, body: "Ya casi empezamos. Toca para entrar a Zoom." }),
};

/** Avisa a todos los miembros activos de las sesiones con enlace de Zoom. Cada aviso sale una sola vez. */
export async function sendEventReminders(now = new Date()) {
  const events = await db.event.findMany({
    where: { meetingUrl: { not: null }, startsAt: { gt: now, lte: new Date(now.getTime() + 36 * 3600000) } },
    select: { id: true, title: true, startsAt: true, reminders: { select: { key: true } } },
  });
  for (const event of events) {
    for (const kind of dueReminders(event.startsAt, now)) {
      // La hora va en la clave: si la sesión se reprograma, vuelve a avisar.
      const key = `${kind}:${event.startsAt.toISOString()}`;
      if (event.reminders.some((sent) => sent.key === key)) continue;
      const users = await db.user.findMany({ where: { status: "ACTIVE", OR: [{ validUntil: null }, { validUntil: { gt: now } }] }, select: { id: true } });
      const ids = users.map((user) => user.id);
      const notice = { ...TEXT[kind](event.title, eventClock(event.startsAt)), link: `/eventos/${event.id}` };
      try {
        // Marca y avisos juntos: si otra copia del servidor ya lo marcó, no se crea nada.
        await db.$transaction([
          db.eventReminder.create({ data: { eventId: event.id, key } }),
          db.notification.createMany({ data: ids.map((userId) => ({ userId, type: "EVENT_REMINDER", ...notice })) }),
        ]);
      } catch (error) {
        if ((error as { code?: string }).code === "P2002") continue;
        throw error;
      }
      touchUsers(ids);
      sendPush(ids, notice);
    }
  }
}
