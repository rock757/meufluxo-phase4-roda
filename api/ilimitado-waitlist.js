// Dedicated, write-only Ilimitado interest list (Email + WhatsApp + consent). No analytics. Only outbound mail: one alert per new signup to WAITLIST_ALERT_TO (Resend).
const db = require('./_db.js');
const body = require('./_sheets.js').readBody;
const publishHosts = new Set(['carta.meufluxo.com','meufluxo-phase4-roda.vercel.app']);
const consentVersion = 'ilimitado-convite-whatsapp-2026-12-01'; // texto: 'Quero receber por Email e WhatsApp um convite para me candidatar ao MeuFluxo Ilimitado.'
const insert = 'INSERT INTO public.ilimitado_waitlist (email, consent_version, whatsapp) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING email';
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
    const novos = await db.sql(insert,[email,consentVersion,whatsapp]);
    if (novos && novos.length) await alertar(email, whatsapp);
    return send(200,{ok:true});
  } catch (_) {return send(503,{ok:false});}
};
