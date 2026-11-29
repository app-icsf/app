import { NextRequest, NextResponse } from "next/server";
import { getAchievementsHome } from "@/lib/data";
import { readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const home = await getAchievementsHome(uid);
  return NextResponse.json({
    totalUnlocked: home.totalUnlocked,
    inProgress: home.inProgress,
    families: home.families.map((family) => ({
      slug: family.slug,
      name: family.name,
      description: family.description,
      achievements: family.achievements.map((item) => ({
        name: item.name,
        tier: item.tier,
        unlocked: item.unlocks.length > 0,
      })),
    })),
  });
}
