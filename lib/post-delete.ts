import { db } from "./db";

/** Borra una publicación o respuesta propia, con todo lo que cuelga de ella. Devuelve false si no es suya. */
export async function deleteOwnPost(userId: string, postId: string) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { authorId: true } });
  if (!post || post.authorId !== userId) return false;
  const ids = [postId];
  let level = [postId];
  while (level.length) {
    level = (await db.post.findMany({ where: { parentId: { in: level } }, select: { id: true } })).map((row) => row.id);
    ids.push(...level);
  }
  // Reacciones y temas se borran en cascada.
  await db.post.deleteMany({ where: { id: { in: ids } } });
  return true;
}
