// Matriz de afinidad para «Personas que quizá deberías conocer». Cada criterio suma puntos hasta su
// tope; las tres personas con más puntos son las que se muestran.
export const MATRIX = {
  topic: { each: 8, max: 32 }, // especialidades en común
  intent: { each: 6, max: 12 }, // «conecta conmigo si…» / «estoy abierto a…»
  city: 18, // misma ciudad (si no, estado; si no, país: solo cuenta el mejor)
  region: 12,
  country: 8,
  chapter: 6,
  travel: { each: 6, max: 12 }, // viajes verificados que se cruzan con la otra persona
  mutual: { each: 5, max: 15 }, // contactos en común
  community: { each: 5, max: 10 },
  event: { each: 4, max: 8 }, // sesiones en las que ambos están anotados
  mentor: 5, // mentor en un tema que compartes
  tier: 3, // mismo nivel de acreditación
} as const;

export type Trip = { city: string; country: string };

export type Person = {
  id: string;
  topics: { id: string; name: string }[];
  intents: string[];
  city: string | null;
  region: string | null;
  country: string | null;
  chapterId: string | null;
  tierId: string | null;
  isMentor: boolean;
  trips: Trip[];
  contacts: string[];
  communities: string[];
  events: string[];
};

const norm = (value: string | null | undefined) => (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const same = (a: string | null | undefined, b: string | null | undefined) => !!norm(a) && norm(a) === norm(b);
const common = (a: string[], b: string[]) => a.filter((item) => b.includes(item));
const capped = (count: number, rule: { each: number; max: number }) => Math.min(count * rule.each, rule.max);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const place = (trip: Trip) => `${norm(trip.city)}|${norm(trip.country)}`;

/** Puntos de afinidad y las razones que se le explican al miembro, de la más fuerte a la más débil. */
export function affinity(me: Person, other: Person) {
  const found: { points: number; text: string }[] = [];
  const add = (points: number, text: string) => points > 0 && found.push({ points, text });

  const topics = other.topics.filter((topic) => me.topics.some((mine) => mine.id === topic.id));
  add(capped(topics.length, MATRIX.topic), `Comparten ${topics.slice(0, 2).map((t) => t.name).join(" y ")}${topics.length > 2 ? ` y ${topics.length - 2} más` : ""}`);
  const intents = common(me.intents, other.intents).length;
  add(capped(intents, MATRIX.intent), "Buscan el mismo tipo de conexión");

  const country = same(me.country, other.country);
  if (country && same(me.city, other.city)) add(MATRIX.city, `También en ${other.city}`);
  else if (country && same(me.region, other.region)) add(MATRIX.region, `También en ${other.region}`);
  else if (country) add(MATRIX.country, `También en ${other.country}`);
  if (me.chapterId && me.chapterId === other.chapterId) add(MATRIX.chapter, "Mismo capítulo");

  const lives = (who: Person, trip: Trip) => same(who.city, trip.city) && same(who.country, trip.country);
  // Un registro en la propia ciudad no es un viaje: la cercanía ya puntúa aparte.
  const away = (who: Person) => who.trips.filter((trip) => !lives(who, trip));
  const visitsThem = away(me).filter((trip) => lives(other, trip));
  const visitsMe = away(other).filter((trip) => lives(me, trip));
  const both = [...new Set(away(me).map(place))].filter((key) => away(other).some((trip) => place(trip) === key));
  const crossed = visitsThem.length ? `Has viajado a ${visitsThem[0].city}` : visitsMe.length ? `Ha viajado a ${visitsMe[0].city}` : "Han viajado a los mismos destinos";
  add(capped(new Set([...visitsThem, ...visitsMe].map(place).concat(both)).size, MATRIX.travel), crossed);

  const mutual = common(me.contacts, other.contacts).length;
  add(capped(mutual, MATRIX.mutual), plural(mutual, "contacto en común", "contactos en común"));
  const communities = common(me.communities, other.communities).length;
  add(capped(communities, MATRIX.community), plural(communities, "comunidad en común", "comunidades en común"));
  const events = common(me.events, other.events).length;
  add(capped(events, MATRIX.event), plural(events, "sesión en común", "sesiones en común"));
  if (other.isMentor && topics.length) add(MATRIX.mentor, "Es mentor en tus temas");
  if (me.tierId && me.tierId === other.tierId) add(MATRIX.tier, "Mismo nivel de acreditación");

  found.sort((a, b) => b.points - a.points);
  return { score: found.reduce((sum, item) => sum + item.points, 0), reasons: found.map((item) => item.text), shared: topics.map((t) => t.name) };
}

// Desempate que cambia cada día, para que no aparezcan siempre las mismas caras entre puntajes parecidos.
function jitter(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (Math.imul(31, hash) + seed.charCodeAt(i)) | 0;
  return (hash >>> 0) % 7;
}

export function rank<T extends Person>(me: Person, others: T[], day: string, limit = 3) {
  return others
    .map((person) => ({ person, ...affinity(me, person) }))
    .map((item) => ({ ...item, order: item.score + jitter(`${day}:${me.id}:${item.person.id}`) }))
    .sort((a, b) => b.order - a.order || b.score - a.score)
    .slice(0, limit);
}
