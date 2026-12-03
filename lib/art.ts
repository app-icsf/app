// Ilustraciones propias de ICSF (public/arte). Lo que el miembro suba (portada de evento) siempre gana.
export const art = (name: string) => `/arte/${name}.webp`;

const EVENT: Record<string, string> = { keynote: "portada-keynotes", masterclass: "portada-masterclasses", cumbre: "portada-cumbres", mentoria: "portada-mentorias", encuentro: "portada-encuentros" };
const PROGRAM: Record<string, string> = { "master-speaker": "academy-master-speaker", "coaching-ejecutivo": "academy-coaching-ejecutivo", "facilitador-dialogos-eticos": "academy-dialogos-eticos" };
const COMMUNITY: Record<string, string> = {
  "general-icsf": "comunidad-general", "capitulo-mexico": "comunidad-mexico", "storytelling-oratoria": "comunidad-storytelling",
  "coaches-mentores": "comunidad-coaches-mentores", "costa-rica": "comunidad-costa-rica", "ia-en-formacion": "comunidad-ia", "liderazgo-y-equipos": "comunidad-liderazgo",
};
const TIER: Record<string, string> = { Certified: "nivel-certified", "Master Coach": "nivel-master-coach", Fellow: "nivel-fellow", "Fellow MCC": "nivel-fellow-mcc" };

const pick = (map: Record<string, string>, key?: string | null) => (key && Object.hasOwn(map, key) ? art(map[key]) : null);
export const eventCover = (event: { coverUrl?: string | null; category?: { key: string } | null }) => event.coverUrl ?? pick(EVENT, event.category?.key);
export const programArt = (slug?: string | null) => pick(PROGRAM, slug);
export const communityArt = (slug?: string | null) => pick(COMMUNITY, slug);
export const tierArt = (name?: string | null) => pick(TIER, name);
