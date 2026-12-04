import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { markApplauseSeen, pendingApplause, sendApplause, sendGift, thankApplause } from "@/lib/applause";
import { absoluteUrl, publicOrigin, readMobileUser } from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

const expired = () => NextResponse.json({ error: "Sesión vencida." }, { status: 401 });

// Aplausos (y, con ?regalos=1, regalos de cumpleaños) que el miembro aún no ha visto.
export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return expired();
  const origin = publicOrigin(req);
  const items = await pendingApplause(uid, req.nextUrl.searchParams.get("regalos") === "1", req.nextUrl.searchParams.get("logros") === "1");
  return NextResponse.json({
    items: items.map((item) => ({ ...item, avatarUrl: absoluteUrl(origin, item.avatarUrl), badge: item.badge && { ...item.badge, image: absoluteUrl(origin, item.badge.image) } })),
  });
}

const schema = z.union([
  z.object({ slug: z.string().min(1), gift: z.string().min(1), message: z.string().max(500).optional() }),
  z.object({ slug: z.string().min(1), message: z.string().max(500).optional() }),
  z.object({ seen: z.string().min(1) }),
  z.object({ thanks: z.string().min(1) }),
]);

export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return expired();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa los datos e inténtalo de nuevo." }, { status: 400 });
  if ("thanks" in parsed.data) {
    await thankApplause(uid, parsed.data.thanks);
    return NextResponse.json({ ok: true });
  }
  if ("seen" in parsed.data) {
    await markApplauseSeen(uid, parsed.data.seen);
    return NextResponse.json({ ok: true });
  }
  const result = "gift" in parsed.data
    ? await sendGift(uid, parsed.data.slug, parsed.data.gift, parsed.data.message)
    : await sendApplause(uid, parsed.data.slug, parsed.data.message);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, ...result });
}
