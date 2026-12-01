import QRCode from "qrcode";
import { headers } from "next/headers";
import { requireUser } from "@/lib/session";
import { getCredential } from "@/lib/data";
import DetailHeader from "@/components/DetailHeader";
import { readSocials } from "@/lib/socials";
import { federationVerifyUrl } from "@/lib/verify-links";

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function statusCopy(status: string) {
  if (status === "ACTIVE") return { label: "Activo", chip: "bg-[#e5f5eb] text-[#177245]" };
  if (status === "EXPIRED") return { label: "Vencido", chip: "bg-[#fdebe8] text-[#b42318]" };
  if (status === "SUSPENDED") return { label: "Suspendido", chip: "bg-[#fdebe8] text-[#b42318]" };
  return { label: status, chip: "bg-[#eef0f3] text-[#475467]" };
}

export async function CredentialFor(userId: string) {
  const credential = await getCredential(userId);

  if (!credential) {
    return (
      <>
        <DetailHeader title="Credencial Digital" />
        <main className="flex-1 w-full bg-white pt-16 pb-safe px-margin py-10 text-center">
          <p className="text-body-md text-on-surface-variant">Aún no tienes una credencial emitida. Se genera al completar un programa de ICSF Academy.</p>
        </main>
      </>
    );
  }

  const profile = credential.user.profile;
  const status = statusCopy(credential.status);
  const vigencia = credential.expiresAt ? isoDay(credential.expiresAt) : null;
  const heading = `${credential.user.name}${profile?.country ? ` | ${profile.country}` : ""}`;
  const socials = readSocials(profile?.socials);
  const facts = [
    profile?.city ? { mark: "⌖", lines: [profile.city.toUpperCase(), profile.country].filter(Boolean) as string[] } : null,
    profile?.region ? { mark: "◎", lines: [profile.region] } : null,
    credential.title ? { mark: "◇", lines: [credential.title] } : null,
  ].filter((fact): fact is { mark: string; lines: string[] } => !!fact);

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  // Quien no está en el directorio de la Federación usa la verificación del portal.
  const verifyUrl = federationVerifyUrl(credential.number) ?? `${proto}://${host}/credencial/verificar/${credential.verifyCode}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 280, errorCorrectionLevel: "M" });

  return (
    <>
      <DetailHeader title="Credencial Digital" />
      <main className="flex-1 w-full bg-white pt-16 pb-safe">
        <section className="relative overflow-hidden text-white" style={{ background: "linear-gradient(90deg,#071d35 0%,#0a2948 55%,#09233e 100%)" }}>
          <div className="relative z-10 px-5 py-7 flex flex-col items-center text-center gap-4">
            {profile?.avatarUrl && (
              <img src={profile.avatarUrl} alt="" className="w-[168px] h-[210px] object-cover rounded-[7px] border-2 border-white bg-white" />
            )}
            <div>
              <p className="text-[12px] tracking-[2.5px] text-[#d29a36] mb-2">MIEMBRO IC&amp;SF</p>
              <h1 className="font-serif text-[32px] leading-[1.15] text-white">{heading}</h1>
              {profile?.title && <p className="mt-2 text-[16px] leading-snug text-white/90">{profile.title}</p>}
            </div>
            <a href={verifyUrl} target="_blank" rel="noopener noreferrer" aria-label="Abrir la verificación de la membresía" className="w-full rounded-[14px] border border-[#3c6588] bg-white/[0.04] p-4 flex justify-center">
              <img src={qr} alt="Código para verificar la membresía" className="w-[180px] h-[180px] rounded-md bg-white p-2" />
            </a>
          </div>
        </section>

        <section className="px-4 py-5 space-y-4">
          <div className="rounded-xl border border-[#e2e7ec] bg-white px-4 pt-3.5 pb-1 text-[14px] text-[#10233e]">
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-[12px] font-extrabold tracking-[2.5px] text-[#d29a36]">MEMBRESÍA</p>
              <span className={`inline-block rounded-full px-3 py-1 text-[12px] font-bold ${status.chip}`}>{status.label}</span>
            </div>
            <dl className="divide-y divide-[#edf0f3] border-t border-[#edf0f3]">
              {[["Tipo de membresía", credential.title], ["Número de miembro", credential.number], ["Vigencia", vigencia ?? "Sin vencimiento"]].map(([term, value]) => (
                <div key={term} className="py-2.5">
                  <dt className="font-extrabold">{term}</dt>
                  <dd className="text-[#475467]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {facts.length > 0 && (
            <div className="grid grid-cols-2 border-b border-[#e1e5ea] pb-4">
              {facts.map((fact) => (
                <div key={fact.mark} className="px-2 py-3 text-center text-[13px] text-[#10233e] border-r border-[#e1e5ea] last:border-r-0 [&:nth-child(2n)]:border-r-0">
                  <div className="text-[16px] leading-none mb-1">{fact.mark}</div>
                  <b className="font-semibold">
                    {fact.lines.map((line) => (
                      <span key={line} className="block">{line}</span>
                    ))}
                  </b>
                </div>
              ))}
            </div>
          )}

          {socials.length > 0 && (
            <div className="text-[14px]">
              <p className="text-[11px] tracking-[2.5px] text-[#d29a36] mb-2">REDES PROFESIONALES</p>
              {socials.map((social) => (
                <a key={social.url} href={social.url} target="_blank" rel="noopener noreferrer" className="block text-[#1677b8] py-0.5">
                  {social.network[0].toUpperCase() + social.network.slice(1)} ↗
                </a>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}

export default async function CredencialDigital() {
  const user = await requireUser();
  return CredentialFor(user.id);
}
