// Emails automáticos del portal. Corre una vez al día (pg_cron) y envía:
//  - aviso de vencimiento de contrato a 60 y 30 días (inquilino y dueño)
//  - recordatorio de pago atrasado al inquilino (desde el día de recargo y cada 3 días)
//  - factura mensual de administración al dueño (cuando el inquilino le paga al dueño)
//  - recibo de liquidación al dueño (cuando se marca "enviado") y confirmación de pago del cargo
//  - un resumen diario a la administración
// ?prospecto=<id> (lo llama la base de datos) avisa a la administración de un cliente nuevo, al momento.
// Cada email queda en public.emails_enviados con una clave única, para no repetirlo nunca.
// Seguridad: solo responde si el encabezado x-cron-token coincide con private.cron.token.
// ?dry=1 devuelve lo que enviaría sin enviar nada. ?prueba=1 envía un ejemplo de cada email a la administración.
import { createClient } from "npm:@supabase/supabase-js@2";

const PORTAL = "https://portal.propertysolutionspr.net";
const FROM = "Property Solutions <info@propertysolutionspr.net>";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

type Row = Record<string, any>;
const pad = (n: number) => String(n).padStart(2, "0");
const money = (n: number) => "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// Fechas como días enteros (UTC) para evitar problemas de hora. Puerto Rico es UTC-4 todo el año.
const dayN = (y: number, m: number, d: number) => Math.floor(Date.UTC(y, m - 1, d) / 864e5);
const parseD = (s: string) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return dayN(y, m, d); };
const nowPR = new Date(Date.now() - 4 * 3600e3);
const TODAY = dayN(nowPR.getUTCFullYear(), nowPR.getUTCMonth() + 1, nowPR.getUTCDate());
const curYM = `${nowPR.getUTCFullYear()}-${pad(nowPR.getUTCMonth() + 1)}`;
const fmtD = (n: number) => { const d = new Date(n * 864e5); return `${d.getUTCDate()} de ${MES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`; };
const fmtM = (ym: string) => { const [y, m] = ym.split("-").map(Number); return `${MES[m - 1]} ${y}`; };
function months(from: string, to: string) {
  const out: string[] = []; let [y, m] = from.split("-").map(Number); const [ty, tm] = to.split("-").map(Number);
  while ((y < ty || (y === ty && m <= tm)) && out.length < 240) { out.push(`${y}-${pad(m)}`); if (++m > 12) { m = 1; y++; } }
  return out;
}

// Mismo cálculo que el portal (app.js → calc)
function calc(c: Row, cfg: Row, pagos: Row[], exen: Row[]) {
  if (!c || c.administrada === false || c.cobro === "dueno" || !(+c.renta) || !c.inicio) return null;
  const g = +cfg.gracia || 0, fijo = +cfg.fijo || 0, dia = +cfg.diario || 0, max = +cfg.maximo || 0, d2 = +cfg.dias2 || 0, f2 = +cfg.fijo2 || 0;
  const renta = +c.renta, dp = Math.min(28, Math.max(1, +c.dia || 1));
  const ps0 = pagos.filter((p) => p.contrato === c.id), ex = new Set(exen.filter((e) => e.contrato === c.id).map((e) => e.mes.slice(0, 7)));
  const rows = months(c.inicio.slice(0, 7), curYM).map((m) => {
    const [y, mo] = m.split("-").map(Number), due = dayN(y, mo, dp), lim = due + g;
    const ps = ps0.filter((p) => p.mes.slice(0, 7) === m).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    let cum = 0, full: number | null = null;
    for (const p of ps) { cum += +p.monto || 0; if (full === null && cum >= renta) full = parseD(p.fecha); }
    const end = full ?? TODAY, late = end > lim, days = Math.max(0, end - due);
    let fee = 0;
    if (late && !ex.has(m)) { fee = (d2 && f2 && days >= d2 ? f2 : fijo) + dia * Math.max(0, days - g); if (max > 0) fee = Math.min(fee, max); }
    const bal = Math.round((renta + fee - cum) * 100) / 100;
    return { m, due, lim, renta, paid: cum, fee, bal, atrasado: bal > 0 && TODAY > lim, dias: TODAY - due };
  });
  const late = rows.filter((r) => r.atrasado);
  return { late, total: late.reduce((s, r) => s + r.bal, 0) };
}

