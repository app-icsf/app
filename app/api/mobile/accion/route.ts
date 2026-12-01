import { NextRequest, NextResponse } from "next/server";
import { awardBadges } from "@/lib/badges";
import { z } from "zod";
import { db } from "@/lib/db";
import { getMyProfile } from "@/lib/data";
import { changedStable, clearLocalCache } from "@/lib/local-cache";
import { notify } from "@/lib/notify";
import { deleteOwnPost } from "@/lib/post-delete";
import { slugify } from "@/lib/slug";
import { moderateText, REVIEW_NOTICE } from "@/lib/openai";
import { notifyQuestion, notifyReply, questionCommunityId, replyTarget } from "@/lib/community";
import { mobileCan, readMobileUser } from "@/lib/mobile-auth";

export const maxDuration = 60;

// Escrituras de la app nativa. Cada rama repite las reglas de su server action en lib/actions.ts.
const id = z.string().min(1);
const text = (max: number) => z.string().trim().min(1).max(max);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

const body = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("responderConexion"), connectionId: id, accept: z.boolean() }),
  z.object({ accion: z.literal("reaccionar"), postId: id, emoji: z.enum(["👏", "💡", "🔥", "🎯", "🙌"]) }),
  z.object({ accion: z.literal("eliminarPublicacion"), postId: id }),
  z.object({ accion: z.literal("muro"), communityId: id, body: text(4000) }),
  z.object({ accion: z.literal("responder"), postId: id, body: text(4000) }),
  z.object({ accion: z.literal("proponerGrupo"), name: text(120), description: z.string().trim().max(1000).optional() }),
  z.object({ accion: z.literal("felicitar"), slug: id }),
  z.object({ accion: z.literal("preguntar"), body: text(280), communityId: z.string().optional(), scopeId: z.string().optional(), topicIds: z.array(id).max(10).optional() }),
  z.object({ accion: z.literal("proponerEvento"), title: text(200), description: z.string().trim().max(4000).optional(), categoryId: z.string().optional(), proposedDate: day }),
  z.object({ accion: z.literal("completarLeccion"), lessonId: id }),
  z.object({ accion: z.literal("inscribir"), programId: id }),
  z.object({ accion: z.literal("viaje"), city: text(80), country: z.string().trim().max(80).optional(), activityTypeId: z.string().optional(), happenedAt: day }),
]);

class Rejected extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const reviewers = (keys: string[], except?: string) =>
  db.user.findMany({ where: { role: { key: { in: keys } }, ...(except ? { id: { not: except } } : {}) }, select: { id: true } });

async function sendToReview(authorId: string, excerpt: string) {
  for (const r of await reviewers(["admin", "country_rep"], authorId)) {
    await notify(r.id, "COMMUNITY", "Texto en revisión", excerpt.slice(0, 160), "/admin/revision");
  }
}

