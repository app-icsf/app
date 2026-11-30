"use server";

import { markApplauseSeen, pendingApplause, sendApplause } from "./applause";
import { requireUser } from "./session";

export async function applaudAction(slug: string, message: string) {
  const me = await requireUser();
  return sendApplause(me.id, String(slug), String(message ?? ""));
}

export async function pendingApplauseAction() {
  const me = await requireUser();
  return pendingApplause(me.id);
}

export async function applauseSeenAction(id: string) {
  const me = await requireUser();
  await markApplauseSeen(me.id, String(id));
}
