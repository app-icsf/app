-- Enlace de Zoom en eventos y registro de recordatorios enviados. Solo agrega; no modifica datos.
-- Aplicar ANTES de publicar el código:
--   npx prisma db execute --file prisma/cambios/2026-12-04-zoom.sql --schema prisma/schema.prisma
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "meetingUrl" TEXT;

CREATE TABLE IF NOT EXISTS "EventReminder" (
    "eventId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventReminder_pkey" PRIMARY KEY ("eventId","key"),
    CONSTRAINT "EventReminder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
