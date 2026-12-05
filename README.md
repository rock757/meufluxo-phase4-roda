# meufluxo-phase4-roda

MeuFluxo Phase 4 (Black November): Roda da Vida quiz → written letter → checkout. Static prototype v3 + bilingual decision tool. PRIVATE WORKING MATERIAL.

- Authoritative working source: M2 · `/Volumes/APG2T/PROJECTS/MF_LTV_PHASE4_NOV5AM/src/prototype-v3/` (this repo is its backup/deploy mirror).
- Pages: `index.html` (quiz), `carta.html` (letter), `obrigado.html` (post-purchase), `decidir.html` (PT/EN offer decision tool → generates `config.js`).
- Edit only `config.js` to flip offer A/B, prices, terms, checkout URL and review mode. Details in `README-v3.md`.
- No credentials in this repo. No build step; deploy as static files.

Deploy: Vercel project meufluxo-fase-4-roda-da-vida-prototype-v3 (team contato-q620), auto-deploys from main.

## Payt sales (`/api/payt`)

Payt's sale notice (postback "PayT V1") is stored in the `compras` table with its utm tags, `src` and letter (A/B), and the private panel (`painel.html`) counts paid sales by letter and by email. Off until `PAYT_INTEGRATION_KEY` is set in Vercel. One-time setup: run `db/compras_payt.sql` in Neon (`meufluxo_fase4`), register the postback in Payt pointing to `https://carta.meufluxo.com/api/payt`, put Payt's integration key in Vercel as `PAYT_INTEGRATION_KEY`, redeploy. No customer name, email, CPF, phone or address is stored.

## Vendas pelo BigQuery (conta só de leitura do Gabi)

Caminho alternativo ao postback do Payt: o `/api/stats` lê as vendas direto da tabela de vendas no BigQuery (`api/_bq.js`).
A consulta soma tudo lá dentro e só traz contagens e totais por Email (`utm_content`) e por carta (A/B/C, de `utm_term`/`src`).
Nenhum dado de comprador sai da tabela. O token pede só o escopo `bigquery.readonly`.

Para ligar (Vercel → Settings → Environment Variables, depois Redeploy):

1. `BQ_SA_EMAIL`: e-mail da conta de serviço que o Gabi criar.
2. `BQ_SA_KEY`: a chave privada (`private_key` do JSON da conta).
3. `BQ_TABLE`: `projeto.dataset.tabela` da tabela de vendas.
4. Se os nomes das colunas forem diferentes do postback (`transaction_id`, `status`, `payment_status`, `total_price`, `paid_at`, `utm_content`, `utm_term`, `src`), `BQ_MAP` com o JSON dos nomes certos, por exemplo
   `{"pedido":"id_pedido","valor":"valor","valor_divisor":1,"data":"data_aprovacao","status_pagamento":""}`.
   `valor_divisor` = 100 se o valor vier em centavos. `pagos` e `estornos` aceitam a lista de status da tabela.

Sem essas variáveis, o painel continua usando a tabela `compras` (postback). Se o BigQuery falhar, o painel mostra o motivo e o resto continua.
