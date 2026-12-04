import { requirePermission } from "@/lib/session";
import { adminEventsCatalog } from "@/lib/data";
import { adminCreateEvent, adminUpdateEvent } from "@/lib/admin-actions";
import { eventClock, eventInputValue, eventLongDate } from "@/lib/event-time";

export default async function AdminEventos() {
  await requirePermission("events.manage");
  const { events, categories, chapters } = await adminEventsCatalog();
  const field = "h-11 rounded-lg border border-border-subtle px-3";
  return (
    <div className="space-y-6">
      <h1 className="font-headline-lg">Eventos</h1>
      <form action={adminCreateEvent} className="grid md:grid-cols-2 gap-2 rounded-xl border border-border-subtle p-4 bg-surface-container-lowest">
        <p className="md:col-span-2 font-label-lg">Nuevo evento</p>
        <input name="title" required placeholder="Título" className="h-11 rounded-lg border border-border-subtle px-3 md:col-span-2" />
        <textarea name="description" placeholder="Descripción" className="md:col-span-2 rounded-lg border border-border-subtle p-3 min-h-20" />
        <input name="startsAt" type="datetime-local" required className="h-11 rounded-lg border border-border-subtle px-3" />
        <input name="location" placeholder="Lugar" className="h-11 rounded-lg border border-border-subtle px-3" />
        <input name="meetingUrl" placeholder="Enlace de Zoom (https://…)" aria-label="Enlace de Zoom" className="h-11 rounded-lg border border-border-subtle px-3 md:col-span-2" />
        <p className="md:col-span-2 text-body-sm text-on-surface-variant">La hora es del centro de México. Con enlace de Zoom, todos los miembros reciben recordatorios un día antes, a las 8:00 del día y 15 minutos antes.</p>
        <select name="categoryId" className="h-11 rounded-lg border border-border-subtle px-3">
          <option value="">Categoría</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="chapterId" className="h-11 rounded-lg border border-border-subtle px-3">
          <option value="">Capítulo</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="kind" className="h-11 rounded-lg border border-border-subtle px-3">
          <option value="HYBRID">Híbrido</option>
          <option value="IN_PERSON">Presencial</option>
          <option value="ONLINE">En línea</option>
        </select>
        <input name="capacity" type="number" placeholder="Cupo" className="h-11 rounded-lg border border-border-subtle px-3" />
        <input name="ceuCredits" type="number" step="0.5" placeholder="CCEUs" className="h-11 rounded-lg border border-border-subtle px-3" />
        <button className="h-11 rounded-lg bg-secondary text-on-secondary md:col-span-2">Publicar</button>
      </form>
      <ul className="space-y-2">
        {events.map((e) => (
          <li key={e.id} className="rounded-xl border border-border-subtle p-3 bg-surface-container-lowest">
            <p className="font-label-lg">{e.title}</p>
            <p className="text-body-sm text-on-surface-variant">{eventLongDate(e.startsAt)} · {eventClock(e.startsAt)} · {e.location} · {e._count.rsvps} RSVP{e.meetingUrl ? " · con Zoom" : ""}</p>
            <details className="mt-2">
              <summary className="cursor-pointer text-secondary font-label-md">Editar</summary>
              <form action={adminUpdateEvent} className="grid md:grid-cols-2 gap-2 mt-2">
                <input type="hidden" name="id" value={e.id} />
                <input name="title" required defaultValue={e.title} aria-label="Título" className={`${field} md:col-span-2`} />
                <textarea name="description" defaultValue={e.description ?? ""} aria-label="Descripción" className="md:col-span-2 rounded-lg border border-border-subtle p-3 min-h-20" />
                <input name="startsAt" type="datetime-local" required defaultValue={eventInputValue(e.startsAt)} aria-label="Fecha y hora" className={field} />
                <input name="location" defaultValue={e.location ?? ""} placeholder="Lugar" className={field} />
                <input name="meetingUrl" defaultValue={e.meetingUrl ?? ""} placeholder="Enlace de Zoom (https://…)" aria-label="Enlace de Zoom" className={`${field} md:col-span-2`} />
                <select name="categoryId" defaultValue={e.categoryId ?? ""} aria-label="Categoría" className={field}>
                  <option value="">Categoría</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select name="chapterId" defaultValue={e.chapterId ?? ""} aria-label="Capítulo" className={field}>
                  <option value="">Capítulo</option>
                  {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select name="kind" defaultValue={e.kind} aria-label="Modalidad" className={field}>
                  <option value="HYBRID">Híbrido</option>
                  <option value="IN_PERSON">Presencial</option>
                  <option value="ONLINE">En línea</option>
                </select>
                <input name="capacity" type="number" defaultValue={e.capacity ?? ""} placeholder="Cupo" className={field} />
                <input name="ceuCredits" type="number" step="0.5" defaultValue={e.ceuCredits ?? ""} placeholder="CCEUs" className={field} />
                <button className="h-11 rounded-lg bg-secondary text-on-secondary md:col-span-2">Guardar y avisar a los inscritos</button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
