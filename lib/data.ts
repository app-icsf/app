// Capa de datos: una función de lectura por pantalla. El resultado se guarda en `.cache/sections`
// (ver docs/CACHE_LOCAL.md): la siguiente visita lee el archivo y no vuelve a consultar Postgres.
// `cache()` de React solo deduplica dentro del mismo request.
import { liveSince } from "./event-time";
import { activitiesFor, withBadge } from "./badge-rules";
import { refreshBadges } from "./badges";
import { createHash } from "crypto";
import { cache } from "react";
import { applaudedBy, giftedBy } from "./applause";
import { db } from "./db";
import { birthdayKey } from "./gifts";
import { hold, memo, sectionCache, TTL } from "./local-cache";
import { resolvePlace } from "./places";
import { unreadInCommunity } from "./community";

export const DISCOVER_PAGE_SIZE = 8;

/** Miembros reales del directorio público. El resto son cuentas de demostración y no salen en los listados. */
const publicDirectoryUser = {
  status: "ACTIVE" as const,
  OR: [
    { email: { endsWith: "@directorio.icsf.local" } },
    { authId: { startsWith: "dir:" } }, // importados del directorio, aunque después se les cambie el correo de acceso
    { credentials: { some: { number: "M-8259EA96F37E" } } },
  ],
};

export const getMyProfile = cache(async (userId: string) => {
  return sectionCache(`yo-perfil-${userId}`, TTL.section, () =>
    db.profile.findUniqueOrThrow({
      where: { userId },
      include: { user: { select: { name: true } }, tier: true, chapter: true, topics: { include: { topic: true } }, intentTags: { include: { tag: true } } },
    }),
  );
});

export function getHeaderProfile(userId: string) {
  return sectionCache(`header-${userId}`, TTL.section, () =>
    db.profile.findUnique({ where: { userId }, select: { avatarUrl: true, user: { select: { name: true } } } }),
  );
}

// ── Inicio ───────────────────────────────────────────────────────────────
export async function getHomeFeed(userId: string) {
  // El día va en la clave: los cumpleaños cambian a medianoche, no cuando vence el plazo.
  const today = birthdayKey();
  return sectionCache(`inicio-${userId}-${today}`, TTL.section, async () => {
  const me = await getMyProfile(userId);
  const [birthdays, newMembers, publication, threads, event, suggestion, notifCount, agenda, academy, memberCount, credential, unlockCount, goingCount] = await Promise.all([
    db.profile.findMany({ where: { userId: { not: userId }, user: publicDirectoryUser, birthday: today }, include: { user: true }, take: 5 }),
    db.user.findMany({ where: { id: { not: userId }, ...publicDirectoryUser, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } }, orderBy: { createdAt: "desc" }, take: 3, include: { profile: true } }),
    db.post.findFirst({ where: { kind: "PUBLICATION", moderation: "PUBLISHED" }, orderBy: { createdAt: "desc" }, include: { author: { include: { profile: { select: { avatarUrl: true } } } } } }),
    db.post.findMany({ where: { kind: "THREAD", parentId: null, moderation: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 2, include: { author: { include: { profile: { include: { tier: true } } } }, community: { select: { name: true } }, topics: { include: { topic: true }, take: 1 }, _count: { select: { replies: { where: { moderation: "PUBLISHED" } }, reactions: true } } } }),
    db.event.findFirst({ where: { startsAt: { gte: liveSince() } }, orderBy: { startsAt: "asc" }, include: { category: true, chapter: true, _count: { select: { rsvps: { where: { status: { in: ["GOING", "INTERESTED"] } } } } }, rsvps: { where: { status: { in: ["GOING", "INTERESTED"] } }, include: { user: { include: { profile: true } } }, take: 3 } } }),
    db.profile.findFirst({ where: { userId: { not: userId }, user: publicDirectoryUser, chapterId: me.chapterId, topics: { some: { topicId: { in: me.topics.map((t) => t.topicId) } } } }, include: { user: true, tier: true, topics: { include: { topic: true } } } }),
    db.notification.count({ where: { userId, readAt: null } }),
    db.event.findMany({ where: { startsAt: { gte: liveSince() } }, orderBy: { startsAt: "asc" }, take: 3, include: { category: true } }),
    getAcademyHome(userId),
    // Contactos del miembro: conexiones aceptadas, las haya pedido él o la otra persona.
    db.connection.count({ where: { status: "ACCEPTED", OR: [{ from: { userId } }, { to: { userId } }] } }),
    db.credential.findFirst({ where: { userId }, orderBy: { issuedAt: "desc" } }),
    db.userAchievement.count({ where: { userId } }),
    db.eventRsvp.count({ where: { userId, status: "GOING" } }),
  ]);
  const myRsvp = event ? await db.eventRsvp.findUnique({ where: { eventId_userId: { eventId: event.id, userId } } }) : null;
  const applauded = await applaudedBy(me.slug, newMembers.map((m) => m.id));
  const gifted = await giftedBy(me.slug, birthdays.map((b) => b.userId));
  return { me, birthdays: birthdays.map((b) => ({ ...b, gifted: gifted.has(b.userId) })), newMembers: newMembers.map((m) => ({ ...m, applauded: applauded.has(m.id) })), publication, threads, event, myRsvp, suggestion, unreadNotifications: notifCount, agenda, academy, memberCount, credential, unlockCount, goingCount };
  });
}

