import { readSocials, SOCIAL_LABEL } from "@/lib/socials";
import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";
import { getCredential } from "@/lib/data";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";
import { federationVerifyUrl } from "@/lib/verify-links";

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
  const credential = await getCredential(uid);
  if (!credential) return NextResponse.json({ credential: null });
  const origin = publicOrigin(req);
  const profile = credential.user.profile;
  // Quien no está en el directorio de la Federación usa la verificación del portal.
  const verifyUrl = federationVerifyUrl(credential.number) ?? `${origin}/credencial/verificar/${credential.verifyCode}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 280, errorCorrectionLevel: "M" });
  return NextResponse.json({
    credential: {
      number: credential.number,
      title: credential.title,
      status: credential.status,
      name: credential.user.name,
      role: profile?.title ?? null,
      quote: profile?.quote ?? null,
      city: profile?.city ?? null,
      region: profile?.region ?? null,
      country: profile?.country ?? null,
      avatarUrl: abs(origin, profile?.avatarUrl),
      issuedAt: credential.issuedAt.toISOString(),
      expiresAt: credential.expiresAt?.toISOString() ?? null,
      signedByName: credential.signedByName,
      signedByRole: credential.signedByRole,
      verifyCode: credential.verifyCode,
      verifyUrl,
      qrDataUrl,
      socials: readSocials(profile?.socials).map((link) => ({ ...link, label: SOCIAL_LABEL[link.network] })),
      competencies: credential.competencies.map((item) => item.competency.name),
    },
  });
}
