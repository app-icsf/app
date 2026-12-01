// Cuenta lo que cada miembro ya hizo y desbloquea sus insignias. Una insignia ganada no se quita.
import { badgeGoal, BADGE_RULES } from "./badge-rules";
import { db } from "./db";
import { changedStable, touchUsers } from "./local-cache";
import { notify } from "./notify";

export async function badgeCounts(userId: string): Promise<Record<string, number>> {
  const slug = (await db.profile.findUnique({ where: { userId }, select: { slug: true } }))?.slug;
  const [connections, posts, sent, answered, travel] = await Promise.all([
    db.connection.count({ where: { status: "ACCEPTED", OR: [{ from: { userId } }, { to: { userId } }] } }),
    db.post.count({ where: { authorId: userId, parentId: null, moderation: "PUBLISHED", kind: { in: ["THREAD", "QUESTION", "PUBLICATION", "CHAPTER_WALL"] } } }),
    // Los aplausos y regalos son avisos cuyo enlace apunta a quien los envió.
    slug
      ? db.notification.count({ where: { OR: [{ type: "APPLAUSE", link: `/miembros/${slug}?aplauso=1` }, { type: "BIRTHDAY", link: { startsWith: `/miembros/${slug}?regalo=` } }] } })
      : 0,
    db.post.findMany({
      where: { authorId: userId, moderation: "PUBLISHED", parent: { is: { kind: "QUESTION", authorId: { not: userId } } } },
      select: { parentId: true },
      distinct: ["parentId"],
    }),
    db.travelLog.findMany({ where: { userId, status: "VERIFIED" }, select: { activityType: { select: { key: true } } } }),
  ]);
  const verified = (family: string) => {
    const accepted = BADGE_RULES[family].activities;
    if (accepted === "all") return travel.length;
    return travel.filter((t) => t.activityType && accepted?.includes(t.activityType.key)).length;
  };
  return {
    explorador: verified("explorador"),
    speaker: verified("speaker"),
    colaborador: verified("colaborador"),
    conector: connections,
    comunidad: posts + sent,
    mentor: answered.length,
  };
}

async function unlock(userId: string) {
  const [counts, families] = await Promise.all([
    badgeCounts(userId),
    db.achievementFamily.findMany({ include: { achievements: { orderBy: { tier: "asc" }, include: { unlocks: { where: { userId } } } } } }),
  ]);
  const earned: { family: string; slug: string; name: string }[] = [];
  for (const family of families) {
    for (const a of family.achievements) {
      if (a.unlocks.length || (counts[family.slug] ?? 0) < badgeGoal(family.slug, a.tier, Infinity)) continue;
      // Si dos peticiones llegan a la vez, solo una la crea y avisa.
      const { count } = await db.userAchievement.createMany({ data: [{ userId, achievementId: a.id }], skipDuplicates: true });
      if (count) earned.push({ family: family.name, slug: family.slug, name: a.name });
    }
  }
  if (!earned.length) return;
  changedStable();
  touchUsers([userId]);
  // Un solo aviso aunque se ganen varias a la vez (por ejemplo, la primera vez que se cuenta lo anterior).
  const [first] = earned;
  const one = earned.length === 1;
  await notify(
    userId,
    "ACHIEVEMENT",
    one ? "¡Ganaste una insignia! 🏅" : `¡Ganaste ${earned.length} insignias! 🏅`,
    one ? (first.name.startsWith(first.family) ? first.name : `${first.family}: ${first.name}`) : [...new Set(earned.map((e) => e.family))].join(", "),
    earned.every((e) => e.slug === first.slug) ? `/yo/logros/${first.slug}` : "/yo",
  );
}

/** Revisa las insignias de esas personas. Si falla, la acción que la llamó sigue adelante. */
export async function awardBadges(...userIds: string[]) {
  for (const userId of new Set(userIds)) {
    try {
      await unlock(userId);
    } catch (error) {
      console.error("No se pudieron revisar las insignias", error);
    }
  }
}
