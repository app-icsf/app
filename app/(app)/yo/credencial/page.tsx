import QRCode from "qrcode";
import { headers } from "next/headers";
import { requireUser } from "@/lib/session";
import { getCredential } from "@/lib/data";
import DetailHeader from "@/components/DetailHeader";
import PrintButton from "@/components/PrintButton";
import { readSocials } from "@/lib/socials";

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function statusCopy(status: string) {
  if (status === "ACTIVE") return { label: "Activo", chip: "bg-[#e5f5eb] text-[#177245]" };
  if (status === "EXPIRED") return { label: "Vencido", chip: "bg-[#fdebe8] text-[#b42318]" };
  if (status === "SUSPENDED") return { label: "Suspendido", chip: "bg-[#fdebe8] text-[#b42318]" };
  return { label: status, chip: "bg-[#eef0f3] text-[#475467]" };
}

function taglineLines(quote: string) {
  const words = quote.trim().toUpperCase().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (let i = 0; i < words.length; i += 2) lines.push(words.slice(i, i + 2).join(" "));
  return lines;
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
  const lines = profile?.quote ? taglineLines(profile.quote) : [];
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
  const verifyUrl = `${proto}://${host}/credencial/verificar/${credential.verifyCode}`;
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
            <div className="w-full rounded-[14px] border border-[#3c6588] bg-white/[0.04] px-4 py-3 text-left">
              <span className={`inline-block rounded-full px-2.5 py-1 text-[12px] font-bold ${status.chip}`}>{status.label}</span>
              {vigencia && <p className="mt-2 text-[14px]">Vigencia: {vigencia}</p>}
            </div>
            {lines.length > 0 && (
              <p className="text-[12px] tracking-[2.5px] text-[#d29a36] leading-5">
                {lines.map((line) => (
                  <span key={line} className="block">{line}</span>
                ))}
              </p>
            )}
          </div>
        </section>

        <section className="px-4 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <a href={verifyUrl} className="rounded-md bg-[#031b33] text-white p-3 flex flex-col items-center text-center">
              <img src={qr} alt="Código para verificar la membresía" className="w-[120px] h-[120px] bg-white p-1.5" />
              <b className="mt-2 text-[13px] leading-tight">Verifica su membresía</b>
              <p className="mt-1 text-[11px] leading-snug text-white/80">Consulta su afiliación directamente con la Federación.</p>
            </a>
            <div className="rounded-md border border-[#e2e7ec] bg-white p-3.5 text-[13px] text-[#10233e]">
              <p className="text-[11px] tracking-[2.5px] text-[#d29a36] mb-2">MEMBRESÍA</p>
              <span className={`inline-block rounded-full px-2.5 py-1 text-[12px] font-bold ${status.chip}`}>{status.label}</span>
              <p className="mt-3"><small className="text-[#667085]">Tipo de membresía</small><br />{credential.title}</p>
              <p className="mt-2"><small className="text-[#667085]">Número de miembro</small><br />{credential.number}</p>
              <p className="mt-2"><small className="text-[#667085]">Vigencia</small><br />{vigencia ?? "Sin vencimiento"}</p>
            </div>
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

          <PrintButton label="Imprimir / guardar como PDF" />
        </section>
      </main>
    </>
  );
}

export default async function CredencialDigital() {
  const user = await requireUser();
  return CredentialFor(user.id);
}
