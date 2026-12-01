// MeuFluxo Phase 4 — configuração única. Editar SOMENTE aqui.
// Após qualquer mudança: abrir index.html, carta.html e obrigado.html no celular e no desktop antes de publicar.
window.MF_CONFIG = {
  revisao: false,        // true = mostra avisos internos e campos [a confirmar]; false = versão para clientes
  fechamento: 'A',     // 'A' (Ilimitado 5 anos) | 'B' (Jornada Completa 8 passos) | null = mostra os dois (revisão)
  checkoutUrl: 'https://checkout.payt.com.br/4ced8f35dc1c393cca8c3c80148b86b3?split=12',      // URL do checkout APROVADO (Payt), versão de 11/11 com split=12 (parcelamento em 12x). Vazio = nenhum botão de compra aparece. Não colocar carta= aqui: cada carta acrescenta a sua.
  depoimentosAprovados: false, // false = a seção de depoimentos mostra o aviso 'Em verificação'. true só com texto, programa e autorização confirmados.
  // Depoimentos DENTRO das cartas A/B (cartas/*.html): cada um tem um número T1…T28. Só aparecem para o público os que estiverem nesta lista,
  // ex.: ['T1','T5','T13'], ou 'todos'. Lista vazia = nenhum aparece para o público. Na prévia com ?revisao=1 todos aparecem, com etiqueta.
  depoimentosLiberados: 'todos', // 18/11: Rock recuperou a aprovação de T4 Sandra, T5 Rosane e T6 Tanila. Para liberar mais, só acrescentar o número aqui.
  // Calendário da experiência, não um prazo de compra: Black Friday e depois o fim de novembro (BRT). lote.ativo=false até existir um lote real.
  campanha: { nome:'Black November', prazoTexto:'30 de novembro', prazoTextoEn:'November 30', contagemBlackFriday:'2026-11-27', contagemFimMes:'2026-11-30',
              // 11/11: a oferta deixou de anunciar data ('a qualquer momento essa oferta pode sair do ar'). semData:true tira TODAS as contagens
              // (carta, roda, resumo da oferta). Para voltar a mostrar a contagem até contagemFimMes, pôr false.
              semData:true, fraseUrgencia:'A qualquer momento essa oferta pode sair do ar. Quando sair, o preço volta para R$ 1.997.',
              lote:{ ativo:false, texto:'primeiro lote' },
              rodaValor:'R$197',   // valor de referência do presente (exibido em quiz.js)
              // números institucionais
              numeros:{ alunos:'mais de 50 mil', programas:'mais de 30', especialistas:'mais de 15', equipe:'mais de 20 pessoas', dieta:'mais de 60 mil alunos' } },
  prazoConfirmado: true,  // true = a condição vale até prazoTexto e a contagem vai até contagemFimMes
  jornadaPadrao: true,  // true = uma jornada recomendada igual para todos (ordem 1→8)
  downsellUrl: '',      // link da Jornada 8 programas (R$697) — válvula de escape no rodapé da carta; vazio = não aparece
  tracking: { gtm:'', ga4:'', metaPixel:'', endpoint:'/api/track' }, // vazios = só dataLayer + localStorage + /api/track
  dados: { endpoint:'/api/roda' }, // respostas da roda → Google Sheets via função serverless (ver api/roda.js); no-op até configurar
  // Teste A/B da carta: textos em cartas/carta-a.html e carta-b.html.
  // soPorLink: versões que só abrem por link (carta.html?versao=C), fora do sorteio A/B. C = carta A cortada pela CUB review (18/11).
  splitTeste: { ativo:true, variantes:['A','B'], soPorLink:['C'] }, // desligar = false
  // 18/11: quiz numa página só (as 8 perguntas juntas e a Roda logo abaixo). false = uma pergunta por tela (o padrão de /black26 durante o teste).
  // Links do teste: /black26?quiz=1pag (uma página) e /black26?quiz=passos (uma pergunta por tela). Todo evento do quiz grava formato.
  quizUmaPagina: false,
  // Parâmetros de origem repassados do link de convite -> roda -> carta -> checkout, sem sobrescrever
  // parâmetros já presentes na URL do checkout (ex.: coupon, split).
  paramsRepassados: ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','src','sck','xcod','ref','fbclid','gclid'],

  // Fatos comerciais. Vazio = a frase correspondente NÃO aparece para o cliente (em revisão aparece "[a confirmar]").
  oferta: {
    A: { nome: 'MeuFluxo Ilimitado — Versão Black November (5 anos)',
         preco: 'R$997 à vista',
         precoDe: 'R$ 1.997',     // preço de referência riscado no resumo da oferta (Nico 11/11: riscar o valor anterior); vazio = não aparece
         parcela: '12x de R$ 100,10',       // aparece em destaque no resumo da oferta e na barra fixa; vazio = volta o formato antigo (à vista primeiro)
         totalParcelado: 'R$ 1.201,20',     // 12 x 100,10. Conferir com o checkout sempre que a parcela mudar. Nunca dizer 'sem juros'.
         parcelas: 'ou em até 12x no cartão (valor total das parcelas informado no checkout)',
         acessoPrazo: 'por cinco anos, contados da confirmação do pagamento',
         garantia: 'Garantia de 7 dias: se não fizer sentido para você, peça o reembolso pelo suporte dentro desse prazo e devolvemos o valor integral.',
         inclusoes: 'todos os programas do MeuFluxo Ilimitado que estão na plataforma hoje, e os que forem lançados nos seus cinco anos de acesso',
         suporte: '',               // ex.: 'suporte@meufluxo.com'
         whatsapp: 'https://wa.me/5554997151575', // carta.js adiciona mensagem com ref da carta/origem
         entrega: '' },             // ex.: 'o acesso é liberado em até 24h após a aprovação do pagamento, pelo e-mail da compra'
    B: { nome: 'Jornada MeuFluxo — 8 Programas (1 ano)',
         preco: 'R$697 à vista',
         parcelas: 'ou em até 12x no cartão (valor total das parcelas informado no checkout)',
         acessoPrazo: 'por 12 meses, contados da confirmação do pagamento',
         garantia: 'Garantia de 7 dias: se não fizer sentido para você, peça o reembolso pelo suporte dentro desse prazo e devolvemos o valor integral.',
         inclusoes: '',
         suporte: '',
         entrega: '' }
  },

  // Oito áreas na ordem da espiral.
  // 'variantes' escolhe o programa pela resposta opcional (gênero em Movimento; filhos em Relacionamentos). Padrões = programas-vitrine dos especialistas.
  programas: [ // Ordem = espiral: 1 Propósito · 2 Saúde · 3 Alimentação · 4 Memória · 5 Prosperidade · 6 Relações · 7 Crescimento · 8 Espiritualidade. slug = id estável.
    { slug:'proposito',      area:'Propósito',      programa:'Desperte Seu Destino',  especialista:'Fernando Felix' },
    { slug:'movimento',      area:'Saúde',          programa:'Costas Sem Dores',      especialista:'Peterson Menezes',
      variantes:{ mulher:{programa:'Projeto Mulher 40+',especialista:'Suéllen Lopes'}, homem:{programa:'Meu Shape Ideal',especialista:'Mateus Cecconello'} } },
    { slug:'alimentacao',    area:'Alimentação',    programa:'Dieta das 3 Fases 2.0', especialista:'Eduardo Claas' },
    { slug:'memoria',        area:'Memória',        programa:'Ultra Inteligência',    especialista:'Dr. Marcelo Roxo' },
    { slug:'financas',       area:'Prosperidade',   programa:'Matriz da Abundância',  especialista:'Lucia Lux Tellaris' },
    { slug:'relacoes',       area:'Relações',       programa:'4 Códigos do Amor',     especialista:'Gabriela Barea',
      variantes:{ filhos:{programa:'Filhos Sem Conflitos',especialista:'Eddy Giordani'} } },
    { slug:'crescimento',    area:'Crescimento',    programa:'Restart Mental',        especialista:'Nereu Araldi' },
    { slug:'transcendencia', area:'Espiritualidade',programa:'Frequências da Vida',   especialista:'Zaika Capita' }
  ]
};


