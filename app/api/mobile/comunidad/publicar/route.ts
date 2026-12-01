import { NextRequest, NextResponse } from "next/server";
import { awardBadges } from "@/lib/badges";
import { z } from "zod";
import { notify } from "@/lib/notify";
import { moderateText } from "@/lib/openai";
import { db } from "@/lib/db";
import { clearLocalCache } from "@/lib/local-cache";
import { loadPermissions } from "@/lib/access";
import { readMobileUser } from "@/lib/mobile-auth";

export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const perms = await loadPermissions(uid);
  if (!perms.includes("community.post")) return NextResponse.json({ error: "Sin permiso para publicar." }, { status: 403 });
  const raw = await req.json().catch(() => null);
  const parsed = z
    .object({
      communityId: z.string().min(1),
      body: z.string().trim().min(1),
      title: z.string().trim().optional(),
    })
    .safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Escribe el mensaje y elige comunidad." }, { status: 400 });
  const member = await db.communityMember.findUnique({ where: { communityId_userId: { communityId: parsed.data.communityId, userId: uid } } });
  if (!member) return NextResponse.json({ error: "Únete a la comunidad para publicar." }, { status: 403 });
  const mod = await moderateText([parsed.data.title, parsed.data.body].filter(Boolean).join("\n"));
  if (mod.decision === "clarify") return NextResponse.json({ error: mod.notice ?? "Reformula el texto." }, { status: 400 });
  const review = mod.decision === "review";
  const post = await db.post.create({
    data: {
      authorId: uid,
      communityId: parsed.data.communityId,
      kind: "PUBLICATION",
      body: parsed.data.body,
      title: parsed.data.title || null,
      moderation: review ? "REVIEW" : "PUBLISHED",
    },
  });
  if (review) {
    const reviewers = await db.user.findMany({ where: { role: { key: { in: ["admin", "country_rep"] } }, id: { not: uid } }, select: { id: true } });
    for (const r of reviewers) await notify(r.id, "COMMUNITY", "Texto en revisión", parsed.data.body.slice(0, 160), "/admin/revision");
  }
  if (!review) await awardBadges(uid);
  clearLocalCache();
  return NextResponse.json({ ok: true, id: post.id, moderation: post.moderation });
}
