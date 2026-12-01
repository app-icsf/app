import { NextRequest, NextResponse } from "next/server";
import { getAchievementsHome } from "@/lib/data";
import { publicOrigin, readMobileUser } from "@/lib/mobile-auth";
import { mobileBadge } from "@/lib/badge-view";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const home = await getAchievementsHome(uid);
  const origin = publicOrigin(req);
  return NextResponse.json({
    totalUnlocked: home.totalUnlocked,
    inProgress: home.inProgress,
    families: home.families.map((family) => ({
      slug: family.slug,
      name: family.name,
      description: family.description,
      achievements: family.achievements.map((item) => mobileBadge(origin, item)),
    })),
  });
}