// ── Comunidad ────────────────────────────────────────────────────────────
export async function getCommunityHome(userId: string) {
  return sectionCache(`comunidad-${userId}`, TTL.section, async () => {
  const [mine, discover] = await Promise.all([
    db.communityMember.findMany({
      where: { userId }, orderBy: { pinned: "desc" },
      include: { community: { include: { posts: { where: { moderation: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 1, include: { author: true, _count: { select: { replies: true } } } }, _count: { select: { members: true } } } } },
    }),
    db.community.findMany({ where: { members: { none: { userId } }, kind: { not: "PENDING" } }, include: { _count: { select: { members: true } } } }),
  ]);
  const pending = mine.filter((m) => m.community.kind === "PENDING");
  const activeMine = await Promise.all(
    mine.filter((m) => m.community.kind !== "PENDING")
      .map(async (m) => ({ ...m, unread: await unreadInCommunity(m.communityId, userId, m.lastReadAt) })),
  );
  return { mine: activeMine, discover, pending };
  });
}

/** Muro conjunto de los espacios del miembro (o de uno solo), lo más nuevo primero. */
export async function getCommunityFeed(userId: string, slug?: string) {
  return sectionCache(`feed-${userId}-${slug ?? "todos"}`, TTL.section, () => {
    const visible = { OR: [{ moderation: "PUBLISHED" }, { moderation: "REVIEW", authorId: userId }] };
    const person = { include: { profile: { include: { tier: true } } } };
    const reactions = { include: { user: { select: { name: true } } } };
    return db.post.findMany({
      where: {
        parentId: null,
        ...visible,
        community: {
          kind: { not: "PENDING" },
          ...(slug ? { slug } : { OR: [{ kind: "GENERAL" }, { members: { some: { userId } } }] }),
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        community: { select: { slug: true, name: true } },
        author: person,
        reactions,
        replies: { where: visible, orderBy: { createdAt: "asc" }, include: { author: person, reactions } },
      },
    });
  });
}

export async function getChapterWall(slug: string, userId: string) {
  return sectionCache(`comunidad-${slug}-${userId}`, TTL.section, async () => {
  const community = await db.community.findUniqueOrThrow({
    where: { slug },
    include: { _count: { select: { members: true } }, members: { where: { userId }, select: { userId: true } } },
  });
  const chapter = await db.chapter.findFirst({ where: { name: community.name } });
  const posts = await db.post.findMany({
    where: {
      communityId: community.id,
      parentId: null,
      OR: [{ moderation: "PUBLISHED" }, { moderation: "REVIEW", authorId: userId }],
    },
    orderBy: { createdAt: "desc" },
    include: {
      author: { include: { profile: { include: { tier: true } } } },
      reactions: { include: { user: { select: { name: true } } } },
      replies: { where: { OR: [{ moderation: "PUBLISHED" }, { moderation: "REVIEW", authorId: userId }] }, orderBy: { createdAt: "asc" }, include: { author: { include: { profile: { include: { tier: true } } } }, reactions: { include: { user: { select: { name: true } } } } } },
    },
  });
  return { community, chapter, posts, isMember: community.members.length > 0 };
  });
}

// ── Mapa ─────────────────────────────────────────────────────────────────
export async function getIncomingConnections(userId: string) {
  return sectionCache(`conexiones-${userId}`, TTL.section, async () => {
  const me = await getMyProfile(userId);
  return db.connection.findMany({
    where: { toId: me.id, status: "PENDING" },
    include: { from: { include: { user: true, tier: true } } },
    orderBy: { createdAt: "desc" },
  });
  });
}

export async function getEditCatalogs() {
  return sectionCache("catalogo-temas", TTL.directory, () => db.topic.findMany({ orderBy: { name: "asc" } }));
}

export async function getMapData() {
  return sectionCache("mapa-capitulos", TTL.directory, async () => {
  const chapters = await db.chapter.findMany({
    include: { _count: { select: { profiles: { where: { user: publicDirectoryUser } } } }, events: { where: { startsAt: { gte: new Date() } }, select: { id: true } } },
  });
  const travelers = await db.travelLog.groupBy({ by: ["city"], where: { status: "VERIFIED", happenedAt: { gte: new Date(Date.now() - 7 * 86400000) } }, _count: true });
  return { chapters, travelers };
  });
}

export async function getMapPresence() {
  const { stamp } = await directory();
  return sectionCache(`mapa-presencia-${stamp}`, TTL.directory, async () => {
  const profiles = await db.profile.findMany({
    where: { user: publicDirectoryUser, AND: [{ city: { not: null } }, { city: { not: "" } }] },
    select: { city: true, country: true, region: true, lat: true, lng: true },
  });
  const buckets = new Map<string, { city: string; region: string; country: string; lat: number; lng: number; count: number }>();
  for (const p of profiles) {
    const place = resolvePlace(p.city, p.country, p.region);
    if (!place) continue;
    const key = `${place.country}|${place.region}|${place.city}`;
    const cur = buckets.get(key);
    if (cur) cur.count += 1;
    else buckets.set(key, { city: place.city, region: place.region, country: place.country, lat: place.lat, lng: place.lng, count: 1 });
  }
  return [...buckets.values()];
  });
}

export async function getChapterDetail(slug: string) {
  return sectionCache(`mapa-capitulo-${slug}`, TTL.directory, async () => {
  const chapter = await db.chapter.findUniqueOrThrow({
    where: { slug },
    include: { _count: { select: { profiles: { where: { user: publicDirectoryUser } } } }, events: { where: { startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" } }, profiles: { where: { user: publicDirectoryUser }, include: { user: true, tier: true }, take: 4 } },
  });
  const travelers = await db.travelLog.count({ where: { status: "VERIFIED", country: chapter.country, happenedAt: { gte: new Date(Date.now() - 7 * 86400000) } } });
  return { chapter, travelers };
  });
}

// ── Descubrir ────────────────────────────────────────────────────────────
/**
 * Directorio en memoria con su huella. La huella sale del contenido: solo cambia si entra, sale o se
 * edita un miembro (aunque sea por un script o desde Supabase), y sobrevive a un redespliegue.
 * Se vuelve a leer como mucho cada 5 minutos, una vez para todos.
 */
function directory() {
  return hold("directorio", 5 * 60 * 1000, async () => {
    const roster = await db.profile.findMany({
      where: { user: publicDirectoryUser },
      select: {
        id: true,
        userId: true,
        slug: true,
        title: true,
        bio: true,
        quote: true,
        avatarUrl: true,
        socials: true,
        city: true,
        country: true,
        region: true,
        tier: true,
        user: { select: { name: true } },
        topics: { select: { topicId: true, topic: { select: { name: true } } }, orderBy: { topicId: "asc" } },
      },
      orderBy: [{ user: { name: "asc" } }, { id: "asc" }],
    });
    return { roster, stamp: fingerprint(roster) };
  });
}

const fingerprint = (value: unknown) => createHash("sha1").update(JSON.stringify(value)).digest("base64url").slice(0, 12);

/** Huella de Descubrir, mapa y perfiles para quien mira: el directorio, sus conexiones y su ciudad. */
export async function directoryStamp(userId: string) {
  const [{ stamp }, mine] = await Promise.all([
    directory(),
    memo(`huella-${userId}`, 5 * 60 * 1000, async () => {
      const [connections, profile] = await Promise.all([
        db.connection.findMany({ where: { OR: [{ from: { userId } }, { to: { userId } }] }, select: { id: true, status: true }, orderBy: { id: "asc" } }),
        db.profile.findUnique({ where: { userId }, select: { city: true, country: true, region: true } }),
      ]);
      return fingerprint({ connections, profile });
    }),
  ]);
  return `${stamp}.${mine}`;
}

export async function getDiscoverPage(userId: string, q: string | undefined, offset: number, limit = DISCOVER_PAGE_SIZE) {
  const all = (await directory()).roster;
  const needle = (q ?? "").trim().toLowerCase();
  const filtered = all.filter((profile) => {
    if (profile.userId === userId) return false;
    if (!needle) return true;
    const haystack = [profile.user.name, profile.city, profile.country, profile.title, ...profile.topics.map((topic) => topic.topic.name)]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
  const start = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  const size = Number.isFinite(limit) && limit > 0 ? Math.min(Math.floor(limit), 40) : DISCOVER_PAGE_SIZE;
  const profiles = filtered.slice(start, start + size);
  const nextOffset = start + size < filtered.length ? start + size : null;
  return { profiles, nextOffset };
}

export function countActiveThisWeek() {
  return sectionCache("activos-semana", TTL.directory, () =>
    db.user.count({ where: { lastLoginAt: { gte: new Date(Date.now() - 7 * 86400000) } } }),
  );
}

// ── Perfil de miembro ────────────────────────────────────────────────────
export async function getProfileBySlug(slug: string, viewerUserId: string) {
  return sectionCache(`miembro-${slug}-${viewerUserId}`, TTL.section, async () => {
  const profile = await db.profile.findUniqueOrThrow({
    where: { slug },
    include: { user: true, tier: true, chapter: true, topics: { include: { topic: true } }, intentTags: { include: { tag: true } } },
  });
  const viewer = await getMyProfile(viewerUserId);
  const connection = await db.connection.findFirst({ where: { OR: [{ fromId: viewer.id, toId: profile.id }, { fromId: profile.id, toId: viewer.id }] } });
  const [achievementCount, eventsCount] = await Promise.all([
    db.userAchievement.count({ where: { userId: profile.userId } }),
    db.eventRsvp.count({ where: { userId: profile.userId, status: "GOING" } }),
  ]);
  return { profile, connection, achievementCount, eventsCount };
  });
}

// ── Mensajes ─────────────────────────────────────────────────────────────
export function countMentors(userId: string) {
  return sectionCache(`mentores-${userId}`, TTL.section, () =>
    db.profile.count({ where: { isMentor: true, userId: { not: userId } } }),
  );
}

export async function getConversations(userId: string) {
  return sectionCache(`mensajes-${userId}`, TTL.live, async () => {
  const memberships = await db.conversationMember.findMany({
    where: { userId },
    orderBy: { pinned: "desc" },
    include: {
      conversation: {
        include: {
          members: { where: { userId: { not: userId } }, include: { user: { include: { profile: { include: { tier: true } } } } } },
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
          _count: { select: { messages: true } },
        },
      },
    },
  });
  const withUnread = await Promise.all(
    memberships.map(async (m) => {
      const mine = m.lastReadAt ?? new Date(0);
      const unread = await db.message.count({ where: { conversationId: m.conversationId, createdAt: { gt: mine }, senderId: { not: userId } } });
      return { ...m, unread };
    })
  );
  return withUnread;
  });
}

export async function getConversation(id: string, userId: string) {
  return sectionCache(`mensajes-${id}-${userId}`, TTL.live, async () => {
  const conversation = await db.conversation.findUniqueOrThrow({
    where: { id },
    include: {
      members: { include: { user: { include: { profile: { include: { tier: true } } } } } },
      messages: { orderBy: { createdAt: "asc" }, include: { reactions: true, sender: true } },
    },
  });
  const other = conversation.members.find((m) => m.userId !== userId)?.user;
  return { conversation, other };
  });
}

// ── Eventos ──────────────────────────────────────────────────────────────
export async function getEvents(userId: string) {
  return sectionCache(`eventos-${userId}`, TTL.section, async () => {
  const [upcoming, categories, myRsvps] = await Promise.all([
    db.event.findMany({ where: { startsAt: { gte: liveSince() } }, orderBy: { startsAt: "asc" }, include: { category: true, chapter: true, rsvps: { include: { user: { include: { profile: true } } } } } }),
    db.eventCategory.findMany(),
    db.eventRsvp.findMany({ where: { userId }, select: { eventId: true, status: true } }),
  ]);
  const rsvpMap = new Map(myRsvps.map((r) => [r.eventId, r.status]));
  const me = await getMyProfile(userId).catch(() => null);
  return { upcoming, categories, rsvpMap, myChapterId: me?.chapterId ?? null };
  });
}

export async function getEvent(id: string, userId: string) {
  return sectionCache(`evento-${userId}-${id}`, TTL.section, () =>
    db.event.findUnique({
      where: { id },
      include: { category: true, rsvps: { where: { userId }, select: { status: true } }, _count: { select: { rsvps: { where: { status: "GOING" } } } } },
    }),
  );
}

// ── Preguntar / comunidad topics ─────────────────────────────────────────
export async function getQuestionCatalog() {
  return sectionCache("preguntar-catalogo", TTL.section, async () => {
  const [topics, scopes] = await Promise.all([db.topic.findMany({ take: 3 }), db.scope.findMany()]);
  const [certified, avgMinutes] = await Promise.all([
    db.profile.count({ where: { tier: { rank: { gte: 1 } } } }),
    Promise.resolve(45),
  ]);
  return { topics, scopes, certifiedCount: certified, avgMinutes };
  });
}

export async function getQuestion(id: string) {
  return sectionCache(`preguntar-${id}`, TTL.section, () => db.post.findFirst({
    where: { id, kind: "QUESTION", parentId: null },
    include: {
      author: true,
      topics: { include: { topic: true } },
      replies: { where: { moderation: "PUBLISHED" }, orderBy: { createdAt: "asc" }, include: { author: true } },
    },
  }));
}

// ── Academy ──────────────────────────────────────────────────────────────
export async function getAcademyHome(userId: string) {
  return sectionCache(`academy-${userId}`, TTL.section, async () => {
  const [enrollment, catalog] = await Promise.all([
    db.academyEnrollment.findFirst({
      where: { userId, status: "ACTIVE" },
      include: { program: { include: { modules: { orderBy: { position: "asc" } } } }, cohort: true, moduleProgress: true },
    }),
    db.program.findMany({ where: { status: "OPEN" }, include: { _count: { select: { modules: true } } } }),
  ]);
  const nextLesson = await db.post.findFirst({ where: { kind: "LESSON_DISCUSSION" }, orderBy: { createdAt: "desc" } }); // placeholder para "próxima actividad" en vivo
  let progressPct = 0, nextModule = null as null | { title: string; position: number };
  let doneModules = 0, totalModules = 0;
  if (enrollment) {
    const total = enrollment.program.modules.length;
    const done = enrollment.moduleProgress.filter((m) => m.status === "DONE").length;
    progressPct = total ? Math.round((done / total) * 100) : 0;
    doneModules = done;
    totalModules = total;
    nextModule = enrollment.program.modules.find((m) => enrollment.moduleProgress.find((p) => p.moduleId === m.id)?.status !== "DONE") ?? null;
  }
  const openPrograms = catalog.filter((p) => p.id !== enrollment?.programId);
  return { enrollment, progressPct, nextModule, doneModules, totalModules, openPrograms };
  });
}

export async function getProgramRoute(userId: string) {
  return sectionCache(`academy-ruta-${userId}`, TTL.section, () => db.academyEnrollment.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      program: { include: { modules: { orderBy: { position: "asc" }, include: { lessons: true } } } },
      cohort: true,
      tutor: { include: { profile: { include: { tier: true } } } },
      moduleProgress: true,
      submissions: { include: { module: true } },
    },
  }));
}

export async function getLesson(id: string, userId: string) {
  return sectionCache(`academy-leccion-${id}-${userId}`, TTL.section, async () => {
  const lesson = await db.lesson.findUniqueOrThrow({
    where: { id },
    include: {
      module: { include: { program: true } },
      downloads: true,
      progress: { where: { userId } },
      discussions: { where: { parentId: null }, include: { author: true, _count: { select: { replies: true } } } },
    },
  });
  const instructor = await db.profile.findFirst({ where: { chapterRole: { not: null } }, include: { user: true, tier: true } });
  return { lesson, instructor, myProgress: lesson.progress[0] ?? null };
  });
}

// ── Logros ───────────────────────────────────────────────────────────────
export async function getAchievementsHome(userId: string) {
  return sectionCache(`logros-${userId}`, TTL.section, async () => {
  const counts = await refreshBadges(userId);
  const rows = await db.achievementFamily.findMany({ include: { achievements: { orderBy: { tier: "asc" }, include: { unlocks: { where: { userId } } } } } });
  const families = rows.map((f) => ({ ...f, achievements: f.achievements.map((a) => withBadge(f.slug, a, counts)) }));
  const totalUnlocked = await db.userAchievement.count({ where: { userId } });
  const inProgress = families.filter((f) => {
    const unlocked = f.achievements.filter((a) => a.unlocks.length).length;
    return unlocked > 0 && unlocked < f.achievements.length;
  }).length;
  return { families, totalUnlocked, inProgress };
  });
}

export async function getAchievementFamily(slug: string, userId: string) {
  return sectionCache(`logros-${slug}-${userId}`, TTL.section, async () => {
  const counts = await refreshBadges(userId);
  const row = await db.achievementFamily.findUniqueOrThrow({
    where: { slug },
    include: { achievements: { orderBy: { tier: "asc" }, include: { unlocks: { where: { userId } } } } },
  });
  const family = { ...row, achievements: row.achievements.map((a) => withBadge(slug, a, counts)) };
  const activityTypes = await db.activityType.findMany();
  const travelLogs = await db.travelLog.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { activityType: true } });
  const accepted = activitiesFor(slug, activityTypes);
  const ids = new Set(accepted.map((t) => t.id));
  return { family, activityTypes: accepted, travelLogs: slug === "explorador" ? travelLogs : travelLogs.filter((t) => t.activityTypeId && ids.has(t.activityTypeId)) };
  });
}

export async function getLatestUnlock(userId: string) {
  return sectionCache(`logros-ultimo-${userId}`, TTL.section, () =>
    db.userAchievement.findFirst({ where: { userId }, orderBy: { unlockedAt: "desc" }, include: { achievement: { include: { family: true } } } }),
  );
}

// ── Credencial ───────────────────────────────────────────────────────────
export async function getCredential(userId: string) {
  return sectionCache(`credencial-${userId}`, TTL.section, () =>
    db.credential.findFirst({ where: { userId }, orderBy: { issuedAt: "desc" }, include: { competencies: { include: { competency: true } }, user: { include: { profile: true } } } }),
  );
}

export async function getCredentialByVerifyCode(code: string) {
  return sectionCache(`credencial-verificar-${code}`, TTL.section, () =>
    db.credential.findUnique({ where: { verifyCode: code }, include: { competencies: { include: { competency: true } }, user: { include: { profile: true } } } }),
  );
}

// ── Notificaciones ───────────────────────────────────────────────────────
export async function getNotifications(userId: string) {
  return sectionCache(`notificaciones-${userId}`, TTL.live, () =>
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
  );
}

export function getUnreadNotificationCount(userId: string) {
  return sectionCache(`notificaciones-count-${userId}`, TTL.live, () =>
    db.notification.count({ where: { userId, readAt: null } }),
  );
}

export async function getUnreadMessageCount(userId: string) {
  return sectionCache(`mensajes-no-leidos-${userId}`, TTL.live, async () => {
  const memberships = await db.conversationMember.findMany({ where: { userId }, select: { conversationId: true, lastReadAt: true } });
  const counts = await Promise.all(
    memberships.map((m) =>
      db.message.count({
        where: { conversationId: m.conversationId, senderId: { not: userId }, createdAt: { gt: m.lastReadAt ?? new Date(0) } },
      })
    )
  );
  return counts.reduce((a, n) => a + n, 0);
  });
}

// ── Búsqueda global ──────────────────────────────────────────────────────
export async function globalSearch(q: string, userId: string) {
  if (!q.trim()) return { people: [], events: [], posts: [] };
  return sectionCache(`buscar-${userId}-${q}`, TTL.section, async () => {
  const [people, events, posts] = await Promise.all([
    db.profile.findMany({ where: { userId: { not: userId }, user: publicDirectoryUser, OR: [{ user: { name: { contains: q } } }, { city: { contains: q } }] }, include: { user: true, tier: true }, take: 5 }),
    db.event.findMany({ where: { title: { contains: q } }, take: 5 }),
    db.post.findMany({ where: { body: { contains: q }, moderation: "PUBLISHED" }, include: { author: true }, take: 5 }),
  ]);
  return { people, events, posts };
  });
}

export async function adminDashboard() {
  return sectionCache("admin-inicio", TTL.admin, async () => {
  const [users, pendingTravel, pendingProposals, pendingReviews, events, audit] = await Promise.all([
    db.user.count(),
    db.travelLog.count({ where: { status: "PENDING" } }),
    db.eventProposal.count({ where: { status: "PENDING" } }),
    db.post.count({ where: { moderation: "REVIEW" } }),
    db.event.count({ where: { startsAt: { gte: new Date() } } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: true } }),
  ]);
  return { users, pendingTravel, pendingProposals, pendingReviews, events, audit };
  });
}

export async function adminReviews() {
  return sectionCache("admin-revision", TTL.admin, () => db.post.findMany({
    where: { moderation: "REVIEW", parentId: null },
    orderBy: { createdAt: "asc" },
    include: { author: true, community: true },
  }));
}

export async function adminUsers(q?: string) {
  return sectionCache(`admin-usuarios-${q ?? ""}`, TTL.admin, () => db.user.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : undefined,
    include: { role: true, profile: true },
    orderBy: { createdAt: "desc" },
  }));
}

