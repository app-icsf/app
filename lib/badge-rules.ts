// Catálogo de insignias. El orden dentro de cada categoría es su nivel (tier) en la base:
// cambiarlo de lugar cambiaría el significado de las que ya se ganaron.

import images from "./badge-images.json";

export type Metric =
  | "welcomes" | "gifts" | "cakes" | "posts" | "questions" | "answers" | "lessons" | "reactions" | "liked"
  | "connections" | "chats" | "events" | "profile" | "proposals" | "groups"
  | "talks" | "workshops" | "trips" | "cities" | "countries" | "meetings" | "mentorships" | "teamwork";

export type Badge = {
  name: string;
  emoji: string;
  metric: Metric;
  goal: number;
  /** Qué hay que hacer para ganarla. */
  how: string;
  /** Qué hizo quien ya la tiene. */
  done: string;
};

const b = (emoji: string, name: string, metric: Metric, goal: number, how: string, done: string): Badge => ({ emoji, name, metric, goal, how, done });

/** Singular y plural de lo que se cuenta. */
const UNITS: Record<Metric, [string, string]> = {
  welcomes: ["bienvenida", "bienvenidas"],
  gifts: ["felicitación de cumpleaños", "felicitaciones de cumpleaños"],
  cakes: ["pastel", "pasteles"],
  posts: ["publicación", "publicaciones"],
  questions: ["pregunta", "preguntas"],
  answers: ["pregunta respondida", "preguntas respondidas"],
  lessons: ["lección", "lecciones"],
  reactions: ["reacción", "reacciones"],
  liked: ["reacción recibida", "reacciones recibidas"],
  connections: ["conexión", "conexiones"],
  chats: ["conversación", "conversaciones"],
  events: ["evento confirmado", "eventos confirmados"],
  profile: ["perfil completo", "perfil completo"],
  proposals: ["propuesta aprobada", "propuestas aprobadas"],
  groups: ["grupo aprobado", "grupos aprobados"],
  talks: ["conferencia o taller", "conferencias o talleres"],
  workshops: ["taller", "talleres"],
  trips: ["viaje verificado", "viajes verificados"],
  cities: ["ciudad", "ciudades"],
  countries: ["país", "países"],
  meetings: ["reunión capitular", "reuniones capitulares"],
  mentorships: ["mentoría presencial", "mentorías presenciales"],
  teamwork: ["reunión o mentoría", "reuniones o mentorías"],
};

type Category = {
  how: string;
  badges: Badge[];
  /** Tipos de actividad (ActivityType.key) que se registran desde esta categoría. "all" = cualquiera. */
  activities?: "all" | string[];
};

