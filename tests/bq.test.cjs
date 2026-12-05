// node tests/bq.test.cjs — api/_bq.js (vendas do Payt lidas no BigQuery) com fetch simulado; sem rede, chave gerada na hora.
const path = require('path'), assert = require('assert'), crypto = require('crypto');
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
let calls = [], bqRows = [], bqFail = null;
global.fetch = async (url, opt) => {
  calls.push({ url, opt });
  if (/oauth2\.googleapis\.com\/token/.test(url)) return { ok: true, status: 200, json: async () => ({ access_token: 'tok', expires_in: 3600 }) };
  if (bqFail) return { ok: false, status: 403, json: async () => ({ error: { message: bqFail } }) };
  const fields = ['utm_content', 'utm_term', 'src', 'estornado', 'n', 'total'];
  return { ok: true, status: 200, json: async () => ({ jobComplete: true, schema: { fields: fields.map(name => ({ name })) }, rows: bqRows.map(r => ({ f: fields.map(k => ({ v: r[k] === undefined ? null : String(r[k]) })) })) }) };
};
const BQ = require(path.join(__dirname, '..', 'api', '_bq.js'));
const setEnv = () => Object.assign(process.env, { BQ_SA_EMAIL: 'leitura@proj.iam.gserviceaccount.com', BQ_SA_KEY: PEM.replace(/\n/g, '\\n'), BQ_TABLE: 'proj-x.payt.vendas' });
let n = 0; const t = async (name, f) => { calls = []; bqFail = null; BQ._reset(); await f(); n++; console.log('PASS', name); };
const ROWS = [
  { utm_content: 'BN1117-E4', utm_term: 'carta-A', src: 'Email-cartaA', estornado: false, n: 2, total: 1994 },
  { utm_content: 'BN1117-E4', utm_term: 'telefone', src: 'Email-cartaB', estornado: false, n: 1, total: 997 },
  { utm_content: '', utm_term: 'Organico', src: '', estornado: false, n: 5, total: 245 },
  { utm_content: 'BN1117-E4', utm_term: 'carta-A', src: '', estornado: true, n: 1, total: 997 },
  { utm_content: 'BN1117-E4', utm_term: 'carta-B-teste', src: '', estornado: false, n: 4, total: 3988 }];
