import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getHomeFeed } from "@/lib/data";
import { celebrate, toggleRsvp } from "@/lib/actions";
import RootHeader from "@/components/RootHeader";
import Avatar from "@/components/Avatar";
import TierBadge from "@/components/TierBadge";
import Highlight, { roundAction } from "@/components/Highlight";
import ProgressBar from "@/components/ProgressBar";
import { timeAgo, dayMonth, clockTime } from "@/lib/format";

export default async function Inicio({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const {
    me, birthdayToday, newMember, publication, threads, event, myRsvp, suggestion,
    academy, agenda, memberCount, credential, unlockCount, goingCount,
  } = await getHomeFeed(user.id);
  const first = (me.user.name ?? user.name ?? "").split(" ")[0] || "colega";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const hoyCards = [birthdayToday, newMember, publication].filter(Boolean);
  const { enrollment, progressPct, nextModule, doneModules, totalModules } = academy;
  const liveEvent = event;

  return (
    <>
      <RootHeader userId={user.id} label="Inicio" />
      <main className="flex-1 w-full bg-surface pt-16 pb-28">
        <div className="flex flex-col w-full pb-6">
          {error === "forbidden" && <p role="alert" className="mx-margin mt-3 rounded-lg bg-error-container text-on-error-container text-body-sm p-3">No tienes permiso para esa acción.</p>}

          <section className="px-margin pt-space-md pb-space-xs flex flex-col gap-space-sm">
            <div className="flex items-center justify-between">
              <div className="flex flex-col min-w-0">
                <span className="text-on-surface-variant font-label-md text-label-md uppercase tracking-wider">Membresía Oficial</span>
                <h1 className="text-on-surface font-headline-lg text-headline-lg tracking-tight font-bold">{greeting}, {first}</h1>
              </div>
              <div className="relative shrink-0 ml-3">
                <div className="rounded-full p-[3px] bg-primary-fixed">
                  <Avatar name={me.user.name} src={me.avatarUrl} size={66} />
                </div>
                {credential && (
                  <Link href="/yo/credencial" aria-label="Miembro certificado. Ver credencial" className="absolute -right-0.5 -bottom-0.5 w-7 h-7 rounded-full bg-secondary border-2 border-surface flex items-center justify-center">
                    <span className="material-symbols-outlined filled text-on-secondary text-[17px]">verified</span>
                  </Link>
                )}
              </div>
            </div>
            <div className="flex items-center gap-space-xs flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-honor-amber-soft text-on-tertiary-container font-label-sm text-label-sm shadow-sm">
                <span className="material-symbols-outlined filled text-[15px] text-ambassador-gold">military_tech</span>
                {me.title ?? me.tier?.name ?? "Miembro ICSF"} • Miembro Acreditado
              </span>
              {credential && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-[13px]">fingerprint</span>
                  {credential.number}
                </span>
              )}
            </div>
          </section>

          <section className="px-margin py-space-sm">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-surface-card rounded-xl p-3 card-elevated flex flex-col items-start justify-between min-h-[92px]">
                <div className="w-7 h-7 rounded-lg bg-surface-container-high flex items-center justify-center">
                  <span className="material-symbols-outlined text-secondary text-[16px]">mic</span>
                </div>
                <div>
                  <span className="text-on-surface font-headline-md text-headline-md font-bold block leading-none">{goingCount}</span>
                  <span className="text-text-muted font-label-sm text-label-sm mt-1 block">Sesiones</span>
                </div>
              </div>
              <div className="bg-surface-card rounded-xl p-3 card-elevated flex flex-col items-start justify-between min-h-[92px]">
                <div className="w-7 h-7 rounded-lg bg-surface-container-highest flex items-center justify-center">
                  <span className="material-symbols-outlined text-stage-electric-blue text-[16px]">public</span>
                </div>
                <div>
                  <span className="text-on-surface font-headline-md text-headline-md font-bold block leading-none">{memberCount}</span>
                  <span className="text-text-muted font-label-sm text-label-sm mt-1 block">Red activa</span>
                </div>
              </div>
              <div className="bg-surface-card rounded-xl p-3 card-elevated flex flex-col items-start justify-between min-h-[92px]">
                <div className="w-7 h-7 rounded-lg bg-honor-amber-soft flex items-center justify-center">
                  <span className="material-symbols-outlined text-ambassador-gold text-[16px]">stars</span>
                </div>
                <div>
                  <span className="text-on-surface font-headline-md text-headline-md font-bold block leading-none">{unlockCount}</span>
                  <span className="text-text-muted font-label-sm text-label-sm mt-1 block">Score ICSF</span>
                </div>
              </div>
            </div>
          </section>

          <section className="px-margin pt-space-sm pb-space-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <Link href="/yo/credencial" className="bg-surface-card hover:bg-surface-container-low transition-colors rounded-xl p-3 flex flex-col items-center text-center gap-2 shadow-[0_2px_6px_rgba(11,25,44,0.04)] active:scale-95">
                <div className="w-10 h-10 rounded-full bg-honor-amber-soft flex items-center justify-center">
                  <span className="material-symbols-outlined text-ambassador-gold text-[22px]">badge</span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface font-semibold leading-tight">Credencial Verificada</span>
              </Link>
              <Link href="/academy" className="bg-surface-card hover:bg-surface-container-low transition-colors rounded-xl p-3 flex flex-col items-center text-center gap-2 shadow-[0_2px_6px_rgba(11,25,44,0.04)] active:scale-95">
                <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center">
                  <span className="material-symbols-outlined text-secondary text-[22px]">school</span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface font-semibold leading-tight">ICSF Academy</span>
              </Link>
              <Link href="/eventos" className="bg-surface-card hover:bg-surface-container-low transition-colors rounded-xl p-3 flex flex-col items-center text-center gap-2 shadow-[0_2px_6px_rgba(11,25,44,0.04)] active:scale-95">
                <div className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center">
                  <span className="material-symbols-outlined text-stage-electric-blue text-[22px]">event_available</span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface font-semibold leading-tight">Próxima Sesión</span>
              </Link>
            </div>
          </section>

          {(liveEvent || hoyCards.length > 0) && (
            <section className="px-margin pt-space-sm pb-space-xs flex flex-col gap-space-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-stage-electric-blue" />Hoy en la Federación</h2>
                <Link href="/eventos" className="font-label-md text-label-md text-secondary flex items-center shrink-0">Agenda global<span className="material-symbols-outlined text-[18px]">chevron_right</span></Link>
              </div>

              {liveEvent && (
                <div className="bg-surface-card rounded-2xl shadow-[0_2px_12px_rgba(11,25,44,0.07)] overflow-hidden">
                  <Link href="/eventos" className="relative block h-48 bg-gradient-to-br from-primary-container to-secondary">
                    {liveEvent.coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={liveEvent.coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-primary-container via-primary-container/30 to-transparent" />
                    <div className="absolute top-3 left-4 flex gap-2">
                      <span className="rounded-full bg-error text-on-error font-label-sm text-label-sm px-3 py-1 uppercase">{liveEvent.startsAt.toDateString() === new Date().toDateString() ? "Hoy" : "Próximo"}</span>
                      <span className="rounded-full bg-primary-container/80 text-on-primary font-label-sm text-label-sm px-3 py-1">{liveEvent._count.rsvps} {liveEvent._count.rsvps === 1 ? "confirmado" : "confirmados"}</span>
                    </div>
                    <div className="absolute left-4 right-4 bottom-3">
                      <p className="font-label-sm text-label-sm text-inverse-primary uppercase">{liveEvent.category?.name ?? "Agenda ICSF"} · {dayMonth(liveEvent.startsAt).day} {dayMonth(liveEvent.startsAt).month} · {clockTime(liveEvent.startsAt)}</p>
                      <p className="font-headline-sm text-headline-sm text-on-primary font-bold line-clamp-2">{liveEvent.title}</p>
                    </div>
                  </Link>
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {liveEvent.rsvps.length > 0 && (
                        <div className="flex -space-x-3 shrink-0">
                          {liveEvent.rsvps.map((r) => <Avatar key={r.userId} name={r.user.name} src={r.user.profile?.avatarUrl} size={36} className="border-2 border-surface-card" />)}
                        </div>
                      )}
                      <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        {liveEvent.rsvps.length === 0 ? liveEvent.location ?? "Sé el primero en confirmar" : liveEvent.rsvps[0].user.name.split(" ")[0] + (liveEvent._count.rsvps > 1 ? ` y ${liveEvent._count.rsvps - 1} más` : "")}
                      </span>
                    </div>
                    <form action={async () => { "use server"; await toggleRsvp(liveEvent.id, "INTERESTED", "/"); }}>
                      <button className="shrink-0 bg-secondary text-on-secondary rounded-lg px-4 h-11 font-label-lg text-label-lg flex items-center gap-1.5 active:scale-95 transition-all">
                        <span className="material-symbols-outlined text-[18px]">{myRsvp ? "check_circle" : "play_circle"}</span>{myRsvp ? "Anotado" : "Ingresar"}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {birthdayToday && (
                <Highlight icon="cake" kicker="Cumpleaños" place={birthdayToday.city} title={birthdayToday.user.name} subtitle="Cumple años hoy">
                  <form action={async () => { "use server"; await celebrate(birthdayToday.userId, "/"); }}><button aria-label="Felicitar" className={roundAction}><span className="material-symbols-outlined text-[22px]">celebration</span></button></form>
                </Highlight>
              )}
              {newMember && (
                <Highlight icon="workspace_premium" kicker="Hito de la red" place={newMember.profile?.city} title={`${newMember.name} se unió a la federación`} subtitle={`¡Dale la bienvenida a ${newMember.name.split(" ")[0]}!`}>
                  <Link aria-label="Dar bienvenida" href={newMember.profile ? `/miembros/${newMember.profile.slug}` : "/descubrir"} className={roundAction}><span className="material-symbols-outlined text-[22px]">waving_hand</span></Link>
                </Highlight>
              )}
              {publication && (
                <Highlight icon="campaign" kicker="Publicación" place={null} title={publication.title ?? publication.body} subtitle={publication.author.name}>
                  <Link aria-label="Ver publicación" href="/comunidad" className={roundAction}><span className="material-symbols-outlined text-[22px]">arrow_forward</span></Link>
                </Highlight>
              )}
            </section>
          )}

          {enrollment && (
            <section className="px-margin py-space-sm flex flex-col gap-space-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Certificación en Progreso</h2>
                <Link href="/academy/ruta" className="font-label-md text-label-md text-secondary shrink-0">Ver programa</Link>
              </div>
              <div className="bg-surface-card rounded-2xl shadow-[0_2px_12px_rgba(11,25,44,0.07)] p-space-md flex flex-col gap-space-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-md bg-surface-container-high text-secondary font-label-sm text-label-sm uppercase px-2.5 py-1">Especialización</span>
                      {nextModule && <span className="font-label-sm text-label-sm text-text-muted">Módulo {nextModule.position} de {totalModules}</span>}
                    </div>
                    <p className="font-headline-md text-headline-md text-on-surface font-bold mt-1.5">{enrollment.program.title}</p>
                    <p className="font-body-sm text-body-sm text-text-muted truncate">{nextModule ? `Capítulo actual: ${nextModule.title}` : "Programa en curso"}</p>
                  </div>
                  <div className="shrink-0 w-16 h-16 rounded-full flex items-center justify-center" style={{ background: `conic-gradient(#0048e1 ${progressPct * 3.6}deg, #e2e7ff 0)` }}>
                    <span className="w-[52px] h-[52px] rounded-full bg-surface-card flex items-center justify-center font-label-lg text-label-lg text-on-surface font-bold">{progressPct}%</span>
                  </div>
                </div>
                <ProgressBar percent={progressPct} height="h-2" />
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 font-body-sm text-body-sm text-text-muted min-w-0"><span className="material-symbols-outlined text-[18px]">task_alt</span>{doneModules} de {totalModules} módulos completados</span>
                  <Link href="/academy/ruta" className="shrink-0 bg-secondary text-on-secondary rounded-lg px-4 h-11 font-label-lg text-label-lg flex items-center gap-1.5"><span className="material-symbols-outlined text-[20px]">play_circle</span>Reanudar módulo</Link>
                </div>
              </div>
            </section>
          )}

          {agenda.length > 0 && (
            <section className="px-margin pt-space-xs pb-space-md flex flex-col gap-space-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Agenda &amp; Conferencias</h2>
                <Link href="/eventos" className="font-label-sm text-label-sm text-stage-electric-blue font-semibold">Ver Calendario</Link>
              </div>
              <div className="flex flex-col gap-2.5">
                {agenda.map((e, i) => {
                  const { day, month } = dayMonth(e.startsAt);
                  return (
                    <Link key={e.id} href="/eventos" className="bg-surface-card rounded-xl p-3.5 card-elevated flex items-center gap-3">
                      <div className={`w-12 h-14 rounded-lg flex flex-col items-center justify-center shrink-0 ${i === 1 ? "bg-honor-amber-soft" : "bg-surface-container-high"}`}>
                        <span className={`font-label-sm text-label-sm uppercase font-bold ${i === 1 ? "text-ambassador-gold" : "text-secondary"}`}>{month}</span>
                        <span className="font-headline-md text-headline-md font-bold text-on-surface leading-none">{day}</span>
                      </div>
                      <div className="flex flex-col min-w-0 flex-grow">
                        <span className="font-label-sm text-label-sm text-text-muted">{clockTime(e.startsAt)} · {e.category?.name ?? "Evento"}</span>
                        <h3 className="font-label-lg text-label-lg text-on-surface font-bold truncate">{e.title}</h3>
                        <span className="font-body-sm text-body-sm text-on-surface-variant truncate">{e.location}</span>
                      </div>
                      <span className="shrink-0 w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface">
                        <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {threads.length > 0 && (
            <section className="px-margin py-space-sm flex flex-col gap-space-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold shrink-0">Comunidad Activa</h2>
                  {threads[0].community && <span className="rounded-full bg-surface-container text-secondary font-label-sm text-label-sm px-2.5 py-1 truncate">{threads[0].community.name}</span>}
                </div>
                <Link href="/comunidad" className="font-label-md text-label-md text-secondary shrink-0">Explorar foros</Link>
              </div>
              {threads.map((t) => (
                <Link key={t.id} href="/comunidad" className="bg-surface-card rounded-2xl shadow-[0_2px_12px_rgba(11,25,44,0.07)] p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={t.author.name} src={t.author.profile?.avatarUrl} size={40} />
                    <span className="font-label-lg text-label-lg text-on-surface truncate">{t.author.name}</span>
                    <TierBadge tier={t.author.profile?.tier} />
                    <span className="ml-auto shrink-0 font-label-sm text-label-sm text-text-muted">{timeAgo(t.createdAt)}</span>
                  </div>
                  <p className="font-body-lg text-body-lg font-bold text-on-surface leading-snug line-clamp-3">{t.body}</p>
                  <div className="flex items-center gap-4 font-label-md text-label-md">
                    <span className="flex items-center gap-1 text-secondary"><span className="material-symbols-outlined text-[18px]">chat_bubble</span>{t._count.replies} {t._count.replies === 1 ? "respuesta" : "respuestas"}</span>
                    <span className="flex items-center gap-1 text-text-muted"><span className="material-symbols-outlined text-[18px]">thumb_up</span>{t._count.reactions} {t._count.reactions === 1 ? "apoyo" : "apoyos"}</span>
                    {t.topics[0] && <span className="ml-auto rounded-md bg-surface-container-low text-on-surface-variant px-2.5 py-1 truncate">#{t.topics[0].topic.name}</span>}
                  </div>
                </Link>
              ))}
            </section>
          )}

          {suggestion && (
            <section className="px-margin space-y-space-sm pb-2">
              <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Alguien que quizá deberías conocer</h2>
              <div className="bg-surface-card rounded-xl p-space-md card-elevated space-y-4">
                <div className="flex items-center gap-3.5">
                  <Avatar name={suggestion.user.name} size={64} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap"><h3 className="text-headline-sm font-headline-sm font-bold text-on-surface">{suggestion.user.name}</h3><TierBadge tier={suggestion.tier} /></div>
                    <p className="text-body-sm font-body-sm text-on-surface-variant flex items-center gap-1 mt-0.5"><span className="material-symbols-outlined text-[14px]">location_on</span>{[suggestion.city, suggestion.country].filter(Boolean).join(", ")}</p>
                    <p className="text-label-md font-label-md text-on-surface mt-1">{suggestion.topics.map((t) => t.topic.name).join(" · ")}</p>
                    <p className="text-body-sm text-on-surface-variant mt-2">{(() => {
                      const shared = suggestion.topics.filter((t) => me.topics.some((m) => m.topicId === t.topicId)).map((t) => t.topic.name);
                      const bits = [
                        shared.length ? `Comparten ${shared.slice(0, 2).join(" y ")}` : null,
                        me.chapter ? `capítulo ${me.chapter.name}` : null,
                      ].filter(Boolean);
                      return bits.length ? `${bits.join(", ")}.` : "Coinciden en la red ICSF.";
                    })()}</p>
                  </div>
                </div>
                <Link href={`/miembros/${suggestion.slug}`} className="w-full h-11 rounded-lg bg-surface-container-lowest hover:bg-surface-container-low text-on-surface text-label-md font-label-md transition-all active:scale-[0.99] flex items-center justify-center card-elevated border border-border-subtle">Conocer perfil</Link>
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
