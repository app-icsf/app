// Aplausos de bienvenida. Cada uno es un aviso de tipo APPLAUSE: el enlace apunta a quien lo envía
// y queda «sin leer» hasta que la persona lo ha visto en pantalla.
import { db } from "./db";
import { touchUsers } from "./local-cache";
import { moderateText } from "./openai";
import { sendPush } from "./push";

const TYPE = "APPLAUSE";
const WELCOME = "¡Te damos la bienvenida a ICSF!";
export const APPLAUSE_MAX = 140;
const linkFrom = (slug: string) => `/miembros/${slug}?aplauso=1`;

export type ReceivedApplause = { id: string; name: string; slug: string; avatarUrl: string | null; message: string };

export async function sendApplause(fromUserId: string, toSlug: string, message?: string): Promise<{ notice: string } | { error: string }> {
  const [target, sender] = await Promise.all([
    db.profile.findUnique({ where: { slug: toSlug }, select: { userId: true, user: { select: { status: true } } } }),
    db.profile.findUnique({ where: { userId: fromUserId }, select: { slug: true, user: { select: { name: true } } } }),
  ]);
  if (!target || target.user.status !== "ACTIVE" || !sender) return { error: "No encontramos a este miembro." };
  if (target.userId === fromUserId) return { error: "Los aplausos son para otra persona." };
  const link = linkFrom(sender.slug);
  // Uno por persona: así nadie llena de avisos a quien acaba de llegar.
  if (await db.notification.findFirst({ where: { userId: target.userId, type: TYPE, link }, select: { id: true } })) {
    return { notice: "Ya le habías enviado tus aplausos." };
  }
  const text = message?.trim().slice(0, APPLAUSE_MAX);
  if (text) {
    const mod = await moderateText(text);
    if (mod.decision === "clarify" || mod.decision === "review") return { error: (mod.decision === "clarify" && mod.notice) || "Escribe el mensaje de otra forma." };
  }
  const title = `${sender.user.name} te da la bienvenida 👏`;
  const body = text || WELCOME;
  await db.notification.create({ data: { userId: target.userId, type: TYPE, title, body, link } });
  touchUsers([target.userId, fromUserId]);
  sendPush([target.userId], { title, body, link, data: { type: "applause" } });
  return { notice: "Aplausos enviados." };
}

/** Los que todavía no ha visto, del más antiguo al más nuevo. */
export async function pendingApplause(userId: string): Promise<ReceivedApplause[]> {
  const rows = await db.notification.findMany({ where: { userId, type: TYPE, readAt: null }, orderBy: { createdAt: "asc" }, take: 5 });
  if (!rows.length) return [];
  const slugOf = (link: string | null) => link?.split("?")[0].split("/")[2] ?? "";
  const senders = await db.profile.findMany({
    where: { slug: { in: rows.map((row) => slugOf(row.link)) } },
    select: { slug: true, avatarUrl: true, user: { select: { name: true } } },
  });
  return rows.map((row) => {
    const slug = slugOf(row.link);
    const sender = senders.find((s) => s.slug === slug);
    return { id: row.id, slug, name: sender?.user.name ?? "Un miembro", avatarUrl: sender?.avatarUrl ?? null, message: row.body ?? WELCOME };
  });
}

export async function markApplauseSeen(userId: string, id: string) {
  const { count } = await db.notification.updateMany({ where: { id, userId, type: TYPE, readAt: null }, data: { readAt: new Date() } });
  if (count) touchUsers([userId]);
}

/** De esas cuentas, a cuáles ya les aplaudió este miembro. */
export async function applaudedBy(senderSlug: string, userIds: string[]) {
  if (!userIds.length) return new Set<string>();
  const rows = await db.notification.findMany({ where: { userId: { in: userIds }, type: TYPE, link: linkFrom(senderSlug) }, select: { userId: true } });
  return new Set(rows.map((row) => row.userId));
}
