import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CredentialFor } from "../../yo/credencial/page";

/** Solo en local, para revisar la ficha sin iniciar sesión. No existe en producción. */
export default async function PreviewCredencial() {
  if (process.env.NODE_ENV === "production") notFound();
  const row = await db.credential.findUnique({ where: { number: "M-8259EA96F37E" }, select: { userId: true } });
  if (!row) notFound();
  return CredentialFor(row.userId);
}