export const BADGE_RULES: Record<string, Category> = {
  comunidad: {
    how: "Se gana dando bienvenidas, celebrando cumpleaños y publicando.",
    badges: [
      b("👏", "Primer aplauso", "welcomes", 1, "Da la bienvenida a 1 miembro nuevo.", "Diste tu primera bienvenida."),
      b("🤗", "Comité de bienvenida", "welcomes", 10, "Da la bienvenida a 10 miembros nuevos.", "Diste la bienvenida a 10 miembros nuevos."),
      b("🎪", "Alfombra roja", "welcomes", 25, "Da la bienvenida a 25 miembros nuevos.", "Diste la bienvenida a 25 miembros nuevos."),
      b("🕯️", "Primera velita", "gifts", 1, "Felicita a 1 persona en su cumpleaños.", "Felicitaste tu primer cumpleaños."),
      b("🥳", "Alma de la fiesta", "gifts", 15, "Felicita 15 cumpleaños con un pastel, un regalo o globos.", "Felicitaste 15 cumpleaños."),
      b("🎂", "Pastelería oficial", "cakes", 10, "Manda 10 pasteles de cumpleaños.", "Mandaste 10 pasteles de cumpleaños."),
      b("📣", "Voz del muro", "posts", 10, "Publica 10 veces en la comunidad.", "Publicaste 10 veces en la comunidad."),
    ],
  },
  conector: {
    how: "Se gana conectando, conversando y reaccionando.",
    badges: [
      b("🤝", "Primer apretón de manos", "connections", 1, "Consigue tu primera conexión.", "Hiciste tu primera conexión."),
      b("🧊", "Rompehielos", "chats", 3, "Escribe en 3 conversaciones distintas.", "Escribiste en 3 conversaciones distintas."),
      b("⭕", "Círculo de confianza", "connections", 5, "Reúne 5 conexiones.", "Reuniste 5 conexiones."),
      b("🙌", "Porra oficial", "reactions", 25, "Reacciona a 25 publicaciones de otras personas.", "Reaccionaste a 25 publicaciones de otras personas."),
      b("📒", "Agenda de oro", "connections", 15, "Reúne 15 conexiones.", "Reuniste 15 conexiones."),
      b("💬", "Charla sin pausa", "chats", 10, "Escribe en 10 conversaciones distintas.", "Escribiste en 10 conversaciones distintas."),
      b("✨", "Aplauso incansable", "reactions", 100, "Reacciona a 100 publicaciones de otras personas.", "Reaccionaste a 100 publicaciones de otras personas."),
      b("🌐", "Medio directorio", "connections", 30, "Reúne 30 conexiones.", "Reuniste 30 conexiones."),
    ],
  },
  mentor: {
    how: "Se gana respondiendo preguntas y aprendiendo en Academy.",
    badges: [
      b("🫱", "Mano amiga", "answers", 1, "Responde la pregunta de otra persona.", "Respondiste tu primera pregunta."),
      b("✏️", "Primera clase", "lessons", 1, "Completa 1 lección de Academy.", "Completaste tu primera lección."),
      b("🩺", "Consultorio abierto", "answers", 5, "Responde 5 preguntas de otras personas.", "Respondiste 5 preguntas de otras personas."),
      b("📚", "Maratón de lecciones", "lessons", 10, "Completa 10 lecciones de Academy.", "Completaste 10 lecciones."),
      b("🛟", "Guardia de dudas", "answers", 15, "Responde 15 preguntas de otras personas.", "Respondiste 15 preguntas de otras personas."),
      b("🔮", "Oráculo ICSF", "answers", 30, "Responde 30 preguntas de otras personas.", "Respondiste 30 preguntas de otras personas."),
    ],
  },
  speaker: {
    how: "Se gana en el escenario y haciendo oír tu voz en la comunidad. Las conferencias y talleres los verifica la federación.",
    activities: ["conferencia-magistral-keynote", "taller-o-masterclass-especializada"],
    badges: [
      b("🎤", "Micrófono encendido", "talks", 1, "Registra tu primera conferencia o taller y que la federación lo verifique.", "Diste tu primera conferencia o taller verificado."),
      b("🗣️", "Se rompió el silencio", "posts", 1, "Haz tu primera publicación en la comunidad.", "Hiciste tu primera publicación."),
      b("❓", "Curiosidad con micrófono", "questions", 5, "Haz 5 preguntas a la comunidad.", "Hiciste 5 preguntas a la comunidad."),
      b("🎬", "Tercera llamada", "talks", 3, "Suma 3 conferencias o talleres verificados.", "Sumaste 3 conferencias o talleres verificados."),
      b("🛠️", "Taller en llamas", "workshops", 3, "Suma 3 talleres verificados.", "Impartiste 3 talleres verificados."),
      b("🔥", "Hilo que prende", "liked", 25, "Recibe 25 reacciones en tus publicaciones.", "Recibiste 25 reacciones en tus publicaciones."),
      b("🎭", "Tarima propia", "talks", 5, "Suma 5 conferencias o talleres verificados.", "Sumaste 5 conferencias o talleres verificados."),
      b("🌟", "Ovación de pie", "liked", 100, "Recibe 100 reacciones en tus publicaciones.", "Recibiste 100 reacciones en tus publicaciones."),
      b("🚌", "Gira ICSF", "talks", 10, "Suma 10 conferencias o talleres verificados.", "Sumaste 10 conferencias o talleres verificados."),
      b("👑", "Leyenda del escenario", "talks", 20, "Suma 20 conferencias o talleres verificados.", "Sumaste 20 conferencias o talleres verificados."),
    ],
  },
  explorador: {
    how: "Se gana viajando y asistiendo. Los viajes los verifica la federación.",
    activities: "all",
    badges: [
      b("🛂", "Pasaporte estrenado", "trips", 1, "Registra tu primer viaje y que la federación lo verifique.", "Sumaste tu primer viaje verificado."),
      b("🧳", "Maleta siempre lista", "trips", 3, "Suma 3 viajes verificados.", "Sumaste 3 viajes verificados."),
      b("📅", "Apartado en la agenda", "events", 3, "Confirma que vas a 3 eventos.", "Confirmaste 3 eventos."),
      b("🏙️", "Trotaciudades", "cities", 5, "Ten viajes verificados en 5 ciudades distintas.", "Llegaste a 5 ciudades distintas."),
      b("🛫", "Cruzando fronteras", "countries", 2, "Ten viajes verificados en 2 países distintos.", "Llegaste a 2 países distintos."),
      b("🎟️", "Nunca falta", "events", 10, "Confirma que vas a 10 eventos.", "Confirmaste 10 eventos."),
      b("🗺️", "Trotamundos ICSF", "countries", 5, "Ten viajes verificados en 5 países distintos.", "Llegaste a 5 países distintos."),
      b("🚀", "Vuelta al mundo", "trips", 20, "Suma 20 viajes verificados.", "Sumaste 20 viajes verificados."),
    ],
  },
  colaborador: {
    how: "Se gana sumando al equipo: perfil, propuestas, grupos, reuniones y mentorías.",
    activities: ["reunion-capitular-icsf", "programa-de-mentoria-in-situ"],
    badges: [
      b("🧩", "Pieza del equipo", "teamwork", 1, "Registra una reunión capitular o mentoría y que la federación la verifique.", "Participaste en tu primera reunión o mentoría verificada."),
      b("🪪", "Carta de presentación", "profile", 1, "Completa tu perfil: foto, «Sobre mí», cumpleaños y al menos un tema.", "Completaste tu perfil."),
      b("💡", "Idea sobre la mesa", "proposals", 1, "Propón un evento y que se apruebe.", "Te aprobaron una propuesta de evento."),
      b("🏕️", "Tribu propia", "groups", 1, "Propón un grupo y que se apruebe.", "Creaste un grupo aprobado."),
      b("🫶", "Alma del capítulo", "meetings", 3, "Suma 3 reuniones capitulares verificadas.", "Participaste en 3 reuniones capitulares."),
      b("🌱", "Siembra talento", "mentorships", 5, "Suma 5 mentorías presenciales verificadas.", "Sumaste 5 mentorías presenciales."),
    ],
  },
};

