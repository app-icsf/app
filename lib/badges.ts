// Cuenta lo que cada miembro ya hizo y desbloquea sus insignias. Una insignia ganada no se quita.
import { badgeFor, type Metric } from "./badge-rules";
import { db } from "./db";
import { changedStable, touchUsers } from "./local-cache";
import { notify } from "./notify";

export async function badgeCounts(userId: string): Promise<Record<Metric, number>> {
  const profile = await db.profile.findUnique({
    where: { userId },
    select: { slug: true, avatarUrl: true, bio: true, birthday: true, _count: { select: { topics: true } } },
  });
  // Los aplausos y regalos son avisos cuyo enlace apunta a quien los envió.
  const sent = (type: string, link: string | { startsWith: string }) => (profile ? db.notification.count({ where: { type, link } }) : Promise.resolve(0));
  const mine = { authorId: userId, moderation: "PUBLISHED" };
  const [welcomes, gifts, cakes, posts, questions, answered, lessons, reactions, liked, connections, chats, events, proposals, groups, travel] = await Promise.all([
    sent("APPLAUSE", `/miembros/${profile?.slug}?aplauso=1`),
    sent("BIRTHDAY", { startsWith: `/miembros/${profile?.slug}?regalo=` }),
    sent("BIRTHDAY", `/miembros/${profile?.slug}?regalo=pastel`),
    db.post.count({ where: { ...mine, parentId: null, kind: { in: ["THREAD", "PUBLICATION", "CHAPTER_WALL"] } } }),
    db.post.count({ where: { ...mine, kind: "QUESTION" } }),
    db.post.findMany({ where: { ...mine, parent: { is: { kind: "QUESTION", authorId: { not: userId } } } }, select: { parentId: true }, distinct: ["parentId"] }),
    db.lessonProgress.count({ where: { userId, completedAt: { not: null } } }),
    db.postReaction.count({ where: { userId, post: { authorId: { not: userId } } } }),
    db.postReaction.count({ where: { userId: { not: userId }, post: { authorId: userId } } }),
    db.connection.count({ where: { status: "ACCEPTED", OR: [{ from: { userId } }, { to: { userId } }] } }),
    db.message.findMany({ where: { senderId: userId }, select: { conversationId: true }, distinct: ["conversationId"] }),
    db.eventRsvp.count({ where: { userId, status: "GOING" } }),
    db.eventProposal.count({ where: { userId, status: "APPROVED" } }),
    db.communityMember.count({ where: { userId, role: "ADMIN", community: { kind: "TOPIC" } } }),
    db.travelLog.findMany({ where: { userId, status: "VERIFIED" }, select: { city: true, country: true, activityType: { select: { key: true } } } }),
  ]);
  const of = (...keys: string[]) => travel.filter((t) => t.activityType && keys.includes(t.activityType.key)).length;
  const places = (values: string[]) => new Set(values.map((v) => v.trim().toLowerCase()).filter((v) => v && v !== "—")).size;
  const complete = !!(profile?.avatarUrl && profile.bio?.trim() && profile.birthday && profile._count.topics);
  return {
    welcomes, gifts, cakes, posts, questions, lessons, reactions, liked, connections, events, proposals, groups,
    answers: answered.length,
    chats: chats.length,
    profile: complete ? 1 : 0,
    trips: travel.length,
    cities: places(travel.map((t) => t.city)),
    countries: places(travel.map((t) => t.country)),
    talks: of("conferencia-magistral-keynote", "taller-o-masterclass-especializada"),
    workshops: of("taller-o-masterclass-especializada"),
    meetings: of("reunion-capitular-icsf"),
    mentorships: of("programa-de-mentoria-in-situ"),
    teamwork: of("reunion-capitular-icsf", "programa-de-mentoria-in-situ"),
  };
}

/** Desbloquea lo que ya alcanzó, avisa y devuelve sus conteos. */
export async function refreshBadges(userId: string) {
  const [counts, families] = await Promise.all([
    badgeCounts(userId),
    db.achievementFamily.findMany({ include: { achievements: { orderBy: { tier: "asc" }, include: { unlocks: { where: { userId } } } } } }),
  ]);
  const earned: { family: string; slug: string; name: string }[] = [];
  for (const family of families) {
    for (const a of family.achievements) {
      const badge = badgeFor(family.slug, a.tier);
      if (!badge || a.unlocks.length || counts[badge.metric] < badge.goal) continue;
      // Si dos peticiones llegan a la vez, solo una la crea y avisa.
      const { count } = await db.userAchievement.createMany({ data: [{ userId, achievementId: a.id }], skipDuplicates: true });
      if (count) earned.push({ family: family.name, slug: family.slug, name: `${badge.emoji} ${badge.name}` });
    }
  }
  if (!earned.length) return counts;
  changedStable();
  touchUsers([userId]);
  // Un solo aviso aunque se ganen varias a la vez (por ejemplo, la primera vez que se cuenta lo anterior).
  const [first] = earned;
  const one = earned.length === 1;
  await notify(
    userId,
    "ACHIEVEMENT",
    one ? "¡Ganaste una insignia! 🏅" : `¡Ganaste ${earned.length} insignias! 🏅`,
    earned.slice(0, 3).map((e) => e.name).join(", ") + (earned.length > 3 ? ` y ${earned.length - 3} más` : ""),
    earned.every((e) => e.slug === first.slug) ? `/yo/logros/${first.slug}` : "/yo",
  );
  return counts;
}

/** Revisa las insignias de esas personas. Si falla, la acción que la llamó sigue adelante. */
export async function awardBadges(...userIds: string[]) {
  for (const userId of new Set(userIds)) {
    try {
      await refreshBadges(userId);
    } catch (error) {
      console.error("No se pudieron revisar las insignias", error);
    }
  }
}
