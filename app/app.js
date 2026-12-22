{
/* ================= utilidades ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => '$' + (+n || 0).toLocaleString('es-PR', {minimumFractionDigits:2, maximumFractionDigits:2});
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [a, b, c] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, (b || 1) - 1, c || 1); };
const fmtD = s => s ? pd(s).toLocaleDateString('es-PR', {day:'numeric', month:'short', year:'numeric'}) : '';
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fmtTs = s => new Date(s).toLocaleString('es-PR', {day:'numeric', month:'short', hour:'numeric', minute:'2-digit'});
const fmtM = m => { const [a, b] = m.split('-').map(Number); return MES[b - 1] + ' ' + a; };
const curYM = () => { const d = today(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const val = id => $(id).value.trim();
const say = (id, t, bad) => { const e = $(id); if (!e) return; e.textContent = t; e.className = 'msg ' + (bad ? 'bad' : 'good'); };
const errText = e => {
  const m = (e && (e.message || e.error_description)) || '';
  if (/Invalid login/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Primero confirma tu correo con el enlace que te enviamos.';
  if (/already registered/i.test(m)) return 'Ese correo ya tiene cuenta. Inicia sesión o recupera tu contraseña.';
  if (/Password should be/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos y vuelve a intentar.';
  if (/exceeded the maximum allowed size|Payload too large/i.test(m)) return 'El archivo es demasiado grande (máximo 20 MB).';
  return m ? 'No se pudo completar: ' + m : 'No se pudo completar. Revisa tu conexión e intenta de nuevo.';
};

const REQS = [
  {k:'id', t:'Identificación con foto', d:'Licencia de conducir o pasaporte vigente.', r:1},
  {k:'ingresos', t:'Prueba de ingresos', d:'Últimos 3 talonarios de pago o planilla.', r:1},
  {k:'empleo', t:'Carta de empleo', d:'Con puesto, salario y fecha de inicio.', r:1},
  {k:'banco', t:'Estados bancarios', d:'Últimos 2 meses.', r:1},
  {k:'referencias', t:'Carta de referencia del arrendador anterior', d:'Si alquilaste antes.', r:0},
  {k:'firmada', t:'Solicitud de alquiler firmada', d:'Solo si la llenaste en papel.', r:0},
  {k:'otro', t:'Otro documento', d:'Cualquier otro documento que te pidan.', r:0}];
const STQ = ['Recibida','Programada','En progreso','Completada','Cancelada'];
const STA = ['Recibida','En revisión','Falta información','Aprobada','Denegada'];
const METODOS = ['ATH Móvil','Transferencia','Cheque','Giro','Efectivo','Otro'];

/* ================= conexión ================= */
const C = window.PORTAL_CONFIG || {};
const configured = C.SUPABASE_URL && !/PEGA-AQUI/.test(C.SUPABASE_URL) && C.SUPABASE_ANON_KEY && !/PEGA-AQUI/.test(C.SUPABASE_ANON_KEY);
const sb = configured && window.supabase ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;

const S = {session:null, prof:null, cfg:{}, contratos:[], pagos:[], exen:[], avisos:[], sols:[], docs:[], apps:[], profiles:[], duenos:[], fotosE:[], cargos:[], pagosAdm:[], remesas:[], cuentas:[], hist:[], pros:[], ready:false, recovery:false};
let sel = null;
const uid = () => S.session && S.session.user.id;
const isAdmin = () => S.prof && S.prof.rol === 'admin';
const isOwner = () => !isAdmin() && S.duenos.some(d => d.usuario === uid());

async function load() {
  if (!sb || !S.session) { S.ready = true; render(); return; }
  const q = t => sb.from(t).select('*');
  const [p, cfg, con, pag, ex, av, so, doc, ap, prs, du, fe, ca, pa, rm, cp, hi, pr] = await Promise.all([
    sb.from('profiles').select('*').eq('id', uid()).maybeSingle(),
    sb.from('config').select('*').eq('id', 1).maybeSingle(),
    q('contratos').order('nombre'), q('pagos').order('fecha', {ascending:false}), q('exenciones'),
    q('avisos_pago').order('created_at', {ascending:false}), q('solicitudes').order('created_at', {ascending:false}),
    q('documentos').order('created_at', {ascending:false}), q('aplicaciones'),
    q('profiles').order('nombre'), q('propietarios').order('nombre'), q('fotos_estado').order('created_at'), q('cargos_adm'), q('pagos_adm'), q('remesas'), q('cuentas_pago'), q('historial').order('id', {ascending:false}).limit(400), q('prospectos').order('created_at', {ascending:false}).limit(300)]);
  const firstErr = [p, cfg, con, pag, ex, av, so, doc, ap, prs, du, fe, ca, pa, rm, cp].find(r => r.error);
  if (firstErr) $('foot').textContent = errText(firstErr.error);
  S.prof = p.data; S.cfg = cfg.data || {}; S.contratos = con.data || []; S.pagos = pag.data || []; S.exen = ex.data || [];
  S.avisos = av.data || []; S.sols = so.data || []; S.docs = doc.data || []; S.apps = ap.data || []; S.profiles = prs.data || []; S.duenos = du.data || []; S.fotosE = fe.data || []; S.cargos = ca.data || []; S.pagosAdm = pa.data || []; S.remesas = rm.data || []; S.cuentas = cp.data || []; S.hist = hi.data || []; S.pros = pr.data || [];
  S.ready = true;
  render();
}

/* ================= estado de cuenta y recargos ================= */
function months(from, to) {
  const out = []; let [y, m] = from.split('-').map(Number); const [ty, tm] = to.split('-').map(Number);
  while ((y < ty || (y === ty && m <= tm)) && out.length < 240) { out.push(y + '-' + pad(m)); if (++m > 12) { m = 1; y++; } }
  return out;
}
function calc(c) {
  if (!c || c.administrada === false || c.cobro === 'dueno' || !(+c.renta) || !c.inicio) return null;
  const cfg = S.cfg, t = today(), g = +cfg.gracia || 0, fijo = +cfg.fijo || 0, dia = +cfg.diario || 0, max = +cfg.maximo || 0, d2 = +cfg.dias2 || 0, f2 = +cfg.fijo2 || 0;
  const renta = +c.renta, dp = Math.min(28, Math.max(1, +c.dia || 1));
  const pays = S.pagos.filter(p => p.contrato === c.id);
  const exen = new Set(S.exen.filter(e => e.contrato === c.id).map(e => e.mes.slice(0, 7)));
  const rows = months(c.inicio.slice(0, 7), curYM()).map(m => {
    const [y, mo] = m.split('-').map(Number), due = new Date(y, mo - 1, dp), lim = new Date(y, mo - 1, dp + g);
    const ps = pays.filter(p => p.mes.slice(0, 7) === m).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    let cum = 0, full = null;
    for (const p of ps) { cum += +p.monto || 0; if (!full && cum >= renta) full = pd(p.fecha); }
    const end = full || t, late = end > lim, days = Math.max(0, Math.round((end - due) / 864e5));
    let fee = 0;
    if (late && !exen.has(m)) { fee = (d2 && f2 && days >= d2 ? f2 : fijo) + dia * Math.max(0, days - g); if (max > 0) fee = Math.min(fee, max); }
    const bal = Math.round((renta + fee - cum) * 100) / 100;
    const st = bal <= 0 ? 'Pagado' : t < due ? 'Por vencer' : t <= lim ? 'En periodo de gracia' : 'Atrasado';
    return {m, due, lim, renta, paid:cum, fee, bal, st, exento:exen.has(m)};
  });
  const owe = rows.filter(r => r.bal > 0), late = owe.filter(r => r.st === 'Atrasado');
  return {rows, bal:owe.reduce((s, r) => s + r.bal, 0), late, lateAmt:late.reduce((s, r) => s + r.bal, 0),
          fees:late.reduce((s, r) => s + r.fee, 0), next:owe.find(r => r.st !== 'Atrasado') || null};
}
function feeText() {
  const f = +S.cfg.fijo || 0, d = +S.cfg.diario || 0, m = +S.cfg.maximo || 0, d2 = +S.cfg.dias2 || 0, f2 = +S.cfg.fijo2 || 0, s = [];
  if (f) s.push(money(f)); if (d) s.push(money(d) + ' por cada día adicional');
  let t = s.join(' más ') || '$0';
  if (d2 && f2) t += `, que sube a ${money(f2)} si pasan ${d2} días o más desde la fecha de pago`;
  if (m) t += ` (máximo ${money(m)} al mes)`; return t;
}
const longDate = d => d.toLocaleDateString('es-PR', {day:'numeric', month:'long'});
function payCard(c, name) {
  const k = calc(c);
  if (c && (c.administrada === false || c.cobro === 'dueno')) return `<div class="card"><h3>Pagos</h3><p class="mut" style="margin:0">Los pagos de este contrato se hacen directamente al dueño de la propiedad.</p></div>`;
  if (!k) return `<div class="card"><h3>Pagos</h3><p class="mut">${c ? 'El contrato aún no tiene renta configurada.' : 'Tu cuenta aún no está vinculada a un contrato. Si te dieron un código de invitación, escríbelo en “Mi cuenta”.'}</p></div>`;
  const t = today();
  if (k.late.length) {
    const days = Math.max(...k.late.map(r => Math.round((t - r.due) / 864e5)));
    return `<div class="alert"><div class="small">Pago atrasado${name ? ' · ' + esc(name) : ''}</div><div class="big">${money(k.bal)}</div>
      <p style="margin:.6em 0 0">${k.late.length === 1 ? 'Un mes' : k.late.length + ' meses'} en atraso (${k.late.map(r => fmtM(r.m)).join(', ')}), con ${days} días de retraso. Recargo aplicado: <b>${money(k.fees)}</b>. Paga lo antes posible para evitar recargos adicionales.</p>
      ${name ? '' : '<p style="margin:.8em 0 0"><a class="btn" href="#pagos">Ver detalle y cómo pagar</a></p>'}</div>`;
  }
  if (k.next) {
    const d = Math.round((k.next.due - t) / 864e5), warn = d <= (+S.cfg.aviso || 5);
    const txt = d > 0 ? `vence en ${d} día${d === 1 ? '' : 's'}, el ${longDate(k.next.due)}` : d === 0 ? 'vence hoy' : `venció; estás en el periodo de gracia hasta el ${longDate(k.next.lim)}`;
    return `<div class="card" style="${warn ? 'border:2px solid var(--warn)' : ''}"><div class="small mut">${warn ? 'Recordatorio de pago' : 'Próximo pago'}</div><div class="big">${money(k.next.bal)}</div>
      <p style="margin:.6em 0 0">La renta de ${fmtM(k.next.m)} ${txt}.${(+S.cfg.fijo || +S.cfg.diario) ? ` Después de ${+S.cfg.gracia || 0} días de gracia se aplica un recargo de ${feeText()}.` : ''}</p></div>`;
  }
  return `<div class="alert ok"><div class="small">Estado de cuenta</div><div class="big">Al día</div><p style="margin:.6em 0 0">No hay balance pendiente. ¡Gracias por pagar a tiempo!</p></div>`;
}
function ledTable(c, admin) {
  const k = calc(c); if (!k) return '<p class="mut">Sin contrato configurado.</p>';
  const cls = st => st === 'Pagado' ? 'p-ok' : st === 'Atrasado' ? 'p-bad' : st === 'En periodo de gracia' ? 'p-warn' : '';
  return `<table class="stack"><thead><tr><th>Mes</th><th>Vence</th><th>Renta</th><th>Pagado</th><th>Recargo</th><th>Balance</th><th>Estado</th>${admin ? '<th></th>' : ''}</tr></thead><tbody>${
    k.rows.slice().reverse().map(r => `<tr><td>${fmtM(r.m)}</td><td>${r.due.toLocaleDateString('es-PR', {day:'numeric', month:'short'})}</td><td class="n">${money(r.renta)}</td><td class="n">${money(r.paid)}</td><td class="n">${r.fee ? money(r.fee) : r.exento ? 'Exento' : '—'}</td><td class="n"><b>${money(Math.max(0, r.bal))}</b></td><td><span class="pill ${cls(r.st)}">${r.st}</span></td>${
      admin ? `<td>${(r.fee || r.exento) ? `<button type="button" class="ghost small" data-exento="${r.m}" data-cid="${c.id}">${r.exento ? 'Quitar exención' : 'Eximir recargo'}</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}

/* ================= navegación ================= */
const TT = [['inicio','Inicio'],['contrato','Mi contrato'],['servicio','Solicitar servicio'],['pagos','Pagos'],['documentos','Documentos']];
const TA = [['panel','Panel'],['nuevos','Clientes nuevos'],['contratos','Contratos'],['duenos','Dueños'],['clientes','Clientes'],['solicitudes','Solicitudes'],['historial','Historial'],['ajustes','Ajustes']];
const TO = [['propiedades','Mis propiedades']];
function tabs() {
  if (S.recovery) return [['clave','Nueva contraseña']];
  const K = [['servicios','Nuestros servicios'], ['contacto','Contáctanos']];
  if (!S.session) return [['acceso','Iniciar sesión'], ...K];
  if (!S.ready) return [['inicio','Inicio'], ...K];
  return [...(isAdmin() ? TA : isOwner() ? TO : TT), ...K];
}
function route() {
  const ts = tabs(), h = location.hash.slice(1), cur = ts.some(t => t[0] === h) ? h : ts[0][0];
  $('nav').innerHTML = ts.map(([k, t]) => `<a href="#${k}"${k === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== 'v-' + cur);
  const cf = S.cfg || {};
  if (cf.tel) { $('kTel').textContent = cf.tel; $('kTel').href = 'tel:+1' + cf.tel.replace(/\D/g, '').slice(-10); }
  if (cf.mail) { $('kMail').textContent = cf.mail.toLowerCase(); $('kMail').href = 'mailto:' + cf.mail; }
  if (cf.horario) $('kHor').textContent = cf.horario;
  if (cf.emer) $('kEmer').textContent = cf.emer;
  $('logout').hidden = !S.session; $('refresh').hidden = !S.session || S.recovery;
}
addEventListener('hashchange', route);

/* ================= render ================= */
function render() {
  $('setupMsg').hidden = !!sb;
  $('propName').textContent = S.cfg.nombre || 'Property Solutions';
  document.title = S.cfg.nombre || 'Property Solutions';
  const p = S.prof;
  $('who').textContent = !S.session ? 'Inicia sesión o crea tu cuenta' : isAdmin() ? 'Administración · ' + (p.nombre || p.email) : isOwner() ? 'Dueño · ' + (p.nombre || p.email) : p ? `${p.nombre}${p.unidad ? ' · ' + p.unidad : ''}` : 'Cargando…';
  if (S.session && S.ready) { if (isAdmin()) renderAdmin(); else if (isOwner()) renderOwner(); else renderTenant(); }
  route();
  hydrate();
}

const fileBtn = (path, label) => `<button type="button" class="link small" data-file="${esc(path)}">${esc(label)}</button>`;
/* ---------- contrato: vencimiento, PDF y fotos ---------- */
function finInfo(c) {
  if (!c || !c.fin) return null;
  const d = Math.round((pd(c.fin) - today()) / 864e5), f = longDate(pd(c.fin)) + ' de ' + pd(c.fin).getFullYear();
  if (d < 0) return {d, cls:'p-bad', txt:`Venció el ${f}`};
  if (d === 0) return {d, cls:'p-bad', txt:'Vence hoy'};
  return {d, cls:d <= 30 ? 'p-bad' : d <= 60 ? 'p-warn' : 'p-ok', txt:`Vence el ${f} · faltan ${d} día${d === 1 ? '' : 's'}`};
}
const finPill = c => { const f = finInfo(c); return f ? `<span class="pill ${f.cls}">${f.d < 0 ? 'Vencido' : f.d + ' días'}</span>` : '<span class="pill">Sin fecha fin</span>'; };
const duenoDe = c => S.duenos.find(d => d.id === c.propietario);
const cargoDe = c => +((S.cargos.find(x => x.contrato === c.id) || {}).monto) || 0;
const thumbs = (list, del) => list.length ? `<div class="thumbs">${list.map(f => `<figure><button type="button" class="thumb" data-file="${esc(f.path)}" aria-label="Abrir foto ${esc(f.nombre)}"><img data-sign="${esc(f.path)}" alt=""></button>${del ? `<button type="button" class="link small" data-delfoto="${f.id}">Quitar</button>` : ''}</figure>`).join('')}</div>` : '<p class="small mut" style="margin:0">Sin fotos todavía.</p>';
function conCard(c, admin) {
  const f = finInfo(c), du = duenoDe(c), fe = S.fotosE.filter(x => x.contrato === c.id);
  const row = (l, v) => v ? `<tr><th>${l}</th><td>${v}</td></tr>` : '';
  return `<div class="card stack-v"><div class="row between"><h3 style="margin:0">Contrato · ${esc(c.unidad)}</h3>${f ? `<span class="pill ${f.cls}">${f.d < 0 ? 'Vencido' : f.d <= 60 ? 'Por vencer' : 'Vigente'}</span>` : ''}</div>
    ${f && f.d <= 60 ? `<div class="policy"><p><b>${esc(f.txt)}.</b> ${f.d < 0 ? 'Comunícate con la administración para renovar o coordinar la entrega.' : 'Si deseas renovar, comunícate con la administración.'}</p></div>` : ''}
    <table><tbody>${row('Inquilino', esc(c.nombre))}${row('Propiedad', esc(c.unidad))}${row('Dueño', du && (admin || isOwner()) ? esc(du.nombre) : '')}
    ${row('Tipo', c.administrada === false ? 'Alquilada por Lizamar Rivera (solo arrendamiento)' : 'Administrado por ' + esc(S.cfg.nombre || 'Property Solutions'))}
    ${row('Cargo de administración', (admin || isOwner()) && c.administrada !== false && cargoDe(c) ? money(cargoDe(c)) + ' al mes' : '')}${row('Renta', +c.renta ? money(c.renta) + ' al mes · día ' + (+c.dia) : '')}${row('Depósito', +c.deposito ? money(c.deposito) : '')}
    ${row('Inicio', c.inicio ? fmtD(c.inicio) : '')}${row('Vencimiento', f ? esc(f.txt) : 'Sin fecha')}${row('Llaves entregadas al inquilino', c.llaves_entregadas != null ? String(c.llaves_entregadas) : '')}${row('Llaves devueltas al entregar la propiedad', c.llaves_devueltas != null ? String(c.llaves_devueltas) + (c.llaves_entregadas != null && c.llaves_devueltas < c.llaves_entregadas ? ' · faltan ' + (c.llaves_entregadas - c.llaves_devueltas) : '') : '')}${row('Detalle de llaves', esc(c.llaves_detalle || ''))}</tbody></table>
    <div><h3>Contrato firmado</h3>${c.pdf_path ? `<button type="button" class="btn ghost" data-file="${esc(c.pdf_path)}">Ver contrato (PDF)</button>` : '<p class="small mut" style="margin:0">La administración aún no ha subido el contrato firmado.</p>'}</div>
    <div><h3>Fotos de entrega de la propiedad</h3>${thumbs(fe.filter(x => x.etapa === 'entrega'))}</div>
    <div><h3>Fotos de devolución de la propiedad</h3>${thumbs(fe.filter(x => x.etapa === 'devolucion'))}</div></div>`;
}
const signed = {};
async function hydrate() {
  if (!sb) return;
  const imgs = [...document.querySelectorAll('img[data-sign]')], now = Date.now(), need = [];
  for (const i of imgs) { const c = signed[i.dataset.sign]; if (c && c.t > now) { if (i.src !== c.u) i.src = c.u; } else need.push(i.dataset.sign); }
  const uniq = [...new Set(need)]; if (!uniq.length) return;
  const {data} = await sb.storage.from('documentos').createSignedUrls(uniq, 3600);
  for (const r of data || []) if (r.signedUrl) signed[r.path] = {u:r.signedUrl, t:now + 3000e3};
  for (const i of document.querySelectorAll('img[data-sign]')) { const c = signed[i.dataset.sign]; if (c && i.src !== c.u) i.src = c.u; }
}

const fotos = f => (f && f.length) ? `<div class="row small" style="margin-top:4px">${f.map((x, i) => fileBtn(x.path, 'Foto ' + (i + 1))).join('')}</div>` : '';

/* ---------- inquilino ---------- */
let appFilled = false;
function renderTenant() {
  const p = S.prof || {}, me = uid(), c = S.contratos.find(x => x.inquilino === me);
  const card = payCard(c); $('payAlert').innerHTML = card; $('payAlert2').innerHTML = card;
  if (S.cfg.tel) { $('hTel').textContent = S.cfg.tel; $('hTel').href = 'tel:+1' + S.cfg.tel.replace(/\D/g, '').slice(-10); }
  if (S.cfg.mail) { $('hMail').textContent = S.cfg.mail.toLowerCase(); $('hMail').href = 'mailto:' + S.cfg.mail; }
  $('contactBox').innerHTML = `Oficina: ${esc(S.cfg.tel || '—')}${S.cfg.mail ? ' · ' + esc(S.cfg.mail) : ''}<br>Horario de oficina: ${esc(S.cfg.horario || 'lunes a viernes, 9:00 a.m. a 5:00 p.m.')}<br>Solo emergencias fuera de horario: <b>${esc(S.cfg.emer || '—')}</b> · Fuego o peligro: <b>911</b>`;
  $('emerTel').textContent = S.cfg.emer || 'la oficina';
  $('horTxt').textContent = S.cfg.horario || 'lunes a viernes, 9:00 a.m. a 5:00 p.m.';
  const sols = S.sols.filter(s => s.usuario === me);
  const rq = s => `<div><div class="row between"><b>${esc(s.categoria)}</b><span class="pill ${s.estado === 'Completada' ? 'p-ok' : s.urgencia === 'Emergencia' ? 'p-bad' : ''}">${esc(s.estado)}</span></div>
    <div class="small mut">${fmtD(s.created_at)} · ${esc(s.urgencia)}${s.lugar ? ' · ' + esc(s.lugar) : ''}</div><div class="small">${esc(s.descripcion)}</div>
    ${s.visita ? `<div class="small"><b>Visita:</b> ${fmtD(s.visita)}</div>` : ''}${s.nota_admin ? `<div class="small"><b>Administración:</b> ${esc(s.nota_admin)}</div>` : ''}${fotos(s.fotos)}</div>`;
  const open = sols.filter(s => !['Completada','Cancelada'].includes(s.estado));
  $('homeReqs').innerHTML = open.length ? open.map(rq).join('') : '<p class="mut">No tienes solicitudes abiertas.</p>';
  $('reqList').innerHTML = sols.length ? sols.map(rq).join('') : '<p class="mut">Aún no has enviado solicitudes.</p>';
  const docs = S.docs.filter(d => d.usuario === me);
  $('reqDocs').innerHTML = REQS.map(R => `<div class="req"><div><b>${R.t}</b>${R.r ? '' : ' <span class="small mut">(opcional)</span>'}<div class="small mut">${R.d}</div>
    ${docs.filter(d => d.requisito === R.k).map(d => `<div class="small row" style="margin-top:4px">${fileBtn(d.path, d.nombre)}<span class="pill ${d.estado === 'Aprobado' ? 'p-ok' : d.estado === 'Rechazado' ? 'p-bad' : ''}">${esc(d.estado)}</span>${d.nota ? `<span class="mut">${esc(d.nota)}</span>` : ''}${d.estado !== 'Aprobado' ? `<button type="button" class="ghost small" data-deldoc="${d.id}">Quitar</button>` : ''}</div>`).join('')}
    <div class="msg small" id="up-${R.k}"></div></div>
    <label class="btn ghost" style="cursor:pointer;margin:0">Subir<input type="file" data-up="${R.k}" accept="image/*,application/pdf" hidden></label></div>`).join('');
  const need = REQS.filter(R => R.r), have = need.filter(R => docs.some(d => d.requisito === R.k)).length, ok = need.filter(R => docs.some(d => d.requisito === R.k && d.estado === 'Aprobado')).length;
  const app = S.apps.find(a => a.usuario === me);
  $('homeDocs').innerHTML = `<div class="kpi"><b>${have} de ${need.length}</b><span class="small mut">documentos requeridos subidos · ${ok} aprobados</span></div><p class="small">Solicitud de alquiler: <b>${app ? esc(app.estado) : 'Sin llenar'}</b></p><a class="btn ghost" href="#documentos">Ir a documentos</a>`;
  $('appStatus').innerHTML = app && app.enviada ? `<p class="small"><span class="pill">${esc(app.estado)}</span> Enviada el ${fmtD(app.enviada)}.${app.nota ? ' ' + esc(app.nota) : ''}</p>` : '<p class="small mut">Puedes guardar un borrador y enviarla cuando esté completa.</p>';
  $('homeProfile').innerHTML = `<p style="margin:0"><b>${esc(p.nombre)}</b><br><span class="small">${p.tipo === 'solicitante' ? 'Solicitante' : 'Inquilino'}${(c && c.unidad) || p.unidad ? ' · ' + esc((c && c.unidad) || p.unidad) : ''}<br>${esc(p.telefono)} · ${esc(p.email)}</span></p>${c && +c.renta ? `<p class="small">Renta: <b>${money(c.renta)}</b> · vence el día ${+c.dia} de cada mes</p>` : ''}`;
  $('fCodigo').hidden = !!c;
  $('myCon').innerHTML = c ? conCard(c) : '<div class="card mut">Tu cuenta aún no está vinculada a un contrato. Si te dieron un código de invitación, escríbelo en “Mi cuenta”, en Inicio.</div>';
  const fi = finInfo(c);
  if (fi) $('homeProfile').innerHTML += `<p class="small" style="margin:.4em 0 0">Contrato: <span class="pill ${fi.cls}">${esc(fi.txt)}</span></p>`;
  $('ledTable').innerHTML = ledTable(c);
  $('feeRule').textContent = `Recargo por atraso: ${feeText()}, después de ${+S.cfg.gracia || 0} días de gracia.`;
  $('payInstr').textContent = (c && c.instr_pago) || S.cfg.instr || 'La administración publicará aquí las formas de pago.';
  const avs = S.avisos.filter(a => a.usuario === me);
  $('avisoList').innerHTML = avs.map(a => `<div class="row between"><span>${money(a.monto)} · ${fmtD(a.fecha)} · ${esc(a.metodo)}</span><span class="pill ${a.estado === 'Confirmado' ? 'p-ok' : a.estado === 'No recibido' ? 'p-bad' : ''}">${esc(a.estado)}</span></div>`).join('');
  if (!appFilled) fillApp(app ? app.datos : null);
}

const AF = {sNom:'nombre',sNac:'nac',sTel:'tel',sEmail:'email',sUni:'unidad',sMud:'mudanza',sDir:'dir',sTiem:'tiempo',sArr:'arr',sArrTel:'arrTel',sMot:'motivo',sPat:'patrono',sPue:'puesto',sIng:'ingreso',sAnt:'antig',sOcu:'ocup',sMas:'mascotas',sVeh:'vehic',sDes:'desahucio',sRef1:'ref1',sRef2:'ref2',sEme:'emer',sFir:'firma',sFec:'fechaF'};
function fillApp(a) {
  appFilled = true; a = a || {}; const p = S.prof || {};
  const dflt = {sNom:p.nombre, sTel:p.telefono, sEmail:p.email, sUni:p.unidad, sFec:dstr(today())};
  for (const [id, k] of Object.entries(AF)) $(id).value = a[k] ?? dflt[id] ?? '';
  $('sAut').checked = !!a.aut; $('sVer').checked = !!a.ver;
}
function readApp() { const a = {}; for (const [id, k] of Object.entries(AF)) a[k] = val(id); a.aut = $('sAut').checked; a.ver = $('sVer').checked; return a; }

/* ---------- cuentas con el dueño ---------- */
function ownerRows(c) {
  if (!c || c.administrada === false || !c.inicio) return [];
  const cargo = cargoDe(c), finM = c.fin ? c.fin.slice(0, 7) : null, to = finM && finM < curYM() ? finM : curYM();
  return months(c.inicio.slice(0, 7), to).map(m => {
    if (c.cobro === 'dueno') { const pg = S.pagosAdm.find(x => x.contrato === c.id && x.mes.slice(0, 7) === m);
      return {m, cargo:pg ? +pg.monto : cargo, pg, pend:!pg && cargo > 0}; }
    const cobrado = S.pagos.filter(x => x.contrato === c.id && x.mes.slice(0, 7) === m).reduce((t, x) => t + (+x.monto || 0), 0);
    const rm = S.remesas.find(x => x.contrato === c.id && x.mes.slice(0, 7) === m);
    const cg = rm ? +rm.cargo : Math.min(cargo, cobrado), neto = rm ? +rm.monto : Math.max(0, cobrado - cg);
    return {m, cobrado:rm ? +rm.cobrado : cobrado, cargo:cg, neto, rm, pend:!rm && cobrado > 0};
  });
}
const facNum = (c, m) => `PS-${m.replace('-', '')}-${c.id.replace(/-/g, '').slice(0, 4).toUpperCase()}`;
function ownerLedger(c, admin) {
  if (!c || c.administrada === false) return '';
  const rows = ownerRows(c).slice().reverse(), du = duenoDe(c);
  const met = admin ? `<div class="row small"><label for="om-${c.id}" style="margin:0">Método al marcar</label><select id="om-${c.id}" style="width:auto">${METODOS.map(x => `<option>${x}</option>`).join('')}</select></div>` : '';
  if (c.cobro === 'dueno') {
    const deuda = rows.filter(r => r.pend).reduce((t, r) => t + r.cargo, 0);
    return `<div class="card stack-v"><div class="row between"><h3 style="margin:0">Cargos de administración</h3>${deuda ? `<span class="pill p-bad">Pendiente ${money(deuda)}</span>` : '<span class="pill p-ok">Al día</span>'}</div>
    <p class="small mut" style="margin:0">El inquilino le paga directo ${admin ? 'al dueño' : 'a usted'}${du && admin ? ' (' + esc(du.nombre) + ')' : ''}, y ${admin ? 'el dueño le paga' : 'usted le paga'} a ${esc(S.cfg.nombre || 'Property Solutions')} el cargo de administración de ${money(cargoDe(c))} al mes.</p>${met}
    ${rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Mes</th><th>Cargo</th><th>Pago</th><th>Estado</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${fmtM(r.m)}</td><td class="n">${money(r.cargo)}</td><td>${r.pg ? fmtD(r.pg.fecha) + (r.pg.metodo ? ' · ' + esc(r.pg.metodo) : '') : '—'}</td><td><span class="pill ${r.pg ? 'p-ok' : r.pend ? 'p-bad' : ''}">${r.pg ? 'Pagado' : r.pend ? 'Pendiente' : 'Sin cargo'}</span></td>
      <td><span class="row">${r.cargo || r.pg ? `<button type="button" class="ghost small" data-print="fac|${c.id}|${r.m}">Factura</button>` : ''}${admin ? r.pg ? `<button type="button" class="link small" data-oadel="${r.pg.id}">Quitar pago</button>` : r.pend ? `<button type="button" class="small" data-oapay="${c.id}|${r.m}">Marcar pagado</button>` : '' : ''}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="mut" style="margin:0">Aún no hay meses.</p>'}</div>`;
  }
  const porEnviar = rows.filter(r => r.pend).reduce((t, r) => t + r.neto, 0);
  return `<div class="card stack-v"><div class="row between"><h3 style="margin:0">Liquidación ${admin ? 'al dueño' : 'de la renta'}</h3>${porEnviar ? `<span class="pill p-warn">Por enviar ${money(porEnviar)}</span>` : '<span class="pill p-ok">Al día</span>'}</div>
  ${admin && du ? `<p class="small" style="margin:0"><span class="mut">Enviar a:</span> ${cuentaTxt(du)}</p>` : ''}
  <p class="small mut" style="margin:0">El inquilino paga a ${esc(S.cfg.nombre || 'Property Solutions')}. Cada mes se descuenta el cargo de administración (${money(cargoDe(c))}) y se envía el resto ${admin ? 'al dueño' : 'a usted'}${du && admin ? ' (' + esc(du.nombre) + ')' : ''}.</p>${met}
  ${rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Mes</th><th>Renta cobrada</th><th>Cargo adm.</th><th>${admin ? 'Neto al dueño' : 'Neto para usted'}</th><th>Estado</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${fmtM(r.m)}</td><td class="n">${money(r.cobrado)}</td><td class="n">${r.cargo ? '− ' + money(r.cargo) : '—'}</td><td class="n"><b>${money(r.neto)}</b></td>
    <td><span class="pill ${r.rm ? 'p-ok' : r.pend ? 'p-warn' : ''}">${r.rm ? 'Enviado ' + fmtD(r.rm.fecha) : r.pend ? 'Por enviar' : 'Sin cobro'}</span></td>
    <td><span class="row">${r.rm || r.cobrado ? `<button type="button" class="ghost small" data-print="rec|${c.id}|${r.m}">Recibo</button>` : ''}${admin ? r.rm ? `<button type="button" class="link small" data-rmdel="${r.rm.id}">Quitar envío</button>` : r.pend ? `<button type="button" class="small" data-rmsend="${c.id}|${r.m}">Marcar enviado</button>` : '' : ''}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="mut" style="margin:0">Aún no hay meses.</p>'}</div>`;
}
function printDoc(kind, cid, m) {
  const c = S.contratos.find(x => x.id === cid), du = duenoDe(c) || {}, cf = S.cfg, r = ownerRows(c).find(x => x.m === m); if (!r) return;
  const logo = new URL('logo.png', location.href).href;
  const fac = kind === 'fac', num = facNum(c, m) + (fac ? '' : '-R');
  const fecha = fac ? fmtD(m + '-' + pad(Math.min(28, +c.dia || 1))) : r.rm ? fmtD(r.rm.fecha) : fmtD(dstr(today()));
  const lines = fac ? `<tr><td>Servicio de administración de propiedad — ${fmtM(m)}<br><span class="m">${esc(c.unidad)} · Inquilino: ${esc(c.nombre)}</span></td><td class="n">${money(r.cargo)}</td></tr>`
    : `<tr><td>Renta cobrada — ${fmtM(m)}<br><span class="m">${esc(c.unidad)} · Inquilino: ${esc(c.nombre)}</span></td><td class="n">${money(r.cobrado)}</td></tr><tr><td>Menos: cargo de administración</td><td class="n">− ${money(r.cargo)}</td></tr>`;
  const total = fac ? r.cargo : r.neto;
  const estado = fac ? (r.pg ? `Pagada el ${fmtD(r.pg.fecha)}${r.pg.metodo ? ' · ' + esc(r.pg.metodo) : ''}` : 'Pendiente de pago') : (r.rm ? `Enviado al dueño el ${fmtD(r.rm.fecha)}${r.rm.metodo ? ' · ' + esc(r.rm.metodo) : ''}` : 'Pendiente de envío');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${fac ? 'Factura' : 'Recibo'} ${num}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400;500&display=swap" rel="stylesheet">
  <style>body{margin:0;background:#fbf8f2;color:#151515;font:14px/1.6 Montserrat,system-ui,sans-serif}.doc{max-width:760px;margin:24px auto;background:#fff;border:1px solid #e6d8bd;padding:48px}
  header{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:1px solid #e6d8bd;padding-bottom:24px}header img{width:220px}.co{text-align:right;font-size:12px;color:#6b6459}
  h1{font:500 30px 'Playfair Display',serif;letter-spacing:.12em;text-transform:uppercase;margin:28px 0 4px}.meta{display:flex;flex-wrap:wrap;gap:8px 40px;font-size:13px;margin-bottom:24px}.meta b{display:block;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#6b6459;font-weight:500}
  table{width:100%;border-collapse:collapse;margin-top:8px}th{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#6b6459;text-align:left;font-weight:500;border-bottom:1px solid #151515;padding:8px 0}td{padding:12px 0;border-bottom:1px solid #e6d8bd;vertical-align:top}.n{text-align:right;white-space:nowrap}.m{font-size:12px;color:#6b6459}
  .tot td{border-bottom:0;font:500 22px 'Playfair Display',serif;font-variant-numeric:lining-nums;padding-top:18px}.st{display:inline-block;margin-top:18px;padding:4px 14px;border:1px solid ${(fac ? r.pg : r.rm) ? '#2f6b47;color:#2f6b47' : '#9b2c2c;color:#9b2c2c'};border-radius:99px;font-size:11px;letter-spacing:.1em;text-transform:uppercase}
  .pay{margin-top:28px;padding:16px 18px;background:#f6f1e7;border-left:3px solid #b8975a;white-space:pre-line;font-size:13px}footer{margin-top:32px;font-size:11px;color:#6b6459;text-align:center}.bar{max-width:760px;margin:16px auto 0;text-align:right}.bar button{font:500 12px Montserrat;letter-spacing:.14em;text-transform:uppercase;background:#151515;color:#fff;border:0;padding:12px 22px;cursor:pointer}
  @media print{body{background:#fff}.doc{border:0;margin:0;padding:0}.bar{display:none}}</style></head><body>
  <div class="bar"><button onclick="print()">Imprimir o guardar PDF</button></div>
  <div class="doc"><header><img src="${logo}" alt="${esc(cf.nombre || 'Property Solutions')}"><div class="co">${esc(cf.nombre || 'Property Solutions')}<br>66 Calle Santiago Iglesias<br>San Juan, PR 00907<br>${esc(cf.tel || '')}<br>${esc((cf.mail || '').toLowerCase())}</div></header>
  <h1>${fac ? 'Factura' : 'Recibo de liquidación'}</h1>
  <div class="meta"><div><b>Número</b>${num}</div><div><b>Fecha</b>${fecha}</div><div><b>${fac ? 'Facturado a' : 'Dueño'}</b>${esc(du.nombre || '—')}${du.email ? '<br>' + esc(du.email) : ''}</div><div><b>Propiedad</b>${esc(c.unidad)}</div></div>
  <table><thead><tr><th>Concepto</th><th class="n">Monto</th></tr></thead><tbody>${lines}<tr class="tot"><td>${fac ? 'Total' : 'Total enviado al dueño'}</td><td class="n">${money(total)}</td></tr></tbody></table>
  <span class="st">${estado}</span>
  ${fac && !r.pg && cf.instr ? `<div class="pay"><b>Formas de pago</b>\n${esc(cf.instr)}</div>` : ''}
  <footer>Gracias por confiar en ${esc(cf.nombre || 'Property Solutions')}.</footer></div></body></html>`;
  const w = window.open('', '_blank'); if (!w) { $('foot').textContent = 'Permite las ventanas emergentes para ver la factura.'; return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* ---------- dueño ---------- */
/* ---------- cuenta para recibir pagos (dueño) ---------- */
const BANCOS = ['Banco Popular','Oriental','FirstBank','Cooperativa','Otro'];
const cuentaDe = id => S.cuentas.find(x => x.propietario === id);
const mask = n => n ? '•••• ' + String(n).slice(-4) : '';
function cuentaTxt(d, full) {
  const k = cuentaDe(d.id); if (!k) return '<span class="mut">El dueño no ha indicado dónde recibir sus pagos.</span>';
  if (k.metodo === 'ATH Móvil') return `ATH Móvil · <b>${esc(k.ath || '—')}</b>${k.titular ? ' · a nombre de ' + esc(k.titular) : ''}`;
  if (k.metodo === 'Cheque') return `Cheque a nombre de <b>${esc(k.titular || d.nombre)}</b>`;
  const num = full ? esc(k.numero) : `<span data-mask="${esc(k.numero)}">${esc(mask(k.numero))}</span> <button type="button" class="link small" data-reveal>Ver</button>`;
  return `${esc(k.banco || '—')}${k.tipo ? ' · ' + esc(k.tipo) : ''} · cuenta <b>${num}</b>${k.ruta ? ' · ruta ' + esc(k.ruta) : ''}${k.titular ? ' · a nombre de ' + esc(k.titular) : ''}`;
}
function cuentaForm(d) {
  const k = cuentaDe(d.id) || {metodo:'Depósito directo'}, otro = k.banco && !BANCOS.includes(k.banco);
  const o = (list, v) => list.map(x => `<option${x === v ? ' selected' : ''}>${x}</option>`).join('');
  return `<form class="stack-v" data-cpform="${d.id}">
   <div class="g2">
    <div><label>¿Cómo quiere recibir sus pagos?</label><select name="metodo">${o(['Depósito directo','ATH Móvil','Cheque'], k.metodo)}</select></div>
    <div><label>A nombre de</label><input name="titular" value="${esc(k.titular || '')}" placeholder="Nombre en la cuenta"></div>
    <div data-cp="dep"><label>Banco o cooperativa</label><select name="banco">${o(BANCOS, otro ? 'Otro' : k.banco || 'Banco Popular')}</select></div>
    <div data-cp="dep"><label>Nombre del banco o cooperativa (si escogiste Cooperativa u Otro)</label><input name="banco2" value="${esc(otro ? k.banco : '')}" placeholder="Ej. Cooperativa de Arecibo"></div>
    <div data-cp="dep"><label>Tipo de cuenta</label><select name="tipo">${o(['Cheques','Ahorros'], k.tipo || 'Cheques')}</select></div>
    <div data-cp="dep"><label>Número de cuenta</label><input name="numero" inputmode="numeric" autocomplete="off" value="${esc(k.numero || '')}"></div>
    <div data-cp="dep"><label>Número de ruta (routing)</label><input name="ruta" inputmode="numeric" autocomplete="off" value="${esc(k.ruta || '')}"></div>
    <div data-cp="ath"><label>Teléfono de ATH Móvil</label><input name="ath" inputmode="tel" value="${esc(k.ath || '')}"></div>
   </div>
   <div><label>Nota (opcional)</label><input name="nota" value="${esc(k.nota || '')}"></div>
   <div class="row"><button>Guardar cuenta</button><span class="msg" id="cpm-${d.id}"></span></div>
   <p class="small mut" style="margin:0">Esta información solo la ve la administración de ${esc(S.cfg.nombre || 'Property Solutions')} para enviarle sus pagos.</p></form>`;
}
function syncCp(f) { const m = f.elements.metodo.value; f.querySelectorAll('[data-cp="dep"]').forEach(x => x.hidden = m !== 'Depósito directo'); f.querySelectorAll('[data-cp="ath"]').forEach(x => x.hidden = m !== 'ATH Móvil'); }
const syncAllCp = () => document.querySelectorAll('[data-cpform]').forEach(syncCp);

/* ---------- historial ---------- */
const TABN = {prospectos:'Cliente nuevo', contratos:'Contrato', pagos:'Pago de inquilino', exenciones:'Exención de recargo', propietarios:'Dueño', fotos_estado:'Foto de la propiedad', cargos_adm:'Cargo de administración', pagos_adm:'Pago de cargo (dueño)', remesas:'Envío al dueño', cuentas_pago:'Cuenta de banco del dueño', config:'Ajustes', solicitudes:'Solicitud de servicio', documentos:'Documento', avisos_pago:'Aviso de pago', profiles:'Perfil de usuario', aplicaciones:'Solicitud de alquiler'};
const ACCN = {INSERT:'Creó', UPDATE:'Cambió', DELETE:'Borró'};
const CAMPN = {nombre:'nombre', email:'correo', telefono:'teléfono', unidad:'unidad', renta:'renta', dia:'día de pago', inicio:'primer mes', fin:'vencimiento', deposito:'depósito', administrada:'tipo de servicio', cobro:'a quién paga', propietario:'dueño', monto:'monto', mes:'mes', fecha:'fecha', metodo:'método', estado:'estado', visita:'visita', nota_admin:'nota', nota:'nota', pdf_nombre:'PDF', llaves_entregadas:'llaves entregadas', llaves_devueltas:'llaves devueltas', llaves_detalle:'detalle de llaves', rol:'rol', banco:'banco', tipo:'tipo', numero:'número de cuenta', ruta:'ruta', ath:'ATH Móvil', titular:'a nombre de', instr_pago:'cómo paga', horario:'horario', instr:'formas de pago', etapa:'etapa', inquilino:'inquilino', usuario:'usuario', codigo:'código', cobrado:'cobrado', cargo:'cargo', categoria:'categoría', urgencia:'urgencia', descripcion:'descripción'};
function histVal(v) { if (v === null || v === undefined || v === '') return '—'; if (typeof v === 'boolean') return v ? 'sí' : 'no'; if (typeof v === 'object') return '…'; const t = String(v); return /^[0-9a-f-]{36}$/.test(t) ? '…' : t.length > 60 ? t.slice(0, 57) + '…' : t; }
function histDet(h) {
  const c = h.cambios || {}, ks = Object.keys(c).filter(k => CAMPN[k] && !['id','codigo','usuario','inquilino','propietario','contrato'].includes(k) || (h.accion === 'UPDATE' && CAMPN[k]));
  if (h.accion !== 'UPDATE') { const n = c.nombre || c.unidad || c.categoria || c.nombre_archivo || ''; return esc(n || (c.monto ? money(c.monto) : '')); }
  return ks.map(k => Array.isArray(c[k]) ? `${CAMPN[k]}: ${esc(histVal(c[k][0]))} → <b>${esc(histVal(c[k][1]))}</b>` : `${CAMPN[k]}: <b>${esc(histVal(c[k]))}</b>`).join(' · ') || '—';
}
function histRef(h) {
  const id = h.registro, c = S.contratos.find(x => x.id === id) || S.contratos.find(x => x.id === (h.cambios || {}).contrato) || S.contratos.find(x => x.id === ((h.cambios || {}).contrato || [])[1]);
  const d = S.duenos.find(x => x.id === id);
  return c ? `<button type="button" class="link small" data-con="${c.id}">${esc(c.unidad || c.nombre)}</button>` : d ? esc(d.nombre) : '';
}
function renderHist() {
  const f = $('hFilt').value, admins = new Set(S.profiles.filter(p => p.rol === 'admin').map(p => p.id));
  const list = S.hist.filter(h => f === 'todos' || (f === 'equipo' ? admins.has(h.usuario) : f === 'clientes' ? h.usuario && !admins.has(h.usuario) : !h.usuario));
  $('hList').innerHTML = list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Quién</th><th>Qué hizo</th><th>Detalle</th></tr></thead><tbody>${list.map(h => {
    const d = new Date(h.created_at);
    return `<tr><td data-l="Fecha">${d.toLocaleDateString('es-PR', {day:'numeric', month:'short'})} ${d.toLocaleTimeString('es-PR', {hour:'numeric', minute:'2-digit'})}</td><td data-l="Quién">${esc(h.quien || (h.usuario ? 'Usuario' : 'Sistema'))}</td><td data-l="Qué hizo">${ACCN[h.accion] || h.accion} ${esc((TABN[h.tabla] || h.tabla).toLowerCase())} ${histRef(h)}</td><td data-l="Detalle" class="small">${histDet(h)}</td></tr>`; }).join('')}</tbody></table></div>`
    : '<p class="mut">No hay cambios que mostrar.</p>';
}

function renderOwner() {
  const mine = S.duenos.filter(d => d.usuario === uid()).map(d => d.id);
  const cons = S.contratos.filter(c => mine.includes(c.propietario));
  const misD = S.duenos.filter(d => d.usuario === uid());
  const banco = misD.map(d => `<div class="card stack-v"><div class="row between"><h3 style="margin:0">Dónde recibir sus pagos</h3>${cuentaDe(d.id) ? '<span class="pill p-ok">Guardada</span>' : '<span class="pill p-warn">Pendiente</span>'}</div><p class="small" style="margin:0">Indíquenos a qué cuenta, ATH Móvil o a nombre de quién quiere recibir el dinero de la renta.</p>${cuentaForm(d)}</div>`).join('');
  $('ownBox').innerHTML = banco + (!cons.length ? '<div class="card mut">Todavía no hay propiedades vinculadas a tu cuenta. Comunícate con la administración.</div>' :
    cons.map(c => {
      const t = S.profiles.find(p => p.id === c.inquilino) || {}, sols = S.sols.filter(s => c.inquilino && s.usuario === c.inquilino), app = S.apps.find(a => c.inquilino && a.usuario === c.inquilino), ad = app ? app.datos || {} : {};
      return `<div class="stack-v ownprop"><h2 style="margin:0">${esc(c.unidad)}</h2>
      ${conCard(c)}
      ${c.administrada === false ? '' : c.cobro === 'dueno' ? ownerLedger(c) : `${ownerLedger(c)}${payCard(c, c.nombre)}<div class="card"><h3>Estado de cuenta del inquilino</h3><div class="scroll">${ledTable(c)}</div></div>`}
      <div class="card"><h3>Solicitudes de servicio del inquilino</h3><div class="list">${sols.map(s => `<div><div class="row between"><b>${esc(s.categoria)}</b><span class="pill ${s.estado === 'Completada' ? 'p-ok' : s.urgencia === 'Emergencia' ? 'p-bad' : ''}">${esc(s.estado)}</span></div><div class="small mut">${fmtD(s.created_at)} · ${esc(s.urgencia)}${s.lugar ? ' · ' + esc(s.lugar) : ''}</div><div class="small">${esc(s.descripcion)}</div>${s.visita ? `<div class="small"><b>Visita:</b> ${fmtD(s.visita)}</div>` : ''}${s.nota_admin ? `<div class="small"><b>Administración:</b> ${esc(s.nota_admin)}</div>` : ''}${fotos(s.fotos)}</div>`).join('') || '<p class="mut">Sin solicitudes.</p>'}</div></div>
      <div class="card"><h3>Solicitud de alquiler</h3>${app && app.enviada ? `<p class="small" style="margin:0"><span class="pill">${esc(app.estado)}</span> Enviada el ${fmtD(app.enviada)}</p><details><summary class="small">Ver datos de la solicitud</summary><div class="scroll"><table><tbody>${[['Nombre','nombre'],['Teléfono','tel'],['Correo','email'],['Patrono','patrono'],['Puesto','puesto'],['Ingreso mensual','ingreso'],['Ocupantes','ocup'],['Mascotas','mascotas'],['Vehículos','vehic'],['Referencia 1','ref1'],['Referencia 2','ref2']].map(([l, k]) => `<tr><th>${l}</th><td>${esc(k === 'ingreso' && ad[k] ? money(ad[k]) : ad[k] || '—')}</td></tr>`).join('')}</tbody></table></div></details>` : `<p class="mut" style="margin:0">${t.nombre ? 'El inquilino no ha enviado una solicitud por el portal.' : 'El inquilino aún no tiene cuenta en el portal.'}</p>`}</div></div>`;
    }).join('<hr class="sep">'));
  syncAllCp();
}

/* ---------- administración ---------- */
const clientes = () => S.profiles.filter(p => p.rol !== 'admin');
const contratoDe = pid => S.contratos.find(c => c.inquilino === pid);
const nombreDe = pid => (S.profiles.find(p => p.id === pid) || {}).nombre || 'Cliente';
const goLink = pid => `<button type="button" class="link" data-sel="${pid}">${esc(nombreDe(pid))}</button>`;
let cfgFilled = false;

const STP = ['Nuevo','Contactado','Cita coordinada','Cerrado'];
const TIPOP = {Alquilar:'Quiere alquilar', Comprar:'Quiere comprar', Vender:'Quiere vender', Inquilino:'Ya es inquilino'};
const telP = t => t.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');
function renderNuevos() {
  const f = $('prFilt').value, nuevos = S.pros.filter(x => x.estado === 'Nuevo');
  $('newList').innerHTML = nuevos.length ? nuevos.slice(0, 8).map(x => `<div><a href="#nuevos"><b>${esc(x.nombre)}</b></a><div class="small mut">${TIPOP[x.tipo]} · ${esc(telP(x.telefono))} · ${fmtTs(x.created_at)}</div></div>`).join('') : '<p class="mut">No hay clientes nuevos por contactar.</p>';
  if ($('prList').contains(document.activeElement)) return;
  const list = S.pros.filter(x => f === 'todos' || (f === 'abiertos' ? x.estado !== 'Cerrado' : x.estado === f));
  $('prList').innerHTML = list.length ? list.map(x => {
    const det = [['Propiedad', x.propiedad], ['Área', x.pueblo], ['Presupuesto', x.presupuesto], ['Para cuándo', x.cuando], ['Disponible', [x.dias, x.horas].filter(Boolean).join(' · ')], ['Mensaje', x.mensaje]].filter(d => d[1]);
    return `<div><div class="row between"><span><b>${esc(x.nombre)}</b> <span class="pill ${x.estado === 'Nuevo' ? 'p-warn' : x.estado === 'Cita coordinada' ? 'p-ok' : ''}">${esc(x.estado)}</span></span><span class="small mut">${fmtTs(x.created_at)}</span></div>
    <div class="small">${TIPOP[x.tipo]} · prefiere ${x.contacto === 'WhatsApp' ? 'WhatsApp' : x.contacto.toLowerCase()}${x.email ? ` · <a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</div>
    ${det.map(([l, v]) => `<div class="small"><span class="mut">${l}:</span> ${esc(v)}</div>`).join('')}
    <div class="row" style="margin-top:8px"><a class="btn" href="tel:+1${esc(x.telefono)}">${esc(telP(x.telefono))}</a><a class="btn ghost" href="sms:+1${esc(x.telefono)}">Texto</a><a class="btn ghost" href="https://wa.me/1${esc(x.telefono)}" target="_blank" rel="noopener">WhatsApp</a></div>
    <div class="g2" style="margin-top:8px"><div><label for="ps-${x.id}">Estado</label><select id="ps-${x.id}">${STP.map(s => `<option${s === x.estado ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
    <div><label for="pn-${x.id}">Nota interna</label><input id="pn-${x.id}" value="${esc(x.nota)}"></div></div>
    <div class="row" style="margin-top:8px"><button type="button" data-prsave="${x.id}">Guardar</button><button type="button" class="ghost" data-prdel="${x.id}">Borrar</button><span class="msg small" id="pm-${x.id}"></span></div></div>`; }).join('') : '<p class="mut">Nada que mostrar.</p>';
}
function renderAdmin() {
  renderHist(); renderNuevos();
  const ym = curYM(), cl = clientes();
  const conC = S.contratos.filter(c => c.activo !== false).map(c => ({c, k:calc(c)}));
  const late = conC.filter(x => x.k && x.k.late.length);
  const open = S.sols.filter(s => !['Completada','Cancelada'].includes(s.estado));
  const cobrado = S.pagos.filter(p => p.mes.slice(0, 7) === ym).reduce((s, p) => s + (+p.monto || 0), 0);
  $('kpis').innerHTML = [['Clientes', cl.length], ['En atraso', money(late.reduce((s, x) => s + x.k.lateAmt, 0)), late.length], ['Cobrado en ' + MES[today().getMonth()], money(cobrado)], ['Solicitudes abiertas', open.length, open.some(s => s.urgencia === 'Emergencia')], ['Administración al mes', money(S.contratos.filter(c => c.activo !== false && c.administrada !== false && !(finInfo(c) && finInfo(c).d < 0)).reduce((t, c) => t + cargoDe(c), 0))]]
    .map(([l, v, a]) => `<div class="card kpi"><span class="small mut">${l}</span><b style="${a ? 'color:var(--bad)' : ''}">${v}</b></div>`).join('');
  const who = c => c.inquilino ? goLink(c.inquilino) : esc(c.nombre) + ' <span class="small mut">(sin registrarse)</span>';
  $('lateList').innerHTML = late.length ? late.map(x => `<div class="row between"><span>${who(x.c)}<br><span class="small mut">${esc(x.c.unidad)} · ${x.k.late.map(r => fmtM(r.m)).join(', ')}</span></span><b style="color:var(--bad)">${money(x.k.lateAmt)}</b></div>`).join('') : '<p class="mut">Nadie está atrasado.</p>';
  $('openReqs').innerHTML = open.length ? open.slice(0, 8).map(s => `<div><b>${esc(s.categoria)}</b> <span class="pill ${s.urgencia === 'Emergencia' ? 'p-bad' : s.urgencia === 'Urgente' ? 'p-warn' : ''}">${esc(s.urgencia)}</span><div class="small">${goLink(s.usuario)} · ${fmtD(s.created_at)} · ${esc(s.estado)}</div></div>`).join('') : '<p class="mut">No hay solicitudes abiertas.</p>';
  const pend = [
    ...S.avisos.filter(a => a.estado === 'Por confirmar').map(a => `<div class="small">Aviso de pago de ${goLink(a.usuario)}: ${money(a.monto)}</div>`),
    ...S.apps.filter(a => a.estado === 'Recibida').map(a => `<div class="small">Solicitud de alquiler de ${goLink(a.usuario)}</div>`),
    ...S.docs.filter(d => d.estado === 'En revisión').map(d => `<div class="small">Documento de ${goLink(d.usuario)}: ${esc(d.nombre)}</div>`)];
  $('pendList').innerHTML = pend.length ? pend.join('') : '<p class="mut">Todo revisado.</p>';
  const oa = S.contratos.filter(c => c.activo !== false && c.administrada !== false).map(c => ({c, rows:ownerRows(c).filter(r => r.pend)})).filter(x => x.rows.length);
  $('duePend').innerHTML = oa.length ? oa.map(({c, rows}) => { const du = duenoDe(c), dueno = c.cobro === 'dueno', tot = rows.reduce((t, r) => t + (dueno ? r.cargo : r.neto), 0);
    return `<div class="row between"><span><button type="button" class="link" data-con="${c.id}">${esc(du ? du.nombre : c.unidad)}</button><br><span class="small mut">${esc(c.unidad)} · ${dueno ? 'te debe el cargo de' : 'por enviarle'} ${rows.map(r => fmtM(r.m)).join(', ')}</span></span><b style="color:var(${dueno ? '--bad' : '--warn'})">${money(tot)}</b></div>`; }).join('') : '<p class="mut">Todo al día con los dueños.</p>';
  const vence = S.contratos.filter(c => c.activo !== false && finInfo(c) && finInfo(c).d <= 60).sort((a, b) => a.fin < b.fin ? -1 : 1);
  $('venceList').innerHTML = vence.length ? vence.map(c => `<div class="row between"><span><button type="button" class="link" data-con="${c.id}">${esc(c.nombre)}</button><br><span class="small mut">${esc(c.unidad)} · ${esc(finInfo(c).txt)}</span></span>${finPill(c)}</div>`).join('') : '<p class="mut">Ningún contrato vence en los próximos 60 días.</p>';

  const s = $('tSearch').value.toLowerCase();
  $('tList').innerHTML = cl.filter(p => !s || (p.nombre + ' ' + p.unidad + ' ' + ((contratoDe(p.id) || {}).unidad || '')).toLowerCase().includes(s)).map(p => {
    const c = contratoDe(p.id), k = calc(c);
    return `<button type="button" class="tenant" data-sel="${p.id}" aria-pressed="${p.id === sel}"><span><b>${esc(p.nombre || p.email)}</b><br><span class="small mut">${p.tipo === 'solicitante' ? 'Solicitante' : p.tipo === 'propietario' ? 'Dueño' : 'Inquilino'}${(c && c.unidad) || p.unidad ? ' · ' + esc((c && c.unidad) || p.unidad) : ''}</span></span>${p.tipo === 'propietario' ? '<span class="pill">Dueño</span>' : k ? k.late.length ? `<span class="pill p-bad">${money(k.lateAmt)}</span>` : '<span class="pill p-ok">Al día</span>' : c ? '<span class="pill">Arrendamiento</span>' : '<span class="pill">Sin contrato</span>'}</button>`;
  }).join('') || '<p class="mut">Aún no hay clientes registrados.</p>';
  renderDetail();

  renderContratos(); renderDuenos();

  const f = $('rqFilt').value;
  const list = S.sols.filter(x => f === 'todas' || (f === 'abiertas' ? !['Completada','Cancelada'].includes(x.estado) : x.estado === f));
  if (!$('allReqs').contains(document.activeElement)) $('allReqs').innerHTML = list.length ? list.map(reqAdmin).join('') : '<p class="mut">Nada que mostrar.</p>';
  if (!cfgFilled) fillCfg();
}
let conSel = null, conNew = false, duEdit = null;
function conMatches(c, f, q) {
  const fi = finInfo(c), du = duenoDe(c);
  if (q && !(c.nombre + ' ' + c.unidad + ' ' + (du ? du.nombre : '') + ' ' + (c.email || '')).toLowerCase().includes(q)) return false;
  return f === 'todos' || (f === 'adm' && c.administrada !== false) || (f === 'arr' && c.administrada === false) || (f === 'vence' && fi && fi.d >= 0 && fi.d <= 60) || (f === 'vencido' && fi && fi.d < 0);
}
function renderContratos() {
  const f = $('conFilt').value, q = $('conSearch').value.toLowerCase();
  const list = S.contratos.filter(c => conMatches(c, f, q));
  $('conList').innerHTML = list.length ? list.map(c => { const k = calc(c), du = duenoDe(c);
    return `<button type="button" class="tenant" data-con="${c.id}" aria-pressed="${c.id === conSel && !conNew}"><span><b>${esc(c.nombre)}</b><br><span class="small mut">${esc(c.unidad)}${du ? ' · ' + esc(du.nombre) : ''} · ${c.administrada === false ? 'Arrendamiento' : 'Administrado' + (cargoDe(c) ? ' · ' + money(cargoDe(c)) + '/mes' : '')}</span></span><span class="stack-pills">${finPill(c)}${k && k.late.length ? `<span class="pill p-bad">${money(k.lateAmt)}</span>` : ''}</span></button>`; }).join('') : '<p class="mut">No hay contratos con ese filtro.</p>';
  renderConDetail();
  hydrate();
}
function conForm(c) {
  c = c || {dia:1, administrada:true};
  return `<form class="card stack-v" id="fK" data-cid="${c.id || ''}"><h3 style="margin:0">${c.id ? 'Datos del contrato' : 'Nuevo contrato'}</h3>
   <div class="g2">
    <div><label for="kNom">Nombre del inquilino</label><input id="kNom" required value="${esc(c.nombre)}"></div>
    <div><label for="kEmail">Correo del inquilino</label><input id="kEmail" type="email" value="${esc(c.email)}"></div>
    <div><label for="kTel">Teléfono del inquilino</label><input id="kTel" type="tel" value="${esc(c.telefono)}"></div>
    <div><label for="kUni">Propiedad / unidad</label><input id="kUni" required value="${esc(c.unidad)}"></div>
    <div><label for="kDue">Dueño</label><select id="kDue"><option value="">— Sin dueño asignado —</option>${S.duenos.map(d => `<option value="${d.id}"${d.id === c.propietario ? ' selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></div>
    <div><label for="kAdm">Tipo de servicio</label><select id="kAdm"><option value="1"${c.administrada !== false ? ' selected' : ''}>Administrado (cobro de renta y recargos)</option><option value="0"${c.administrada === false ? ' selected' : ''}>Solo arrendamiento (paga directo al dueño)</option></select></div>
    <div><label for="kCobro">¿A quién le paga la renta el inquilino?</label><select id="kCobro"><option value="ps"${c.cobro !== 'dueno' ? ' selected' : ''}>A Property Solutions (descuento el cargo y envío el resto al dueño)</option><option value="dueno"${c.cobro === 'dueno' ? ' selected' : ''}>Directo al dueño (el dueño me paga el cargo)</option></select></div>
    <div><label for="kRen">Renta mensual</label><input id="kRen" type="number" min="0" step="0.01" value="${esc(c.renta)}"></div>
    <div><label for="kDia">Día de pago</label><input id="kDia" type="number" min="1" max="28" value="${esc(c.dia || 1)}"></div>
    <div><label for="kCargo">Cargo de administración (mensual, lo paga el dueño)</label><input id="kCargo" type="number" min="0" step="0.01" list="cargosList" value="${c.id ? esc(cargoDe(c) || '') : ''}" placeholder="Ej. 75"><datalist id="cargosList"><option value="50"><option value="75"><option value="100"><option value="150"></datalist></div>
    <div><label for="kDep">Depósito</label><input id="kDep" type="number" min="0" step="0.01" value="${esc(c.deposito || '')}"></div>
    <div><label for="kIni">Primer mes a cobrar</label><input id="kIni" type="month" required value="${esc(c.inicio ? c.inicio.slice(0, 7) : curYM())}"></div>
    <div><label for="kFin">Fecha de vencimiento del contrato</label><input id="kFin" type="date" value="${esc(c.fin || '')}"></div>
    <div><label for="kLlE">Llaves entregadas al inquilino</label><input id="kLlE" type="number" min="0" step="1" value="${esc(c.llaves_entregadas ?? '')}"></div>
    <div><label for="kLlD">Llaves devueltas al entregar la propiedad</label><input id="kLlD" type="number" min="0" step="1" value="${esc(c.llaves_devueltas ?? '')}" placeholder="Al terminar el contrato"></div>
    <div><label for="kLlT">Detalle de llaves (opcional)</label><input id="kLlT" value="${esc(c.llaves_detalle || '')}" placeholder="Ej. 2 puerta, 1 buzón, 1 control del portón"></div>
   </div>
   <div><label for="kPago">Cómo paga este inquilino (vacío = instrucciones generales de Ajustes)</label><textarea id="kPago" placeholder="Ej. Paga directo al dueño: ATH Móvil 787-…, o depósito en Banco … a nombre de …">${esc(c.instr_pago)}</textarea></div>
   <div class="row"><button>${c.id ? 'Guardar cambios' : 'Crear contrato y código'}</button>${c.id ? '<button type="button" class="ghost" id="kDel">Borrar contrato</button>' : '<button type="button" class="ghost" id="kCancel">Cancelar</button>'}</div><p class="msg" id="kMsg"></p></form>`;
}
function renderConDetail() {
  const box = $('conDetail');
  if (box.contains(document.activeElement) && box.dataset.id === (conNew ? 'new' : conSel)) { hydrate(); return; }
  if (conNew) { box.dataset.id = 'new'; box.innerHTML = conForm(null); return; }
  const c = S.contratos.find(x => x.id === conSel);
  if (!c) { box.dataset.id = ''; box.innerHTML = '<div class="card mut">Selecciona un contrato o crea uno nuevo.</div>'; return; }
  box.dataset.id = c.id;
  const k = calc(c), owe = k && k.rows.find(r => r.bal > 0), t = c.inquilino && S.profiles.find(p => p.id === c.inquilino), du = duenoDe(c);
  const fe = S.fotosE.filter(x => x.contrato === c.id);
  box.innerHTML = `
  <div class="card stack-v"><div class="row between"><h2 style="margin:0">${esc(c.nombre)} · ${esc(c.unidad)}</h2>${finPill(c)}</div>
   <p class="small" style="margin:0">${c.fin ? esc(finInfo(c).txt) : 'Sin fecha de vencimiento'}${du ? ' · Dueño: ' + esc(du.nombre) + (du.usuario ? ' (con cuenta)' : ' (sin cuenta)') : ''}</p>
   <p class="small" style="margin:0">${t ? `Inquilino con cuenta: <button type="button" class="link" data-sel="${t.id}">${esc(t.nombre)}</button>` : `Inquilino sin cuenta todavía · código <b>${esc(c.codigo || '—')}</b> <button type="button" class="ghost small" data-copyinv="${c.id}">Copiar invitación</button>`}</p></div>
  ${c.administrada === false ? '' : c.cobro === 'dueno' ? ownerLedger(c, true) : `${payCard(c, c.nombre)}
  <div class="card"><h3>Estado de cuenta</h3><div class="scroll">${ledTable(c, true)}</div></div>
  <form class="card stack-v" id="fPago" data-cid="${c.id}"><h3>Registrar pago</h3><div class="g2">
    <div><label for="pMes">Aplicar al mes</label><select id="pMes">${(k ? k.rows.map(r => r.m).reverse() : [curYM()]).map(m => `<option value="${m}"${owe && owe.m === m ? ' selected' : ''}>${fmtM(m)}</option>`).join('')}</select></div>
    <div><label for="pMon">Monto</label><input id="pMon" type="number" min="0" step="0.01" required value="${owe ? owe.bal.toFixed(2) : ''}"></div>
    <div><label for="pFec">Fecha</label><input id="pFec" type="date" value="${dstr(today())}" required></div>
    <div><label for="pMet">Método</label><select id="pMet">${METODOS.map(m => `<option>${m}</option>`).join('')}</select></div></div>
    <div class="row"><button>Registrar pago</button></div><p class="msg" id="pMsg"></p>
    <div class="list small">${S.pagos.filter(x => x.contrato === c.id).map(x => `<div class="row between"><span>${fmtD(x.fecha)} · ${money(x.monto)} · ${esc(x.metodo)} · aplicado a ${fmtM(x.mes.slice(0, 7))}</span><button type="button" class="ghost small" data-delpago="${x.id}">Borrar</button></div>`).join('') || '<p class="mut">Sin pagos registrados.</p>'}</div></form>
  ${ownerLedger(c, true)}`}
  <div class="card stack-v"><h3 style="margin:0">Contrato firmado (PDF de DocuSign)</h3>
   ${c.pdf_path ? `<div class="row"><button type="button" class="ghost" data-file="${esc(c.pdf_path)}">Ver ${esc(c.pdf_nombre || 'contrato')}</button><button type="button" class="link small" id="kPdfDel">Quitar</button></div>` : '<p class="small mut" style="margin:0">Descarga el PDF firmado de DocuSign y súbelo aquí. El inquilino y el dueño podrán verlo.</p>'}
   <label class="btn ghost" style="cursor:pointer;align-self:flex-start">${c.pdf_path ? 'Reemplazar PDF' : 'Subir PDF'}<input type="file" id="kPdf" accept="application/pdf" hidden></label><p class="msg" id="kPdfMsg"></p></div>
  <div class="card stack-v"><h3 style="margin:0">Fotos de entrega de la propiedad</h3><p class="small mut" style="margin:0">Cómo se le entregó la propiedad al inquilino.</p>${thumbs(fe.filter(x => x.etapa === 'entrega'), true)}
   <label class="btn ghost" style="cursor:pointer;align-self:flex-start">Subir fotos<input type="file" data-foto="entrega" accept="image/*" multiple hidden></label><p class="msg" id="fm-entrega"></p></div>
  <div class="card stack-v"><h3 style="margin:0">Fotos de devolución de la propiedad</h3><p class="small mut" style="margin:0">Cómo el inquilino entregó la propiedad al terminar.</p>${thumbs(fe.filter(x => x.etapa === 'devolucion'), true)}
   <label class="btn ghost" style="cursor:pointer;align-self:flex-start">Subir fotos<input type="file" data-foto="devolucion" accept="image/*" multiple hidden></label><p class="msg" id="fm-devolucion"></p></div>
  ${conForm(c)}`;
}
const ownerInvite = d => `Hola ${d.nombre.split(' ')[0]}, te damos la bienvenida al portal de ${S.cfg.nombre || 'Property Solutions'}: ${location.origin + location.pathname}\nPulsa "Crear cuenta" y escribe este código de invitación: ${d.codigo}\nAllí podrás ver el contrato, los pagos, las solicitudes de servicio y las fotos de tu propiedad.`;
function renderDuenos() {
  $('duList').innerHTML = S.duenos.length ? S.duenos.map(d => { const cs = S.contratos.filter(c => c.propietario === d.id);
    return `<div><div class="row between"><span><b>${esc(d.nombre)}</b><br><span class="small mut">${esc(d.email || 'sin correo')}${d.telefono ? ' · ' + esc(d.telefono) : ''}</span></span>${d.usuario ? '<span class="pill p-ok">Con cuenta</span>' : `<span class="pill">Código ${esc(d.codigo)}</span>`}</div>
    <div class="small" style="margin-top:4px"><span class="mut">Recibe pagos:</span> ${cuentaTxt(d)}</div>
    <details><summary class="small">${cuentaDe(d.id) ? 'Editar cuenta para recibir pagos' : 'Añadir cuenta para recibir pagos'}</summary>${cuentaForm(d)}</details>
    <div class="small" style="margin-top:4px">${cs.length ? cs.map(c => `<button type="button" class="link" data-con="${c.id}">${esc(c.unidad)}</button> ${finPill(c)}`).join(' · ') : '<span class="mut">Sin propiedades asignadas. Asígnalo en un contrato.</span>'}</div>
    <div class="row" style="margin-top:6px">${d.usuario ? '' : `<button type="button" class="ghost small" data-duinv="${d.id}">Copiar invitación</button>`}<button type="button" class="ghost small" data-duedit="${d.id}">Editar</button><button type="button" class="ghost small" data-dudel="${d.id}">Borrar</button></div></div>`; }).join('') : '<p class="mut">Aún no has registrado dueños.</p>';
  syncAllCp();
}

function reqAdmin(s) {
  const p = S.profiles.find(x => x.id === s.usuario) || {}, c = contratoDe(s.usuario);
  return `<div><div class="row between"><span><b>${esc(s.categoria)}</b> <span class="pill ${s.urgencia === 'Emergencia' ? 'p-bad' : s.urgencia === 'Urgente' ? 'p-warn' : ''}">${esc(s.urgencia)}</span></span><span class="small mut">${fmtD(s.created_at)}</span></div>
  <div class="small">${goLink(s.usuario)}${(c && c.unidad) || p.unidad ? ' · ' + esc((c && c.unidad) || p.unidad) : ''} · ${esc(p.telefono || '')}${s.lugar ? ' · ' + esc(s.lugar) : ''}</div>
  <div>${esc(s.descripcion)}</div><div class="small mut">Horario: ${esc(s.horario || '—')} · Entrada sin presencia: ${s.permiso ? 'Sí' : 'No'}</div>${fotos(s.fotos)}
  <div class="g2" style="margin-top:8px"><div><label>Estado</label><select data-rs="${s.id}">${STQ.map(x => `<option${x === s.estado ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
  <div><label>Fecha de visita</label><input type="date" data-rv="${s.id}" value="${esc(s.visita || '')}"></div><div><label>Nota al cliente</label><input data-rn="${s.id}" value="${esc(s.nota_admin || '')}"></div></div>
  <div class="row" style="margin-top:8px"><button type="button" data-rsave="${s.id}">Guardar</button><span class="msg small" id="rm-${s.id}"></span></div></div>`;
}
function reminder(p, c) {
  const k = calc(c); if (!k) return 'Este cliente aún no tiene contrato con renta.';
  const n = (p.nombre || '').split(' ')[0], firma = S.cfg.nombre || 'la administración';
  if (k.late.length) return `Hola ${n}, le recordamos que su cuenta de ${c.unidad || 'la propiedad'} tiene un balance atrasado de ${money(k.bal)} (${k.late.map(r => fmtM(r.m)).join(', ')}), que incluye ${money(k.fees)} de recargo por atraso. Puede ver el detalle y las formas de pago en el portal. Gracias, ${firma}.`;
  if (k.next) return `Hola ${n}, le recordamos que la renta de ${fmtM(k.next.m)} (${money(k.next.bal)}) vence el ${longDate(k.next.due)}. Después de ${+S.cfg.gracia || 0} días de gracia se aplica un recargo de ${feeText()}. Gracias, ${firma}.`;
  return `Hola ${n}, su cuenta está al día. ¡Gracias! ${firma}`;
}
function renderDetail() {
  const box = $('tDetail'), p = S.profiles.find(x => x.id === sel);
  if (!p) return;
  if (box.contains(document.activeElement) && box.dataset.id === sel) return; // no borrar lo que estás escribiendo
  box.dataset.id = sel;
  const c = contratoDe(sel), k = calc(c), libres = S.contratos.filter(x => !x.inquilino);
  const sols = S.sols.filter(s => s.usuario === sel), docs = S.docs.filter(d => d.usuario === sel), avs = S.avisos.filter(a => a.usuario === sel), app = S.apps.find(a => a.usuario === sel);
  const owe = k && k.rows.find(r => r.bal > 0);
  const F = [['Nombre','nombre'],['Nacimiento','nac'],['Teléfono','tel'],['Correo','email'],['Unidad','unidad'],['Mudanza','mudanza'],['Dirección actual','dir'],['Tiempo allí','tiempo'],['Arrendador','arr'],['Tel. arrendador','arrTel'],['Motivo','motivo'],['Patrono','patrono'],['Puesto','puesto'],['Ingreso mensual','ingreso'],['Tiempo empleo','antig'],['Ocupantes','ocup'],['Mascotas','mascotas'],['Vehículos','vehic'],['Desahucio previo','desahucio'],['Referencia 1','ref1'],['Referencia 2','ref2'],['Emergencia','emer'],['Autoriza verificación','aut'],['Firma','firma'],['Fecha firma','fechaF']];
  const ad = app ? app.datos || {} : {};
  box.innerHTML = `
  <div class="card"><h2>${esc(p.nombre || p.email)}</h2><p class="small" style="margin:0">${p.tipo === 'solicitante' ? 'Solicitante' : 'Inquilino'} · ${esc(p.telefono)} · ${esc(p.email)} · registrado el ${fmtD(p.created_at)}</p></div>
  ${c ? `${payCard(c, p.nombre)}
  <div class="card stack-v"><div class="row between"><h3 style="margin:0">Contrato · ${esc(c.unidad)}</h3>${finPill(c)}</div><p class="small" style="margin:0">${+c.renta ? money(c.renta) + ' al mes · ' : ''}${c.fin ? esc(finInfo(c).txt) : 'Sin fecha de vencimiento'}</p><div class="row"><button type="button" data-con="${c.id}">Abrir contrato, pagos y fotos</button><button type="button" class="ghost" id="dUnlink">Desvincular</button></div><p class="msg" id="dConMsg"></p></div>
  <div class="card stack-v"><h3>Mensaje de recordatorio</h3><p class="small" id="dRem" style="margin:0">${esc(reminder(p, c))}</p><div class="row"><button type="button" id="dCopy">Copiar mensaje</button><span class="msg" id="dCopyMsg"></span></div><p class="small mut" style="margin:0">Pégalo en WhatsApp, SMS o correo. El cliente también ve el aviso al entrar al portal.</p></div>`
  : `<div class="card stack-v"><h3>Contrato</h3><p class="mut" style="margin:0">Este cliente no tiene contrato vinculado.</p>
    ${libres.length ? `<div class="row"><select id="dLinkSel" style="flex:1 1 220px" aria-label="Contrato">${libres.map(x => `<option value="${x.id}">${esc(x.nombre)} · ${esc(x.unidad)} · ${money(x.renta)}</option>`).join('')}</select><button type="button" id="dLink">Vincular</button></div>` : ''}
    <a class="btn ghost" href="#contratos">Ir a contratos</a></div>`}
  <div class="card"><h3>Avisos de pago del cliente</h3><div class="list small">${avs.map(a => `<div class="row between"><span>${money(a.monto)} · ${fmtD(a.fecha)} · ${esc(a.metodo)}${a.referencia ? ' · conf. ' + esc(a.referencia) : ''}${a.recibo ? ' · ' + fileBtn(a.recibo, 'recibo') : ''}</span>${a.estado !== 'Por confirmar' ? `<span class="pill ${a.estado === 'Confirmado' ? 'p-ok' : 'p-bad'}">${esc(a.estado)}</span>` : `<span class="row">${c ? `<button type="button" class="small" data-avok="${a.id}">Confirmar y aplicar</button>` : ''}<button type="button" class="ghost small" data-avno="${a.id}">No recibido</button></span>`}</div>`).join('') || '<p class="mut">Sin avisos.</p>'}</div></div>
  <div class="card"><h3>Solicitudes de servicio</h3><div class="list">${sols.map(reqAdmin).join('') || '<p class="mut">Sin solicitudes.</p>'}</div></div>
  <div class="card"><h3>Documentos</h3><div class="list">${docs.map(d => { const R = REQS.find(x => x.k === d.requisito) || {t:d.requisito}; return `<div><div class="row between"><span><b>${esc(R.t)}</b><br>${fileBtn(d.path, d.nombre)} <span class="small mut">${fmtD(d.created_at)}</span></span><span class="pill ${d.estado === 'Aprobado' ? 'p-ok' : d.estado === 'Rechazado' ? 'p-bad' : ''}">${esc(d.estado)}</span></div><div class="row" style="margin-top:6px"><input data-dn="${d.id}" placeholder="Nota (opcional)" value="${esc(d.nota || '')}" style="flex:1 1 200px" aria-label="Nota"><button type="button" class="small" data-dok="${d.id}">Aprobar</button><button type="button" class="ghost small" data-dno="${d.id}">Rechazar</button></div></div>`; }).join('') || '<p class="mut">No ha subido documentos.</p>'}</div></div>
  <div class="card stack-v"><h3>Solicitud de alquiler</h3>${app && ad.nombre ? `<p class="small" style="margin:0">${app.enviada ? 'Enviada el ' + fmtD(app.enviada) : 'Borrador (aún no enviada)'}</p>
    <div class="scroll"><table><tbody>${F.map(([l, key]) => `<tr><th>${l}</th><td>${esc(key === 'aut' ? (ad[key] ? 'Sí' : 'No') : key === 'ingreso' && ad[key] ? money(ad[key]) : ad[key] || '—')}</td></tr>`).join('')}</tbody></table></div>
    <div class="g2"><div><label for="dAst">Decisión</label><select id="dAst">${STA.map(x => `<option${x === app.estado ? ' selected' : ''}>${x}</option>`).join('')}</select></div><div><label for="dAno">Nota al solicitante</label><input id="dAno" value="${esc(app.nota || '')}"></div></div>
    <div class="row"><button type="button" id="dAsave">Guardar decisión</button></div><p class="msg" id="dAmsg"></p>` : '<p class="mut" style="margin:0">No ha llenado la solicitud.</p>'}</div>`;
}

/* ================= archivos ================= */
async function upload(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error('El archivo pesa más de 20 MB.');
  const safe = file.name.normalize('NFD').replace(/[^\w.\-]+/g, '_').slice(-80);
  const path = `${uid()}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
  const {error} = await sb.storage.from('documentos').upload(path, file, {contentType: file.type || undefined});
  if (error) throw error;
  return {path, nombre:file.name, tipo:file.type, tamano:file.size};
}
async function openFile(path) {
  const w = window.open('', '_blank');
  const {data, error} = await sb.storage.from('documentos').createSignedUrl(path, 600);
  if (error || !data) { if (w) w.close(); $('foot').textContent = errText(error); return; }
  if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
}

/* ================= acciones ================= */
const run = async (msgId, fn, okText) => {
  try { const r = await fn(); if (r && r.error) throw r.error; if (okText) say(msgId, okText); await load(); return true; }
  catch (e) { say(msgId, errText(e), 1); if (!$(msgId)) $('foot').textContent = errText(e); return false; }
};

// Acceso
$('fLogin').addEventListener('submit', async e => {
  e.preventDefault(); if (!sb) return;
  say('lMsg', 'Entrando…');
  const {error} = await sb.auth.signInWithPassword({email:val('lEmail'), password:$('lPass').value});
  if (error) say('lMsg', errText(error), 1); else { say('lMsg', ''); location.hash = ''; }
});
$('forgot').addEventListener('click', async () => {
  if (!sb) return; const email = val('lEmail');
  if (!email) { say('lMsg', 'Escribe tu correo arriba y vuelve a pulsar “Olvidé mi contraseña”.', 1); return; }
  const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname});
  say('lMsg', error ? errText(error) : 'Te enviamos un correo con el enlace para crear una nueva contraseña.', !!error);
});
const regTipo = () => (document.querySelector('input[name="rTipo"]:checked') || {}).value || 'inquilino';
function syncReg() {
  const t = regTipo(), code = t !== 'solicitante';
  $('rCodBox').hidden = !code; $('rCod').required = code; $('rUniBox').hidden = t === 'propietario';
  $('rCodHelp').textContent = t === 'propietario' ? 'Escribe el código de dueño que te envió Property Solutions. Si no lo tienes, pídelo al 787-671-7343.'
    : 'Escribe el código de tu contrato que te envió Property Solutions. Si no lo tienes, pídelo al 787-671-7343.';
}
document.querySelectorAll('input[name="rTipo"]').forEach(r => r.addEventListener('change', syncReg)); syncReg();
$('fReg').addEventListener('submit', async e => {
  e.preventDefault(); if (!sb) return;
  const tipo = regTipo(), cod = tipo === 'solicitante' ? '' : val('rCod').toUpperCase();
  if (cod) { say('rMsg', 'Revisando el código…');
    const r = await sb.rpc('codigo_valido', {p_codigo:cod, p_tipo:tipo});
    if (r.error) { say('rMsg', errText(r.error), 1); return; }
    if (!r.data) { say('rMsg', tipo === 'propietario' ? 'Ese código de dueño no es válido o ya se usó. Revísalo o pide uno nuevo a Property Solutions.' : 'Ese código de contrato no es válido o ya se usó. Revísalo o pide uno nuevo a Property Solutions.', 1); $('rCod').focus(); return; } }
  say('rMsg', 'Creando cuenta…');
  const {data, error} = await sb.auth.signUp({email:val('rEmail'), password:$('rPass').value, options:{
    emailRedirectTo: location.origin + location.pathname,
    data:{nombre:val('rNom'), telefono:val('rTel'), tipo, unidad:tipo === 'propietario' ? '' : val('rUni'), codigo:cod}}});
  if (error) { say('rMsg', errText(error), 1); return; }
  $('fReg').reset(); syncReg();
  say('rMsg', data.session ? '¡Cuenta creada!' : '¡Cuenta creada! Revisa tu correo y pulsa el enlace de confirmación para entrar.');
});
$('fClave').addEventListener('submit', async e => {
  e.preventDefault();
  const {error} = await sb.auth.updateUser({password:$('nPass').value});
  if (error) { say('nMsg', errText(error), 1); return; }
  say('nMsg', 'Contraseña guardada.'); S.recovery = false; location.hash = ''; load();
});
$('logout').addEventListener('click', async () => { await sb.auth.signOut(); location.hash = ''; });
$('refresh').addEventListener('click', load);

// Inquilino
$('fCodigo').addEventListener('submit', e => { e.preventDefault();
  run('cCodMsg', async () => { const {data, error} = await sb.rpc('reclamar_codigo', {p_codigo:val('cCod')}); if (error) throw error; if (!data) throw new Error('El código no existe o ya fue usado.'); }, 'Cuenta vinculada.'); });
$('fReq').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('qBtn'); b.disabled = true;
  const ok = await run('qMsg', async () => {
    const files = [...$('qFotos').files], fts = [];
    for (const [i, f] of files.entries()) { say('qMsg', `Subiendo foto ${i + 1} de ${files.length}…`); fts.push(await upload(f)); }
    return sb.from('solicitudes').insert({usuario:uid(), categoria:$('qCat').value, urgencia:$('qUrg').value, lugar:val('qLug'), horario:val('qHor'), descripcion:val('qDesc'), permiso:$('qPerm').checked, fotos:fts});
  }, 'Solicitud enviada. Verás aquí cuando se programe la visita.');
  if (ok) $('fReq').reset(); b.disabled = false;
});
$('fAviso').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('aBtn'); b.disabled = true;
  const ok = await run('aMsg', async () => {
    const f = $('aRec').files[0]; let recibo = null;
    if (f) { say('aMsg', 'Subiendo recibo…'); recibo = (await upload(f)).path; }
    return sb.from('avisos_pago').insert({usuario:uid(), monto:+$('aMonto').value, fecha:$('aFecha').value, metodo:$('aMet').value, referencia:val('aRef'), recibo});
  }, 'Aviso enviado.');
  if (ok) $('fAviso').reset(); b.disabled = false;
});
document.addEventListener('change', e => { if (e.target.name === 'metodo' && e.target.form && e.target.form.dataset.cpform) syncCp(e.target.form); });
$('hFilt').addEventListener('change', renderHist);
document.addEventListener('click', e => { const b = e.target.closest('[data-reveal]'); if (!b) return; const m = b.previousElementSibling; if (b.textContent === 'Ver') { m.dataset.short = m.textContent; m.textContent = m.dataset.mask; b.textContent = 'Ocultar'; } else { m.textContent = m.dataset.short; b.textContent = 'Ver'; } });
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.up; if (!k) return;
  const f = e.target.files[0]; if (!f) return;
  say('up-' + k, 'Subiendo…');
  run('up-' + k, async () => { const d = await upload(f); return sb.from('documentos').insert({usuario:uid(), requisito:k, ...d}); }, 'Subido.');
});
async function saveApp(send) {
  const a = readApp();
  if (send && (!a.nombre || !a.firma || !a.ver)) { say('sMsg', 'Completa tu nombre, tu firma y marca la certificación.', 1); return; }
  const cur = S.apps.find(x => x.usuario === uid());
  const row = {usuario:uid(), datos:a};
  if (send) row.enviada = dstr(today()); else if (cur && cur.enviada) row.enviada = cur.enviada;
  await run('sMsg', () => sb.from('aplicaciones').upsert(row), send ? 'Solicitud enviada.' : 'Borrador guardado.');
}
$('fApp').addEventListener('submit', e => { e.preventDefault(); saveApp(true); });
$('sGuardar').addEventListener('click', () => saveApp(false));

// Administración
$('tSearch').addEventListener('input', renderAdmin);
$('rqFilt').addEventListener('change', () => { $('allReqs').innerHTML = ''; renderAdmin(); });
const copy = async (text, msgId) => { try { await navigator.clipboard.writeText(text); say(msgId, 'Copiado.'); } catch { say(msgId, 'No se pudo copiar; selecciona el texto y cópialo.', 1); } };
const inviteMsg = c => `Hola ${c.nombre.split(' ')[0]}, te damos la bienvenida al portal de ${S.cfg.nombre || 'la administración'}: ${location.origin + location.pathname}\nPulsa "Crear cuenta" y escribe este código de invitación: ${c.codigo}\nAllí podrás solicitar servicios, ver tus pagos y subir documentos.`;

document.addEventListener('click', async e => {
  const d = e.target.closest('[data-prsave],[data-prdel],[data-print],[data-oapay],[data-oadel],[data-rmsend],[data-rmdel],[data-file],[data-sel],[data-con],[data-delfoto],[data-duinv],[data-duedit],[data-dudel],[data-deldoc],[data-exento],[data-delpago],[data-avok],[data-avno],[data-rsave],[data-dok],[data-dno],[data-copyinv],[data-delcon]');
  if (!d) return; const ds = d.dataset;
  if (d.closest('#conDetail') && !ds.file) $('conDetail').dataset.id = '';
  if (ds.print) { const [k, cid, m] = ds.print.split('|'); return printDoc(k, cid, m); }
  if (ds.oapay || ds.rmsend) { const [cid, m] = (ds.oapay || ds.rmsend).split('|'), c = S.contratos.find(x => x.id === cid), r = ownerRows(c).find(x => x.m === m), mt = ($('om-' + cid) || {}).value || '';
    return run('foot', () => ds.oapay ? sb.from('pagos_adm').insert({contrato:cid, mes:m + '-01', monto:r.cargo, fecha:dstr(today()), metodo:mt})
      : sb.from('remesas').insert({contrato:cid, mes:m + '-01', cobrado:r.cobrado, cargo:r.cargo, monto:r.neto, fecha:dstr(today()), metodo:mt})); }
  if (ds.oadel) { if (!confirm('¿Quitar este pago del dueño?')) return; return run('foot', () => sb.from('pagos_adm').delete().eq('id', ds.oadel)); }
  if (ds.rmdel) { if (!confirm('¿Quitar este envío al dueño?')) return; return run('foot', () => sb.from('remesas').delete().eq('id', ds.rmdel)); }
  if (ds.prsave) { const id = ds.prsave; d.blur();
    return run('pm-' + id, () => sb.from('prospectos').update({estado:$('ps-' + id).value, nota:val('pn-' + id)}).eq('id', id), 'Guardado.'); }
  if (ds.prdel) { if (!confirm('¿Borrar este cliente nuevo?')) return; d.blur(); return run('foot', () => sb.from('prospectos').delete().eq('id', ds.prdel)); }
  if (ds.file) return openFile(ds.file);
  if (ds.sel) { sel = ds.sel; $('tDetail').dataset.id = ''; if (location.hash !== '#clientes') location.hash = 'clientes'; renderAdmin(); $('tDetail').scrollIntoView({block:'start'}); return; }
  if (ds.con) { conSel = ds.con; conNew = false; $('conDetail').dataset.id = ''; if (location.hash !== '#contratos') location.hash = 'contratos'; renderContratos(); $('conDetail').scrollIntoView({block:'start'}); return; }
  if (ds.delfoto) { const f = S.fotosE.find(x => x.id === ds.delfoto); if (!f || !confirm('¿Quitar esta foto?')) return; $('conDetail').dataset.id = '';
    return run('foot', async () => { await sb.storage.from('documentos').remove([f.path]); return sb.from('fotos_estado').delete().eq('id', f.id); }); }
  if (ds.duinv) { const du = S.duenos.find(x => x.id === ds.duinv); return copy(ownerInvite(du), 'duMsg'); }
  if (ds.duedit) { const du = S.duenos.find(x => x.id === ds.duedit); duEdit = du.id; $('duId').value = du.id; $('duNom').value = du.nombre; $('duEmail').value = du.email || ''; $('duTel').value = du.telefono || ''; $('duNota').value = du.nota || '';
    $('duTitle').textContent = 'Editar dueño'; $('duBtn').textContent = 'Guardar cambios'; $('duCancel').hidden = false; $('duOut').innerHTML = ''; $('duNom').focus(); return; }
  if (ds.dudel) { if (!confirm('¿Borrar este dueño? Sus propiedades quedarán sin dueño asignado.')) return; return run('duMsg', () => sb.from('propietarios').delete().eq('id', ds.dudel), 'Dueño borrado.'); }
  if (ds.deldoc) { const doc = S.docs.find(x => x.id === ds.deldoc); return run('foot', async () => { await sb.storage.from('documentos').remove([doc.path]); return sb.from('documentos').delete().eq('id', doc.id); }); }
  if (ds.copyinv) { const c = S.contratos.find(x => x.id === ds.copyinv); return copy(inviteMsg(c), 'foot'); }
  if (ds.delcon) { if (!confirm('¿Borrar este contrato y sus pagos?')) return; return run('foot', () => sb.from('contratos').delete().eq('id', ds.delcon)); }
  const c = ds.cid ? S.contratos.find(x => x.id === ds.cid) : contratoDe(sel);
  if (ds.exento) { const mes = ds.exento + '-01'; const has = S.exen.some(x => x.contrato === c.id && x.mes === mes);
    return run('foot', () => has ? sb.from('exenciones').delete().match({contrato:c.id, mes}) : sb.from('exenciones').insert({contrato:c.id, mes})); }
  if (ds.delpago) { if (!confirm('¿Borrar este pago?')) return; return run('foot', () => sb.from('pagos').delete().eq('id', ds.delpago)); }
  if (ds.avok) { const a = S.avisos.find(x => x.id === ds.avok), k = calc(c), owe = k && k.rows.find(r => r.bal > 0);
    return run('foot', async () => { const r = await sb.from('pagos').insert({contrato:c.id, mes:(owe ? owe.m : a.fecha.slice(0, 7)) + '-01', monto:a.monto, fecha:a.fecha, metodo:a.metodo, nota:'Aviso del cliente'}); if (r.error) throw r.error; return sb.from('avisos_pago').update({estado:'Confirmado'}).eq('id', a.id); }); }
  if (ds.avno) return run('foot', () => sb.from('avisos_pago').update({estado:'No recibido'}).eq('id', ds.avno));
  if (ds.dok || ds.dno) { const id = ds.dok || ds.dno, n = document.querySelector(`[data-dn="${id}"]`).value.trim();
    return run('foot', () => sb.from('documentos').update({estado:ds.dok ? 'Aprobado' : 'Rechazado', nota:n}).eq('id', id)); }
  if (ds.rsave) { const id = ds.rsave, g = a => document.querySelector(`[data-${a}="${id}"]`);
    return run('rm-' + id, () => sb.from('solicitudes').update({estado:g('rs').value, visita:g('rv').value || null, nota_admin:g('rn').value.trim()}).eq('id', id), 'Guardado.'); }
});
$('tDetail').addEventListener('click', e => {
  const c = contratoDe(sel);
  if (e.target.id === 'dCopy') copy($('dRem').textContent, 'dCopyMsg');
  if (e.target.id === 'dLink') run('foot', () => sb.from('contratos').update({inquilino:sel}).eq('id', $('dLinkSel').value));
  if (e.target.id === 'dUnlink' && confirm('¿Desvincular este contrato del cliente?')) run('dConMsg', () => sb.from('contratos').update({inquilino:null}).eq('id', c.id));
  if (e.target.id === 'dAsave') run('dAmsg', () => sb.from('aplicaciones').update({estado:$('dAst').value, nota:val('dAno')}).eq('usuario', sel), 'Decisión guardada.');
});
const genCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code = ''; for (const b of crypto.getRandomValues(new Uint8Array(8))) code += A[b % A.length]; return code; };
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.dataset && f.dataset.cpform) { e.preventDefault(); const g = n => f.elements[n].value.trim(), m = g('metodo'), b = g('banco');
    const row = {propietario:f.dataset.cpform, metodo:m, titular:g('titular'), nota:g('nota'), updated_at:new Date().toISOString(),
      banco:m === 'Depósito directo' ? (['Cooperativa','Otro'].includes(b) ? g('banco2') || b : b) : '', tipo:m === 'Depósito directo' ? g('tipo') : '',
      numero:m === 'Depósito directo' ? g('numero').replace(/\s/g, '') : '', ruta:m === 'Depósito directo' ? g('ruta').replace(/\s/g, '') : '', ath:m === 'ATH Móvil' ? g('ath') : ''};
    if (m === 'Depósito directo' && !row.numero) { say('cpm-' + row.propietario, 'Escribe el número de cuenta.', 1); return; }
    if (m === 'ATH Móvil' && !row.ath) { say('cpm-' + row.propietario, 'Escribe el teléfono de ATH Móvil.', 1); return; }
    run('cpm-' + row.propietario, () => sb.from('cuentas_pago').upsert(row), 'Cuenta guardada.'); return; }
  if (f.id === 'fPago') { e.preventDefault(); const cid = f.dataset.cid; $('conDetail').dataset.id = '';
    run('pMsg', () => sb.from('pagos').insert({contrato:cid, mes:$('pMes').value + '-01', monto:+$('pMon').value, fecha:$('pFec').value, metodo:$('pMet').value}), 'Pago registrado.'); }
  if (f.id === 'fK') { e.preventDefault();
    const row = {nombre:val('kNom'), email:val('kEmail'), telefono:val('kTel'), unidad:val('kUni'), propietario:$('kDue').value || null, administrada:$('kAdm').value === '1', cobro:$('kCobro').value,
      renta:+$('kRen').value || 0, dia:+$('kDia').value || 1, deposito:+$('kDep').value || 0, inicio:($('kIni').value || curYM()) + '-01', fin:$('kFin').value || null, instr_pago:val('kPago'),
      llaves_entregadas:$('kLlE').value === '' ? null : +$('kLlE').value, llaves_devueltas:$('kLlD').value === '' ? null : +$('kLlD').value, llaves_detalle:val('kLlT')};
    const id = f.dataset.cid; $('conDetail').dataset.id = '';
    const cargo = +$('kCargo').value || 0;
    if (id) { run('kMsg', async () => { const r = await sb.from('contratos').update(row).eq('id', id); if (r.error) throw r.error; return sb.from('cargos_adm').upsert({contrato:id, monto:cargo, updated_at:new Date().toISOString()}); }, 'Contrato guardado.'); return; }
    row.codigo = genCode();
    const r = await sb.from('contratos').insert(row).select().single();
    if (r.error) { say('kMsg', errText(r.error), 1); return; }
    if (cargo) await sb.from('cargos_adm').upsert({contrato:r.data.id, monto:cargo});
    conNew = false; conSel = r.data.id; await load();
    say('kMsg', 'Contrato creado. Copia la invitación de arriba y envíasela al inquilino.'); }
  if (f.id === 'fDueno') { e.preventDefault();
    const row = {nombre:val('duNom'), email:val('duEmail'), telefono:val('duTel'), nota:val('duNota')}, id = val('duId');
    if (id) { if (await run('duMsg', () => sb.from('propietarios').update(row).eq('id', id), 'Dueño guardado.')) resetDueno(); return; }
    row.codigo = genCode();
    const ok = await run('duMsg', () => sb.from('propietarios').insert(row), 'Dueño creado.');
    if (!ok) return; f.reset();
    $('duOut').innerHTML = `<div class="card" style="background:var(--soft)"><p class="small" style="margin:0">Código de ${esc(row.nombre)}</p><div class="code">${row.codigo}</div><p class="small" id="duTxt" style="white-space:pre-line"></p><div class="row"><button type="button" id="duCopy">Copiar mensaje para el dueño</button><span class="msg" id="duCMsg"></span></div></div>`;
    $('duTxt').textContent = ownerInvite(row); $('duCopy').onclick = () => copy(ownerInvite(row), 'duCMsg'); }
}, true);
function resetDueno() { $('fDueno').reset(); $('duId').value = ''; $('duTitle').textContent = 'Nuevo dueño'; $('duBtn').textContent = 'Crear dueño y código'; $('duCancel').hidden = true; duEdit = null; }
$('duCancel').addEventListener('click', resetDueno);
$('conNew').addEventListener('click', () => { conNew = true; conSel = null; $('conDetail').dataset.id = ''; renderContratos(); $('conDetail').scrollIntoView({block:'start'}); });
$('prFilt').addEventListener('change', renderNuevos);
$('prCopy').addEventListener('click', () => copy(new URL('cita', location.origin + '/').href, 'prMsg'));
$('conFilt').addEventListener('change', renderContratos);
$('conSearch').addEventListener('input', renderContratos);
$('conDetail').addEventListener('click', e => {
  const c = S.contratos.find(x => x.id === conSel);
  if (e.target.id === 'kCancel') { conNew = false; renderContratos(); }
  if (e.target.id === 'kDel' && c && confirm('¿Borrar este contrato, sus pagos y sus fotos? Esto no se puede deshacer.')) {
    run('kMsg', async () => { const paths = S.fotosE.filter(x => x.contrato === c.id).map(x => x.path).concat(c.pdf_path ? [c.pdf_path] : []);
      if (paths.length) await sb.storage.from('documentos').remove(paths); conSel = null; return sb.from('contratos').delete().eq('id', c.id); }); }
  if (e.target.id === 'kPdfDel' && c && confirm('¿Quitar el PDF del contrato?'))
    run('kPdfMsg', async () => { await sb.storage.from('documentos').remove([c.pdf_path]); return sb.from('contratos').update({pdf_path:null, pdf_nombre:''}).eq('id', c.id); });
});
document.addEventListener('change', e => {
  const c = S.contratos.find(x => x.id === conSel); if (!c) return;
  if (e.target.id === 'kPdf') { const f = e.target.files[0]; if (!f) return; say('kPdfMsg', 'Subiendo…'); $('conDetail').dataset.id = '';
    run('kPdfMsg', async () => { const d = await upload(f); if (c.pdf_path) await sb.storage.from('documentos').remove([c.pdf_path]); return sb.from('contratos').update({pdf_path:d.path, pdf_nombre:d.nombre}).eq('id', c.id); }, 'Contrato subido.'); }
  const et = e.target.dataset && e.target.dataset.foto;
  if (et) { const files = [...e.target.files]; if (!files.length) return; $('conDetail').dataset.id = '';
    run('fm-' + et, async () => { const rows = [];
      for (const [i, f] of files.entries()) { say('fm-' + et, `Subiendo foto ${i + 1} de ${files.length}…`); const d = await upload(f); rows.push({contrato:c.id, etapa:et, path:d.path, nombre:d.nombre}); }
      return sb.from('fotos_estado').insert(rows); }, 'Fotos subidas.'); }
});
const CF = {cNom:'nombre', cTel:'tel', cEmer:'emer', cMail:'mail', cHor:'horario', cGra:'gracia', cFijo:'fijo', cDia:'diario', cD2:'dias2', cF2:'fijo2', cMax:'maximo', cAviso:'aviso', cInstr:'instr'};
function fillCfg() { cfgFilled = true; for (const [id, k] of Object.entries(CF)) $(id).value = S.cfg[k] ?? ''; }
$('fCfg').addEventListener('submit', e => {
  e.preventDefault(); const c = {id:1};
  for (const [id, k] of Object.entries(CF)) { const el = $(id); c[k] = el.type === 'number' ? (+el.value || 0) : el.value.trim(); }
  run('cMsg', () => sb.from('config').upsert(c), 'Ajustes guardados.');
});

/* ================= inicio ================= */
$('foot').textContent = 'Si tienes una emergencia que pone en riesgo a personas, llama al 911.';
if (!sb) { S.ready = true; render(); }
else {
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') S.recovery = true;
    const changed = (S.session && S.session.user.id) !== (session && session.user.id);
    S.session = session;
    if (!session) { S.prof = null; S.ready = true; appFilled = false; cfgFilled = false; sel = null; render(); return; }
    if (changed) { S.ready = false; render(); setTimeout(load, 0); } else render();
  });
  setInterval(() => { if (S.session && document.visibilityState === 'visible' && !document.querySelector('main').contains(document.activeElement)) load(); }, 60000);
}
}
