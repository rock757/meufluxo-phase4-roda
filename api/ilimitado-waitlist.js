// Dedicated, write-only Ilimitado interest list. No analytics or outbound mail.
const db = require('./_db.js');
const body = require('./_sheets.js').readBody;
const publishHosts = new Set(['carta.meufluxo.com','meufluxo-phase4-roda.vercel.app']);
const consentVersion = 'ilimitado-convite-2026-12-01'; // texto: 'Quero receber por Email um convite para me candidatar ao MeuFluxo Ilimitado.'
const insert = 'INSERT INTO public.ilimitado_waitlist (email, consent_version) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING';
let ready; let permissionChecked;
async function ensure() {
  if (!ready) ready = (async () => {
    const [state] = await db.sql("SELECT to_regclass('public.ilimitado_waitlist') IS NOT NULL AS exists");
    if (!state.exists) await db.sql("DO $$ BEGIN PERFORM pg_advisory_xact_lock(1331592601); IF to_regclass('public.ilimitado_waitlist') IS NULL THEN CREATE TABLE public.ilimitado_waitlist (email text PRIMARY KEY CHECK (length(email) <= 254), consent_version text NOT NULL, signed_up_at timestamptz NOT NULL DEFAULT now()); ALTER TABLE public.ilimitado_waitlist ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.ilimitado_waitlist FROM PUBLIC; END IF; END $$");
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
  try {
    if (!db.configured()) return send(503,{ok:false});
    await ensure();
    await db.sql(insert,[email,consentVersion]);
    return send(200,{ok:true});
  } catch (_) {return send(503,{ok:false});}
};
