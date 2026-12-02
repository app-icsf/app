"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { giftAction } from "@/lib/applause-actions";
import { GIFT_KEYS, GIFTS, type Gift } from "@/lib/gifts";
import ClapBurst from "./ClapBurst";
import { roundAction } from "./Highlight";

export default function GiftButton({ name, slug, gifted }: { name: string; slug: string; gifted: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [gift, setGift] = useState<Gift>("pastel");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ notice?: string; error?: string } | null>(null);
  const [sending, start] = useTransition();
  const first = name.split(" ")[0];
  const sent = gifted || !!result?.notice;

  const send = () =>
    start(async () => {
      try {
        const answer = await giftAction(slug, gift, message);
        setResult(answer);
        if ("notice" in answer) {
          router.refresh();
          setTimeout(() => setOpen(false), 2000);
        }
      } catch {
        setResult({ error: "No se pudo enviar. Inténtalo de nuevo." });
      }
    });

  return (
    <>
      <button type="button" aria-label={sent ? `Ya felicitaste a ${first}` : `Mandar un regalo a ${first}`} disabled={sent} onClick={() => { setResult(null); setOpen(true); }} className={roundAction}>
        <span className="material-symbols-outlined text-[22px]">{sent ? "check" : "redeem"}</span>
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-6" onClick={() => !sending && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={`Felicitar a ${first}`} onClick={(e) => e.stopPropagation()} className="w-full max-w-[360px] max-h-full overflow-y-auto rounded-3xl bg-surface-card p-5 text-center shadow-2xl">
            <ClapBurst key={gift} main={GIFTS[gift].image} bits={GIFTS[gift].bits} />
            {result?.notice ? (
              <p className="font-headline-sm text-headline-sm font-bold text-on-surface">{result.notice}</p>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="font-headline-sm text-headline-sm font-bold text-on-surface">¿Qué le mandas a {first}?</p>
                <div className="grid grid-cols-3 gap-2">
                  {GIFT_KEYS.map((key) => (
                    <button key={key} type="button" aria-pressed={gift === key} disabled={sending} onClick={() => setGift(key)} className={`rounded-xl border-2 py-2 flex flex-col items-center gap-1 ${gift === key ? "border-secondary bg-surface-container" : "border-border-subtle"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={GIFTS[key].image} alt="" width={48} height={48} className="w-12 h-12" />
                      <span className="font-label-sm text-label-sm text-on-surface">{GIFTS[key].label}</span>
                    </button>
                  ))}
                </div>
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={140} rows={3} placeholder="Escribe unas palabras (opcional)" className="w-full rounded-xl border border-border-subtle bg-surface p-3 font-body-sm text-body-sm text-on-surface text-left" />
                {result?.error && <p role="alert" className="font-body-sm text-body-sm text-error">{result.error}</p>}
                <button type="button" disabled={sending} onClick={send} className="rounded-full bg-secondary py-3 font-label-lg text-label-lg text-on-secondary disabled:opacity-60">{sending ? "Enviando…" : `Enviar ${GIFTS[gift].label.toLowerCase()}`}</button>
                <button type="button" disabled={sending} onClick={() => setOpen(false)} className="font-label-md text-label-md text-text-muted">Cancelar</button>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
