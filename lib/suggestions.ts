import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { rank, type Person } from "./affinity";

const include = {
  user: {
    include: {
      travelLogs: { where: { status: "VERIFIED" }, select: { city: true, country: true } },
      communities: { select: { communityId: true } },
      eventRsvps: { select: { eventId: true } },
    },
  },
  tier: true,
  topics: { include: { topic: true } },
  intentTags: { select: { tagId: true } },
  connectionsA: { select: { toId: true, status: true } },
  connectionsB: { select: { fromId: true, status: true } },
} satisfies Prisma.ProfileInclude;

type Row = Prisma.ProfileGetPayload<{ include: typeof include }>;

function person(row: Row) {
  return {
    row,
    id: row.id,
    topics: row.topics.map((t) => ({ id: t.topicId, name: t.topic.name })),
    intents: row.intentTags.map((t) => t.tagId),
    city: row.city,
    region: row.region,
    country: row.country,
    chapterId: row.chapterId,
    tierId: row.tierId,
    isMentor: row.isMentor,
    trips: row.user.travelLogs,
    contacts: [...row.connectionsA.filter((c) => c.status === "ACCEPTED").map((c) => c.toId), ...row.connectionsB.filter((c) => c.status === "ACCEPTED").map((c) => c.fromId)],
    communities: row.user.communities.map((c) => c.communityId),
    events: row.user.eventRsvps.map((r) => r.eventId),
  } satisfies Person & { row: Row };
}

/** Hasta tres personas afines con las que todavía no hay conexión ni solicitud pendiente. */
export async function suggestPeople(userId: string, directory: Prisma.UserWhereInput, day: string) {
  const mine = await db.profile.findUnique({ where: { userId }, include });
  if (!mine) return [];
  const linked = [...mine.connectionsA.map((c) => c.toId), ...mine.connectionsB.map((c) => c.fromId)];
  const rows = await db.profile.findMany({ where: { id: { notIn: [mine.id, ...linked] }, user: directory }, include });
  return rank(person(mine), rows.map(person), day).map(({ person: { row }, reasons, shared }) => ({
    slug: row.slug,
    name: row.user.name,
    avatarUrl: row.avatarUrl,
    city: row.city,
    country: row.country,
    tier: row.tier,
    // Primero lo que tienen en común; si no hay, sus especialidades.
    topics: (shared.length ? shared : row.topics.map((t) => t.topic.name)).slice(0, 3),
    reason: reasons.length ? `${reasons.slice(0, 3).join(" · ")}.` : "Coinciden en la red ICSF.",
  }));
}
