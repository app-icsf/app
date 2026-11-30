"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Pregunta si hubo cambios y solo entonces vuelve a pintar la página. */
export default function RefreshPoll({ ms = 4000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    let seen: string | null = null;
    const check = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { v } = (await res.json()) as { v: string };
        if (seen !== null && v !== seen) router.refresh();
        seen = v;
      } catch {
        /* sin conexión: se vuelve a intentar en el siguiente turno */
      }
    };
    check();
    const t = setInterval(check, ms);
    return () => clearInterval(t);
  }, [ms, router]);
  return null;
}
