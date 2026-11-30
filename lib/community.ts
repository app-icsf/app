import { db } from "./db";
import { sendPush } from "./push";
import { touchUsers } from "./local-cache";
import { ASSISTANT_EMAIL } from "./openai";

/** Espacios donde un miembro puede publicar una pregunta: la general y las comunidades a las que pertenece. */
export async function questionDestinations(userId: string) {
  const list = await db.community.findMany({
    where: { OR: [{ kind: "GENERAL" }, { kind: { not: "PENDING" }, members: { some: { userId } } }] },
    select: { id: true, name: true, kind: true },
    orderBy: { name: "asc" },
  });
  // La general va primero: es el destino por defecto.
  return list.sort((a, b) => Number(b.kind === "GENERAL") - Number(a.kind === "GENERAL"));
}

/** El destino elegido si el miembro puede publicar ahí; sin elección, la comunidad general. */
export async function questionCommunityId(userId: string, chosen?: string) {
  const list = await questionDestinations(userId);
  return (list.find((c) => c.id === chosen) ?? list.find((c) => c.kind === "GENERAL"))?.id;
}

/**
 * Avisa de una pregunta publicada. En la general, a todas las cuentas activas;
 * en un capítulo o grupo, a sus miembros (y a quienes tienen ese capítulo en su perfil).
 */
export async function notifyQuestion(post: { authorId: string; communityId: string | null; body: string; createdAt: Date }) {
  if (!post.communityId) return;
  const community = await db.community.findUnique({ where: { id: post.communityId } });
  if (!community) return;
  const general = community.kind === "GENERAL";
  const now = new Date();
  const recipients = await db.user.findMany({
    where: {
      id: { not: post.authorId },
      email: { not: ASSISTANT_EMAIL },
      status: "ACTIVE",
      validFrom: { lte: now },
      AND: [
        { OR: [{ validUntil: null }, { validUntil: { gte: now } }] },
        general
          ? {}
          : { OR: [{ communities: { some: { communityId: community.id } } }, { profile: { chapter: { name: community.name } } }] },
      ],
    },
    select: { id: true },
  });
  if (!recipients.length) return;
  // La general es de todos: quien aún no estaba, entra con esta pregunta como pendiente de leer.
  if (general) {
    await db.communityMember.createMany({
      data: recipients.map((r) => ({ communityId: community.id, userId: r.id, lastReadAt: new Date(post.createdAt.getTime() - 1) })),
      skipDuplicates: true,
    });
  }
  const author = await db.user.findUnique({ where: { id: post.authorId }, select: { name: true } });
  const notice = { title: `${author?.name ?? "Un miembro"} preguntó en ${community.name}`, body: post.body.slice(0, 160), link: `/comunidad/${community.slug}` };
  await db.notification.createMany({ data: recipients.map((r) => ({ userId: r.id, type: "COMMUNITY", ...notice })) });
  sendPush(recipients.map((r) => r.id), notice);
}

/** Avisa a quien escribió la publicación de que le respondieron. */
export async function notifyReply(reply: { authorId: string; parentId: string | null; body: string }) {
  if (!reply.parentId) return;
  const parent = await db.post.findUnique({ where: { id: reply.parentId }, include: { community: true } });
  if (!parent || parent.authorId === reply.authorId) return;
  const author = await db.user.findUnique({ where: { id: reply.authorId }, select: { name: true } });
  const notice = {
    title: `${author?.name ?? "Un miembro"} te respondió${parent.community ? ` en ${parent.community.name}` : ""}`,
    body: reply.body.slice(0, 160),
    link: parent.community ? `/comunidad/${parent.community.slug}` : `/preguntar/${parent.id}`,
  };
  await db.notification.create({ data: { userId: parent.authorId, type: "COMMUNITY", ...notice } });
  sendPush([parent.authorId], notice);
}

/**
 * La publicación a la que se puede responder: publicada, de primer nivel y en un espacio
 * donde el miembro participa (la general es de todos). null si no puede.
 */
export async function replyTarget(userId: string, postId: string) {
  const parent = await db.post.findFirst({
    where: { id: postId, parentId: null, moderation: "PUBLISHED", communityId: { not: null } },
    include: { community: { include: { members: { where: { userId }, select: { userId: true } } } } },
  });
  if (!parent?.community) return null;
  const allowed = parent.community.kind === "GENERAL" || parent.authorId === userId || parent.community.members.length > 0;
  return allowed ? parent : null;
}

/** Mensajes de otros miembros publicados desde la última visita. */
export function unreadInCommunity(communityId: string, userId: string, lastReadAt: Date | null) {
  return db.post.count({
    where: { communityId, moderation: "PUBLISHED", authorId: { not: userId }, createdAt: { gt: lastReadAt ?? new Date(0) } },
  });
}

/** Al abrir el muro se da por leído lo pendiente. */
export async function markCommunityRead(communityId: string, userId: string) {
  const member = await db.communityMember.findUnique({ where: { communityId_userId: { communityId, userId } } });
  if (!member || !(await unreadInCommunity(communityId, userId, member.lastReadAt))) return;
  await db.communityMember.update({ where: { communityId_userId: { communityId, userId } }, data: { lastReadAt: new Date() } });
  touchUsers([userId]);
}
