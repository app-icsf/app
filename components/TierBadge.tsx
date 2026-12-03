import Pill from "./Pill";
import { tierArt } from "@/lib/art";

// Insignia de nivel de acreditación (Certified/Master/Fellow/MCC) leída del catálogo `Tier` en BD, con su sello.
export default function TierBadge({ tier, className = "" }: { tier: { name: string; colorKey: string } | null | undefined; className?: string }) {
  if (!tier) return null;
  const seal = tierArt(tier.name);
  return (
    <Pill tone={tier.colorKey === "tertiary" ? "amber" : "secondary"} className={className}>
      {seal && <img src={seal} alt="" className="inline-block w-4 h-4 mr-1 align-[-3px]" />}
      {tier.name}
    </Pill>
  );
}
