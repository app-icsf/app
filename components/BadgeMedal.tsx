/** Medalla redonda. Con imagen si ya la hay; si no, el emoji. Bloqueada: gris y con candado. */
export default function BadgeMedal({ image, emoji, unlocked, size }: { image: string | null; emoji: string; unlocked: boolean; size: number }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }} aria-hidden>
      <span className={`flex w-full h-full items-center justify-center overflow-hidden rounded-full ${size > 60 ? "border-4" : "border-2"} ${unlocked ? "border-ambassador-gold bg-honor-amber-soft" : "border-border-subtle bg-surface-container-low"}`}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className={`w-full h-full object-cover ${unlocked ? "" : "grayscale opacity-45"}`} />
        ) : unlocked ? (
          <span style={{ fontSize: size * 0.48 }}>{emoji}</span>
        ) : (
          <span className="material-symbols-outlined text-outline" style={{ fontSize: size * 0.45 }}>lock</span>
        )}
      </span>
      {image && !unlocked && (
        <span className="absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full bg-surface-container-lowest border border-border-subtle text-outline" style={{ width: size * 0.4, height: size * 0.4 }}>
          <span className="material-symbols-outlined" style={{ fontSize: size * 0.26 }}>lock</span>
        </span>
      )}
    </span>
  );
}
