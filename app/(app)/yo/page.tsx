import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getAchievementsHome, getIncomingConnections, getMyProfile, getAcademyHome, getCredential } from "@/lib/data";
import { respondToConnection } from "@/lib/actions";
import RootHeader from "@/components/RootHeader";
import SignOutButton from "@/components/SignOutButton";
import ProgressBar from "@/components/ProgressBar";
import IconCircle from "@/components/IconCircle";
import Avatar from "@/components/Avatar";
import { pct, longDate } from "@/lib/format";
import BadgeGrid from "@/components/BadgeGrid";
import TestNoticeButtons from "@/components/TestNoticeButtons";
import { federationVerifyUrl } from "@/lib/verify-links";

export default async function Yo() {
  const user = await requireUser();
  const [{ families, totalUnlocked }, profile, incoming, academy, credential] = await Promise.all([
    getAchievementsHome(user.id),
    getMyProfile(user.id),
    getIncomingConnections(user.id),
    getAcademyHome(user.id),
    getCredential(user.id),
  ]);
  const isAdmin = user.role === "admin" || user.perms.includes("users.write");
  const isRep = user.role === "country_rep";
  const totalBadges = families.reduce((n, f) => n + f.achievements.length, 0);

  return (
    <>
      <RootHeader userId={user.id} label="Yo" />
      <main className="flex-1 w-full bg-surface pt-16 pb-28">
        <div className="flex flex-col w-full px-margin pb-6 gap-y-space-md">
          <div className="pt-space-md space-y-3">
            <div className="flex items-start gap-3">
              <Avatar name={profile.user.name} src={profile.avatarUrl} size={64} />
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-honor-amber-soft text-on-tertiary-container font-label-sm text-label-sm">
                  <span className="material-symbols-outlined filled text-[14px] text-ambassador-gold">verified</span>
                  {credential?.title ?? profile.tier?.name ?? "Miembro ICSF"}
                </span>
                <h1 className="text-headline-lg font-headline-lg text-on-surface tracking-tight font-bold mt-1">{profile.user.name}</h1>
                <p className="text-body-md font-body-md text-on-surface-variant">{profile.title ?? "Tu crecimiento, impacto y aportes a la red ICSF."}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Link href="/yo/editar" className="h-10 px-4 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md flex items-center">Editar perfil</Link>
              <Link href="/yo/credencial" className="h-10 px-4 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-ambassador-gold">badge</span> Credencial
              </Link>
            </div>
            <Link href="/puente" className="h-11 rounded-lg border border-border-subtle bg-surface-container-lowest text-on-surface font-label-md text-label-md flex items-center justify-center gap-1.5">
              <span className="material-symbols-outlined text-[18px] text-secondary">phonelink_ring</span>
              Probar puente del teléfono
            </Link>
          </div>

          {isAdmin && <TestNoticeButtons />}

          {incoming.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-headline-sm text-headline-sm font-bold">Solicitudes de conexión</h2>
              {incoming.map((c) => (
                <div key={c.id} className="bg-surface-card rounded-xl p-3.5 card-elevated flex items-center gap-3">
                  <Avatar name={c.from.user.name} size={40} />
                  <div className="min-w-0 flex-1"><p className="font-label-lg text-label-lg text-on-surface truncate">{c.from.user.name}</p><p className="text-body-sm text-body-sm text-on-surface-variant truncate">{c.from.title}</p></div>
                  <form action={async () => { "use server"; await respondToConnection(c.id, true, "/yo"); }}>
                    <button className="h-9 px-3 rounded-lg bg-secondary text-on-secondary text-label-sm">Aceptar</button>
                  </form>
                  <form action={async () => { "use server"; await respondToConnection(c.id, false, "/yo"); }}>
                    <button className="h-9 px-3 rounded-lg bg-surface-container text-on-surface text-label-sm">Rechazar</button>
                  </form>
                </div>
              ))}
            </section>
          )}

          {academy.enrollment && (
            <Link href="/academy" className="block bg-surface-card rounded-xl p-space-md card-elevated space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm text-text-muted uppercase tracking-wider">ICSF Academy</span>
                <span className="font-label-md text-label-md text-stage-electric-blue font-bold">{academy.progressPct}%</span>
              </div>
              <p className="font-headline-sm text-headline-sm font-bold text-on-surface">{academy.enrollment.program.title}</p>
              <ProgressBar percent={academy.progressPct} height="h-2" />
              <p className="text-label-sm text-on-surface-variant">{academy.nextModule ? `Continuar: ${academy.nextModule.title}` : "Programa activo"}</p>
            </Link>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <Link href="/eventos" className="bg-surface-card rounded-xl p-3 flex flex-col items-center text-center gap-1.5 card-elevated">
              <span className="material-symbols-outlined text-stage-electric-blue text-[22px]">event</span>
              <span className="font-label-sm text-label-sm font-semibold">Eventos</span>
            </Link>
            <Link href="/academy" className="bg-surface-card rounded-xl p-3 flex flex-col items-center text-center gap-1.5 card-elevated">
              <span className="material-symbols-outlined text-secondary text-[22px]">school</span>
              <span className="font-label-sm text-label-sm font-semibold">Academy</span>
            </Link>
            <Link href="/yo/credencial" className="bg-surface-card rounded-xl p-3 flex flex-col items-center text-center gap-1.5 card-elevated">
              <span className="material-symbols-outlined text-ambassador-gold text-[22px]">badge</span>
              <span className="font-label-sm text-label-sm font-semibold">Credencial</span>
            </Link>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-headline-sm font-bold">Logros</h2>
              <span className="font-label-md text-label-md text-on-surface-variant">{totalUnlocked} de {totalBadges} insignias</span>
            </div>
            <ProgressBar percent={pct(totalUnlocked, totalBadges)} height="h-2" />
            {families.map((f) => {
              const unlocked = f.achievements.filter((a) => a.unlocks.length).length;
              return (
                <div key={f.id} className="bg-surface-card rounded-xl p-space-md card-elevated space-y-3">
                  <Link href={`/yo/logros/${f.slug}`} className="flex items-center gap-3">
                    <IconCircle icon={f.icon} tone="primary" />
                    <div className="min-w-0 flex-1"><p className="font-label-lg text-label-lg text-on-surface">{f.name}</p><p className="text-body-sm text-body-sm text-on-surface-variant">{f.description}</p></div>
                    <p className="shrink-0 font-label-lg text-label-lg text-secondary">{unlocked}/{f.achievements.length}</p>
                    <span className="material-symbols-outlined text-outline" aria-hidden>chevron_right</span>
                  </Link>
                  <BadgeGrid
                    family={f.name}
                    badges={f.achievements.map((a) => ({
                      id: a.id,
                      name: a.name,
                      emoji: a.emoji,
                      image: a.image,
                      unlocked: a.unlocks.length > 0,
                      how: a.description ?? "",
                      done: a.done ?? "",
                      hint: a.hint,
                      percent: pct(a.count, a.goal),
                      date: a.unlocks[0] ? longDate(a.unlocks[0].unlockedAt) : null,
                    }))}
                  />
                </div>
              );
            })}
          </section>

          <section className="space-y-2">
            <h2 className="font-headline-sm text-headline-sm font-bold">Ajustes</h2>
            <Link href="/yo/editar" className="flex items-center gap-3 bg-surface-card rounded-xl p-3.5 card-elevated">
              <span className="material-symbols-outlined text-secondary">manage_accounts</span>
              <span className="flex-1 font-label-lg text-label-lg">Datos de perfil</span>
              <span className="material-symbols-outlined text-outline">chevron_right</span>
            </Link>
            {credential && (
              <a href={federationVerifyUrl(credential.number) ?? `/credencial/verificar/${credential.verifyCode}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-surface-card rounded-xl p-3.5 card-elevated">
                <span className="material-symbols-outlined text-ambassador-gold">verified_user</span>
                <span className="flex-1 font-label-lg text-label-lg">Verificación pública</span>
                <span className="material-symbols-outlined text-outline">chevron_right</span>
              </a>
            )}
            {(isAdmin || isRep) && (
              <Link href="/admin" className="flex items-center gap-3 bg-primary-container text-on-primary rounded-xl p-3.5">
                <span className="material-symbols-outlined">admin_panel_settings</span>
                <span className="flex-1 font-label-lg text-label-lg">{isRep && !isAdmin ? "Panel de representante" : "Portal administrativo"}</span>
                <span className="material-symbols-outlined">chevron_right</span>
              </Link>
            )}
          </section>
          <SignOutButton />
          <p className="text-center text-label-sm text-outline leading-relaxed">
            Desarrollado por: Iván Fernández.<br />
            Todos los derechos reservados - {new Date().getFullYear()}.<br />
            Uso autorizado a la International Coaching &amp; Speaker Federation.
          </p>
        </div>
      </main>
    </>
  );
}
