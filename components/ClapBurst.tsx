import { CLAP_BITS, PIECES } from "@/lib/gifts";

// Pieza grande que late (manos que aplauden, pastel, regalo o globos), con otras que salen alrededor.
// Son imágenes sueltas con fondo transparente: el movimiento lo pone el CSS (clap-hands, clap-bit).
export default function ClapBurst({ main = PIECES.aplauso, bits = CLAP_BITS, medal = false }: { main?: string; bits?: readonly string[]; medal?: boolean }) {
  return (
    <div aria-hidden className="relative h-36 w-full flex items-center justify-center overflow-visible">
      {bits.map((bit, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={bit} alt="" width={40} height={40} className="clap-bit absolute w-10 h-10" style={{ "--a": `${(360 / bits.length) * i}deg`, animationDelay: `${(i % 4) * 0.22}s` } as React.CSSProperties} />
      ))}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={main} alt="" width={104} height={104} className={`clap-hands w-[104px] h-[104px] ${medal ? "rounded-full object-cover border-4 border-ambassador-gold shadow-lg" : ""}`} />
    </div>
  );
}
