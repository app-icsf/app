import { NextRequest, NextResponse } from "next/server";
import { getCommunityFeed } from "@/lib/data";
import { readMobileUser, publicOrigin } from "@/lib/mobile-auth";
import { postView } from "@/lib/post-view";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const origin = publicOrigin(req);
  const posts = await getCommunityFeed(uid);
  return NextResponse.json({ posts: posts.map((post) => postView(post, uid, origin, post.community!)) });
}
