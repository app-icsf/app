"use client";

import { useState } from "react";

function setField(name: string, value: string) {
  const field = document.querySelector<HTMLInputElement>(`form [name="${name}"]`);
  if (field) field.value = value;
}

export default function CityDetect() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function detect() {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      if (!navigator.geolocation) {
        setNote("Este navegador no comparte la ciudad.");
        return;
      }
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, maximumAge: 10 * 60 * 1000, timeout: 12000 });
      });
      const res = await fetch("/api/ciudad", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      });
      const data = (await res.json()) as { city?: string; region?: string; country?: string; error?: string };
      if (!res.ok || !data.city || !data.country) {
        setNote(data.error ?? "No se pudo ubicar la ciudad.");
        return;
      }
      setField("city", data.city);
      setField("region", data.region ?? "");
      setField("country", data.country);
      setNote(`${data.city}, ${data.country}. Guarda el perfil para aparecer en el mapa.`);
    } catch {
      setNote("No se pudo leer la ciudad. Puedes escribirla a mano.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" onClick={detect} disabled={busy} className="h-11 px-4 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md disabled:opacity-50">
        {busy ? "Buscando ciudad…" : "Usar mi ciudad"}
      </button>
      {note && <p className="text-label-sm text-on-surface-variant">{note}</p>}
    </div>
  );
}
