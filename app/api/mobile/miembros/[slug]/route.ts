import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";
import { readSocials, SOCIAL_LABEL } from "@/lib/socials";

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { slug } = await ctx.params;
  const profile = await db.profile.findUnique({
    where: { slug },
    select: {
      id: true,
      userId: true,
      tier: { select: { name: true } },
      intentTags: { select: { tag: { select: { name: true, kind: true } } } },
      slug: true,
      title: true,
      bio: true,
      quote: true,
      avatarUrl: true,
      city: true,
      country: true,
      socials: true,
      user: { select: { name: true } },
      topics: { select: { topic: { select: { name: true } } } },
    },
  });
  if (!profile) return NextResponse.json({ error: "No encontramos a este miembro." }, { status: 404 });
  const origin = publicOrigin(req);
  const viewer = await db.profile.findUnique({ where: { userId: uid }, select: { id: true } });
  const [connection, achievementCount, eventsCount] = await Promise.all([
    viewer ? db.connection.findFirst({ where: { OR: [{ fromId: viewer.id, toId: profile.id }, { fromId: profile.id, toId: viewer.id }] } }) : null,
    db.userAchievement.count({ where: { userId: profile.userId } }),
    db.eventRsvp.count({ where: { userId: profile.userId, status: "GOING" } }),
  ]);
  return NextResponse.json({
    userId: profile.userId,
    isMe: profile.userId === uid,
    tier: profile.tier?.name ?? null,
    connection: connection ? { id: connection.id, status: connection.status, incoming: connection.toId === viewer?.id } : null,
    achievementCount,
    eventsCount,
    connectIf: profile.intentTags.filter((t) => t.tag.kind === "CONNECT_IF").map((t) => t.tag.name),
    openTo: profile.intentTags.filter((t) => t.tag.kind === "OPEN_TO").map((t) => t.tag.name),
    slug: profile.slug,
    name: profile.user.name,
    title: profile.title,
    bio: profile.bio,
    quote: profile.quote,
    city: profile.city,
    country: profile.country,
    avatarUrl: profile.avatarUrl ? new URL(profile.avatarUrl, origin).toString() : null,
    topics: profile.topics.map((topic) => topic.topic.name),
    socials: readSocials(profile.socials).map((link) => ({ ...link, label: SOCIAL_LABEL[link.network] })),
  });
}
