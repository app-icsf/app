import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { touchUsers } from "@/lib/local-cache";
import { readMobileUser } from "@/lib/mobile-auth";

export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { count } = await db.notification.updateMany({ where: { userId: uid, readAt: null }, data: { readAt: new Date() } });
  if (count) touchUsers([uid]);
  return NextResponse.json({ ok: true, unread: 0 });
}
