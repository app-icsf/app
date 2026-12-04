// Lo que se le puede mandar a quien cumple años. Sin dependencias: lo usan el servidor y el navegador.
/** Piezas sueltas con fondo transparente (public/anim). La animación las mueve por código. */
const piece = (name: string) => `/anim/${name}.webp`;
export const PIECES = {
  aplauso: piece("aplauso"),
  destello: piece("destello"),
  estrella: piece("estrella"),
  redondo: piece("confeti-redondo"),
  rectangular: piece("confeti-rectangular"),
  serpentina: piece("serpentina"),
};
/** Salen de la pieza principal y se desvanecen. Intercalan la pieza principal en chico con confeti. */
export const CLAP_BITS = [PIECES.aplauso, PIECES.destello, PIECES.aplauso, PIECES.redondo, PIECES.estrella, PIECES.serpentina, PIECES.aplauso, PIECES.rectangular] as const;

const bitsFor = (main: string) => [main, PIECES.destello, PIECES.serpentina, PIECES.redondo, PIECES.estrella, main, PIECES.rectangular, PIECES.destello] as const;

export const GIFTS = {
  pastel: { emoji: "🎂", image: piece("pastel"), label: "Pastel", phrase: "un pastel", bits: bitsFor(piece("pastel")) },
  regalo: { emoji: "🎁", image: piece("regalo"), label: "Regalo", phrase: "un regalo", bits: bitsFor(piece("regalo")) },
  globos: { emoji: "🎈", image: piece("globos"), label: "Globos", phrase: "globos", bits: bitsFor(piece("globos")) },
} as const;

export type Gift = keyof typeof GIFTS;

/** Piezas que vuelan al celebrar un logro. */
export const BADGE_BITS = [PIECES.estrella, PIECES.destello, PIECES.serpentina, PIECES.redondo, PIECES.estrella, PIECES.destello, PIECES.rectangular, PIECES.aplauso] as const;

/** Ilustración para la lista de notificaciones. */
export function noticeArt(type: string, link?: string | null): string {
  if (type === "APPLAUSE" || type === "NEW_MEMBER" || type === "THANKS") return PIECES.aplauso;
  if (type === "ACHIEVEMENT") return PIECES.estrella;
  if (type === "BIRTHDAY") {
    const gift = link?.split("?regalo=")[1];
    return gift && Object.hasOwn(GIFTS, gift) ? GIFTS[gift as keyof typeof GIFTS].image : GIFTS.pastel.image;
  }
  const name = { EVENT_REMINDER: "evento", EVENT_CHANGE: "cambio-evento", MESSAGE: "mensaje", COMMUNITY: "comunidad", CREDENTIAL: "credencial" }[type] ?? "general";
  return `/arte/aviso-${name}.webp`;
}
export const GIFT_KEYS = Object.keys(GIFTS) as Gift[];
export const isGift = (value: unknown): value is Gift => typeof value === "string" && Object.hasOwn(GIFTS, value);

/** El día de cumpleaños (MM-DD) se cuenta con la hora del centro de México, no la del servidor. */
export function birthdayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("month")}-${part("day")}`;
}
