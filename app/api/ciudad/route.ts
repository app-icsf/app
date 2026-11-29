import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { nearestCity } from "@/lib/places";

// Misma regla que el teléfono: la coordenada solo elige ciudad del catálogo y no se persiste.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const parsed = z.object({ lat: z.number().gte(-90).lte(90), lng: z.number().gte(-180).lte(180) }).safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "No se pudo leer la ubicación." }, { status: 400 });
  const place = nearestCity(parsed.data.lat, parsed.data.lng);
  return NextResponse.json({ city: place.city, region: place.region, country: place.country });
}
