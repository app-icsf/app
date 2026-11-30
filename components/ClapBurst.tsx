// Manos que aplauden, con otras que salen despedidas alrededor.
export default function ClapBurst() {
  const bits = ["👏", "✨", "👏", "🎉", "👏", "✨", "👏", "🎉"];
  return (
    <div aria-hidden className="relative h-36 w-full flex items-center justify-center overflow-visible">
      {bits.map((bit, i) => (
        <span key={i} className="clap-bit absolute text-2xl" style={{ "--a": `${(360 / bits.length) * i}deg`, animationDelay: `${(i % 4) * 0.22}s` } as React.CSSProperties}>{bit}</span>
      ))}
      <span className="clap-hands text-[76px] leading-none">👏</span>
    </div>
  );
}
