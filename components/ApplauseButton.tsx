"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { applaudAction } from "@/lib/applause-actions";
import ClapBurst from "./ClapBurst";
import { roundAction } from "./Highlight";

type Props = { name: string; slug: string; avatarUrl: string | null; applauded: boolean };

export default function ApplauseButton({ name, slug, applauded }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ notice?: string; error?: string } | null>(null);
  const [sending, start] = useTransition();
  const first = name.split(" ")[0];
  const sent = applauded || !!result?.notice;

  const send = () =>
    start(async () => {
      try {
        const answer = await applaudAction(slug, message);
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
      <button type="button" aria-label={sent ? `Ya aplaudiste a ${first}` : `Aplaudir a ${first}`} disabled={sent} onClick={() => { setResult(null); setOpen(true); }} className={roundAction}>
        <span className="material-symbols-outlined text-[22px]">{sent ? "check" : "waving_hand"}</span>
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-6" onClick={() => !sending && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={`Aplausos para ${first}`} onClick={(e) => e.stopPropagation()} className="w-full max-w-[360px] rounded-3xl bg-surface-card p-5 text-center shadow-2xl">
            <ClapBurst />
            {result?.notice ? (
              <p className="font-headline-sm text-headline-sm font-bold text-on-surface">{result.notice}</p>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="font-headline-sm text-headline-sm font-bold text-on-surface">Aplausos para {first}</p>
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={140} rows={3} placeholder="Escribe unas palabras (opcional)" className="w-full rounded-xl border border-border-subtle bg-surface p-3 font-body-sm text-body-sm text-on-surface text-left" />
                {result?.error && <p role="alert" className="font-body-sm text-body-sm text-error">{result.error}</p>}
                <button type="button" disabled={sending} onClick={send} className="rounded-full bg-secondary py-3 font-label-lg text-label-lg text-on-secondary disabled:opacity-60">{sending ? "Enviando…" : "Enviar aplausos"}</button>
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
