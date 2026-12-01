"use client";

import { useRef, useState } from "react";

export type BadgeView = { id: string; name: string; emoji: string; unlocked: boolean; how: string; done: string; hint: string | null; percent: number; date: string | null };

/** Medallas de una categoría. Al tocar una se explica cómo se gana o qué se hizo para tenerla. */
export default function BadgeGrid({ family, badges }: { family: string; badges: BadgeView[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<BadgeView | null>(null);
  return (
    <>
      <ul className="grid grid-cols-4 gap-x-2 gap-y-3">
        {badges.map((badge) => (
          <li key={badge.id}>
            <button type="button" aria-label={`${badge.name}, ${badge.unlocked ? "desbloqueada" : "bloqueada"}`} onClick={() => { setOpen(badge); dialog.current?.showModal(); }} className="w-full flex flex-col items-center gap-1 text-center">
              <span className={`w-12 h-12 rounded-full flex items-center justify-center border-2 ${badge.unlocked ? "border-ambassador-gold bg-honor-amber-soft text-[24px]" : "border-border-subtle bg-surface-container-low text-outline"}`}>
                {badge.unlocked ? <span aria-hidden>{badge.emoji}</span> : <span className="material-symbols-outlined text-[22px]" aria-hidden>lock</span>}
              </span>
              <span className={`font-label-sm text-label-sm leading-tight line-clamp-2 ${badge.unlocked ? "text-on-surface" : "text-outline"}`}>{badge.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} onClick={(e) => e.target === dialog.current && dialog.current?.close()} className="w-[min(92vw,360px)] rounded-2xl p-0 bg-surface-container-lowest text-on-surface backdrop:bg-black/50">
        {open && (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <span className={`w-20 h-20 rounded-full flex items-center justify-center border-4 text-[40px] ${open.unlocked ? "border-ambassador-gold bg-honor-amber-soft" : "border-border-subtle bg-surface-container-low grayscale opacity-60"}`} aria-hidden>{open.emoji}</span>
            <p className="font-headline-sm text-headline-sm font-bold">{open.name}</p>
            <p className="text-label-sm text-label-sm uppercase tracking-wider text-secondary">{family} · {open.unlocked ? "Desbloqueada" : "Bloqueada"}</p>
            <p className="text-label-md text-label-md text-on-surface-variant mt-2">{open.unlocked ? "Lo que hiciste" : "Cómo ganarla"}</p>
            <p className="text-body-md text-body-md">{open.unlocked ? open.done : open.how}</p>
            {!open.unlocked && open.hint && (
              <div className="w-full space-y-1 mt-1">
                <div className="h-2 rounded-full bg-surface-container overflow-hidden"><div className="h-full bg-secondary" style={{ width: `${open.percent}%` }} /></div>
                <p className="text-label-sm text-label-sm text-outline">Llevas {open.hint}</p>
              </div>
            )}
            {open.date && <p className="text-label-sm text-label-sm text-outline">Ganada el {open.date}</p>}
            <button type="button" onClick={() => dialog.current?.close()} className="mt-3 w-full h-11 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md">Cerrar</button>
          </div>
        )}
      </dialog>
    </>
  );
}
