// Avisa por email a la administración cuando llega un cliente nuevo desde /cita.
// Lo llama el disparador "avisar" de public.prospectos con ?id=<id>. ?dry=1 no envía nada.
// Seguridad: solo responde si x-cron-token coincide con private.cron.token (igual que "avisos").
import { createClient } from "npm:@supabase/supabase-js@2";

const PORTAL = "https://portal.propertysolutionspr.net";
const FROM = "Property Solutions <info@propertysolutionspr.net>";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const QUE: Record<string, string> = { Alquilar: "quiere alquilar", Comprar: "quiere comprar", Vender: "quiere vender", Inquilino: "ya es inquilino" };

Deno.serve(async (req) => {
  const url = new URL(req.url), id = url.searchParams.get("id") || "", dry = url.searchParams.get("dry") === "1";
  const ok = await sb.rpc("cron_token_ok", { t: req.headers.get("x-cron-token") || "" });
  if (ok.error || ok.data !== true) return new Response("no autorizado", { status: 401 });
  const KEY = Deno.env.get("RESEND_API_KEY");
  if (!KEY && !dry) return new Response("Falta el secreto RESEND_API_KEY", { status: 500 });

  const clave = `prospecto:${id}`;
  const [p, c, ya] = await Promise.all([
    sb.from("prospectos").select("*").eq("id", id).maybeSingle(),
    sb.from("config").select("mail").eq("id", 1).maybeSingle(),
    sb.from("emails_enviados").select("id").eq("clave", clave).maybeSingle()]);
  if (p.error || !p.data) return new Response("no existe", { status: 404 });
  if (ya.data) return Response.json({ ok: true, repetido: true });

  const x = p.data, to = (c.data?.mail || "info@propertysolutionspr.net").toLowerCase();
  const tel = x.telefono.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3");
  const filas = [["Teléfono", tel], ["Prefiere", x.contacto], ["Correo", x.email], ["Propiedad", x.propiedad], ["Área", x.pueblo], ["Presupuesto", x.presupuesto],
    ["Para cuándo", x.cuando], ["Disponible", [x.dias, x.horas].filter(Boolean).join(" · ")], ["Mensaje", x.mensaje]].filter((f) => f[1])
    .map(([a, b]) => `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid #e6d8bd;color:#6b6459;vertical-align:top">${a}</td><td style="padding:9px 0;border-bottom:1px solid #e6d8bd">${esc(b).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const subject = `Cliente nuevo: ${x.nombre} ${QUE[x.tipo]}`.replace(/\s+/g, " ");
  const btn = "display:inline-block;background:#151515;color:#ffffff;text-decoration:none;padding:12px 20px;margin:0 8px 8px 0;font-size:14px";
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#fbf8f2;padding:24px 12px;font-family:Montserrat,Helvetica,Arial,sans-serif;color:#151515">
<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6d8bd;padding:28px 32px">
<img src="${PORTAL}/logo.png" width="190" alt="Property Solutions" style="display:block;border:0">
<h1 style="margin:24px 0 8px;font-family:Georgia,serif;font-weight:500;font-size:24px">Cliente nuevo</h1>
<p style="font-size:15px"><b>${esc(x.nombre)}</b> ${QUE[x.tipo]}.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 24px;border-collapse:collapse;font-size:14px">${filas}</table>
<a href="tel:+1${x.telefono}" style="${btn}">Llamar</a><a href="https://wa.me/1${x.telefono}" style="${btn}">WhatsApp</a><a href="${PORTAL}/#nuevos" style="${btn}">Ver en el portal</a>
</div></body></html>`;
  if (dry) return Response.json({ to, subject, html });

  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: x.email || to, subject, html }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return Response.json({ ok: false, error: j.message || r.status }, { status: 502 });
  await sb.from("emails_enviados").insert({ clave, tipo: "prospecto", contrato: null, destino: to, asunto: subject, resend_id: j.id || null });
  return Response.json({ ok: true });
});
