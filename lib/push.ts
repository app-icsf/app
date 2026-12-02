// Avisos push por Firebase Cloud Messaging (HTTP v1), sin librerías extra.
// La clave de la cuenta de servicio llega en la variable FIREBASE_SERVICE_ACCOUNT (JSON completo);
// sin ella no se envía nada y los avisos siguen apareciendo dentro de la app.
import { createSign } from "crypto";
import { db } from "./db";

type Account = { project_id: string; client_email: string; private_key: string };

function account(): Account | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Account;
    return parsed.project_id && parsed.client_email && parsed.private_key ? parsed : null;
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT no es un JSON válido.");
    return null;
  }
}

let cached: { token: string; until: number } | null = null;

async function accessToken(sa: Account) {
  if (cached && Date.now() < cached.until) return cached.token;
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key, "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  if (!res.ok) throw new Error(`Google no aceptó la cuenta de servicio (${res.status}).`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: body.access_token, until: Date.now() + (body.expires_in - 300) * 1000 };
  return cached.token;
}

type Push = { title: string; body?: string | null; link?: string | null; data?: Record<string, string> };

async function deliver(sa: Account, userIds: string[], push: Push) {
  const devices = await db.deviceToken.findMany({ where: { userId: { in: userIds }, platform: "android" }, select: { token: true } });
  if (!devices.length) return;
  const bearer = await accessToken(sa);
  const gone: string[] = [];
  // De 20 en 20 para no abrir cientos de conexiones a la vez.
  for (let i = 0; i < devices.length; i += 20) {
    await Promise.all(
      devices.slice(i, i + 20).map(async ({ token }) => {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: "POST",
          headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json" },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: push.title, ...(push.body ? { body: push.body } : {}) },
              data: { ...push.data, link: push.link ?? "/notificaciones" },
              android: { priority: "HIGH", notification: { channel_id: "icsf_avisos" } },
            },
          }),
        });
        // 404: la app se desinstaló o el identificador caducó.
        if (res.status === 404) gone.push(token);
      }),
    );
  }
  if (gone.length) await db.deviceToken.deleteMany({ where: { token: { in: gone } } });
}

/** Envía sin hacer esperar a quien publica; un fallo de Firebase nunca rompe la acción. */
export function sendPush(userIds: string[], push: Push) {
  const sa = account();
  if (!sa || !userIds.length) return;
  deliver(sa, userIds, push).catch((error) => console.error("No se pudo enviar el aviso push:", error));
}

/** Igual que sendPush, pero espera y cuenta: sirve para probar que el aviso sale de verdad. */
export async function sendPushReport(userId: string, push: Push) {
  const sa = account();
  if (!sa) return { configured: false, devices: 0, sent: 0 };
  const devices = await db.deviceToken.findMany({ where: { userId, platform: "android" }, select: { token: true } });
  if (!devices.length) return { configured: true, devices: 0, sent: 0 };
  const bearer = await accessToken(sa);
  let sent = 0;
  for (const { token } of devices) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: "POST",
      headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json" },
      body: JSON.stringify({
        message: {
          token,
          notification: { title: push.title, ...(push.body ? { body: push.body } : {}) },
          data: { ...push.data, link: push.link ?? "/notificaciones" },
          android: { priority: "HIGH", notification: { channel_id: "icsf_avisos" } },
        },
      }),
    });
    if (res.ok) sent += 1;
    else if (res.status === 404) await db.deviceToken.deleteMany({ where: { token } });
  }
  return { configured: true, devices: devices.length, sent };
}
