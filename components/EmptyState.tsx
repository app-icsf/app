// Estado vacío reutilizado (comunidad, mensajes, descubrir, búsqueda, notificaciones, eventos...).
export default function EmptyState({ children, art }: { children: React.ReactNode; art?: "notificaciones" | "programa" | "eventos" | "publicaciones" | "busqueda" | "conversaciones" }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10">
      {art && <img src={`/arte/vacio-${art}.webp`} alt="" className="w-40 h-40 object-contain" />}
      <p className="text-body-sm text-body-sm text-outline text-center">{children}</p>
    </div>
  );
}