(async () => {
  for (const k of ['BQ_SA_EMAIL', 'BQ_SA_KEY', 'BQ_TABLE', 'BQ_MAP', 'BQ_PROJECT']) delete process.env[k];
  await t('not configured without the three variables', async () => { assert.equal(BQ.configured(), false); process.env.BQ_SA_EMAIL = 'x'; assert.equal(BQ.configured(), false); delete process.env.BQ_SA_EMAIL; });
  setEnv();
  await t('sales by Email and letter; refunds and staff test buys out; same shape as the Neon panel', async () => {
    bqRows = ROWS; const v = await BQ.vendas('2026-11-11T22:00:00.000Z');
    assert.equal(v.fonte, 'bigquery'); assert.equal(v.pagas, 8); assert.equal(v.receita, 3236); assert.equal(v.estornadas, 1); assert.equal(v.testes, 4);
    assert.deepEqual(v.porCarta, { A: { n: 2, total: 1994 }, B: { n: 1, total: 997 } });
    assert.deepEqual(v.porEmail['BN1117-E4'], { n: 3, total: 2991 }); assert.deepEqual(v.porEmail['(sem utm_content)'], { n: 5, total: 245 }); });
  await t('read-only login: bigquery.readonly scope, signed with the service account key', async () => {
    bqRows = []; await BQ.vendas(null);
    const body = new URLSearchParams(calls[0].opt.body); const [h, c, s] = body.get('assertion').split('.');
    const claim = JSON.parse(Buffer.from(c, 'base64').toString()); assert.equal(claim.scope, 'https://www.googleapis.com/auth/bigquery.readonly'); assert.equal(claim.iss, 'leitura@proj.iam.gserviceaccount.com');
    assert.ok(crypto.createVerify('RSA-SHA256').update(h + '.' + c).verify(crypto.createPublicKey(privateKey), Buffer.from(s, 'base64'))); });
  await t('query runs in the table project, parameterized, window start in canonical form', async () => {
    bqRows = []; await BQ.vendas('2026-11-11T22:00:00.000Z');
    assert.match(calls[1].url, /\/projects\/proj-x\/queries$/); const q = JSON.parse(calls[1].opt.body);
    assert.equal(q.useLegacySql, false); assert.match(q.query, /FROM `proj-x\.payt\.vendas`/); assert.match(q.query, /quando >= TIMESTAMP\(@inicio\)/);
    assert.equal(q.queryParameters.find(p => p.name === 'inicio').parameterValue.value, '2026-11-11 22:00:00+00');
    assert.ok(q.queryParameters.find(p => p.name === 'pagos').parameterValue.arrayValues.some(x => x.value === 'paid')); });
  await t('aggregated in BigQuery: no buyer column is ever selected', async () => {
    const sql = BQ.vendasSql(BQ.mapa(), BQ.tabela(), true);
    assert.ok(!/email|nome|name|cpf|doc|phone|telefone|customer/i.test(sql.replace(/utm_content|Sao_Paulo/g, '')), sql);
    assert.match(sql, /COUNT\(\*\) AS n/); assert.match(sql, /GROUP BY pedido/); });
  await t('BQ_MAP renames columns (and cents divisor) to match the real table', async () => {
    process.env.BQ_MAP = JSON.stringify({ pedido: 'id_pedido', status: 'status_venda', status_pagamento: '', valor: 'valor_centavos', valor_divisor: 100, data: 'data_aprovacao', utm_content: 'utms.content', pagos: ['Aprovada'] });
    const m = BQ.mapa(); const sql = BQ.vendasSql(m, BQ.tabela(), false);
    assert.match(sql, /CAST\(id_pedido AS STRING\)/); assert.match(sql, /valor_centavos AS FLOAT64\), NULL\)\) \/ 100/); assert.match(sql, /utms\.content/); assert.ok(!/payment_status/.test(sql)); assert.deepEqual(m.pagos, ['aprovada']);
    delete process.env.BQ_MAP; });
  await t('unsafe column or table names are refused before any call', async () => {
    process.env.BQ_MAP = JSON.stringify({ valor: 'x); DROP TABLE y; --' }); await assert.rejects(BQ.vendas(null), /coluna inválida/); delete process.env.BQ_MAP;
    process.env.BQ_TABLE = 'proj.payt.vendas` WHERE 1=1 --'; await assert.rejects(BQ.vendas(null), /BQ_TABLE/); setEnv();
    process.env.BQ_MAP = '{oops'; await assert.rejects(BQ.vendas(null), /BQ_MAP/); delete process.env.BQ_MAP;
    assert.equal(calls.filter(c => /bigquery\.googleapis/.test(c.url)).length, 0); });
  await t('BigQuery error surfaces with its reason', async () => { bqFail = 'Access Denied: Table proj-x:payt.vendas'; await assert.rejects(BQ.vendas(null), /BigQuery 403: Access Denied/); });

  // /api/stats escolhe o BigQuery quando configurado; se falhar, o painel continua e explica.
  const dbp = path.join(__dirname, '..', 'api', '_db.js');
  require.cache[dbp] = { id: dbp, filename: dbp, loaded: true, exports: { configured: () => true, sql: async q => /FROM compras/.test(q) ? [] : /count\(\*\)::int AS rows/.test(q) ? [{ rows: 3, visitors: 2, sessions: 2 }] : /FROM roda/.test(q) ? [{ n: 0 }] : [] } };
  const stats = require(path.join(__dirname, '..', 'api', 'stats.js'));
  const run = () => new Promise(ok => { const res = { statusCode: 200, setHeader() {}, end(b) { ok({ status: this.statusCode, body: JSON.parse(b) }); } }; stats({ url: '/api/stats?k=k1' }, res); });
  process.env.PAINEL_KEY = 'k1'; process.env.MF_REPORTING_START_AT = '2026-11-11T19:00-03:00';
  await t('panel: sales come from BigQuery when the read-only account is set', async () => { bqRows = ROWS; const r = await run(); assert.equal(r.status, 200); assert.equal(r.body.vendas.fonte, 'bigquery'); assert.equal(r.body.compras, 8); assert.equal(r.body.receita, 3236); assert.equal(r.body.visitors, 2); });
  await t('panel: BigQuery down → sales null with the reason, rest of the panel still works', async () => { bqFail = 'Access Denied'; const r = await run(); assert.equal(r.status, 200); assert.equal(r.body.vendas, null); assert.match(r.body.comprasNota, /Access Denied/); assert.equal(r.body.visitors, 2); });
  for (const k of ['BQ_SA_EMAIL', 'BQ_SA_KEY', 'BQ_TABLE']) delete process.env[k];
  await t('panel: without the account it keeps using the Payt postback table', async () => { const r = await run(); assert.equal(r.body.vendas.fonte, 'payt-postback'); assert.equal(r.body.compras, 0); assert.equal(calls.length, 0); });
  console.log(`TOTAL ${n} passed`);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
