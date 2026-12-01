import { awardBadges } from "@/lib/badges";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { notify } from "@/lib/notify";
import { db } from "@/lib/db";
import { touchUsers } from "@/lib/local-cache";
import { getConversation } from "@/lib/data";
import { loadPermissions } from "@/lib/access";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";

function abs(origin: string, url: string | null | undefined) {
  if (!url) return null;
  try {
    return new URL(url, origin).toString();
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { id } = await ctx.params;
  // Con la conversación guardada, abrirla de nuevo no consulta ni escribe en la base.
  const found = await getConversation(id, uid).catch(() => null);
  const member = found?.conversation.members.find((m) => m.userId === uid);
  if (!found || !member) return NextResponse.json({ error: "No tienes acceso a esta conversación." }, { status: 403 });
  const { conversation, other } = found;
  const origin = publicOrigin(req);
  const last = conversation.messages.at(-1);
  if (last && (!member.lastReadAt || member.lastReadAt < last.createdAt)) {
    await db.conversationMember.updateMany({ where: { conversationId: id, userId: uid }, data: { lastReadAt: new Date() } });
    touchUsers(conversation.members.map((m) => m.userId));
  }
  return NextResponse.json({
    id: conversation.id,
    title: conversation.title ?? other?.name ?? "Conversación",
    other: other
      ? {
          name: other.name,
          slug: other.profile?.slug ?? null,
          title: other.profile?.title ?? null,
          city: other.profile?.city ?? null,
          avatarUrl: other.profile?.avatarUrl ? new URL(other.profile.avatarUrl, origin).toString() : null,
        }
      : null,
    messages: conversation.messages.map((msg) => ({
      id: msg.id,
      body: msg.body,
      kind: msg.kind,
      attachmentName: msg.attachmentName,
      attachmentSize: msg.attachmentSize,
      durationSec: msg.durationSec,
      read: !!msg.readAt,
      reactions: [...new Set(msg.reactions.map((r) => r.emoji))],
      attachmentUrl: abs(origin, msg.attachmentUrl),
      createdAt: msg.createdAt.toISOString(),
      mine: msg.senderId === uid,
      senderName: msg.sender.name,
    })),
  });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const perms = await loadPermissions(uid);
  if (!perms.includes("messages.send")) return NextResponse.json({ error: "Sin permiso para enviar mensajes." }, { status: 403 });
  const { id } = await ctx.params;
  const member = await db.conversationMember.findUnique({ where: { conversationId_userId: { conversationId: id, userId: uid } } });
  if (!member) return NextResponse.json({ error: "No tienes acceso a esta conversación." }, { status: 403 });
  const raw = await req.json().catch(() => null);
  const parsed = z.object({ body: z.string().trim().min(1) }).safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Escribe un mensaje." }, { status: 400 });
  const message = await db.message.create({
    data: { conversationId: id, senderId: uid, body: parsed.data.body, kind: "TEXT" },
  });
  await db.conversationMember.updateMany({ where: { conversationId: id, userId: uid }, data: { lastReadAt: new Date() } });
  const [sender, others] = await Promise.all([
    db.user.findUnique({ where: { id: uid }, select: { name: true } }),
    db.conversationMember.findMany({ where: { conversationId: id, userId: { not: uid } }, select: { userId: true } }),
  ]);
  for (const o of others) await notify(o.userId, "MESSAGE", `${sender?.name} te escribió`, parsed.data.body.slice(0, 120), `/mensajes/${id}`);
  touchUsers([uid, ...others.map((o) => o.userId)]);
  void awardBadges(uid);
  return NextResponse.json({
    id: message.id,
    body: message.body,
    kind: message.kind,
    createdAt: message.createdAt.toISOString(),
    mine: true,
  });
}
