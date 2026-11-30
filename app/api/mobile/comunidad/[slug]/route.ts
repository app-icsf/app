import { NextRequest, NextResponse } from "next/server";
import { getChapterWall } from "@/lib/data";
import { markCommunityRead } from "@/lib/community";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";
import { postView } from "@/lib/post-view";

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const { slug } = await ctx.params;
  try {
    const { community, posts, isMember } = await getChapterWall(slug, uid);
    await markCommunityRead(community.id, uid);
    const origin = publicOrigin(req);
    return NextResponse.json({
      id: community.id,
      slug: community.slug,
      name: community.name,
      kind: community.kind,
      members: community._count.members,
      isMember,
      description: community.description,
      posts: posts.map((post) => postView(post, uid, origin, community)),
    });
  } catch {
    return NextResponse.json({ error: "No encontramos esta comunidad." }, { status: 404 });
  }
}
