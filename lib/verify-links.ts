import links from "./verify-links.json";

/** Verificación oficial del miembro en la Federación (ver scripts/sync-verify-links.ts). */
export function federationVerifyUrl(memberNumber: string) {
  const id = (links as Record<string, string>)[memberNumber];
  return id ? `https://coaching-federation.com/verificar/${id}` : null;
}
