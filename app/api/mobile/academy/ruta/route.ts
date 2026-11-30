import { NextRequest, NextResponse } from "next/server";
import { getProgramRoute } from "@/lib/data";
import { absoluteUrl, mobileCan, publicOrigin, readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  if (!(await mobileCan(uid, "academy.access"))) return NextResponse.json({ error: "Sin acceso a Academy." }, { status: 403 });
  const enrollment = await getProgramRoute(uid);
  if (!enrollment) return NextResponse.json({ route: null });
  const progress = new Map(enrollment.moduleProgress.map((p) => [p.moduleId, p.status]));
  return NextResponse.json({
    route: {
      title: enrollment.program.title,
      description: enrollment.program.description,
      cohort: enrollment.cohort?.name ?? null,
      pendingEvidence: enrollment.submissions.some((s) => s.status === "PENDING"),
      tutor: enrollment.tutor ? { userId: enrollment.tutorId, name: enrollment.tutor.name, avatarUrl: absoluteUrl(publicOrigin(req), enrollment.tutor.profile?.avatarUrl) } : null,
      modules: enrollment.program.modules.map((m) => ({
        title: m.title,
        summary: m.summary,
        status: progress.get(m.id) ?? "LOCKED",
        lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, minutes: l.minutes })),
      })),
    },
  });
}
