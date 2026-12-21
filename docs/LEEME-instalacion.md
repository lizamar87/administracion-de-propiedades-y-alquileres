# Portal de propiedades: guía de instalación

Son 4 pasos y toma unos 15 minutos. No necesitas saber programar.

En este repositorio hay:

- `app/index.html`, `app/app.js`, `app/styles.css`: la aplicación.
- `app/config.js`: aquí pegas los datos de tu proyecto (paso 2).
- `supabase/schema.sql`: crea la base de datos (paso 1).

---

## Paso 1: crear la base de datos en Supabase

1. Entra a **supabase.com**, crea una cuenta gratis y pulsa **New project**.
   - Nombre: por ejemplo `portal-propiedades`.
   - Database password: inventa una contraseña y guárdala en un lugar seguro.
   - Region: la más cercana (por ejemplo *East US*).
2. Espera 1 o 2 minutos a que el proyecto termine de crearse.
3. En el menú de la izquierda abre **SQL Editor** y pulsa **New query**.
4. Abre el archivo `supabase/schema.sql`, copia **todo** su contenido, pégalo y pulsa **Run**.
   Debe decir *Success. No rows returned*.

## Paso 2: conectar la aplicación con tu base de datos

1. En Supabase ve a **Project Settings** (el engranaje) → **API**.
2. Copia **Project URL** y la clave **anon public**.
3. Abre `app/config.js` con el Bloc de notas (o TextEdit) y reemplaza los textos `PEGA-AQUI…` por esos dos valores, dejando las comillas. Guarda el archivo.

> La clave *anon public* puede estar en la página sin riesgo: los permisos de la base de datos hacen que cada cliente vea solo lo suyo.
> **Nunca** pegues la clave *service_role*.

## Paso 3: publicar la página en Netlify (gratis)

1. Entra a **app.netlify.com/drop** y crea una cuenta gratis.
2. Arrastra **la carpeta `app` completa** al recuadro de la página.
3. Netlify te da una dirección como `https://nombre-raro-123.netlify.app`. En **Site configuration → Change site name** puedes cambiarla, por ejemplo a `https://mi-portal-alquiler.netlify.app`.
4. Vuelve a Supabase → **Authentication** → **URL Configuration**:
   - **Site URL**: pega tu dirección de Netlify.
   - **Redirect URLs**: pulsa *Add URL* y pega la misma dirección.

   Esto hace que los enlaces de confirmación de correo y de "olvidé mi contraseña" lleven a tu portal.

Cada vez que cambies algún archivo, vuelve a arrastrar la carpeta a Netlify (en tu sitio: **Deploys** → arrastra la carpeta).

## Paso 4: convertirte en administradora

1. Abre tu portal, pulsa **Crear cuenta / Registrarse** y crea tu propia cuenta.
2. Confirma tu correo con el enlace que te llega.
3. En Supabase → **SQL Editor** → **New query**, pega esto con **tu** correo y pulsa **Run**:

   ```sql
   update public.profiles set rol = 'admin' where email = 'tu-correo@ejemplo.com';
   ```

4. Vuelve al portal y pulsa **Actualizar**. Ahora verás **Panel, Clientes, Crear cuenta, Solicitudes y Ajustes**.

---

## Cómo se usa

**Primero:** en **Ajustes** escribe el nombre de tu administración, los teléfonos, los días de gracia, los recargos y las instrucciones de pago.

**Para cada inquilino:**

1. En **Crear cuenta**, registra su nombre, unidad, renta, día de pago y primer mes a cobrar.
2. El portal genera un **código**. Pulsa *Copiar mensaje* y envíaselo por WhatsApp o correo; el mensaje incluye el enlace del portal.
3. El inquilino abre el enlace, pulsa *Crear cuenta*, escribe el código y queda vinculado a su contrato.
   Si se registró sin código, puedes vincularlo tú desde **Clientes**, o él mismo puede escribir el código en *Mi cuenta*.

**Solicitantes** (personas que quieren alquilar): se registran como "Solicitante", llenan la solicitud de alquiler y suben sus documentos. Tú los revisas en **Clientes** y, si los apruebas, les creas un contrato.

**Pagos:** registra cada pago en **Clientes** o confirma los avisos de pago que envían los inquilinos. Los recargos se calculan solos según tus ajustes. Puedes eximir el recargo de un mes.

**Recordatorios:** el inquilino ve el aviso de pago al entrar (unos días antes de la fecha, y en rojo con el recargo si está atrasado). El portal **no envía correos ni mensajes automáticos**; para avisar por fuera, usa *Copiar mensaje* en la ficha del cliente.

## Límites del plan gratuito de Supabase

- 500 MB de base de datos y 1 GB de archivos: suficiente para decenas de inquilinos con sus documentos.
- **Un proyecto gratuito se pausa si nadie lo usa en 7 días.** Si pasa, entra a supabase.com y pulsa *Restore*. Con uso normal (inquilinos entrando cada mes) puede pausarse en meses tranquilos; el plan Pro (25 USD al mes) evita esto.
- Supabase envía los correos de confirmación con un límite bajo (unos pocos por hora). Si muchos inquilinos se registran el mismo día, puedes desactivar la confirmación en **Authentication → Sign In / Providers → Email → Confirm email**, o configurar tu propio servicio de correo (SMTP).
