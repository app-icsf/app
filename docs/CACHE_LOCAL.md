# Caché local de secciones

Cada pantalla lee su información una vez y la guarda en un archivo JSON dentro de `.cache/sections`. La siguiente visita de esa sección abre el archivo y no vuelve a consultar Postgres, hasta que se detecta un cambio o vence el plazo.

La carpeta está en `.gitignore`. Si se borra, la app la vuelve a crear en la siguiente visita.

## Plazos

Lo que manda es la detección de cambios; los plazos solo cubren lo que se toca por fuera (Supabase, scripts) y lo que depende de la fecha.

| Tipo | Duración | Qué cubre |
|---|---|---|
| Directorio | 6 horas | Listado de Descubrir, mapa, catálogo de temas, miembros activos de la semana |
| Sección | 1 hora | Inicio, comunidad, perfil, eventos, Academy, logros, credencial, búsqueda, publicar |
| En vivo | 10 minutos | Mensajes, conversación abierta y notificaciones |
| Admin | 1 minuto | Portal de administración |

## Cuándo se borra

- Cambios que ven otros (publicar, conectar, RSVP, editar perfil, administración): `clearLocalCache()` borra todo.
- Cambios privados (enviar o leer mensajes, marcar avisos, leer un muro): `touchUsers(ids)` borra solo lo de esas personas.

Cada cambio sube un número de versión por usuario. La app lo pregunta en `/api/mobile/version` (y el chat del portal en `/api/version`) sin tocar la base; si no cambió, usan lo que ya tienen. La app guarda las respuestas en el teléfono hasta 1 hora; «jalar para refrescar» las pide de nuevo.

Los contadores viven en memoria: sirve para **una sola instancia** en Railway. Con varias réplicas habría que moverlos a un almacén compartido.

Los archivos no incluyen `passwordHash`.

## Secciones fijas en la app

| Secciones | Se vuelven a descargar cuando | Cómo se detecta |
|---|---|---|
| Descubrir, mapa, perfil de miembro | Entra, sale o cambia un miembro, o cambian tus conexiones | `dir`: huella del contenido (detecta también scripts y Supabase, en máximo 5 min) |
| Academy, logros, credencial | Avanzas una lección, registras un viaje, editas tu perfil o administración decide algo | `fijo`: contador; tope de 24 h y uno nuevo tras cada despliegue |
| Lo demás | Cualquier cambio general o tuyo | `v` |

Las dos primeras filas se pintan al instante con lo guardado y se comprueban por detrás.

## Descubrir

`/descubrir` no pinta los 58 miembros de un jalón. La primera pantalla trae 8. Al llegar al final, el scroll pide los siguientes 8 a `/api/descubrir`. Esa página sale del directorio en memoria (`directory()` en `lib/data.ts`), no de una consulta nueva.

La búsqueda filtra esa misma lista (nombre, ciudad, país, cargo y temas) y también pagina.

## Dónde está el código

- `lib/local-cache.ts` — leer, escribir y borrar los archivos
- `lib/data.ts` — cada función de pantalla pasa por esa caché
- `components/DiscoverFeed.tsx` — scroll infinito
- `app/api/descubrir/route.ts` — la página siguiente del directorio
