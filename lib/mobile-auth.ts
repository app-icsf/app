import { db } from "./db";
import { memo } from "./local-cache";
import { loadPermissions } from "./access";
import type { PermissionKey } from "./constants";
import { readMobileToken } from "./mobile-token";

/** Token válido y cuenta vigente: una suspensión o baja corta también la app, no solo la web. */
export async function readMobileUser(header: string | null) {
  const uid = readMobileToken(header);
  if (!uid) return null;
  const user = await memo(`cuenta-${uid}`, 5 * 60 * 1000, () => db.user.findUnique({ where: { id: uid }, select: { status: true, validFrom: true, validUntil: true } }));
  const now = new Date();
  if (!user || user.status !== "ACTIVE" || user.validFrom > now) return null;
  if (user.validUntil && user.validUntil < now) return null;
  return uid;
}

export async function mobileCan(uid: string, permission: PermissionKey) {
  return (await memo(`permisos-${uid}`, 5 * 60 * 1000, () => loadPermissions(uid))).includes(permission);
}

export function absoluteUrl(origin: string, url: string | null | undefined) {
  if (!url) return null;
  try {
    return new URL(url, origin).toString();
  } catch {
    return null;
  }
}

/**
 * Dirección pública del sitio para armar URLs que abre el teléfono. En Railway `req.nextUrl.origin`
 * es la interna (0.0.0.0:puerto); la pública viene en las cabeceras del proxy.
 */
export function publicOrigin(req: { headers: Headers; nextUrl: { origin: string } }) {
  const first = (name: string) => req.headers.get(name)?.split(",")[0].trim();
  const host = first("x-forwarded-host") ?? first("host");
  if (!host) return req.nextUrl.origin;
  const local = /^(localhost|127\.|192\.168\.|10\.)/.test(host);
  return `${first("x-forwarded-proto") ?? (local ? "http" : "https")}://${host}`;
}
