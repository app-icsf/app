import { awardBadges } from "@/lib/badges";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAcademyHome, getAchievementsHome, getCredential, getEditCatalogs, getIncomingConnections, getMyProfile } from "@/lib/data";
import { changedStable, clearLocalCache } from "@/lib/local-cache";
import { resolvePlace } from "@/lib/places";
import { absoluteUrl, readMobileUser, publicOrigin } from "@/lib/mobile-auth";
import { federationVerifyUrl } from "@/lib/verify-links";

const profileBody = z.object({
  name: z.string().trim().min(1).max(120),
  title: z.string().trim().max(160).nullish(),
  quote: z.string().trim().max(280).nullish(),
  bio: z.string().trim().max(4000).nullish(),
  city: z.string().trim().min(1).max(80),
  region: z.string().trim().max(80).nullish(),
  country: z.string().trim().min(1).max(80),
  birthday: z.string().trim().max(5).nullish(),
  topicIds: z.array(z.string().min(1)).max(30).optional(),
});

function blank(value?: string | null) {
  const text = value?.trim();
  return text ? text : null;
}

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const origin = publicOrigin(req);
  const [profile, incoming, academy, credential, achievements, topics] = await Promise.all([
    getMyProfile(uid),
    getIncomingConnections(uid),
    getAcademyHome(uid),
    getCredential(uid),
    getAchievementsHome(uid),
    getEditCatalogs(),
  ]);
  return NextResponse.json({
    profile: {
      name: profile.user.name,
      title: profile.title,
      bio: profile.bio,
      quote: profile.quote,
      city: profile.city,
      region: profile.region,
      country: profile.country,
      birthday: profile.birthday,
      slug: profile.slug,
      tier: profile.tier?.name ?? null,
      avatarUrl: profile.avatarUrl ? new URL(profile.avatarUrl, origin).toString() : null,
      topicIds: profile.topics.map((item) => item.topicId),
    },
    topics: topics.map((topic) => ({ id: topic.id, name: topic.name })),
    incoming: incoming.map((item) => ({
      id: item.id,
      name: item.from.user.name,
      title: item.from.title,
      avatarUrl: absoluteUrl(origin, item.from.avatarUrl),
      slug: item.from.slug,
    })),
    academy: academy.enrollment
      ? { programTitle: academy.enrollment.program.title, progressPct: academy.progressPct, nextModuleTitle: academy.nextModule?.title ?? null }
      : { openPrograms: academy.openPrograms.map((program) => ({ id: program.id, title: program.title, modules: program._count.modules })) },
    credential: credential
      ? { number: credential.number, title: credential.title, status: credential.status, verifyCode: credential.verifyCode, verifyUrl: federationVerifyUrl(credential.number) ?? new URL(`/credencial/verificar/${credential.verifyCode}`, origin).toString(), issuedAt: credential.issuedAt.toISOString(), expiresAt: credential.expiresAt?.toISOString() ?? null }
      : null,
    achievements: {
      totalUnlocked: achievements.totalUnlocked,
      inProgress: achievements.inProgress,
      families: achievements.families.map((family) => ({
        slug: family.slug,
        name: family.name,
        description: family.description,
        achievements: family.achievements.map((item) => ({
          name: item.name,
          emoji: item.emoji,
          how: item.description,
          done: item.done,
          goal: item.goal,
          count: item.count,
          hint: item.hint,
          unlocked: item.unlocks.length > 0,
          unlockedAt: item.unlocks[0]?.unlockedAt.toISOString() ?? null,
        })),
        unlocked: family.achievements.filter((item) => item.unlocks.length > 0).length,
        total: family.achievements.length,
      })),
    },
  });
}

export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const parsed = profileBody.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Revisa nombre, ciudad y país." }, { status: 400 });
  const birthday = blank(parsed.data.birthday);
  if (birthday && !/^\d{2}-\d{2}$/.test(birthday)) return NextResponse.json({ error: "El cumpleaños va como MM-DD." }, { status: 400 });

  const place = resolvePlace(parsed.data.city, parsed.data.country, blank(parsed.data.region));
  await db.profile.update({
    where: { userId: uid },
    data: {
      title: blank(parsed.data.title),
      quote: blank(parsed.data.quote),
      bio: blank(parsed.data.bio),
      city: place?.city ?? parsed.data.city,
      country: place?.country ?? parsed.data.country,
      region: place?.region ?? blank(parsed.data.region),
      lat: place?.lat ?? null,
      lng: place?.lng ?? null,
      birthday,
    },
  });
  await db.user.update({ where: { id: uid }, data: { name: parsed.data.name } });

  const requested = parsed.data.topicIds ?? [];
  const known = requested.length
    ? await db.topic.findMany({ where: { id: { in: requested } }, select: { id: true } })
    : [];
  const topicIds = known.map((topic) => topic.id);
  const profile = await db.profile.findUniqueOrThrow({ where: { userId: uid }, select: { id: true } });
  await db.profileTopic.deleteMany({ where: { profileId: profile.id } });
  if (topicIds.length) {
    await db.profileTopic.createMany({ data: topicIds.map((topicId) => ({ profileId: profile.id, topicId })) });
  }
  changedStable();
  clearLocalCache();
  void awardBadges(uid);
  return NextResponse.json({ ok: true });
}
