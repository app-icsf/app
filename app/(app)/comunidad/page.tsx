import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getCommunityFeed, getCommunityHome } from "@/lib/data";
import { markCommunityRead } from "@/lib/community";
import PostCard from "@/components/PostCard";
import { joinCommunity } from "@/lib/actions";
import RootHeader from "@/components/RootHeader";
import SectionLabel from "@/components/SectionLabel";
import IconCircle from "@/components/IconCircle";
import EmptyState from "@/components/EmptyState";
import { communityArt } from "@/lib/art";

// Icono según el `kind` estructural de la comunidad (GENERAL/CHAPTER/TOPIC lo define el propio esquema,
// no es un catálogo editable) — el nombre y el conteo de miembros sí vienen siempre de BD.
const ICONS: Record<string, string> = { GENERAL: "public", CHAPTER: "flag", TOPIC: "groups" };

export default async function Comunidad({ searchParams }: { searchParams: Promise<{ espacio?: string }> }) {
  const user = await requireUser();
  const { espacio } = await searchParams;
  const { mine, discover, pending } = await getCommunityHome(user.id);

  const explore = espacio === "explorar";
  const selected = explore ? undefined : mine.find((m) => m.community.slug === espacio);
  const posts = explore ? [] : await getCommunityFeed(user.id, selected?.community.slug);
  if (selected) await markCommunityRead(selected.communityId, user.id);
  const path = selected ? `/comunidad?espacio=${selected.community.slug}` : "/comunidad";
  const members = selected ? selected.community._count.members : mine.reduce((n, m) => n + m.community._count.members, 0);
  const chip = (active: boolean) => `shrink-0 flex items-center gap-1.5 px-4 h-9 rounded-full font-label-md text-label-md ${active ? "bg-primary-container text-on-primary" : "bg-surface-container text-on-surface-variant"}`;

  return (
    <>
      <RootHeader userId={user.id} label="Comunidad" showSearch />
      <main className="flex-1 w-full bg-surface pt-16 pb-40">
        <nav aria-label="Espacios" className="flex gap-2 overflow-x-auto scrollbar-none px-margin py-3">
          <Link href="/comunidad" className={chip(!explore && !selected)}>Todos</Link>
          {mine.map((m) => (
            <Link key={m.communityId} href={`/comunidad?espacio=${m.community.slug}`} className={chip(selected?.communityId === m.communityId)}>
              {communityArt(m.community.slug) && <img src={communityArt(m.community.slug)!} alt="" className="w-6 h-6 -ml-2.5 rounded-full object-cover" />}
              {m.community.name}
              {m.unread > 0 && selected?.communityId !== m.communityId && <span aria-label={`${m.unread} sin leer`} className="min-w-5 h-5 px-1 rounded-full bg-secondary text-on-secondary text-[11px] flex items-center justify-center">{m.unread > 99 ? "99+" : m.unread}</span>}
            </Link>
          ))}
          <Link href="/comunidad?espacio=explorar" className={chip(explore)}><span className="material-symbols-outlined text-[16px]">add</span>Explorar</Link>
        </nav>
        <div className="flex flex-col w-full px-margin pb-6 gap-y-space-md">
          <div className="bg-gradient-to-br from-primary-container via-[#132238] to-secondary rounded-2xl p-space-md flex items-start justify-between gap-3 shadow-[0_10px_24px_-8px_rgba(0,72,225,0.45)]">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-1.5 font-label-sm text-label-sm uppercase tracking-wider text-tertiary-fixed"><span className="w-2 h-2 rounded-full bg-ambassador-gold" />{selected ? selected.community.name : "Foro de Oratoria & Liderazgo"}</p>
              <p className="font-headline-sm text-headline-sm font-bold text-white">{members} {selected ? "miembros" : "miembros en tus espacios"}</p>
              <p className="font-body-sm text-body-sm text-surface-container-highest">{selected?.community.description ?? "Espacio colegiado para directores, embajadores y oradores acreditados ICSF."}</p>
            </div>
            <Link href={selected ? `/comunidad/${selected.community.slug}` : "/comunidad?espacio=explorar"} aria-label={selected ? "Abrir el muro" : "Explorar espacios"} className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0">
              {communityArt(selected?.community.slug)
                ? <img src={communityArt(selected?.community.slug)!} alt="" className="w-full h-full rounded-full object-cover" />
                : <span className="material-symbols-outlined text-[22px]">{selected ? "forum" : "groups"}</span>}
            </Link>
          </div>

          {!explore && (
            <>
              {posts.map((post) => <PostCard key={post.id} post={post} userId={user.id} path={path} />)}
              {posts.length === 0 && <EmptyState art="publicaciones">Aún no hay publicaciones. Sé la primera persona en escribir.</EmptyState>}
            </>
          )}

          {explore && (
            <>
              <Link href="/comunidad/proponer" className="h-11 rounded-xl bg-surface-card card-elevated text-on-surface font-label-md flex items-center justify-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]">group_add</span> Proponer grupo
              </Link>
          {pending.length > 0 && (
            <section className="space-y-2">
              <SectionLabel>En revisión</SectionLabel>
              {pending.map((m) => (
                <div key={m.communityId} className="bg-honor-amber-soft rounded-xl p-3.5">
                  <p className="font-label-lg text-on-surface">{m.community.name}</p>
                  <p className="text-body-sm text-on-tertiary-container">Pendiente de Representante o Federación</p>
                </div>
              ))}
            </section>
          )}

          <Link href="/preguntar" className="bg-primary-container rounded-xl p-space-md flex items-center justify-between gap-3 text-inverse-on-surface">
            <div><p className="font-label-lg text-label-lg">¿Tienes una consulta rápida?</p><p className="text-body-sm text-body-sm text-on-primary-container mt-0.5">Resuelve dudas de membresía, eventos o credenciales</p></div>
            <span className="shrink-0 px-3 h-9 rounded-lg bg-secondary text-on-secondary text-label-md font-label-md flex items-center">Preguntar</span>
          </Link>

          {discover.length > 0 && (
            <section className="space-y-space-sm">
              <SectionLabel>Descubrir Comunidades</SectionLabel>
              <p className="text-body-sm text-body-sm text-on-surface-variant -mt-2">Conecta con nodos locales y círculos temáticos</p>
              <div className="space-y-2.5">
                {discover.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 bg-surface-card rounded-xl p-space-sm card-elevated">
                    {communityArt(c.slug)
                      ? <img src={communityArt(c.slug)!} alt="" className="w-12 h-12 shrink-0 rounded-full object-cover" />
                      : <IconCircle icon={ICONS[c.kind] ?? "groups"} tone="neutral" />}
                    <div className="min-w-0 flex-1"><p className="font-label-lg text-label-lg text-on-surface truncate">{c.name}</p><p className="text-body-sm text-body-sm text-on-surface-variant">{c.kind === "CHAPTER" ? "Capítulo oficial" : "Grupo temático"} · {c._count.members} miembros</p></div>
                    <form action={async () => { "use server"; await joinCommunity(c.id, "/comunidad"); }}>
                      <button className="shrink-0 px-4 h-9 rounded-full bg-primary-container text-on-primary text-label-md font-label-md">Unirse</button>
                    </form>
                  </div>
                ))}
              </div>
            </section>
          )}
            </>
          )}
          <p className="text-body-sm text-body-sm text-outline text-center pt-2">Diálogos constructivos bajo el Código de Honor y Ética de ICSF.</p>
        </div>
        <div className="fixed bottom-24 inset-x-0 z-40 flex justify-center pointer-events-none">
          <Link href="/comunidad/publicar" className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-primary-container text-on-primary pl-2.5 pr-5 h-14 font-label-lg text-label-lg shadow-[0_10px_24px_-6px_rgba(14,28,47,0.5)]">
            <span className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center"><span className="material-symbols-outlined text-[20px]">edit_note</span></span>
            Iniciar conversación
          </Link>
        </div>
      </main>
    </>
  );
}
