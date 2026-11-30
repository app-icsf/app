// Tarjeta de novedad en "Hoy en la Federación" (cumpleaños, nuevo miembro, publicación).
export const roundAction = "shrink-0 w-12 h-12 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center active:scale-95 transition-all";

export default function Highlight({ icon, kicker, place, title, subtitle, children }: { icon: string; kicker: string; place?: string | null; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface-card rounded-2xl shadow-[0_2px_12px_rgba(11,25,44,0.07)] p-4 flex items-center gap-3">
      <div className="shrink-0 w-14 h-14 rounded-xl bg-honor-amber-soft flex items-center justify-center"><span className="material-symbols-outlined text-ambassador-gold text-[28px]">{icon}</span></div>
      <div className="min-w-0 flex-1">
        <p className="font-label-sm text-label-sm truncate"><span className="text-ambassador-gold uppercase">{kicker}</span>{place && <span className="text-text-muted"> • {place}</span>}</p>
        <p className="font-label-lg text-label-lg text-on-surface font-bold truncate">{title}</p>
        <p className="font-body-sm text-body-sm text-text-muted truncate">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
