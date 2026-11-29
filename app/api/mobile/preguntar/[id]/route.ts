import { NextRequest, NextResponse } from "next/server";
import { getQuestion } from "@/lib/data";
import { ASSISTANT_EMAIL } from "@/lib/openai";
import { readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const question = await getQuestion((await ctx.params).id);
  // En revisión solo la ve quien la escribió.
  if (!question || (question.moderation !== "PUBLISHED" && question.authorId !== uid)) {
    return NextResponse.json({ error: "No encontramos la pregunta." }, { status: 404 });
  }
  return NextResponse.json({
    body: question.body,
    authorName: question.author.name,
    createdAt: question.createdAt.toISOString(),
    topics: question.topics.map((t) => t.topic.name),
    replies: question.replies
      .filter((r) => r.moderation === "PUBLISHED")
      .map((r) => ({
        body: r.body,
        authorName: r.author.email === ASSISTANT_EMAIL ? "Asistente ICSF" : r.author.name,
        assistant: r.author.email === ASSISTANT_EMAIL,
        createdAt: r.createdAt.toISOString(),
      })),
  });
}
