// Horarios de los eventos. La Federación programa en hora del centro de México (UTC-6, sin horario
// de verano desde 2022), así que no dependen de la zona del servidor.
export const FED_TZ = "America/Mexico_City";
const FED_OFFSET = "-06:00";

/** Cuánto sigue visible un evento (y su botón de Zoom) después de empezar. */
export const LIVE_MS = 3 * 3600000;
export const liveSince = () => new Date(Date.now() - LIVE_MS);
export const hasStarted = (startsAt: Date) => startsAt.getTime() <= Date.now();

/** Lee lo escrito en un campo datetime-local como hora del centro de México. */
export const parseEventInput = (value: string) => new Date(`${value.slice(0, 16)}:00${FED_OFFSET}`);

const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: FED_TZ });

/** Valor para un campo datetime-local, en hora del centro de México. */
export const eventInputValue = (date: Date) =>
  `${dayKey(date)}T${date.toLocaleTimeString("en-GB", { timeZone: FED_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`;

export const isEventToday = (startsAt: Date, now = new Date()) => dayKey(startsAt) === dayKey(now);

export const eventClock = (date: Date) => date.toLocaleTimeString("es-MX", { timeZone: FED_TZ, hour: "numeric", minute: "2-digit" });

export const eventLongDate = (date: Date) => date.toLocaleDateString("es-MX", { timeZone: FED_TZ, day: "numeric", month: "long", year: "numeric" });

export function eventDayMonth(date: Date) {
  return {
    day: date.toLocaleDateString("es-MX", { timeZone: FED_TZ, day: "2-digit" }),
    month: date.toLocaleDateString("es-MX", { timeZone: FED_TZ, month: "short" }).replace(".", "").toUpperCase(),
  };
}

/** Solo enlaces https; lo demás se descarta. */
export function meetingLink(value: string) {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

export type ReminderKind = "dia" | "manana" | "quince";

const MIN = 60000;
const GRACE = 3 * 60 * MIN;

/**
 * Recordatorios que toca enviar ahora: un día antes, a las 8:00 del día del evento y 15 minutos antes.
 * Si el servidor estuvo apagado más allá del margen, ese aviso ya no se manda tarde.
 */
export function dueReminders(startsAt: Date, now = new Date()): ReminderKind[] {
  const start = startsAt.getTime();
  const time = now.getTime();
  if (time >= start) return [];
  const morning = parseEventInput(`${dayKey(startsAt)}T08:00`).getTime();
  const windows: [ReminderKind, number, number][] = [
    ["dia", start - 24 * 60 * MIN, start - 24 * 60 * MIN + GRACE],
    // Si el evento es muy temprano, basta con el aviso de 15 minutos.
    ["manana", morning, Math.min(morning + GRACE, start - 30 * MIN)],
    ["quince", start - 15 * MIN, start],
  ];
  return windows.filter(([, from, to]) => time >= from && time < to).map(([kind]) => kind);
}