/** Dirección de la imagen de esa insignia, si ya se importó (scripts/import-badges.py). */
export function badgeImage(slug: string, tier: number) {
  const key = `${slug}-${String(tier).padStart(2, "0")}`;
  const version = (images as Record<string, string>)[key];
  return version ? `/insignias/${key}.webp?v=${version}` : null;
}

/** Enlace del aviso de un logro: lleva a su categoría y dice qué insignia celebrar. */
export const badgeLink = (slug: string, tier: number, more = 0) => `/yo/logros/${slug}?logro=${tier}${more ? `&mas=${more}` : ""}`;

export function parseBadgeLink(link: string | null) {
  const found = link?.match(/^\/yo\/logros\/([a-z]+)\?logro=(\d+)/);
  return found ? { slug: found[1], tier: Number(found[2]) } : null;
}

export function badgeFor(slug: string, tier: number): Badge | undefined {
  return BADGE_RULES[slug]?.badges[tier - 1];
}

/** «3 de 5 conexiones» */
export function badgeHint(badge: Badge, count: number) {
  return `${Math.min(count, badge.goal)} de ${badge.goal} ${UNITS[badge.metric][badge.goal === 1 ? 0 : 1]}`;
}

export function activitiesFor<T extends { key: string }>(slug: string, types: T[]) {
  const accepted = BADGE_RULES[slug]?.activities;
  if (!accepted) return [];
  return accepted === "all" ? types : types.filter((t) => accepted.includes(t.key));
}

/** La fila de la base con el nombre, la explicación y el avance del catálogo. */
export function withBadge<T extends { name: string; description: string | null; tier: number; goal: number }>(slug: string, row: T, counts: Record<string, number>) {
  const badge = badgeFor(slug, row.tier);
  const count = badge ? counts[badge.metric] ?? 0 : 0;
  return {
    ...row,
    name: badge?.name ?? row.name,
    description: badge?.how ?? row.description,
    goal: badge?.goal ?? row.goal,
    emoji: badge?.emoji ?? "🏅",
    image: badgeImage(slug, row.tier),
    done: badge?.done ?? row.description,
    count: badge ? Math.min(count, badge.goal) : 0,
    hint: badge ? badgeHint(badge, count) : null,
  };
}
