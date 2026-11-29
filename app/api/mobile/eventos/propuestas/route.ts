import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readMobileUser } from "@/lib/mobile-auth";

export async function GET(req: NextRequest) {
  const uid = await readMobileUser(req.headers.get("authorization"));
  if (!uid) return NextResponse.json({ error: "Sesión vencida." }, { status: 401 });
  const [categories, proposals] = await Promise.all([
    db.eventCategory.findMany(),
    db.eventProposal.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, include: { category: true } }),
  ]);
  return NextResponse.json({
    categories: categories.map((c) => ({ id: c.id, name: c.name })),
    proposals: proposals.map((p) => ({ title: p.title, category: p.category?.name ?? null, status: p.status })),
  });
}
