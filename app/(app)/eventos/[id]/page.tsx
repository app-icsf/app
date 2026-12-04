import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/session";
import { getEvent } from "@/lib/data";
import DetailHeader from "@/components/DetailHeader";
import { eventClock, eventLongDate, hasStarted } from "@/lib/event-time";
import ZoomButton from "@/components/ZoomButton";
import { eventCover } from "@/lib/art";

export default async function Evento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cambio?: string }> }) {
  const user = await requirePermission("events.read");
  const [{ id }, { cambio }] = await Promise.all([params, searchParams]);
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  return (
    <>
      <DetailHeader title="Evento" />
      <main className="flex-1 w-full bg-surface pt-16 pb-28 px-margin">
        {cambio && <p role="status" className="mt-4 rounded-xl bg-honor-amber-soft p-4 text-body-md">Este evento cambió. Revisa los datos y vuelve a añadirlo a tu calendario.</p>}
        <div className="mt-4 rounded-2xl bg-surface-card card-elevated p-4 space-y-2">
          {eventCover(event) && <img src={eventCover(event)!} alt="" className="w-full aspect-video object-cover rounded-xl" />}
          <p className="font-label-md text-label-md text-secondary">{event.category?.name ?? "Evento"}</p>
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">{event.title}</h1>
          <p className="text-body-md text-on-surface">{eventLongDate(event.startsAt)} · {eventClock(event.startsAt)} <span className="text-text-muted">(centro de México)</span></p>
          {event.location && <p className="text-body-md text-on-surface-variant">{event.location}</p>}
          {event.description && <p className="text-body-md text-on-surface-variant whitespace-pre-wrap">{event.description}</p>}
          {event.meetingUrl && <ZoomButton url={event.meetingUrl} live={hasStarted(event.startsAt)} />}
          <a href={`/api/eventos/${event.id}/ics`} className="mt-2 inline-flex items-center gap-1.5 bg-secondary text-on-secondary rounded-lg px-4 h-11 font-label-lg text-label-lg">
            <span className="material-symbols-outlined text-[18px]">edit_calendar</span>{cambio ? "Actualizar en mi calendario" : "Añadir a mi calendario"}
          </a>
        </div>
      </main>
    </>
  );
}
