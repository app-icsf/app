// Metas de las insignias. Cada número es el total acumulado que pide ese nivel (nivel 1, 2, 3…).

type Rule = {
  goals: number[];
  /** Cómo se gana, para la pantalla de la categoría. */
  how: string;
  /** Singular y plural de lo que se cuenta. */
  unit: [string, string];
  /** Tipos de actividad (ActivityType.key) que se registran y cuentan aquí. "all" = cualquiera. */
  activities?: "all" | string[];
};

export const BADGE_RULES: Record<string, Rule> = {
  explorador: {
    goals: [1, 2, 3, 4, 5, 6, 7, 8],
    how: "Se gana con los viajes que la federación verifica.",
    unit: ["viaje verificado", "viajes verificados"],
    activities: "all",
  },
  speaker: {
    goals: [1, 2, 3, 5, 7, 10, 13, 16, 20, 25],
    how: "Se gana con las conferencias y talleres que la federación verifica.",
    unit: ["conferencia o taller verificado", "conferencias o talleres verificados"],
    activities: ["conferencia-magistral-keynote", "taller-o-masterclass-especializada"],
  },
  conector: {
    goals: [1, 3, 5, 10, 15, 20, 30, 50],
    how: "Se gana con conexiones aceptadas.",
    unit: ["conexión", "conexiones"],
  },
  mentor: {
    goals: [1, 3, 5, 10, 20, 30],
    how: "Se gana respondiendo preguntas de otras personas. Cada pregunta cuenta una vez.",
    unit: ["pregunta respondida", "preguntas respondidas"],
  },
  comunidad: {
    goals: [1, 3, 5, 10, 20, 35, 50],
    how: "Se gana publicando en la comunidad y enviando aplausos de bienvenida o regalos de cumpleaños.",
    unit: ["participación", "participaciones"],
  },
  colaborador: {
    goals: [1, 2, 3, 5, 8, 12],
    how: "Se gana con las reuniones capitulares y mentorías presenciales que la federación verifica.",
    unit: ["reunión o mentoría verificada", "reuniones o mentorías verificadas"],
    activities: ["reunion-capitular-icsf", "programa-de-mentoria-in-situ"],
  },
};

/** Meta de ese nivel. Una categoría sin regla usa la guardada en la base. */
export function badgeGoal(slug: string, tier: number, fallback: number) {
  return BADGE_RULES[slug]?.goals[tier - 1] ?? fallback;
}

/** «3 de 5 conexiones» */
export function badgeHint(slug: string, count: number, goal: number) {
  const unit = BADGE_RULES[slug]?.unit;
  return unit ? `${Math.min(count, goal)} de ${goal} ${unit[goal === 1 ? 0 : 1]}` : null;
}

/** «Te faltan 2 conexiones para desbloquearla.» */
export function badgeNext(slug: string, count: number, goal: number) {
  const unit = BADGE_RULES[slug]?.unit;
  if (!unit) return "Todavía bloqueada.";
  const left = Math.max(1, goal - count);
  return `${left === 1 ? `Te falta 1 ${unit[0]}` : `Te faltan ${left} ${unit[1]}`} para desbloquearla.`;
}

export function activitiesFor<T extends { key: string }>(slug: string, types: T[]) {
  const accepted = BADGE_RULES[slug]?.activities;
  if (!accepted) return [];
  return accepted === "all" ? types : types.filter((t) => accepted.includes(t.key));
}
