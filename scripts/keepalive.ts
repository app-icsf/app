import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const already = await db.update.findFirst({ where: { createdAt: { gte: start } }, select: { id: true, createdAt: true } });
  const row = already ?? (await db.update.create({ data: { note: "keepalive" } }));
  const total = await db.update.count();
  console.log(JSON.stringify({ id: row.id, createdAt: row.createdAt, already: Boolean(already), total }));
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message.split("\n")[0] : err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
