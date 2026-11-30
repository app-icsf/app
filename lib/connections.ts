import { db } from "./db";

export type ConnectionState = { id: string; status: "PENDING" | "ACCEPTED"; incoming: boolean };

/** Estado de conexión de quien mira con cada perfil de la lista. Sin caché: cambia al enviar o aceptar. */
export async function withConnections<T extends { id: string }>(viewerUserId: string, profiles: T[]) {
  const viewer = await db.profile.findUnique({ where: { userId: viewerUserId }, select: { id: true } });
  const ids = profiles.map((p) => p.id);
  const list = viewer && ids.length
    ? await db.connection.findMany({ where: { OR: [{ fromId: viewer.id, toId: { in: ids } }, { toId: viewer.id, fromId: { in: ids } }] } })
    : [];
  return profiles.map((profile) => {
    // Si hubiera una fila en cada sentido, manda la aceptada.
    const mine = list.filter((c) => c.fromId === profile.id || c.toId === profile.id);
    const hit = mine.find((c) => c.status === "ACCEPTED") ?? mine[0];
    const connection: ConnectionState | null = hit
      ? { id: hit.id, status: hit.status === "ACCEPTED" ? "ACCEPTED" : "PENDING", incoming: hit.toId === viewer!.id }
      : null;
    return { ...profile, connection };
  });
}
