"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { applauseSeenAction, applauseThanksAction, pendingApplauseAction } from "@/lib/applause-actions";
import type { ReceivedApplause } from "@/lib/applause";
import { BADGE_BITS, GIFTS, PIECES } from "@/lib/gifts";
import Avatar from "./Avatar";
import ClapBurst from "./ClapBurst";

/** Muestra los aplausos y regalos recibidos encima de cualquier pantalla. */
export default function ApplauseInbox() {
  const [queue, setQueue] = useState<ReceivedApplause[]>([]);

  const load = useCallback(async () => {
    try {
      setQueue(await pendingApplauseAction());
    } catch {
      /* sin conexión: se verá más tarde */
    }
  }, []);

  useEffect(() => {
    let seen: string | null = null;
    // Solo consulta la base cuando cambia la versión de datos de este miembro.
    const check = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { v } = (await res.json()) as { v: string };
        if (v !== seen) {
          seen = v;
          await load();
        }
      } catch {
        /* siguiente turno */
      }
    };
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [load]);

  const current = queue[0];
  const currentId = current?.id;
  useEffect(() => {
    // Un par de pulsos al aparecer cada ventana; los navegadores sin vibración lo ignoran.
    if (currentId) navigator.vibrate?.([120, 90, 220]);
  }, [currentId]);
  if (!current) return null;
  const gift = current.gift ? GIFTS[current.gift] : null;
  const headline = `${current.name} ${gift ? `te mandó ${gift.phrase}` : "te da la bienvenida"}`;
  const close = () => {
    setQueue((rest) => rest.slice(1));
    applauseSeenAction(current.id).catch(() => {});
  };

  if (current.badge) {
    const { name, image, link } = current.badge;
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-6">
        <div role="alertdialog" aria-modal="true" aria-label={`Desbloqueaste ${name}`} className="w-full max-w-[360px] rounded-3xl bg-surface-card p-5 text-center shadow-2xl flex flex-col items-center gap-3">
          <ClapBurst key={current.id} main={image ?? PIECES.estrella} bits={BADGE_BITS} medal={!!image} />
          <p className="font-label-md text-label-md uppercase tracking-wider text-secondary">¡Felicidades!</p>
          <p className="font-headline-sm text-headline-sm font-bold text-on-surface">Desbloqueaste «{name}»</p>
          <p className="font-body-md text-body-md text-on-surface-variant break-words w-full">{current.message}</p>
          <button type="button" onClick={close} className="w-full rounded-full bg-secondary py-3 font-label-lg text-label-lg text-on-secondary">¡Genial!</button>
          <Link href={link} onClick={close} className="font-label-md text-label-md text-secondary">Ver mis logros</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-6">
      <div role="alertdialog" aria-modal="true" aria-label={headline} className="w-full max-w-[360px] rounded-3xl bg-surface-card p-5 text-center shadow-2xl flex flex-col items-center gap-3">
        <ClapBurst key={current.id} main={gift?.image} bits={gift?.bits} />
        <Avatar name={current.name} src={current.avatarUrl} size={64} />
        <p className="font-headline-sm text-headline-sm font-bold text-on-surface">{headline}</p>
        <p className="font-body-md text-body-md text-on-surface-variant break-words w-full">“{current.message}”</p>
        <button type="button" onClick={() => { applauseThanksAction(current.id).catch(() => {}); close(); }} className="w-full rounded-full bg-secondary py-3 font-label-lg text-label-lg text-on-secondary">¡Gracias!</button>
        {current.slug && <Link href={`/miembros/${current.slug}`} onClick={close} className="font-label-md text-label-md text-secondary">Ver perfil</Link>}
      </div>
    </div>
  );
}