async function run(uid: string, input: z.infer<typeof body>): Promise<Record<string, unknown>> {
  const need = async (permission: Parameters<typeof mobileCan>[1]) => {
    if (!(await mobileCan(uid, permission))) throw new Rejected("No tienes permiso para esa acción.", 403);
  };
  const myName = async () => (await db.user.findUniqueOrThrow({ where: { id: uid }, select: { name: true } })).name;

  switch (input.accion) {
    case "responderConexion": {
      const me = await getMyProfile(uid);
      const conn = await db.connection.findUnique({ where: { id: input.connectionId }, include: { from: true } });
      if (!conn || conn.toId !== me.id) throw new Rejected("Esa solicitud ya no existe.", 404);
      if (input.accept) {
        await db.connection.update({ where: { id: conn.id }, data: { status: "ACCEPTED" } });
        await awardBadges(conn.from.userId, uid);
        await notify(conn.from.userId, "COMMUNITY", `${await myName()} aceptó tu conexión`, undefined, `/miembros/${me.slug}`);
      } else {
        await db.connection.delete({ where: { id: conn.id } });
      }
      return {};
    }
    case "reaccionar": {
      const post = await db.post.findUnique({ where: { id: input.postId }, select: { id: true, authorId: true } });
      if (!post) throw new Rejected("Esa publicación ya no existe.", 404);
      const where = { postId_userId: { postId: post.id, userId: uid } };
      const existing = await db.postReaction.findUnique({ where });
      if (existing?.emoji === input.emoji) await db.postReaction.delete({ where });
      else if (existing) await db.postReaction.update({ where, data: { emoji: input.emoji } });
      else {
        await db.postReaction.create({ data: { postId: post.id, userId: uid, emoji: input.emoji } });
        void awardBadges(uid, post.authorId);
      }
      return {};
    }
    case "eliminarPublicacion": {
      if (!(await deleteOwnPost(uid, input.postId))) throw new Rejected("Solo puedes eliminar lo que tú publicaste.", 403);
      return { notice: "Eliminado." };
    }
    case "muro": {
      await need("community.post");
      const member = await db.communityMember.findUnique({ where: { communityId_userId: { communityId: input.communityId, userId: uid } } });
      if (!member) throw new Rejected("Únete a la comunidad para publicar.", 403);
      const mod = await moderateText(input.body);
      if (mod.decision === "clarify") throw new Rejected(mod.notice ?? "Reformula el mensaje.");
      const review = mod.decision === "review";
      await db.post.create({ data: { communityId: input.communityId, authorId: uid, kind: "CHAPTER_WALL", body: input.body, moderation: review ? "REVIEW" : "PUBLISHED" } });
      if (review) await sendToReview(uid, input.body);
      else await awardBadges(uid);
      return { notice: review ? REVIEW_NOTICE : null };
    }
    case "responder": {
      await need("community.post");
      const parent = await replyTarget(uid, input.postId);
      if (!parent) throw new Rejected("Únete a la comunidad para responder.", 403);
      const mod = await moderateText(input.body);
      if (mod.decision === "clarify") throw new Rejected(mod.notice ?? "Reformula la respuesta.");
      const review = mod.decision === "review";
      const reply = await db.post.create({
        data: { communityId: parent.communityId, parentId: parent.id, authorId: uid, kind: "REPLY", body: input.body, moderation: review ? "REVIEW" : "PUBLISHED" },
      });
      if (review) await sendToReview(uid, input.body);
      else {
        await notifyReply(reply);
        await awardBadges(uid);
      }
      return { notice: review ? REVIEW_NOTICE : null };
    }
    case "proponerGrupo": {
      await need("community.post");
      let slug = slugify(input.name);
      if (await db.community.findUnique({ where: { slug } })) slug = `${slug}-${uid.slice(-4)}`;
      const community = await db.community.create({ data: { name: input.name, description: input.description || null, slug, kind: "PENDING" } });
      await db.communityMember.create({ data: { communityId: community.id, userId: uid, role: "ADMIN" } });
      const who = await myName();
      for (const r of await reviewers(["admin", "country_rep"])) {
        await notify(r.id, "COMMUNITY", "Propuesta de grupo", `${who} propone «${input.name}».`, "/admin/grupos");
      }
      return { notice: "Tu grupo quedó en revisión." };
    }
    case "felicitar": {
      const target = await db.profile.findUnique({ where: { slug: input.slug }, select: { userId: true } });
      if (!target) throw new Rejected("No encontramos a este miembro.", 404);
      await notify(target.userId, "BIRTHDAY", `${await myName()} te felicitó`, "¡Feliz cumpleaños desde ICSF!", "/");
      return { notice: "Felicitación enviada." };
    }
    case "preguntar": {
      await need("community.post");
      const scopeId = input.scopeId || undefined;
      const gate = await moderateText(input.body);
      if (gate.decision === "clarify") throw new Rejected(gate.notice ?? "Reformula la pregunta para publicarla.");
      const communityId = await questionCommunityId(uid, input.communityId);
      if (gate.decision === "review") {
        await db.post.create({ data: { authorId: uid, kind: "QUESTION", body: input.body, scopeId, communityId, moderation: "REVIEW" } });
        await sendToReview(uid, input.body);
        return { notice: REVIEW_NOTICE };
      }
      const post = await db.post.create({ data: { authorId: uid, kind: "QUESTION", body: input.body, scopeId, communityId } });
      const catalog = await db.topic.findMany({ select: { id: true } });
      for (const topicId of new Set(input.topicIds ?? [])) {
        if (catalog.some((t) => t.id === topicId)) await db.postTopic.create({ data: { postId: post.id, topicId } });
      }
      await notifyQuestion(post);
      await awardBadges(uid);
      return { id: post.id };
    }
    case "proponerEvento": {
      await need("events.read");
      const me = await getMyProfile(uid);
      if (!(await mobileCan(uid, "events.manage")) && (me.tier?.rank ?? 0) < 2) {
        throw new Rejected("Solo Fellows y Master Coaches pueden proponer eventos.", 403);
      }
      await db.eventProposal.create({
        data: {
          userId: uid,
          title: input.title,
          description: input.description ?? "",
          categoryId: input.categoryId || undefined,
          proposedDate: input.proposedDate ? new Date(input.proposedDate) : undefined,
        },
      });
      for (const a of await reviewers(["admin"])) await notify(a.id, "EVENT_REMINDER", "Nueva propuesta de evento", input.title, "/admin/propuestas");
      return { notice: "Propuesta enviada." };
    }
    case "completarLeccion": {
      await need("academy.access");
      const lesson = await db.lesson.findUnique({ where: { id: input.lessonId }, include: { module: { include: { lessons: true } } } });
      if (!lesson) throw new Rejected("No encontramos la lección.", 404);
      await db.lessonProgress.upsert({
        where: { lessonId_userId: { lessonId: lesson.id, userId: uid } },
        update: { completedAt: new Date() },
        create: { lessonId: lesson.id, userId: uid, completedAt: new Date() },
      });
      void awardBadges(uid);
      const enrollment = await db.academyEnrollment.findUnique({ where: { userId_programId: { userId: uid, programId: lesson.module.programId } } });
      if (enrollment) {
        const lessonIds = lesson.module.lessons.map((l) => l.id);
        const done = await db.lessonProgress.count({ where: { userId: uid, lessonId: { in: lessonIds }, completedAt: { not: null } } });
        if (done >= lessonIds.length) {
          await db.moduleProgress.upsert({
            where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId: lesson.moduleId } },
            update: { status: "DONE", completedAt: new Date() },
            create: { enrollmentId: enrollment.id, moduleId: lesson.moduleId, status: "DONE", completedAt: new Date() },
          });
        }
      }
      return {};
    }
    case "inscribir": {
      await need("academy.access");
      const program = await db.program.findFirst({ where: { id: input.programId, status: "OPEN" }, include: { modules: { orderBy: { position: "asc" } } } });
      if (!program) throw new Rejected("Ese programa no está abierto.", 404);
      const enrollment = await db.academyEnrollment.upsert({
        where: { userId_programId: { userId: uid, programId: program.id } },
        update: { status: "ACTIVE" },
        create: { userId: uid, programId: program.id, status: "ACTIVE" },
      });
      for (const [i, m] of program.modules.entries()) {
        await db.moduleProgress.upsert({
          where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId: m.id } },
          update: {},
          create: { enrollmentId: enrollment.id, moduleId: m.id, status: i === 0 ? "IN_PROGRESS" : "LOCKED" },
        });
      }
      return {};
    }
    case "viaje": {
      await db.travelLog.create({
        data: {
          userId: uid,
          city: input.city,
          country: input.country || "—",
          activityTypeId: input.activityTypeId || undefined,
          happenedAt: input.happenedAt ? new Date(input.happenedAt) : undefined,
          status: "PENDING",
        },
      });
      const who = await myName();
      for (const a of await reviewers(["admin"])) {
        await notify(a.id, "COMMUNITY", "Nuevo registro de viaje", `${who} envió ${input.city}, ${input.country ?? ""}`, "/admin/viajes");
      }
      return { notice: "Registro enviado a verificación." };
    }
  }
}

export async function POST(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa los datos e inténtalo de nuevo." }, { status: 400 });
  try {
    const result = await run(uid, parsed.data);
    if (["completarLeccion", "inscribir", "viaje"].includes(parsed.data.accion)) changedStable();
    clearLocalCache();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof Rejected) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
