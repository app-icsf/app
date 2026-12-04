/** Abre la sesión en Zoom (la app de Zoom si está instalada). */
export default function ZoomButton({ url, live }: { url: string; live?: boolean }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-lg bg-[#0b5cff] text-white font-label-lg text-label-lg flex items-center justify-center gap-1.5 active:scale-95">
      <span className="material-symbols-outlined text-[18px]">videocam</span>
      {live ? "En vivo: entrar por Zoom" : "Entrar por Zoom"}
    </a>
  );
}
