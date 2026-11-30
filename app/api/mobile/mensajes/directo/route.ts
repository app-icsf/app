import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { touchUsers } from "@/lib/local-cache";
import { loadPermissions } from "@/lib/access";
import { readMobileUser } from "@/lib/mobile-auth";

// El botón Mensaje de un perfil resuelve (o crea) la conversación directa. No apunta a un chat fijo.
export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const perms = await loadPermissions(uid);
  if (!perms.includes("messages.send")) return NextResponse.json({ error: "Sin permiso para enviar mensajes." }, { status: 403 });
  const raw = await req.json().catch(() => null);
  const parsed = z.object({ userId: z.string().min(1) }).safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Falta el miembro." }, { status: 400 });
  if (parsed.data.userId === uid) return NextResponse.json({ error: "No puedes escribirte a ti mismo." }, { status: 400 });

  const other = await db.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, status: true } });
  if (!other || other.status !== "ACTIVE") return NextResponse.json({ error: "No encontramos a este miembro." }, { status: 404 });

  const existing = await db.conversation.findFirst({
    where: { kind: "DIRECT", members: { some: { userId: uid } }, AND: { members: { some: { userId: other.id } } } },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ id: existing.id });

  const conv = await db.conversation.create({
    data: { kind: "DIRECT", members: { create: [{ userId: uid }, { userId: other.id }] } },
  });
  touchUsers([uid, other.id]);
  return NextResponse.json({ id: conv.id });
}
