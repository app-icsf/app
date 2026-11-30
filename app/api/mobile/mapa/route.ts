import { countryCentroid, regionCentroid } from "@/lib/places";
import { NextRequest, NextResponse } from "next/server";
import { getMapPresence, getMyProfile } from "@/lib/data";
import { readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const [cities, me] = await Promise.all([getMapPresence(), getMyProfile(uid)]);
  return NextResponse.json({
    // Centros de país y estado, los mismos que usa el mapa web al alejar.
    cities: cities.map((c) => {
      const country = countryCentroid(c.country);
      const region = regionCentroid(c.country, c.region, { lat: c.lat, lng: c.lng });
      return { ...c, countryLat: country.lat, countryLng: country.lng, regionLat: region.lat, regionLng: region.lng };
    }),
    missingCity: !me.city,
    me: { city: me.city, country: me.country, region: me.region },
  });
}
