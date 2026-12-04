"use server";
// Solo administradores: se manda a sí mismos una bienvenida o un regalo de prueba, con el push real.
import { badgeFor, badgeLink } from "./badge-rules";
import { db } from "./db";
import { GIFTS, isGift } from "./gifts";
import { touchUsers } from "./local-cache";
import { sendPushReport } from "./push";
import { requireUser } from "./session";

export async function sendTestNotice(kind: string): Promise<{ notice: string }> {
  const user = await requireUser();
  if (!(user.role === "admin" || user.perms.includes("users.write"))) return { notice: "Solo para administradores." };
  const profile = await db.profile.findUnique({ where: { userId: user.id }, select: { slug: true } });
  if (!profile) return { notice: "No encontramos tu perfil." };
  if (kind === "logro") {
    const badge = badgeFor("speaker", 1)!;
    const title = `¡Felicidades! Desbloqueaste «${badge.name}» 🏅`;
    const body = `Prueba: ${badge.done}`;
    const link = badgeLink("speaker", 1);
    await db.notification.create({ data: { userId: user.id, type: "ACHIEVEMENT", title, body, link } });
    touchUsers([user.id]);
    return report(await sendPushReport(user.id, { title, body, link, data: { type: "achievement" } }));
  }
  const welcome = kind === "aplauso";
  if (!welcome && !isGift(kind)) return { notice: "Elige qué probar." };
  const title = welcome ? `${user.name} te da la bienvenida 👏` : `${user.name} te mandó ${GIFTS[kind as keyof typeof GIFTS].phrase} ${GIFTS[kind as keyof typeof GIFTS].emoji}`;
  const body = welcome ? "Prueba de bienvenida: así te llega." : "Prueba de felicitación: así te llega.";
  const link = welcome ? `/miembros/${profile.slug}?aplauso=1` : `/miembros/${profile.slug}?regalo=${kind}`;
  await db.notification.create({ data: { userId: user.id, type: welcome ? "APPLAUSE" : "BIRTHDAY", title, body, link } });
  touchUsers([user.id]);
  return report(await sendPushReport(user.id, { title, body, link, data: { type: welcome ? "applause" : "birthday" } }));
}

function report(r: { configured: boolean; devices: number; sent: number }) {
  if (!r.configured) return { notice: "Aviso creado, pero el servidor no tiene la clave de Firebase: no salió push." };
  if (!r.devices) return { notice: "Aviso creado, pero no hay teléfono registrado para push." };
  return { notice: r.sent ? `Push enviado a ${r.sent} teléfono(s).` : "Firebase rechazó el envío." };
}