// Com prazoConfirmado: contagem até o fim da oferta (contagemFimMes). Sem prazo confirmado: só marcador de calendário (Black Friday, depois fim do mês).
window.MF_COUNTDOWN_LABEL = function(language, now) {
  const campaign = (window.MF_CONFIG && window.MF_CONFIG.campanha) || {};
  if (campaign.semData) return ''; // sem data anunciada: nenhuma contagem aparece
  const blackFriday = campaign.contagemBlackFriday || '2026-11-27';
  const monthEnd = campaign.contagemFimMes || '2026-11-30';
  const current = now instanceof Date ? now : new Date(now || Date.now());
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(current);
  const value = type => parts.find(part => part.type === type).value;
  const today = `${value('year')}-${value('month')}-${value('day')}`;
  const dayNumber = date => {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day) / 86400000;
  };
  const untilBlackFriday = dayNumber(blackFriday) - dayNumber(today);
  const untilMonthEnd = dayNumber(monthEnd) - dayNumber(today);
  const isEnglish = language === 'en';
  // Com prazo confirmado, a contagem vai até o fim da oferta.
  if (window.MF_CONFIG && window.MF_CONFIG.prazoConfirmado) {
    if (untilMonthEnd < 0) return '';
    if (untilMonthEnd === 0) return isEnglish ? 'Last day of the offer' : 'Último dia da oferta';
    return isEnglish
      ? `${untilMonthEnd} day${untilMonthEnd === 1 ? '' : 's'} left on the offer`
      : `Falta${untilMonthEnd === 1 ? '' : 'm'} ${untilMonthEnd} dia${untilMonthEnd === 1 ? '' : 's'} para o fim da oferta`;
  }

  if (today < blackFriday) {
    return isEnglish
      ? (untilBlackFriday === 1 ? 'Black Friday is tomorrow' : `${untilBlackFriday} days until Black Friday`)
      : (untilBlackFriday === 1 ? 'Amanhã é Black Friday' : `Faltam ${untilBlackFriday} dias para a Black Friday`);
  }
  if (today === blackFriday) return isEnglish ? "It's Black Friday!" : 'Hoje é Black Friday!';
  if (today <= monthEnd) {
    if (untilMonthEnd === 0) return isEnglish ? 'Last day of November' : 'Último dia de novembro!';
    return isEnglish
      ? `${untilMonthEnd} day${untilMonthEnd === 1 ? '' : 's'} until the end of November`
      : `Falta${untilMonthEnd === 1 ? '' : 'm'} ${untilMonthEnd} dia${untilMonthEnd === 1 ? '' : 's'} para o fim de novembro`;
  }
  return '';
};

