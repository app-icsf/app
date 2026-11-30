import { db } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await db.event.findUnique({ where: { id } });
  if (!event) return new NextResponse("Not found", { status: 404 });
  const dt = event.startsAt.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ICSF//Eventos//ES",
    "BEGIN:VEVENT",
    `UID:${event.id}@icsf`,
    `DTSTAMP:${dt}`,
    `DTSTART:${dt}`,
    `DTEND:${new Date(event.startsAt.getTime() + 3600000).toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `SUMMARY:${event.title.replace(/\n/g, " ")}`,
    event.location ? `LOCATION:${event.location}` : "",
    // La referencia permite que la app encuentre y actualice esta entrada si el evento cambia.
    `DESCRIPTION:${[event.description?.replace(/\r?\n/g, " "), `Ref. ICSF: ${event.id}`].filter(Boolean).join("\\n")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
    },
  });
}
