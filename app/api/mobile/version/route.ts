import { NextRequest, NextResponse } from "next/server";
import { directoryStamp } from "@/lib/data";
import { dataVersion, stableVersion } from "@/lib/local-cache";
import { readMobileToken } from "@/lib/mobile-token";

export const dynamic = "force-dynamic";

// La app lo pregunta antes de volver a pedir datos. `v` y `fijo` no tocan la base; la huella del
// directorio la lee como mucho cada 5 minutos.
export async function GET(req: NextRequest) {
  const uid = readMobileToken(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  return NextResponse.json({ v: dataVersion(uid), fijo: stableVersion(), dir: await directoryStamp(uid) });
}
