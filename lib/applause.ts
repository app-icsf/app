// Aplausos de bienvenida y regalos de cumpleaños. Cada uno es un aviso (APPLAUSE o BIRTHDAY): el enlace
// apunta a quien lo envía y queda «sin leer» hasta que la persona lo ha visto en pantalla.
import { badgeFor, badgeImage, parseBadgeLink } from "./badge-rules";
import { awardBadges } from "./badges";
import { db } from "./db";
import { birthdayKey, GIFTS, isGift, type Gift } from "./gifts";
import { touchUsers } from "./local-cache";
import { moderateText } from "./openai";
import { sendPush } from "./push";

const TYPE = "APPLAUSE";
const WELCOME = "¡Te damos la bienvenida a ICSF!";
export const APPLAUSE_MAX = 140;
const linkFrom = (slug: string) => `/miembros/${slug}?aplauso=1`;

const BIRTHDAY = "BIRTHDAY";
const THANKS = "THANKS";
const HAPPY = "¡Feliz cumpleaños!";
const giftLinks = (slug: string) => `/miembros/${slug}?regalo=`;
/** Un regalo por cumpleaños: se miran solo los de estos días. */
const thisBirthday = () => ({ gte: new Date(Date.now() - 3 * 86400000) });

export type ReceivedApplause = {
  id: string; name: string; slug: string; avatarUrl: string | null; message: string; gift: Gift | null;
  /** Presente cuando lo que se celebra es un logro propio y no algo que envió otra persona. */
  badge: { name: string; emoji: string; image: string | null; link: string } | null;
};

async function badMessage(text: string) {
  if (!text) return null;
  const mod = await moderateText(text);
  return mod.decision === "clarify" || mod.decision === "review" ? (mod.decision === "clarify" && mod.notice) || "Escribe el mensaje de otra forma." : null;
}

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
  const text = message?.trim().slice(0, APPLAUSE_MAX) ?? "";
  const rejected = await badMessage(text);
  if (rejected) return { error: rejected };
  const title = `${sender.user.name} te da la bienvenida 👏`;
  const body = text || WELCOME;
  await db.notification.create({ data: { userId: target.userId, type: TYPE, title, body, link } });
  touchUsers([target.userId, fromUserId]);
  sendPush([target.userId], { title, body, link, data: { type: "applause" } });
  await awardBadges(fromUserId);
  return { notice: "Aplausos enviados." };
}

export async function sendGift(fromUserId: string, toSlug: string, gift: string, message?: string): Promise<{ notice: string } | { error: string }> {
  if (!isGift(gift)) return { error: "Elige qué quieres mandar." };
  const [target, sender] = await Promise.all([
    db.profile.findUnique({ where: { slug: toSlug }, select: { userId: true, birthday: true, user: { select: { status: true } } } }),
    db.profile.findUnique({ where: { userId: fromUserId }, select: { slug: true, user: { select: { name: true } } } }),
  ]);
  if (!target || target.user.status !== "ACTIVE" || !sender) return { error: "No encontramos a este miembro." };
  if (target.userId === fromUserId) return { error: "Los regalos son para otra persona." };
  if (target.birthday !== birthdayKey()) return { error: "Hoy no es su cumpleaños." };
  const prefix = giftLinks(sender.slug);
  if (await db.notification.findFirst({ where: { userId: target.userId, type: BIRTHDAY, link: { startsWith: prefix }, createdAt: thisBirthday() }, select: { id: true } })) {
    return { notice: "Ya le habías enviado tu felicitación." };
  }
  const text = message?.trim().slice(0, APPLAUSE_MAX) ?? "";
  const rejected = await badMessage(text);
  if (rejected) return { error: rejected };
  const { emoji, phrase } = GIFTS[gift];
  const title = `${sender.user.name} te mandó ${phrase} ${emoji}`;
  const body = text || HAPPY;
  const link = `${prefix}${gift}`;
  await db.notification.create({ data: { userId: target.userId, type: BIRTHDAY, title, body, link } });
  touchUsers([target.userId, fromUserId]);
  sendPush([target.userId], { title, body, link, data: { type: "birthday" } });
  await awardBadges(fromUserId);
  return { notice: `Le mandaste ${phrase} ${emoji}` };
}

