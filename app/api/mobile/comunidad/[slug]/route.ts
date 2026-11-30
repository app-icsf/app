import { NextRequest, NextResponse } from "next/server";
import { getChapterWall } from "@/lib/data";
import { markCommunityRead } from "@/lib/community";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";

function groupFor(uid: string) {
  return (reactions: { emoji: string; userId: string; user: { name: string } }[]) =>
    [...new Set(reactions.map((r) => r.emoji))].map((emoji) => {
      const people = reactions.filter((r) => r.emoji === emoji);
      return { emoji, names: people.map((r) => r.user.name.split(" ")[0]), mine: people.some((r) => r.userId === uid) };
    });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { slug } = await ctx.params;
  try {
    const { community, posts, isMember } = await getChapterWall(slug, uid);
    await markCommunityRead(community.id, uid);
    const origin = publicOrigin(req);
    const group = groupFor(uid);
    return NextResponse.json({
      id: community.id,
      slug: community.slug,
      name: community.name,
      kind: community.kind,
      members: community._count.members,
      isMember,
      posts: posts.map((post) => ({
        replies: post.replies
          .filter((r) => r.moderation === "PUBLISHED" || r.authorId === uid)
          .map((r) => ({ id: r.id, body: r.body, authorName: r.author.name, createdAt: r.createdAt.toISOString(), reactionList: group(r.reactions) })),
        reactionList: group(post.reactions),
        id: post.id,
        title: post.title,
        body: post.body,
        moderation: post.moderation,
        createdAt: post.createdAt.toISOString(),
        authorName: post.author.name,
        authorSlug: post.author.profile?.slug ?? null,
        authorAvatar: post.author.profile?.avatarUrl ? new URL(post.author.profile.avatarUrl, origin).toString() : null,
        repliesCount: post.replies.length,
        reactions: post.reactions.length,
      })),
    });
  } catch {
    return NextResponse.json({ error: "No encontramos esta comunidad." }, { status: 404 });
  }
}
