import { NextRequest, NextResponse } from "next/server";
import { getEvent } from "@/lib/data";
import { readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { id } = await ctx.params;
  const event = await getEvent(id, uid);
  if (!event) return NextResponse.json({ error: "Este evento ya no está disponible." }, { status: 404 });
  return NextResponse.json({
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    meetingUrl: event.meetingUrl,
    kind: event.kind,
    startsAt: event.startsAt.toISOString(),
    category: event.category?.name ?? null,
    ceu: event.ceuCredits,
    going: event._count.rsvps,
    spotsLeft: event.capacity ? Math.max(0, event.capacity - event._count.rsvps) : null,
    myRsvp: event.rsvps[0]?.status ?? null,
  });
}
