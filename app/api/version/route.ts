import { NextResponse } from "next/server";
import { dataVersion } from "@/lib/local-cache";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await getSession();
  if (!me) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  return NextResponse.json({ v: dataVersion(me.id) });
}