/** Los que todavía no ha visto, del más antiguo al más nuevo. Los APK anteriores no piden regalos. */
export async function pendingApplause(userId: string, withGifts = false, withBadges = false): Promise<ReceivedApplause[]> {
  const applause = { type: TYPE };
  const kinds = [
    applause,
    ...(withGifts ? [{ type: BIRTHDAY, link: { contains: "?regalo=" } }] : []),
    ...(withBadges ? [{ type: "ACHIEVEMENT", link: { contains: "?logro=" } }] : []),
  ];
  const rows = await db.notification.findMany({ where: { userId, readAt: null, OR: kinds }, orderBy: { createdAt: "asc" }, take: 5 });
  if (!rows.length) return [];
  const slugOf = (link: string | null) => link?.split("?")[0].split("/")[2] ?? "";
  const senders = await db.profile.findMany({
    where: { slug: { in: rows.map((row) => slugOf(row.link)) } },
    select: { slug: true, avatarUrl: true, user: { select: { name: true } } },
  });
  return rows.map((row) => {
    if (row.type === "ACHIEVEMENT") {
      const ref = parseBadgeLink(row.link);
      const found = ref ? badgeFor(ref.slug, ref.tier) : undefined;
      const badge = ref && found ? { name: found.name, emoji: found.emoji, image: badgeImage(ref.slug, ref.tier), link: row.link! } : null;
      return { id: row.id, slug: "", name: badge?.name ?? "Nuevo logro", avatarUrl: null, message: row.body ?? "", gift: null, badge };
    }
    const slug = slugOf(row.link);
    const sender = senders.find((s) => s.slug === slug);
    const sent = row.link?.split("?regalo=")[1];
    const gift = row.type === BIRTHDAY && isGift(sent) ? sent : null;
    return { id: row.id, slug, name: sender?.user.name ?? "Un miembro", avatarUrl: sender?.avatarUrl ?? null, message: row.body ?? (gift ? HAPPY : WELCOME), gift, badge: null };
  });
}

export async function markApplauseSeen(userId: string, id: string) {
  const { count } = await db.notification.updateMany({ where: { id, userId, type: { in: [TYPE, BIRTHDAY, "ACHIEVEMENT"] }, readAt: null }, data: { readAt: new Date() } });
  if (count) touchUsers([userId]);
}

/** «¡Gracias!»: le avisa a quien envió la bienvenida o el regalo. Una sola vez por cada uno. */
export async function thankApplause(userId: string, id: string) {
  const received = await db.notification.findFirst({ where: { id, userId, type: { in: [TYPE, BIRTHDAY] } }, select: { type: true, link: true } });
  const senderSlug = received?.link?.match(/^\/miembros\/([^?/]+)\?(aplauso|regalo)=/)?.[1];
  if (!received || !senderSlug) return;
  const [sender, me] = await Promise.all([
    db.profile.findUnique({ where: { slug: senderSlug }, select: { userId: true } }),
    db.profile.findUnique({ where: { userId }, select: { slug: true, user: { select: { name: true } } } }),
  ]);
  if (!sender || !me) return;
  const link = `/miembros/${me.slug}?gracias=${id}`;
  if (await db.notification.findFirst({ where: { userId: sender.userId, type: THANKS, link }, select: { id: true } })) return;
  const title = `${me.user.name} te dio las gracias 💛`;
  const body = received.type === TYPE ? "Agradeció tu bienvenida." : "Agradeció tu felicitación de cumpleaños.";
  await db.notification.create({ data: { userId: sender.userId, type: THANKS, title, body, link } });
  touchUsers([sender.userId]);
  sendPush([sender.userId], { title, body, link, data: { type: "thanks" } });
}

/** De quienes cumplen años, a cuáles ya les mandó algo este miembro. */
export async function giftedBy(senderSlug: string, userIds: string[]) {
  if (!userIds.length) return new Set<string>();
  const rows = await db.notification.findMany({ where: { userId: { in: userIds }, type: BIRTHDAY, link: { startsWith: giftLinks(senderSlug) }, createdAt: thisBirthday() }, select: { userId: true } });
  return new Set(rows.map((row) => row.userId));
}

/** De esas cuentas, a cuáles ya les aplaudió este miembro. */
export async function applaudedBy(senderSlug: string, userIds: string[]) {
  if (!userIds.length) return new Set<string>();
  const rows = await db.notification.findMany({ where: { userId: { in: userIds }, type: TYPE, link: linkFrom(senderSlug) }, select: { userId: true } });
  return new Set(rows.map((row) => row.userId));
}
