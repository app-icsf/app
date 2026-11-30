// Tarjeta de publicación del feed de Comunidad.
import Link from "next/link";
import Avatar from "@/components/Avatar";
import DeletePostButton from "@/components/DeletePostButton";
import TierBadge from "@/components/TierBadge";
import { reactToPost } from "@/lib/actions";
import type { getCommunityFeed } from "@/lib/data";
import { isImage } from "@/lib/post-view";
import { timeAgo } from "@/lib/format";

type Post = Awaited<ReturnType<typeof getCommunityFeed>>[number];

export default function PostCard({ post, userId, path }: { post: Post; userId: string; path: string }) {
  const wall = `/comunidad/${post.community!.slug}#post-${post.id}`;
  const role = post.author.profile?.chapterRole ?? post.author.profile?.title;
  const question = post.kind === "QUESTION";
  const mine = post.reactions.some((r) => r.userId === userId && r.emoji === "👏");
  const emojis = [...new Set(post.reactions.map((r) => r.emoji))].join("");
  return (
    <article className="bg-surface-card rounded-2xl shadow-[0_2px_14px_rgba(11,25,44,0.08)] overflow-hidden">
      {post.title && <div className="h-1 bg-gradient-to-r from-ambassador-gold to-secondary" />}
      <div className="p-4 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={post.author.name} src={post.author.profile?.avatarUrl} size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-headline-sm text-[16px] font-bold text-on-surface truncate">{post.author.name}</span>
              <TierBadge tier={post.author.profile?.tier} />
            </div>
            <p className="font-label-sm text-label-sm text-text-muted truncate">{[post.community!.name, role].filter(Boolean).join(" • ")}</p>
          </div>
          <span className="shrink-0 font-label-sm text-label-sm text-text-muted">{timeAgo(post.createdAt)}</span>
        </div>
        {post.moderation === "REVIEW" && <span className="self-start rounded-full bg-honor-amber-soft text-on-tertiary-container font-label-sm text-label-sm px-2.5 py-1">En revisión</span>}
        {question ? (
          <div className="rounded-xl bg-surface-container-low p-3 flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary uppercase"><span className="material-symbols-outlined text-[16px]">forum</span>Pregunta a la comunidad</span>
            <p className="font-headline-sm text-[16px] leading-6 font-bold text-on-surface whitespace-pre-wrap">{post.body}</p>
          </div>
        ) : (
          <>
            {post.title && <p className="font-headline-sm text-headline-sm font-bold text-on-surface">{post.title}</p>}
            <p className="text-body-md text-on-surface-variant whitespace-pre-wrap leading-relaxed">{post.body}</p>
          </>
        )}
        {isImage(post.attachmentUrl) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.attachmentUrl!} alt="" className="w-full max-h-64 object-cover rounded-xl" />
        )}
        {post.replies.length > 0 && (
          <div className="rounded-xl bg-surface-container-low p-2.5 flex items-center gap-2.5">
            <div className="flex -space-x-2.5 shrink-0">
              {post.replies.slice(-3).map((r) => <Avatar key={r.id} name={r.author.name} src={r.author.profile?.avatarUrl} size={28} className="border-2 border-surface-container-low" />)}
            </div>
            <span className="flex-1 min-w-0 truncate font-label-md text-label-md text-secondary">{post.replies.length} {post.replies.length === 1 ? "respuesta" : "respuestas"}</span>
            <Link href={wall} className="shrink-0 rounded-lg bg-secondary text-on-secondary font-label-md text-label-md px-3.5 h-9 flex items-center">Aportar</Link>
          </div>
        )}
        <div className="flex items-center gap-4 pt-1 font-label-md text-label-md text-text-muted">
          <form action={async () => { "use server"; await reactToPost(post.id, "👏", path); }}>
            <button aria-label="Aplaudir" className={`flex items-center gap-1 min-h-[32px] ${mine ? "text-secondary" : ""}`}><span>{emojis || "👏"}</span>{post.reactions.length}</button>
          </form>
          <Link href={wall} className="flex items-center gap-1 min-h-[32px]"><span className="material-symbols-outlined text-[18px]">chat_bubble</span>{post.replies.length === 0 ? "Responder" : `${post.replies.length} comentarios`}</Link>
          {post.authorId === userId && <div className="ml-auto"><DeletePostButton postId={post.id} path={path} replies={post.replies.length} /></div>}
        </div>
      </div>
    </article>
  );
}
