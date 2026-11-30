// Forma en que la app recibe una publicación (muro de una comunidad y feed).
import { absoluteUrl } from "./mobile-auth";

type Reaction = { emoji: string; userId: string; user: { name: string } };
type Author = { name: string; profile: { slug: string; title: string | null; chapterRole: string | null; avatarUrl: string | null; tier: { name: string; colorKey: string } | null } | null };
type Entry = { id: string; body: string; authorId: string; moderation: string; createdAt: Date; author: Author; reactions: Reaction[] };
export type FeedPost = Entry & { kind: string; title: string | null; attachmentUrl: string | null; replies: Entry[] };

export const isImage = (url: string | null) => !!url && /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url);

export function postView(post: FeedPost, uid: string, origin: string, community: { slug: string; name: string }) {
  const group = (reactions: Reaction[]) =>
    [...new Set(reactions.map((r) => r.emoji))].map((emoji) => {
      const people = reactions.filter((r) => r.emoji === emoji);
      return { emoji, names: people.map((r) => r.user.name.split(" ")[0]), mine: people.some((r) => r.userId === uid) };
    });
  const who = (author: Author) => ({
    authorName: author.name,
    authorSlug: author.profile?.slug ?? null,
    authorAvatar: absoluteUrl(origin, author.profile?.avatarUrl),
    tier: author.profile?.tier?.name ?? null,
    tierColor: author.profile?.tier?.colorKey ?? null,
    authorRole: author.profile?.chapterRole ?? author.profile?.title ?? null,
  });
  const replies = post.replies.filter((r) => r.moderation === "PUBLISHED" || r.authorId === uid);
  return {
    id: post.id,
    kind: post.kind,
    mine: post.authorId === uid,
    title: post.title,
    body: post.body,
    moderation: post.moderation,
    createdAt: post.createdAt.toISOString(),
    community: community.name,
    communitySlug: community.slug,
    image: isImage(post.attachmentUrl) ? absoluteUrl(origin, post.attachmentUrl) : null,
    ...who(post.author),
    reactionList: group(post.reactions),
    reactions: post.reactions.length,
    repliesCount: replies.length,
    replies: replies.map((r) => ({ id: r.id, mine: r.authorId === uid, body: r.body, createdAt: r.createdAt.toISOString(), ...who(r.author), reactionList: group(r.reactions) })),
  };
}
