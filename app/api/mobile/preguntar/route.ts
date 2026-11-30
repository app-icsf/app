import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getQuestionCatalog } from "@/lib/data";
import { readMobileUser } from "@/lib/mobile-auth";
import { questionDestinations } from "@/lib/community";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const [{ topics, scopes, certifiedCount, avgMinutes }, mine, destinos] = await Promise.all([
    getQuestionCatalog(),
    db.post.findMany({ where: { authorId: uid, kind: "QUESTION", parentId: null }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, body: true } }),
    questionDestinations(uid),
  ]);
  return NextResponse.json({
    topics: topics.map((t) => ({ id: t.id, name: t.name })),
    scopes: scopes.map((s) => ({ id: s.id, name: s.name })),
    certifiedCount,
    avgMinutes,
    mine,
    destinos: destinos.map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
  });
}
