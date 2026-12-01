/**
 * Guarda el enlace de verificación oficial de cada miembro, tomado de su página del directorio público.
 * No toca la base. Volver a correrlo cuando entren miembros nuevos y publicar el archivo resultante.
 *
 *   npx tsx scripts/sync-verify-links.ts
 */
import { writeFile } from "fs/promises";

const ROOT = "https://coaching-federation.com";
const OUT = "lib/verify-links.json";

async function get(path: string) {
  const res = await fetch(`${ROOT}${path}`, { headers: { "user-agent": "ICSF-app-directory-import" } });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.text();
}

async function main() {
  const pages = new Set<string>();
  for (let page = 1; page <= 8; page++) {
    const found = [...(await get(`/directorio?page=${page}`)).matchAll(/\/directorio\/miembro-[a-f0-9]+/g)].map((m) => m[0]);
    if (found.length === 0) break;
    found.forEach((path) => pages.add(path));
  }

  const links: Record<string, string> = {};
  const problems: string[] = [];
  for (const path of pages) {
    const html = await get(path);
    const number = html.match(/Número de miembro<\/small><br>([^<]+)/)?.[1]?.trim();
    const id = html.match(/\/verificar\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/)?.[1];
    // El número de miembro son las primeras 12 cifras del identificador: si no cuadran, no se guarda.
    if (number && id && number === `M-${id.replace(/-/g, "").slice(0, 12).toUpperCase()}`) links[number] = id;
    else problems.push(`${path} ${number ?? "sin número"} ${id ?? "sin enlace"}`);
  }
  if (!Object.keys(links).length) throw new Error("No se encontró ningún enlace; no se cambia el archivo.");

  const sorted = Object.fromEntries(Object.entries(links).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(OUT, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(`Páginas: ${pages.size} · enlaces guardados: ${Object.keys(links).length}`);
  if (problems.length) console.log("Sin enlace:\n" + problems.join("\n"));
}

main();
