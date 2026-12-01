import { NextRequest, NextResponse } from "next/server";
import { badgeGoal, badgeHint, badgeNext, BADGE_RULES } from "@/lib/badge-rules";
import { db } from "@/lib/db";
import { getAchievementFamily } from "@/lib/data";
import { readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { slug } = await ctx.params;
  if (!(await db.achievementFamily.findUnique({ where: { slug }, select: { id: true } }))) {
    return NextResponse.json({ error: "No encontramos esos logros." }, { status: 404 });
  }
  const { family, count, activityTypes, travelLogs } = await getAchievementFamily(slug, uid);
  const next = family.achievements.find((a) => !a.unlocks.length);
  return NextResponse.json({
    name: family.name,
    description: family.description,
    // Los APK anteriores restan esto de la meta para decir cuánto falta.
    verified: count,
    how: BADGE_RULES[slug]?.how ?? null,
    nextText: next ? badgeNext(slug, count, badgeGoal(slug, next.tier, next.goal)) : null,
    achievements: family.achievements.map((a) => ({
      name: a.name,
      description: a.description,
      tier: a.tier,
      goal: badgeGoal(slug, a.tier, a.goal),
      hint: a.unlocks.length ? null : badgeHint(slug, count, badgeGoal(slug, a.tier, a.goal)),
      unlockedAt: a.unlocks[0]?.unlockedAt.toISOString() ?? null,
    })),
    activityTypes: activityTypes.map((t) => ({ id: t.id, name: t.name })),
    travelLogs: travelLogs.map((t) => ({ city: t.city, country: t.country, activity: t.activityType?.name ?? null, status: t.status })),
  });
}
