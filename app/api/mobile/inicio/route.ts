import { NextRequest, NextResponse } from "next/server";
import { getHomeFeed } from "@/lib/data";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";

function abs(origin: string, url: string | null | undefined) {
  if (!url) return null;
  try {
    return new URL(url, origin).toString();
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const feed = await getHomeFeed(uid);
  const origin = publicOrigin(req);
  const { me, birthdays = [], newMembers = [], publication, threads, event, myRsvp, suggestion, unreadNotifications, agenda, academy, memberCount, credential, unlockCount, goingCount } = feed;
  return NextResponse.json({
    me: {
      name: me.user.name,
      title: me.title,
      tier: me.tier?.name ?? null,
      slug: me.slug,
      avatarUrl: abs(origin, me.avatarUrl),
      city: me.city,
      country: me.country,
    },
    unreadNotifications,
    memberCount,
    goingCount,
    unlockCount,
    credential: credential ? { number: credential.number, title: credential.title, status: credential.status } : null,
    birthdays: birthdays.map((b) => ({ name: b.user.name, slug: b.slug, city: b.city, avatarUrl: abs(origin, b.avatarUrl), gifted: b.gifted })),
    // Los APK anteriores solo muestran uno.
    birthdayToday: birthdays[0]
      ? { name: birthdays[0].user.name, slug: birthdays[0].slug, avatarUrl: abs(origin, birthdays[0].avatarUrl) }
      : null,
    newMembers: newMembers.map((m) => ({
      name: m.name,
      slug: m.profile?.slug ?? null,
      city: m.profile?.city ?? null,
      avatarUrl: abs(origin, m.profile?.avatarUrl),
      applauded: m.applauded,
    })),
    // Los APK anteriores solo muestran uno.
    newMember: newMembers[0]
      ? { name: newMembers[0].name, slug: newMembers[0].profile?.slug ?? null, city: newMembers[0].profile?.city ?? null, avatarUrl: abs(origin, newMembers[0].profile?.avatarUrl) }
      : null,
    publication: publication ? { title: publication.title, body: publication.body, authorName: publication.author.name, authorAvatarUrl: abs(origin, publication.author.profile?.avatarUrl) } : null,
    threads: threads.map((thread) => ({
      id: thread.id,
      body: thread.body,
      repliesCount: thread._count.replies,
      reactionsCount: thread._count.reactions,
      avatarUrl: abs(origin, thread.author.profile?.avatarUrl),
      tier: thread.author.profile?.tier?.name ?? null,
      tierColor: thread.author.profile?.tier?.colorKey ?? null,
      community: thread.community?.name ?? null,
      topic: thread.topics[0]?.topic.name ?? null,
      authorName: thread.author.name,
      authorSlug: thread.author.profile?.slug ?? null,
      createdAt: thread.createdAt.toISOString(),
    })),
    event: event
      ? {
          id: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          startsAt: event.startsAt.toISOString(),
          category: event.category?.name ?? null,
          meetingUrl: event.meetingUrl,
          rsvpCount: event._count.rsvps,
          coverUrl: abs(origin, event.coverUrl),
          attendees: event.rsvps.map((r) => ({ name: r.user.name, avatarUrl: abs(origin, r.user.profile?.avatarUrl) })),
          myRsvp: myRsvp?.status === "GOING",
        }
      : null,
    agenda: agenda.map((item) => ({
      id: item.id,
      title: item.title,
      startsAt: item.startsAt.toISOString(),
      location: item.location,
      category: item.category?.name ?? null,
    })),
    academy: academy.enrollment
      ? {
          programTitle: academy.enrollment.program.title,
          progressPct: academy.progressPct,
          nextModuleTitle: academy.nextModule?.title ?? null,
          nextModuleNumber: academy.nextModule?.position ?? null,
          doneModules: academy.doneModules,
          totalModules: academy.totalModules,
        }
      : null,
    suggestion: suggestion
      ? {
          slug: suggestion.slug,
          name: suggestion.user.name,
          tier: suggestion.tier?.name ?? null,
          city: suggestion.city,
          country: suggestion.country,
          avatarUrl: abs(origin, suggestion.avatarUrl),
          topics: suggestion.topics.map((t) => t.topic.name),
        }
      : null,
  });
}