// ===== 01/12/2026 · Depois da Black November: oferta "somente por convite" (pedido do Rocky) =====
// Vale na hora em que for publicado, só na carta (carta.html, cartas A, B e C). Roda, diagnóstico e obrigado ficam como estão.
// Tira todo preço da carta, troca as frases de prazo e põe o botão "Pedir meu convite à Rebeca" (WhatsApp da Rebeca).
// Para desfazer: apagar este bloco inteiro.
(function(){
  if (!/\/carta(\.html)?$/.test(location.pathname)) return;
  var c = window.MF_CONFIG;
  c.campanha.nome = 'MeuFluxo Ilimitado';
  var REBECA = 'https://wa.me/555496328832?text=' + encodeURIComponent('Oi Rebeca, vim pela carta. Quero o meu convite para o MeuFluxo Ilimitado');
  var CONVITE_TITULO = 'Disponível somente por convite';
  var CONVITE_TEXTO = 'A Black November terminou. Agora, o MeuFluxo Ilimitado, com 5 anos de acesso, é liberado somente por convite, pela Rebeca, consultora dos Membros VIP.';
  var CONVITE_BOTAO = 'Pedir meu convite à Rebeca →';
  var TROCAS = {
    // Cartas A, B e C
    '5 anos de acesso por R$ 997. Metade do preço.': '5 anos de acesso a tudo. Somente por convite.',
    'Aqui está a oferta de Black November, inteira. Ela se chama MeuFluxo Ilimitado, versão Black November.': 'Aqui está a oferta, inteira. Ela se chama MeuFluxo Ilimitado, com 5 anos de acesso.',
    'O MeuFluxo Ilimitado vitalício custa R$ 3.997. Em promoção, sai por R$ 1.997.': 'A Black November terminou. A partir de agora, esta condição é liberada somente por convite.',
    'A versão Black November, com 5 anos de acesso, sai por 12x de R$ 100,10 no cartão, ou R$ 997 à vista.': 'Quem libera o convite é a Rebeca, consultora dos Membros VIP. Ela te passa a sua condição pelo WhatsApp.',
    'À vista, dividindo pelos 5 anos, dá menos de R$ 17 por mês, por tudo isso.': 'São 5 anos para usar tudo isso, no seu ritmo.',
    'A única coisa que você não recupera é esta oferta.': 'A única coisa que você não recupera é o tempo.',
    'A qualquer momento essa oferta pode sair do ar. E janeiro está logo ali.': 'A Black November terminou. Mas janeiro está logo ali.',
    'Dois relógios estão correndo.': 'Dois relógios estavam correndo.',
    'O primeiro é o nosso: a qualquer momento essa oferta pode sair do ar. Quando sair, o preço volta para R$ 1.997.': 'O primeiro era o nosso: a Black November terminou, e agora essa condição é só por convite.',
    'Toca no botão, preenche os seus dados e escolhe: 12 vezes de R$ 100,10 no cartão, ou R$ 997 à vista.': 'Toca no botão e fala com a Rebeca, consultora dos Membros VIP. Ela libera o seu convite e te passa a condição.',
    'Toca em “Preciso de ajuda para comprar” e fala com o nosso time. Eles estão lá para ajudar você.': 'Toca em “Tirar dúvidas” e fala com o nosso time. Eles estão lá para ajudar você.',
    'P.S. A qualquer momento essa oferta pode sair do ar, e o preço volta para R$ 1.997. Todos os programas, todos os lançamentos, 5 anos: 12x de R$ 100,10, ou R$ 997 à vista.': 'P.S. A Black November terminou, e agora essa condição é só por convite. Todos os programas, todos os lançamentos, 5 anos. Toca no botão e pede o seu convite à Rebeca.',
    // Só na carta B
    'Black November · essa oferta pode sair do ar a qualquer momento': 'MeuFluxo Ilimitado · somente por convite',
    'Tudo o que a gente tem, por 5 anos, pela metade do preço.': 'Tudo o que a gente tem, por 5 anos. Somente por convite.',
    'O preço, e por que é a metade, estão mais abaixo. Antes, o que você leva.': 'Como pedir o seu convite está mais abaixo. Antes, o que você leva.',
    'Por que a metade? Dois motivos.': 'Por que por convite? Dois motivos.',
    'Primeiro: é Black November, e a gente quer que você tenha tudo o que a gente já criou, sem precisar comprar curso por curso.': 'Primeiro: a gente quer que você tenha tudo o que a gente já criou, sem precisar comprar curso por curso.',
    'O porém, para você já saber: a qualquer momento essa oferta pode sair do ar.': 'O porém, para você já saber: a Black November terminou, e essa condição agora é só por convite.',
    // Caixa da oferta, botões e perguntas (carta.js)
    'Ilimitado · Versão Black November': 'Ilimitado · somente por convite',
    'Oferta encerrada →': 'Pedir meu convite →',
    'Oferta encerrada': CONVITE_TITULO,
    'Sim: 12x de R$ 100,10 no cartão (total de R$ 1.201,20), ou R$ 997 à vista. O valor final aparece na página de pagamento, antes da confirmação.': 'A Rebeca te explica as formas de pagamento junto com o seu convite.',
    'Até quando vale esta condição?': 'Como eu consigo essa condição?',
    'A qualquer momento essa oferta pode sair do ar. Quando sair, o preço volta para R$ 1.997.': 'Somente por convite. Toca no botão e fala com a Rebeca, consultora dos Membros VIP, pelo WhatsApp.'
  };
  function trocar(root) {
    // caixa "Oferta encerrada" (no topo e na oferta) vira a caixa do convite, com o botão da Rebeca
    root.querySelectorAll('.summary').forEach(function (box) {
      var s = box.querySelector('strong');
      if (!s || s.textContent.trim() !== 'Oferta encerrada' || box.dataset.convite) return;
      box.dataset.convite = '1';
      box.innerHTML = '<strong></strong><p class="after"></p><a class="btn primary" target="_blank" rel="noopener"></a>';
      box.querySelector('strong').textContent = CONVITE_TITULO;
      box.querySelector('p').textContent = CONVITE_TEXTO;
      var a = box.querySelector('a'); a.href = REBECA; a.textContent = CONVITE_BOTAO;
      a.addEventListener('click', function () { try { window.MF_TRACK && window.MF_TRACK('rebeca_convite_click', {}); } catch (e) {} });
    });
    Array.prototype.slice.call(root.querySelectorAll('h1,h2,h3,p,span,b,strong,em,small,summary,a')).reverse().forEach(function (el) {
      var t = el.textContent.replace(/\u00a0/g, ' ').trim(); // as cartas usam espaço fixo depois de R$
      if (Object.prototype.hasOwnProperty.call(TROCAS, t)) el.textContent = TROCAS[t];
    });
    if (/Black November/.test(document.title)) document.title = 'MeuFluxo Ilimitado';
  }
  function ligar() {
    var app = document.getElementById('app');
    if (!app) return;
    trocar(app);
    new MutationObserver(function () { trocar(app); }).observe(app, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