export async function adminUserDetail(id: string) {
  return sectionCache(`admin-usuario-${id}`, TTL.admin, () => db.user.findUniqueOrThrow({
    where: { id },
    include: { role: true, profile: { include: { tier: true } }, credentials: true },
  }));
}

export async function adminRoles() {
  return sectionCache("admin-roles", TTL.admin, () => db.role.findMany({ include: { _count: { select: { users: true } } } }));
}

export async function adminProposals() {
  return sectionCache("admin-propuestas", TTL.admin, () => db.eventProposal.findMany({
    orderBy: { createdAt: "desc" },
    include: { user: true, category: true },
  }));
}

export async function adminTravelLogs() {
  return sectionCache("admin-viajes", TTL.admin, () => db.travelLog.findMany({
    orderBy: { createdAt: "desc" },
    include: { user: true, activityType: true, reviewedBy: true },
  }));
}

export async function adminEventsCatalog() {
  return sectionCache("admin-eventos", TTL.admin, async () => {
  const [events, categories, chapters] = await Promise.all([
    db.event.findMany({ orderBy: { startsAt: "desc" }, include: { category: true, chapter: true, _count: { select: { rsvps: true } } } }),
    db.eventCategory.findMany(),
    db.chapter.findMany(),
  ]);
  return { events, categories, chapters };
  });
}

export async function adminAudit(take = 80) {
  return sectionCache(`admin-auditoria-${take}`, TTL.admin, () =>
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take, include: { actor: true } }),
  );
}

export async function adminPendingGroups() {
  return sectionCache("admin-grupos", TTL.admin, () => db.community.findMany({
    where: { kind: "PENDING" },
    include: { _count: { select: { members: true } }, members: { take: 1, include: { user: true } } },
    orderBy: { name: "asc" },
  }));
}

export async function myPublishCommunities(userId: string) {
  return sectionCache(`publicar-${userId}`, TTL.section, () => db.communityMember.findMany({
    where: { userId, community: { kind: { not: "PENDING" } } },
    include: { community: true },
    orderBy: { pinned: "desc" },
  }));
}
