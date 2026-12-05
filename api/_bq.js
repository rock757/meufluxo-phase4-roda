// MeuFluxo · vendas do Payt lidas no BigQuery (tabela de vendas do Gabi), SÓ LEITURA, sem dependências.
// Caminho alternativo ao postback (api/payt.js): o Gabi cria uma conta de serviço com acesso de leitura à tabela
// de vendas que alimenta o painel dele, e o /api/stats consulta quando o painel abre.
//
// Variáveis de ambiente (Vercel → Settings → Environment Variables; NUNCA no repositório):
//   BQ_SA_EMAIL  e-mail da conta de serviço do Gabi (…@…iam.gserviceaccount.com)
//   BQ_SA_KEY    chave privada PEM dessa conta (com \n literais ou quebras reais)
//   BQ_TABLE     tabela completa: projeto.dataset.tabela
//   BQ_PROJECT   (opcional) projeto que roda a consulta; padrão = o projeto do BQ_TABLE
//   BQ_MAP       (opcional) JSON com os nomes das colunas, se forem diferentes do padrão abaixo
// Sem BQ_SA_EMAIL, BQ_SA_KEY e BQ_TABLE, configured() é false e o painel continua usando a tabela compras (Neon).
//
// Privacidade: a consulta soma no próprio BigQuery e só traz contagens e totais por Email/carta.
// Nenhum nome, Email, CPF ou telefone de comprador sai da tabela.
const crypto = require('crypto');

// Nomes de coluna padrão = campos do postback PayT V1. Conferir com o vendas_schema.json do Gabi e ajustar via BQ_MAP.
const MAP_PADRAO = {
  pedido: 'transaction_id', status: 'status', status_pagamento: 'payment_status',
  valor: 'total_price', valor_divisor: 1,            // 100 se o valor vier em centavos
  data: 'paid_at',                                    // TIMESTAMP, DATETIME ou texto "Y-m-d H:i:s" (horário de Brasília)
  utm_content: 'utm_content', utm_term: 'utm_term', src: 'src',
  pagos: ['paid', 'approved', 'aprovada', 'aprovado', 'pago', 'paga'],
  estornos: ['refunded', 'refunded_partial', 'chargeback', 'chargeback_presented', 'peding_refund', 'estornada', 'estornado', 'reembolsada', 'reembolsado']
};
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/;      // coluna (pode ter ponto: struct.campo)
const TABELA = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_]+\.[A-Za-z0-9_$-]+$/;         // projeto.dataset.tabela

function configured() { return !!(process.env.BQ_SA_EMAIL && process.env.BQ_SA_KEY && process.env.BQ_TABLE); }

function mapa(env) {
  let extra = {};
  const raw = String((env || process.env).BQ_MAP || '').trim();
  if (raw) { try { extra = JSON.parse(raw); } catch (e) { throw new Error('BQ_MAP não é JSON válido'); } }
  const m = Object.assign({}, MAP_PADRAO, extra);
  for (const k of ['pedido', 'status', 'valor', 'data', 'utm_content', 'utm_term', 'src']) if (!IDENT.test(String(m[k]))) throw new Error('BQ_MAP: coluna inválida em ' + k);
  if (m.status_pagamento && !IDENT.test(String(m.status_pagamento))) throw new Error('BQ_MAP: coluna inválida em status_pagamento');
  m.valor_divisor = Number(m.valor_divisor) > 0 ? Number(m.valor_divisor) : 1;
  m.pagos = (Array.isArray(m.pagos) ? m.pagos : []).map(s => String(s).toLowerCase());
  m.estornos = (Array.isArray(m.estornos) ? m.estornos : []).map(s => String(s).toLowerCase());
  return m;
}

