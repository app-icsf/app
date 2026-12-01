// Lo que se le puede mandar a quien cumple años. Sin dependencias: lo usan el servidor y el navegador.
export const GIFTS = {
  pastel: { emoji: "🎂", label: "Pastel", phrase: "un pastel", bits: ["🎂", "✨", "🕯️", "🎉", "🧁", "✨", "🕯️", "🎉"] },
  regalo: { emoji: "🎁", label: "Regalo", phrase: "un regalo", bits: ["🎁", "✨", "🎀", "🎉", "🎁", "✨", "🎀", "🎉"] },
  globos: { emoji: "🎈", label: "Globos", phrase: "globos", bits: ["🎈", "✨", "🎈", "🎉", "🎈", "✨", "🎈", "🎊"] },
} as const;

export type Gift = keyof typeof GIFTS;
export const GIFT_KEYS = Object.keys(GIFTS) as Gift[];
export const isGift = (value: unknown): value is Gift => typeof value === "string" && Object.hasOwn(GIFTS, value);

/** El día de cumpleaños (MM-DD) se cuenta con la hora del centro de México, no la del servidor. */
export function birthdayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("month")}-${part("day")}`;
}
