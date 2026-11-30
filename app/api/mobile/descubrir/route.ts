import { NextRequest, NextResponse } from "next/server";
import { countActiveThisWeek, getDiscoverPage } from "@/lib/data";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";
import { withConnections } from "@/lib/connections";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const offset = Number(req.nextUrl.searchParams.get("offset") ?? "0");
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "20");
  const page = await getDiscoverPage(uid, q, Number.isFinite(offset) ? offset : 0, Number.isFinite(limit) ? limit : 20);
  const origin = publicOrigin(req);
  return NextResponse.json({
    nextOffset: page.nextOffset,
    activeThisWeek: await countActiveThisWeek(),
    profiles: (await withConnections(uid, page.profiles)).map((profile) => ({
      connection: profile.connection,
      slug: profile.slug,
      tier: profile.tier?.name ?? null,
      tierColor: profile.tier?.colorKey ?? null,
      name: profile.user.name,
      title: profile.title,
      city: profile.city,
      country: profile.country,
      avatarUrl: profile.avatarUrl ? new URL(profile.avatarUrl, origin).toString() : null,
      topics: profile.topics.map((topic) => topic.topic.name),
    })),
  });
}