function tabela(env) {
  const t = String((env || process.env).BQ_TABLE || '').trim().replace(/`/g, '');
  if (!TABELA.test(t)) throw new Error('BQ_TABLE deve ser projeto.dataset.tabela');
  return t;
}

// Uma linha por pedido pago; estorno/chargeback marca o pedido. Agrupa por Email (utm_content) e pelas pistas da carta.
// A carta (A/B/C) sai de utm_term/src no Node, com a mesma regra do postback (api/payt.js cartaDe).
function vendasSql(m, t, comInicio) {
  const st = c => `LOWER(CAST(${c} AS STRING))`;
  const estados = m.status_pagamento ? `COALESCE(NULLIF(${st(m.status_pagamento)}, ''), ${st(m.status)})` : st(m.status);
  const pago = `${estados} IN UNNEST(@pagos)`;
  const estorno = `(${st(m.status)} IN UNNEST(@estornos)${m.status_pagamento ? ` OR ${st(m.status_pagamento)} IN UNNEST(@estornos)` : ''})`;
  const quando = `SAFE.TIMESTAMP(CAST(${m.data} AS STRING), 'America/Sao_Paulo')`;
  const txt = c => `NULLIF(CAST(${c} AS STRING), '')`;
  return `WITH p AS (
  SELECT CAST(${m.pedido} AS STRING) AS pedido,
    MAX(IF(${pago}, SAFE_CAST(${m.valor} AS FLOAT64), NULL)) / ${m.valor_divisor} AS valor,
    MIN(IF(${pago}, ${quando}, NULL)) AS quando,
    LOGICAL_OR(${estorno}) AS estornado,
    MAX(${txt(m.utm_content)}) AS utm_content, MAX(${txt(m.utm_term)}) AS utm_term, MAX(${txt(m.src)}) AS src
  FROM \`${t}\`
  WHERE ${m.pedido} IS NOT NULL
  GROUP BY pedido
  HAVING LOGICAL_OR(${pago}))
SELECT IFNULL(utm_content, '') AS utm_content, IFNULL(utm_term, '') AS utm_term, IFNULL(src, '') AS src, estornado,
  COUNT(*) AS n, IFNULL(SUM(valor), 0) AS total
FROM p${comInicio ? ' WHERE quando >= TIMESTAMP(@inicio)' : ''}
GROUP BY 1, 2, 3, 4`;
}

function b64url(buf) { return Buffer.from(buf).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_'); }
let tokenCache = { token: '', exp: 0 };
async function accessToken() {
  if (tokenCache.token && Date.now() < tokenCache.exp - 60000) return tokenCache.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  // Escopo só de leitura: mesmo que a conta tivesse mais permissões, este token não consegue alterar nada.
  const claim = b64url(JSON.stringify({ iss: process.env.BQ_SA_EMAIL, scope: 'https://www.googleapis.com/auth/bigquery.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const key = String(process.env.BQ_SA_KEY).replace(/\\n/g, '\n');
  const sig = b64url(crypto.createSign('RSA-SHA256').update(header + '.' + claim).sign(key));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + header + '.' + claim + '.' + sig });
  const j = await r.json();
  if (!j.access_token) throw new Error('BigQuery: login da conta de serviço falhou (' + String(j.error || r.status) + ')');
  tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return tokenCache.token;
}

const param = (name, value) => Array.isArray(value)
  ? { name, parameterType: { type: 'ARRAY', arrayType: { type: 'STRING' } }, parameterValue: { arrayValues: value.map(v => ({ value: String(v) })) } }
  : { name, parameterType: { type: 'STRING' }, parameterValue: { value: String(value) } };

// Roda uma consulta só de leitura (jobs.query) e devolve linhas como objetos.
async function query(sql, params) {
  const t = tabela();
  const project = String(process.env.BQ_PROJECT || t.split('.')[0]);
  const tok = await accessToken();
  const r = await fetch('https://bigquery.googleapis.com/bigquery/v2/projects/' + encodeURIComponent(project) + '/queries', {
    method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, useLegacySql: false, parameterMode: 'NAMED', queryParameters: params || [], timeoutMs: 20000, maxResults: 5000, location: process.env.BQ_LOCATION || undefined })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('BigQuery ' + r.status + ': ' + String((j.error && j.error.message) || 'erro').slice(0, 200));
  if (j.jobComplete === false) throw new Error('BigQuery: consulta demorou demais');
  const names = ((j.schema && j.schema.fields) || []).map(f => f.name);
  return (j.rows || []).map(row => Object.fromEntries(row.f.map((c, i) => [names[i], c.v])));
}

// vendas(inicio) → mesmo formato do painel que vem do Neon: { pagas, receita, estornadas, testes, porCarta, porEmail }.
async function vendas(inicio) {
  const { cartaDe } = require('./payt.js');
  const m = mapa(), t = tabela();
  const params = [param('pagos', m.pagos), param('estornos', m.estornos)];
  // "2026-11-11 22:00:00+00": formato canônico do BigQuery, sem depender de como ele lê o "T" e o "Z".
  if (inicio) params.push(param('inicio', new Date(inicio).toISOString().replace('T', ' ').replace(/\.\d+Z$/, '+00')));
  const rows = await query(vendasSql(m, t, !!inicio), params);
  const v = { pagas: 0, receita: 0, estornadas: 0, testes: 0, porCarta: {}, porEmail: {}, fonte: 'bigquery' };
  rows.forEach(r => {
    const n = Number(r.n) || 0, total = Number(r.total) || 0;
    const estornado = r.estornado === true || r.estornado === 'true';
    if (estornado) { v.estornadas += n; return; }
    const carta = cartaDe({}, { utm_term: r.utm_term, src: r.src });
    if (/-(rev|teste)/.test(carta)) { v.testes += n; return; } // compra de revisão/teste da equipe: fora do total
    v.pagas += n; v.receita += total;
    const add = (o, k) => { const x = o[k] = o[k] || { n: 0, total: 0 }; x.n += n; x.total += total; };
    if (/^[A-Z]$/.test(carta)) add(v.porCarta, carta);
    add(v.porEmail, r.utm_content || '(sem utm_content)');
  });
  v.receita = Math.round(v.receita * 100) / 100;
  return v;
}

module.exports = { configured, vendas, query, mapa, tabela, vendasSql, MAP_PADRAO, _reset: () => { tokenCache = { token: '', exp: 0 }; } };
