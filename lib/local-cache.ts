// Caché de secciones en disco (.cache/sections). La segunda visita lee el archivo
// y no vuelve a consultar Postgres hasta que vence el plazo o una acción lo borra.
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "fs";
import path from "path";

const DIR = path.join(process.cwd(), ".cache", "sections");

// Los cambios hechos desde la app o el portal borran lo guardado al instante. Los plazos de TTL
// solo cubren lo que se toca por fuera (Supabase, scripts) y lo que cambia con la fecha.
export const TTL = {
  /** Directorio, mapa y catálogos que casi no cambian. */
  directory: 6 * 60 * 60 * 1000,
  /** Pantallas de la app: volver a entrar no repite la consulta. */
  section: 60 * 60 * 1000,
  /** Mensajes y avisos. */
  live: 10 * 60 * 1000,
  /** Portal admin: corto, y además se borra al guardar. */
  admin: 60 * 1000,
};

/** Contadores de cambios. En globalThis: Next carga este módulo en más de un paquete. */
const g = globalThis as unknown as {
  icsfVersion?: { boot: string; all: number; writes: number; stable: number; users: Map<string, number>; held: Map<string, { until: number; value: unknown }> };
};
const state = (g.icsfVersion ??= { boot: Date.now().toString(36), all: 0, writes: 0, stable: 0, users: new Map(), held: new Map() });

/** Secciones fijas (Academy, logros, credencial): solo cambian cuando se llama a `changedStable`. */
export function stableVersion() {
  return `${state.boot}.${state.stable}`;
}

/** Perfiles, Academy, viajes o administración: lo que casi nunca cambia, cambió. */
export function changedStable() {
  state.stable++;
  state.held.clear();
}

/** En memoria hasta `changedStable` o el plazo. Las publicaciones y mensajes no lo tocan. */
export async function hold<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = state.held.get(key);
  if (hit && Date.now() < hit.until) return hit.value as T;
  const stable = state.stable;
  const value = await load();
  if (stable === state.stable) state.held.set(key, { until: Date.now() + ttlMs, value });
  return value;
}

/** Cambia cuando hay algo nuevo para este usuario. El teléfono y el portal lo comparan antes de volver a pedir. */
export function dataVersion(userId: string) {
  return `${state.boot}.${state.all}.${state.users.get(userId) ?? 0}`;
}

const memos = new Map<string, { all: number; until: number; value: unknown }>();

/** Guarda en memoria hasta el siguiente cambio general (o el plazo). Para permisos y estado de la cuenta. */
export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memos.get(key);
  if (hit && hit.all === state.all && Date.now() < hit.until) return hit.value as T;
  const all = state.all;
  const value = await load();
  memos.set(key, { all, until: Date.now() + ttlMs, value });
  return value;
}

function fileFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (Math.imul(31, hash) + key.charCodeAt(i)) | 0;
  const safe = key.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);
  return path.join(DIR, `${safe || "section"}-${(hash >>> 0).toString(36)}.json`);
}

function encode(value: unknown): unknown {
  if (value instanceof Date) return { __t: "date", v: value.toISOString() };
  if (value instanceof Map) return { __t: "map", v: [...value.entries()].map(([k, v]) => [encode(k), encode(v)]) };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      if (key === "passwordHash") continue;
      out[key] = encode(inner);
    }
    return out;
  }
  return value;
}

function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object" && "__t" in value) {
    const tagged = value as { __t?: string; v?: unknown };
    if (tagged.__t === "date" && typeof tagged.v === "string") return new Date(tagged.v);
    if (tagged.__t === "map" && Array.isArray(tagged.v)) {
      return new Map(tagged.v.map((pair) => {
        const [k, v] = pair as [unknown, unknown];
        return [decode(k), decode(v)];
      }));
    }
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) out[key] = decode(inner);
    return out;
  }
  return value;
}

export async function sectionCache<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const file = fileFor(key);
  try {
    if (Date.now() - statSync(file).mtimeMs < ttlMs) {
      return decode(JSON.parse(readFileSync(file, "utf8"))) as T;
    }
  } catch {
    /* no hay archivo o está vencido: se consulta y se guarda */
  }
  const writes = state.writes;
  const data = await load();
  // Si alguien escribió mientras se consultaba, esto ya puede estar viejo: no se guarda.
  if (writes !== state.writes) return data;
  mkdirSync(DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(encode(data)));
  renameSync(tmp, file);
  return data;
}

/** Borra todo lo guardado. Para cambios que ven otros usuarios (publicaciones, perfiles, administración). */
export function clearLocalCache() {
  state.all++;
  state.writes++;
  rmSync(DIR, { recursive: true, force: true });
}

/** Cambio privado (mensajes, avisos leídos): borra solo lo de esas personas; lo demás sigue guardado. */
export function touchUsers(userIds: string[]) {
  state.writes++;
  for (const id of userIds) state.users.set(id, (state.users.get(id) ?? 0) + 1);
  let files: string[] = [];
  try {
    files = readdirSync(DIR);
  } catch {
    return;
  }
  for (const file of files) if (userIds.some((id) => file.includes(id))) rmSync(path.join(DIR, file), { force: true });
}
