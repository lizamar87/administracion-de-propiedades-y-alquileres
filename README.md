# Administración de propiedades y alquileres

Portal web para inquilinos y administración de **Property Solutions**, más el contenido de redes sociales de **Lizamar Rivera Real Estate**.

## Qué hay aquí

| Carpeta | Contenido |
|---|---|
| `app/` | El portal: inicio de sesión y registro, solicitudes de servicio, pagos con recordatorios y recargos por atraso, subida de documentos, solicitud de alquiler y panel de administración. HTML, CSS y JavaScript sin paso de compilación. |
| `app/cita.html` | Formulario público para clientes nuevos (`/cita`), sin cuenta. Las solicitudes llegan a *Clientes nuevos* en el portal y por email. Necesita la migración `2026-12-22-clientes-nuevos.sql` y la función `avisos` actualizada. |
| `supabase/schema.sql` | Base de datos de Supabase: tablas, permisos por usuario (cada cliente ve solo lo suyo) y almacén privado de documentos. |
| `docs/LEEME-instalacion.md` | Guía paso a paso para instalar el portal (Supabase + Netlify). |
| `redes/` | Calendario de contenido de enero 2027 para Facebook e Instagram: textos (`posts.js`), diseños de las imágenes (`render.html`), imágenes listas (`img/`) y la página del calendario (`index.html`, generada desde `page.tpl`). |
| `prototipo/` | Primera versión del portal hecha como página de Claude (ya reemplazada por `app/`). |

## Dónde está funcionando

- Portal: https://portal-propiedades-lr.netlify.app (en camino a `portal.propertysolutionspr.net`)
- Base de datos: proyecto de Supabase `portal-propiedades`

`app/config.js` contiene la dirección del proyecto y la clave **anon** de Supabase. Esa clave es pública por diseño: la seguridad la dan los permisos de `supabase/schema.sql`. Nunca pongas aquí la clave `service_role`.

## Publicar cambios

Sube el contenido de `app/` a Netlify (por ejemplo arrastrando la carpeta en *Deploys* del sitio). Los cambios de base de datos se aplican ejecutando `supabase/schema.sql` en el SQL Editor de Supabase; se puede ejecutar más de una vez.
