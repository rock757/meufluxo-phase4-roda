// Dedicated, write-only Ilimitado interest list (Email + WhatsApp + consent). No analytics. Internal Resend alerts only; optional minimal notification for Júlia.
const db = require('./_db.js');
const body = require('./_sheets.js').readBody;
const publishHosts = new Set(['carta.meufluxo.com','meufluxo-phase4-roda.vercel.app']);
const consentVersion = 'ilimitado-convite-whatsapp-2026-12-01'; // texto: 'Quero receber por Email e WhatsApp um convite para me candidatar ao MeuFluxo Ilimitado.'
const insert = 'INSERT INTO public.ilimitado_waitlist (email, consent_version, whatsapp) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING email';
// Optional Kit handoff: new, consented Ilimitado waitlist signups only.
// The tag is "Lista de espera-VIP-MF". The operator must verify its ID and attached automations.
const kitInsert = insert.replace('(email, consent_version, whatsapp) VALUES ($1, $2, $3)',
  "(email, consent_version, whatsapp, kit_sync_status) VALUES ($1, $2, $3, 'pending')");
const kitDone = "UPDATE public.ilimitado_waitlist SET kit_sync_status=$3 WHERE email=$1 AND consent_version=$2 AND kit_sync_status='pending'";
function kitConfig() {
  if (process.env.VERCEL_ENV !== 'production' || process.env.WAITLIST_KIT_ENABLED !== 'true') return null;
  const key = process.env.WAITLIST_KIT_API_KEY, id = process.env.WAITLIST_KIT_TAG_ID;
  if (key && /^[1-9][0-9]*$/.test(id || '')) return { key, id };
  console.error('waitlist Kit configuration incomplete');
  return null;
}
async function tagInKit(email, { key, id }) {
  async function kit(path, payload) {
    const response = await fetch('https://api.kit.com/v4' + path, {
      method: payload ? 'POST' : 'GET',
      headers: { 'X-Kit-Api-Key': key, 'Content-Type': 'application/json' },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      signal: AbortSignal.timeout(2200)
    });
    if (!response.ok) throw Object.assign(new Error('Kit request failed'), { httpStatus: response.status });
    return response;
  }
  // Kit's normal listing omits opt-outs. Search all states and never reactivate anyone.
  const lookup = await (await kit('/subscribers?' + new URLSearchParams({
    status: 'all', email_address: email, slim: 'true'
  }))).json();
  if (!Array.isArray(lookup.subscribers) || lookup.pagination?.has_next_page ||
      lookup.subscribers.some(row => row.email_address?.toLowerCase() !== email)) {
    throw new Error('Unexpected Kit lookup result');
  }
  const matches = lookup.subscribers;
  if (matches.some(row => row.state !== 'active')) return 'suppressed';
  if (matches.length > 1) throw new Error('Ambiguous Kit lookup result');
  if (!matches.length) {
    const created = await (await kit('/subscribers', { email_address: email, state: 'active' })).json();
    if (created.subscriber?.email_address?.toLowerCase() !== email) throw new Error('Unexpected Kit create result');
    if (created.subscriber.state !== 'active') return 'suppressed';
  }
  await kit('/tags/' + id + '/subscribers', { email_address: email });
  return 'tagged';
}
async function syncKit(email, config) {
  try {
    const status = await tagInKit(email, config);
    await db.sql(kitDone, [email, consentVersion, status]);
  } catch (error) {
    // Keep the row pending and never log an address, credentials or the response body.
    console.error('waitlist Kit sync pending', error.httpStatus || 'request_or_database');
  }
}
// 01/12/2026 (pedido do Rocky): alerta na hora, por Email, a cada cadastro novo. Falha no alerta nunca impede o cadastro.
async function alertar(email, whatsapp) {
  const key = process.env.RESEND_API_KEY, to = process.env.WAITLIST_ALERT_TO;
  if (!key || !to) return;
  try {
    let total = '';
    try { const [n] = await db.sql('SELECT count(*)::int AS n FROM public.ilimitado_waitlist'); total = String(n.n); } catch (_) {}
    const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.WAITLIST_ALERT_FROM || 'MeuFluxo Lista de espera <onboarding@resend.dev>',
        to: [to],
        subject: 'Novo cadastro na lista de espera do Ilimitado',
        text: 'Novo cadastro na lista de espera do MeuFluxo Ilimitado.\n\nEmail: ' + email + '\nWhatsApp: +' + whatsapp + '\nQuando: ' + quando + ' (Brasília)' + (total ? '\nTotal na lista: ' + total : '') + '\n'
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) console.error('waitlist alert failed', r.status, (await r.text()).slice(0, 300));
  } catch (error) { console.error('waitlist alert error', String(error).slice(0, 200)); }
}
// Optional separate alert: do not forward the buyer's email, WhatsApp or other details.
async function alertarJulia() {
  if (process.env.VERCEL_ENV !== 'production') return;
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.WAITLIST_ALERT_TO_JULIA || '').trim();
  const current = (process.env.WAITLIST_ALERT_TO || '').trim();
  if (!key || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) || to.toLowerCase() === current.toLowerCase()) return;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.WAITLIST_ALERT_FROM || 'MeuFluxo Lista de espera <onboarding@resend.dev>',
        to: [to],
        subject: 'Novo cadastro na lista de espera do Ilimitado',
        text: 'Um novo cadastro foi salvo na lista de espera do MeuFluxo Ilimitado.'
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) console.error('waitlist Julia alert failed', r.status);
  } catch (_) { console.error('waitlist Julia alert error'); }
}
let ready; let permissionChecked;
async function ensure() {
  if (!ready) ready = (async () => {
    const [state] = await db.sql("SELECT to_regclass('public.ilimitado_waitlist') IS NOT NULL AS exists");
    if (!state.exists) await db.sql("DO $$ BEGIN PERFORM pg_advisory_xact_lock(1331592601); IF to_regclass('public.ilimitado_waitlist') IS NULL THEN CREATE TABLE public.ilimitado_waitlist (email text PRIMARY KEY CHECK (length(email) <= 254), consent_version text NOT NULL, signed_up_at timestamptz NOT NULL DEFAULT now(), whatsapp text CHECK (whatsapp IS NULL OR whatsapp ~ '^[0-9]{10,15}$')); ALTER TABLE public.ilimitado_waitlist ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.ilimitado_waitlist FROM PUBLIC; END IF; END $$");
  })().catch(error => { ready = null; throw error; });
  await ready;
}
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const send = (status, payload) => {res.statusCode=status;res.end(JSON.stringify(payload));};
  const host = (req.headers.host || '').toLowerCase();
  const ownPreview = process.env.VERCEL_URL && host === process.env.VERCEL_URL.toLowerCase() && process.env.VERCEL_ENV === 'preview';
  if (!publishHosts.has(host) && !ownPreview) return send(404,{ok:false});
  if (req.method === 'GET') {
    // A readiness probe inserts zero rows: verifies private table and write permission without enrolling anyone.
    try {
      if (!db.configured()) return send(503,{ready:false});
      await ensure();
      if (!permissionChecked) permissionChecked = db.sql("INSERT INTO public.ilimitado_waitlist (email, consent_version) SELECT ''::text, ''::text WHERE FALSE ON CONFLICT (email) DO NOTHING").catch(error => { permissionChecked = null; throw error; });
      await permissionChecked;
      return send(200,{ready:true});
    } catch (_) { return send(503,{ready:false}); }
  }
  if (req.method !== 'POST') {res.setHeader('Allow','GET, POST');return send(405,{ok:false});}
  if (req.headers.origin !== 'https://' + host || !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) return send(403,{ok:false});
  if (Number(req.headers['content-length']||0) > 1500) return send(413,{ok:false});
  const data = await body(req);
  if (!data || typeof data !== 'object') return send(400,{ok:false});
  if (data.website) return send(200,{ok:true});
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) || data.consent !== true) return send(400,{ok:false});
  // WhatsApp: só números; com DDD e sem país (10 ou 11 dígitos) vira Brasil (+55)
  const digits = typeof data.whatsapp === 'string' ? data.whatsapp.replace(/\D/g, '') : '';
  const whatsapp = (digits.length === 10 || digits.length === 11) ? '55' + digits : digits;
  if (!/^[0-9]{10,15}$/.test(whatsapp)) return send(400,{ok:false});
  try {
    if (!db.configured()) return send(503,{ok:false});
    await ensure();
    let config = kitConfig();
    const args = [email, consentVersion, whatsapp];
    let novos;
    try {
      novos = await db.sql(config ? kitInsert : insert, args);
    } catch (error) {
      if (!config || error.code !== '42703') throw error;
      config = null;
      console.error('waitlist Kit migration is not installed');
      novos = await db.sql(insert, args);
    }
    if (novos && novos.length) {
      await Promise.all([alertar(email, whatsapp), alertarJulia(), config ? syncKit(email, config) : Promise.resolve()]);
    }
    return send(200,{ok:true});
  } catch (_) {return send(503,{ok:false});}
};