function layout(cfg: Row, title: string, body: string, cta?: { href: string; text: string }) {
  const name = esc(cfg.nombre || "Property Solutions");
  return `<!doctype html><html lang="es"><body style="margin:0;background:#fbf8f2;font-family:Montserrat,Helvetica,Arial,sans-serif;color:#151515">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf8f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e6d8bd">
<tr><td style="padding:28px 32px 20px;border-bottom:1px solid #e6d8bd"><img src="${PORTAL}/logo.png" width="190" alt="${name}" style="display:block;border:0"></td></tr>
<tr><td style="padding:28px 32px 8px"><h1 style="margin:0 0 16px;font-family:'Playfair Display',Georgia,serif;font-weight:500;font-size:24px;line-height:1.3">${title}</h1>
<div style="font-size:15px;line-height:1.65">${body}</div>
${cta ? `<p style="margin:26px 0 8px"><a href="${cta.href}" style="display:inline-block;background:#151515;color:#ffffff;text-decoration:none;font-size:12px;letter-spacing:2px;text-transform:uppercase;padding:14px 24px">${esc(cta.text)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:22px 32px 28px;font-size:12px;line-height:1.6;color:#6b6459">${name} · 66 Calle Santiago Iglesias, San Juan, PR 00907<br>${esc(cfg.tel || "")} · ${esc((cfg.mail || "").toLowerCase())}<br>Este es un mensaje automático del portal. Para cualquier pregunta, responde a este correo o llámanos.</td></tr>
</table></td></tr></table></body></html>`;
}
const box = (html: string, color = "#b8975a") => `<div style="margin:16px 0;padding:14px 18px;background:#f6f1e7;border-left:3px solid ${color}">${html}</div>`;
const table = (rows: [string, string][], total?: [string, string]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0;border-collapse:collapse;font-size:14px">${rows.map(([a, b]) => `<tr><td style="padding:9px 0;border-bottom:1px solid #e6d8bd">${a}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #e6d8bd;white-space:nowrap">${b}</td></tr>`).join("")}${total ? `<tr><td style="padding:14px 0 0;font-family:Georgia,serif;font-size:18px">${total[0]}</td><td align="right" style="padding:14px 0 0;font-family:Georgia,serif;font-size:18px;white-space:nowrap">${total[1]}</td></tr>` : ""}</table>`;
const facNum = (c: Row, m: string) => `PS-${m.replace("-", "")}-${String(c.id).replace(/-/g, "").slice(0, 4).toUpperCase()}`;

async function avisarProspecto(id: string, KEY: string | undefined, dry: boolean) {
  const clave = `prospecto:${id}`;
  const [p, c, ya] = await Promise.all([
    sb.from("prospectos").select("*").eq("id", id).maybeSingle(),
    sb.from("config").select("*").eq("id", 1).maybeSingle(),
    sb.from("emails_enviados").select("id").eq("clave", clave).maybeSingle()]);
  if (p.error || !p.data) return new Response("no existe", { status: 404 });
  if (ya.data) return Response.json({ ok: true, repetido: true });
  const x = p.data as Row, cfg = (c.data || {}) as Row, to = (cfg.mail || "info@propertysolutionspr.net").toLowerCase();
  const que = ({ Alquilar: "quiere alquilar", Comprar: "quiere comprar", Vender: "quiere vender", Inquilino: "ya es inquilino" } as Record<string, string>)[x.tipo];
  const tel = x.telefono.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3");
  const filas = ([["Teléfono", tel], ["Prefiere", x.contacto], ["Correo", x.email], ["Propiedad", x.propiedad], ["Área", x.pueblo], ["Presupuesto", x.presupuesto], ["Para cuándo", x.cuando], ["Disponible", [x.dias, x.horas].filter(Boolean).join(" · ")]] as [string, string][])
    .filter((f) => f[1]).map(([a, b]) => `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid #e6d8bd;color:#6b6459;white-space:nowrap;vertical-align:top">${a}</td><td style="padding:9px 0;border-bottom:1px solid #e6d8bd">${esc(b)}</td></tr>`).join("");
  const subject = `Cliente nuevo: ${x.nombre} ${que}`.replace(/\s+/g, " ");
  const html = layout(cfg, "Cliente nuevo", `<p><b>${esc(x.nombre)}</b> ${que}.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0;border-collapse:collapse;font-size:14px">${filas}</table>${x.mensaje ? box(esc(x.mensaje).replace(/\n/g, "<br>")) : ""}<p><a href="tel:+1${x.telefono}">Llamar</a> · <a href="https://wa.me/1${x.telefono}">WhatsApp</a></p>`, { href: PORTAL + "/#nuevos", text: "Ver en el portal" });
  if (dry) return Response.json({ to, subject, html });
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: x.email || to, subject, html }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return Response.json({ ok: false, error: j.message || r.status }, { status: 502 });
  await sb.from("emails_enviados").insert({ clave, tipo: "prospecto", contrato: null, destino: to, asunto: subject, resend_id: j.id || null });
  return Response.json({ ok: true });
}

Deno.serve(async (req) => {
  const url = new URL(req.url), dry = url.searchParams.get("dry") === "1", prueba = url.searchParams.get("prueba") === "1";
  const tok = req.headers.get("x-cron-token") || "";
  const ok = await sb.rpc("cron_token_ok", { t: tok });
  if (ok.error || ok.data !== true) return new Response("no autorizado", { status: 401 });
  const KEY = Deno.env.get("RESEND_API_KEY");
  if (!KEY && !dry) return new Response("Falta el secreto RESEND_API_KEY", { status: 500 });

  const pid = url.searchParams.get("prospecto");
  if (pid) return await avisarProspecto(pid, KEY, dry);

  const q = async (t: string) => { const r = await sb.from(t).select("*"); if (r.error) throw new Error(t + ": " + r.error.message); return r.data as Row[]; };
  const [[cfg], contratos, pagos, exen, duenos, perfiles, cargos, pagosAdm, remesas, log] = await Promise.all(
    ["config", "contratos", "pagos", "exenciones", "propietarios", "profiles", "cargos_adm", "pagos_adm", "remesas", "emails_enviados"].map(q));
  const enviados = new Set(log.map((x) => x.clave));
  const cargoDe = (c: Row) => +(cargos.find((x) => x.contrato === c.id)?.monto || 0);
  const mailInq = (c: Row) => (c.email || perfiles.find((p) => p.id === c.inquilino)?.email || "").trim();
  const duenoDe = (c: Row) => duenos.find((d) => d.id === c.propietario);
  const adminMail = (cfg.mail || "info@propertysolutionspr.net").toLowerCase();
  const cola: { clave: string; tipo: string; contrato: string | null; to: string; subject: string; html: string }[] = [];
  const add = (clave: string, tipo: string, c: Row | null, to: string, subject: string, html: string) => {
    if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to) || enviados.has(clave)) return;
    enviados.add(clave); cola.push({ clave, tipo, contrato: c?.id ?? null, to, subject, html });
  };
  const pagoTxt = (c: Row) => esc(c.instr_pago || cfg.instr || "").replace(/\n/g, "<br>");

  for (const c of contratos.filter((x) => x.activo !== false)) {
    const du = duenoDe(c), unidad = esc(c.unidad), inq = esc(c.nombre);
    // 1) Vencimiento del contrato
    if (c.fin) {
      const fin = parseD(c.fin), d = fin - TODAY, etapa = d >= 0 && d <= 30 ? "30" : d > 30 && d <= 60 ? "60" : null;
      if (etapa) {
        const cuando = `<b>${fmtD(fin)}</b> (faltan <b>${d} días</b>)`;
        const clave = `vence${etapa}:${c.id}:${c.fin}`;
        add(clave + ":inq", "vence", c, mailInq(c), `Tu contrato vence en ${d} días · ${c.unidad}`,
          layout(cfg, "Tu contrato está por vencer", `<p>Hola ${inq}:</p><p>Te recordamos que tu contrato de arrendamiento de <b>${unidad}</b> vence el ${cuando}.</p>${box("Si deseas renovar, comunícate con nosotros con tiempo para preparar el nuevo contrato. Si no vas a renovar, avísanos para coordinar la entrega de la propiedad.")}<p>Puedes ver tu contrato en el portal.</p>`, { href: PORTAL + "/#contrato", text: "Ver mi contrato" }));
        if (du) add(clave + ":dueno", "vence", c, (du.email || "").trim(), `Contrato por vencer en ${d} días · ${c.unidad}`,
          layout(cfg, "Contrato por vencer", `<p>Hola ${esc(du.nombre)}:</p><p>El contrato de su propiedad <b>${unidad}</b> con el inquilino <b>${inq}</b> vence el ${cuando}.</p>${box("Comuníquese con nosotros para decidir si renovamos el contrato, ajustamos la renta o preparamos la entrega de la propiedad.")}`, { href: PORTAL + "/#propiedades", text: "Ver mis propiedades" }));
      }
    }
    // 2) Pago atrasado (desde el día de recargo y cada 3 días)
    const k = calc(c, cfg, pagos, exen);
    if (k && k.late.length) {
      const prev = log.filter((x) => x.tipo === "atraso" && x.contrato === c.id).map((x) => Math.floor((Date.parse(x.created_at) - 4 * 3600e3) / 864e5));
      const ultimo = prev.length ? Math.max(...prev) : -Infinity;
      if (TODAY - ultimo >= 3) {
        const filas = k.late.map((r) => [`${fmtM(r.m)}<br><span style="font-size:12px;color:#6b6459">${r.dias} días de atraso${r.fee ? " · recargo " + money(r.fee) : ""}</span>`, money(r.bal)] as [string, string]);
        add(`atraso:${c.id}:${TODAY}`, "atraso", c, mailInq(c), `Pago atrasado: ${money(k.total)} · ${c.unidad}`,
          layout(cfg, "Tienes un pago atrasado", `<p>Hola ${inq}:</p><p>Según nuestros registros, el pago de renta de <b>${unidad}</b> está atrasado.</p>${table(filas, ["Total a pagar", money(k.total)])}${pagoTxt(c) ? box(`<b>Formas de pago</b><br>${pagoTxt(c)}`) : ""}<p>Si ya pagaste, ignora este mensaje y avísanos en el portal con “Avisar que hice un pago” para confirmarlo.</p>`, { href: PORTAL + "/#pagos", text: "Ver mi estado de cuenta" }));
      }
    }
    if (c.administrada === false || !du) continue;
    const cargo = cargoDe(c);
    // 3) Factura mensual de administración (el inquilino le paga al dueño)
    if (c.cobro === "dueno" && cargo > 0 && c.inicio && c.inicio.slice(0, 7) <= curYM && !(c.fin && c.fin.slice(0, 7) < curYM)) {
      const dia = Math.min(28, Math.max(1, +c.dia || 1)), [y, m] = curYM.split("-").map(Number);
      const yaPago = pagosAdm.some((x) => x.contrato === c.id && x.mes.slice(0, 7) === curYM);
      if (TODAY >= dayN(y, m, dia) && !yaPago)
        add(`factura:${c.id}:${curYM}`, "factura", c, (du.email || "").trim(), `Factura de administración ${fmtM(curYM)} · ${c.unidad}`,
          layout(cfg, `Factura ${facNum(c, curYM)}`, `<p>Hola ${esc(du.nombre)}:</p><p>Le enviamos la factura del servicio de administración de su propiedad correspondiente a <b>${fmtM(curYM)}</b>.</p>${table([[`Servicio de administración de propiedad — ${fmtM(curYM)}<br><span style="font-size:12px;color:#6b6459">${unidad} · Inquilino: ${inq}</span>`, money(cargo)]], ["Total", money(cargo)])}${cfg.instr ? box(`<b>Formas de pago</b><br>${esc(cfg.instr).replace(/\n/g, "<br>")}`) : ""}<p>Puede ver y descargar sus facturas en el portal.</p>`, { href: PORTAL + "/#propiedades", text: "Ver mis facturas" }));
    }
  }
  // 4) Recibo de liquidación al dueño y 5) confirmación del pago del cargo
  const reciente = (s: string) => Date.now() - Date.parse(s) < 30 * 864e5;
  for (const r of remesas.filter((x) => reciente(x.created_at))) {
    const c = contratos.find((x) => x.id === r.contrato), du = c && duenoDe(c); if (!du) continue; const m = r.mes.slice(0, 7);
    add(`recibo:${r.id}`, "recibo", c, (du.email || "").trim(), `Recibo de liquidación ${fmtM(m)} · ${c.unidad}`,
      layout(cfg, "Recibo de liquidación", `<p>Hola ${esc(du.nombre)}:</p><p>Le enviamos el pago de la renta de <b>${esc(c.unidad)}</b> correspondiente a <b>${fmtM(m)}</b>.</p>${table([[`Renta cobrada — ${fmtM(m)}<br><span style="font-size:12px;color:#6b6459">Inquilino: ${esc(c.nombre)}</span>`, money(+r.cobrado)], ["Menos: cargo de administración", "− " + money(+r.cargo)]], ["Total enviado", money(+r.monto)])}<p style="font-size:13px;color:#6b6459">Enviado el ${fmtD(parseD(r.fecha))}${r.metodo ? " · " + esc(r.metodo) : ""} · Recibo ${facNum(c, m)}-R</p>`, { href: PORTAL + "/#propiedades", text: "Ver mis recibos" }));
  }
  for (const p of pagosAdm.filter((x) => reciente(x.created_at))) {
    const c = contratos.find((x) => x.id === p.contrato), du = c && duenoDe(c); if (!du) continue; const m = p.mes.slice(0, 7);
    add(`pagoadm:${p.id}`, "pagoadm", c, (du.email || "").trim(), `Pago recibido · administración ${fmtM(m)}`,
      layout(cfg, "Gracias, recibimos su pago", `<p>Hola ${esc(du.nombre)}:</p><p>Confirmamos que recibimos el pago de la administración de <b>${esc(c.unidad)}</b> correspondiente a <b>${fmtM(m)}</b>.</p>${table([[`Factura ${facNum(c, m)}`, money(+p.monto)]])}<p style="font-size:13px;color:#6b6459">Pagado el ${fmtD(parseD(p.fecha))}${p.metodo ? " · " + esc(p.metodo) : ""}</p>`, { href: PORTAL + "/#propiedades", text: "Ver mis facturas" }));
  }

  if (prueba) {
    cola.length = 0;
    const demo = (t: string, s: string, b: string, href: string) => cola.push({ clave: `prueba:${t}:${Date.now()}`, tipo: "prueba", contrato: null, to: adminMail, subject: "[Prueba] " + s, html: layout(cfg, s, b, { href: PORTAL + href, text: "Abrir el portal" }) });
    demo("vence", "Tu contrato está por vencer", `<p>Hola (inquilino):</p><p>Te recordamos que tu contrato de arrendamiento de <b>Apto de ejemplo</b> vence el <b>${fmtD(TODAY + 30)}</b> (faltan <b>30 días</b>).</p>${box("Si deseas renovar, comunícate con nosotros con tiempo para preparar el nuevo contrato.")}`, "/#contrato");
    demo("atraso", "Tienes un pago atrasado", `<p>Hola (inquilino):</p><p>Según nuestros registros, el pago de renta de <b>Apto de ejemplo</b> está atrasado.</p>${table([[`${fmtM(curYM)}<br><span style="font-size:12px;color:#6b6459">3 días de atraso · recargo ${money(+cfg.fijo || 50)}</span>`, money(1000 + (+cfg.fijo || 50))]], ["Total a pagar", money(1000 + (+cfg.fijo || 50))])}${cfg.instr ? box(`<b>Formas de pago</b><br>${esc(cfg.instr).replace(/\n/g, "<br>")}`) : ""}`, "/#pagos");
    demo("factura", "Factura de administración", `<p>Hola (dueño):</p><p>Le enviamos la factura del servicio de administración de su propiedad correspondiente a <b>${fmtM(curYM)}</b>.</p>${table([["Servicio de administración de propiedad", money(75)]], ["Total", money(75)])}`, "/#propiedades");
  } else if (cola.length) {
    const lista = cola.map((e) => `<li>${esc(e.subject)} → ${esc(e.to)}</li>`).join("");
    cola.push({ clave: `resumen:${TODAY}`, tipo: "resumen", contrato: null, to: adminMail, subject: `Resumen del portal: ${cola.length} email(s) enviados hoy`, html: layout(cfg, "Emails enviados hoy", `<p>El portal envió estos avisos automáticos:</p><ul style="padding-left:18px">${lista}</ul>`, { href: PORTAL + "/#panel", text: "Abrir el panel" }) });
  }

  if (dry) return Response.json({ hoy: fmtD(TODAY), enviaria: cola.map(({ html, ...e }) => e) });
  const res: Row[] = [];
  for (const e of cola) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [e.to], reply_to: adminMail, subject: e.subject, html: e.html }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { await sb.from("emails_enviados").insert({ clave: e.clave, tipo: e.tipo, contrato: e.contrato, destino: e.to, asunto: e.subject, resend_id: j.id || null }); res.push({ ok: true, to: e.to, subject: e.subject }); }
    else res.push({ ok: false, to: e.to, subject: e.subject, error: j.message || r.status });
    await new Promise((s) => setTimeout(s, 600));
  }
  return Response.json({ hoy: fmtD(TODAY), resultados: res });
});
