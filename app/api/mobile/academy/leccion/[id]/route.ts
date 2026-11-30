import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLesson } from "@/lib/data";
import { absoluteUrl, mobileCan, readMobileUser, publicOrigin } from "@/lib/mobile-auth";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  if (!(await mobileCan(uid, "academy.access"))) return NextResponse.json({ error: "Sin acceso a Academy." }, { status: 403 });
  const { id } = await ctx.params;
  if (!(await db.lesson.findUnique({ where: { id }, select: { id: true } }))) {
    return NextResponse.json({ error: "No encontramos la lección." }, { status: 404 });
  }
  const { lesson, instructor, myProgress } = await getLesson(id, uid);
  const origin = publicOrigin(req);
  return NextResponse.json({
    title: lesson.title,
    minutes: lesson.minutes,
    module: lesson.module.title,
    summary: lesson.summary,
    videoUrl: absoluteUrl(origin, lesson.videoUrl),
    instructor: instructor ? { name: instructor.user.name, title: instructor.title, avatarUrl: absoluteUrl(origin, instructor.avatarUrl) } : null,
    downloads: lesson.downloads.map((d) => ({ title: d.title, kind: d.kind, url: absoluteUrl(origin, d.url) })),
    completed: !!myProgress?.completedAt,
    discussions: lesson.discussions.map((d) => ({ authorName: d.author.name, body: d.body, replies: d._count.replies })),
  });
}
