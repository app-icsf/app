"use client";
import { useState, useTransition } from "react";
import { sendTestNotice } from "@/lib/test-notice";

const OPTIONS = [
  ["aplauso", "Bienvenida 👏"],
  ["pastel", "Pastel 🎂"],
  ["regalo", "Regalo 🎁"],
  ["globos", "Globos 🎈"],
  ["logro", "Logro 🏅"],
] as const;

export default function TestNoticeButtons() {
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="space-y-2">
      <h2 className="font-headline-sm text-headline-sm font-bold">Probar avisos (admin)</h2>
      <p className="text-body-sm text-on-surface-variant">Te manda a ti mismo el aviso con push real, para ver cómo llega.</p>
      <div className="grid grid-cols-2 gap-2">
        {OPTIONS.map(([kind, label]) => (
          <button key={kind} disabled={pending} onClick={() => start(async () => setNotice((await sendTestNotice(kind)).notice))}
            className="h-11 rounded-lg border border-border-subtle bg-surface-container-lowest font-label-md text-label-md disabled:opacity-50">
            {label}
          </button>
        ))}
      </div>
      {notice && <p className="text-body-sm text-on-surface-variant" role="status">{notice}</p>}
    </section>
  );
}
