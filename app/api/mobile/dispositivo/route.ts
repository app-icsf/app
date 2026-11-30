import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { readMobileUser } from "@/lib/mobile-auth";

const schema = z.object({ token: z.string().min(20).max(4096), remove: z.boolean().optional() });

// El teléfono registra su identificador de avisos al entrar y lo retira al cerrar sesión.
export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Falta el identificador." }, { status: 400 });
  const { token, remove } = parsed.data;
  if (remove) {
    await db.deviceToken.deleteMany({ where: { token, userId: uid } });
  } else {
    // Un teléfono pertenece a la última cuenta que entró en él.
    await db.deviceToken.upsert({ where: { token }, update: { userId: uid }, create: { token, userId: uid, platform: "android" } });
  }
  return NextResponse.json({ ok: true });
}
