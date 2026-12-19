// Gerador do site Soleil Mystic. Sem dependências: node src/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
// Vazio no domínio próprio; "/nome-do-repositorio" no endereço github.io.
const base = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const DOMINIO = 'soleilmystic.com.br';

// A ordem desta lista é a ordem das abas. Mantenha igual à do .pages.yml.
const CATEGORIAS = [
  { id: 'fimdeano', nome: 'Edições de Final de Ano' },
  { id: 'promocoes', nome: 'Promoções' },
  { id: 'amor', nome: 'Amor e autoestima' },
  { id: 'canalizados', nome: 'Canalizados' },
  { id: 'financeiro', nome: 'Financeiro' },
  { id: 'atracao', nome: 'Lei de Atração' },
  { id: 'metodos', nome: 'Outros métodos' },
  { id: 'perguntas', nome: 'Perguntas avulsas' },
  { id: 'video', nome: 'Consultas por vídeo chamada' },
  { id: 'rituais', nome: 'Rituais' },
];

const lerJson = arquivo => {
  try {
    return JSON.parse(readFileSync(arquivo, 'utf8').replace(/^﻿/, ''));
  } catch (erro) {
    throw new Error(`Erro ao ler ${path.relative(root, arquivo)}: ${erro.message}`);
  }
};

const texto = v => (typeof v === 'string' ? v.trim() : '');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paragrafos = v => texto(v).split(/\r?\n\s*\r?\n/).filter(Boolean)
  .map(p => `<p>${esc(p.trim()).replace(/\r?\n/g, '<br>')}</p>`).join('\n');
const slugify = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const url = p => `${base}${p}`;
const midia = p => {
  const v = texto(p);
  if (!v) return '';
  if (/^https:\/\//i.test(v)) return v;
  return url(encodeURI(decodeURI('/' + v.replace(/^\/+/, ''))));
};
const linkSeguro = v => (/^https:\/\//i.test(texto(v)) ? texto(v) : '');
const moeda = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const json = obj => JSON.stringify(obj).replace(/</g, '\\u003c');

// ---------- conteúdo ----------
const site = lerJson(path.join(root, 'content', 'site.json'));
const contato = site.contato || {};

let digitos = String(contato.whatsapp || '').replace(/\D/g, '');
if (digitos.length === 10 || digitos.length === 11) digitos = '55' + digitos;
const zap = msg => (digitos ? `https://wa.me/${digitos}?text=${encodeURIComponent(msg || '')}` : '');
const zapGeral = zap(contato.mensagem);

const infinitetag = texto(site.pagamento?.infinitetag).replace(/^\$/, '');

// Endereço do aplicativo da planilha. AGENDA_URL serve só para testar no computador.
const agendaBruta = texto(process.env.AGENDA_URL || site.agenda?.link);
const agenda = /^(https:\/\/|http:\/\/localhost[:/])/.test(agendaBruta) ? agendaBruta : '';

// Só para testar no computador: botões de compra que não cobram nada.
const simular = process.env.SIMULAR_COMPRA === '1';

const pastaServicos = path.join(root, 'content', 'servicos');
const usados = new Set();
const servicos = readdirSync(pastaServicos)
  .filter(f => f.endsWith('.json'))
  .map(f => {
    const s = lerJson(path.join(pastaServicos, f));
    let slug = slugify(f.replace(/\.json$/, '')) || 'servico';
    while (usados.has(slug)) slug += '-2';
    usados.add(slug);
    const preco = Number(s.preco);
    return {
      ...s,
      slug,
      nome: texto(s.nome) || slug,
      preco: Number.isFinite(preco) && preco > 0 ? preco : null,
      categoria: CATEGORIAS.some(c => c.id === s.categoria) ? s.categoria : 'metodos',
      tambem_em: Array.isArray(s.tambem_em) ? s.tambem_em : [],
      precoAntigo: Number(s.preco_antigo) > preco ? Number(s.preco_antigo) : null,
      ordem: Number.isFinite(Number(s.ordem)) && s.ordem !== '' && s.ordem != null ? Number(s.ordem) : 9999,
    };
  })
  .filter(s => s.ativo !== false)
  .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'));

const categorias = CATEGORIAS
  .map(c => ({ ...c, itens: servicos.filter(s => s.categoria === c.id || s.tambem_em.includes(c.id)) }))
  .filter(c => c.itens.length);

// Com a agenda ligada, alguns textos mudam (a pessoa entra na fila pelo próprio site).
if (agenda) {
  const passos = site.como_funciona || [];
  const { passo_titulo: titulo, passo_texto: textoPasso, resposta_quando: quando, privacidade: extra } = site.agenda || {};
  if (passos.length && texto(titulo)) passos[passos.length - 1] = { titulo, texto: textoPasso };
  if (texto(quando)) (site.duvidas || []).filter(d => /quando/i.test(d.pergunta)).forEach(d => { d.resposta = quando; });
  if (texto(extra)) site.privacidade = `${texto(site.privacidade)}\n\n${texto(extra)}`;
}

// "{idade}" no texto do Sobre vira a idade, calculada pela data de nascimento.
const idadeEm = (nascimento, hoje) => Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4)) - (hoje.slice(5) < nascimento.slice(5) ? 1 : 0);
const comIdade = html => {
  const nascimento = texto(site.sobre?.nascimento);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return html.replaceAll('{idade}', esc(site.sobre?.idade || ''));
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  return html.replaceAll('{idade}', `<span data-nascimento="${nascimento}">${idadeEm(nascimento, hoje)}</span>`);
};

// ---------- componentes ----------
const redes = () => {
  const lista = [
    ['WhatsApp', zapGeral],
    ['Instagram', linkSeguro(contato.instagram)],
    ['TikTok', linkSeguro(contato.tiktok)],
    ['E-mail', texto(contato.email) ? `mailto:${texto(contato.email)}` : ''],
    ...(contato.outras_redes || []).map(r => [texto(r.nome), linkSeguro(r.link)]),
  ].filter(([n, l]) => n && l);
  return lista.map(([n, l]) => `<a href="${esc(l)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
};

const arte = (s, classe) => {
  const foto = midia(s.foto);
  if (foto) return `<div class="${classe}"><img src="${esc(foto)}" alt="${esc(s.nome)}" loading="lazy"></div>`;
  // Sem foto: capa de coração com o nome do serviço.
  return `<div class="${classe} capa-coracao" aria-hidden="true"><div><img src="${url('/assets/img/coracao.jpg')}" alt="" loading="lazy"><span>${esc(s.nome)}</span></div></div>`;
};

const preco = (s, classe = '') => `<p class="preco ${classe}">${s.preco
  ? `${s.precoAntigo ? `<s><span class="leitor">de </span>${moeda(s.precoAntigo)}</s> <span class="leitor">por </span>` : ''}${moeda(s.preco)}`
  : 'Sob consulta'}</p>`;

const botaoComprar = (s, classe = 'botao') => {
  const dados = `data-comprar data-slug="${s.slug}" data-nome="${esc(s.nome)}" data-grupo="${s.categoria}" data-centavos="${s.preco ? Math.round(s.preco * 100) : ''}"${s.vagas_limitadas ? ' data-limitado="1"' : ''}`;
  if (simular) return `<button class="${classe}" type="button" ${dados}>Comprar (teste)</button>`;
  const manual = linkSeguro(s.link_pagamento);
  if (manual) return `<a class="${classe}" href="${esc(manual)}" ${dados}>Comprar</a>`;
  if (infinitetag && s.preco && s.preco >= 1) return `<button class="${classe}" type="button" ${dados}>Comprar</button>`;
  // Botão já visível, com o pagamento ainda desligado: avisa e oferece o WhatsApp.
  if (site.pagamento?.em_breve && s.preco) {
    const quero = zap(`Olá, Lore! Quero comprar: ${s.nome} (${moeda(s.preco)}).`);
    return `<button class="${classe}" type="button" data-em-breve="${esc(quero)}">Comprar</button>`;
  }
  const msg = `Olá, Lore! Quero agendar: ${s.nome}${s.preco ? ` (${moeda(s.preco)})` : ''}.`;
  return zap(msg)
    ? `<a class="${classe}" href="${esc(zap(msg))}" target="_blank" rel="noopener">Agendar pelo WhatsApp</a>`
    : '';
};

// Dados do negócio para o Google (só na página inicial). Só entra o que já é público no site.
const dadosEstruturados = () => {
  const dados = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: site.nome,
    description: texto(site.subtitulo),
    url: `https://${DOMINIO}/`,
    areaServed: 'BR',
    ...(texto(site.banner) ? { image: `https://${DOMINIO}${midia(site.banner).slice(base.length)}` } : {}),
    ...(zapGeral ? { telephone: '+55' + texto(contato.whatsapp).replace(/[^0-9]/g, '') } : {}),
    sameAs: [linkSeguro(contato.instagram), linkSeguro(contato.tiktok), ...(contato.outras_redes || []).map(r => linkSeguro(r.link))].filter(Boolean),
  };
  if (!dados.sameAs.length) delete dados.sameAs;
  return `<script type="application/ld+json">${json(dados)}</script>`;
};

const pagina = ({ caminho, titulo, descricao, corpo, script = '', indexar = true }) => {
  const tituloCompleto = titulo ? `${titulo} | ${site.nome}` : `${site.nome} | ${site.subtitulo}`;
  const desc = esc(descricao || site.boas_vindas);
  const canonica = `https://${DOMINIO}${caminho}`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tituloCompleto)}</title>
<meta name="description" content="${desc}">
${indexar ? `<link rel="canonical" href="${canonica}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(tituloCompleto)}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonica}">
${texto(site.banner) ? `<meta property="og:image" content="https://${DOMINIO}${esc(midia(site.banner).slice(base.length))}">` : ''}
<meta name="theme-color" content="#fcf7ee">
${caminho === '/' ? dadosEstruturados() : ''}
<link rel="icon" href="${url('/assets/img/favicon.png')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,600;1,400&family=Playfair+Display:wght@500;700&display=swap">
<link rel="stylesheet" href="${url('/assets/style.css')}">
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
<header class="topo">
  <div class="miolo">
    <a class="marca" href="${url('/')}"><img src="${url('/assets/img/sol.png')}" alt="" width="44" height="44"><span>${esc(site.nome)}</span></a>
    <nav aria-label="Principal">
      <a href="${url('/#servicos')}">Serviços</a>
      <a href="${url('/#sobre')}">Sobre</a>
      <a href="${url('/#duvidas')}">Dúvidas</a>
      ${agenda ? `<a id="link-carrinho" href="${url('/carrinho/')}" hidden>Carrinho</a>` : ''}
    </nav>
    ${zapGeral ? `<a class="botao contorno" href="${esc(zapGeral)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
  </div>
</header>
<main id="conteudo">
${corpo}
</main>
<footer class="rodape">
  <div class="miolo">
    <p class="rodape-marca">${esc(site.nome)}</p>
    <p>${esc(site.subtitulo)}${texto(site.horario) ? ` · ${esc(site.horario)}` : ''}</p>
    <p class="redes">${redes()}</p>
    <p><a href="${url('/privacidade/')}">Privacidade</a></p>
    <p class="creditos">© <span data-ano>${new Date().getFullYear()}</span> ${esc(site.nome)} · Site por <a href="https://solarecriacoes.com.br/" target="_blank" rel="noopener"><img src="${url('/assets/img/solare-isotipo.png')}" alt="" width="16" height="16"> Solare Criações Digitais</a></p>
  </div>
</footer>
<script id="config" type="application/json">${json({ base, infinitetag, agenda, simular })}</script>
<script src="${url('/assets/loja.js')}" defer></script>
${agenda ? `<script src="${url('/assets/carrinho.js')}" defer></script>
<script src="${url('/assets/agenda.js')}" defer></script>` : ''}
${script}
</body>
</html>
`;
};

const grava = (destino, html) => {
  const arquivo = path.join(dist, destino);
  mkdirSync(path.dirname(arquivo), { recursive: true });
  writeFileSync(arquivo, html);
};

// ---------- páginas ----------
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
if (existsSync(path.join(root, 'uploads'))) cpSync(path.join(root, 'uploads'), path.join(dist, 'uploads'), { recursive: true });

const cartao = s => `<article class="cartao">
  <a class="cartao-link" href="${url(`/servico/${s.slug}/`)}">
    ${arte(s, 'cartao-arte')}
    <h3>${esc(s.nome)}</h3>
    ${texto(s.resumo) ? `<p class="resumo">${esc(s.resumo)}</p>` : ''}
  </a>
  ${preco(s)}
  ${texto(s.aviso) ? `<a class="botao" href="${url(`/servico/${s.slug}/`)}">Ver detalhes</a>` : botaoComprar(s)}
</article>`;

const sobre = site.sobre || {};
grava('index.html', pagina({
  caminho: '/',
  corpo: `<section class="abertura">
  <div class="miolo">
    <h1 class="${texto(site.banner) ? 'so-celular' : ''}"><img src="${url('/assets/img/sol.png')}" alt="" width="150" height="150">${esc(site.nome)}</h1>
  </div>
    ${texto(site.banner) ? `<img class="banner" src="${esc(midia(site.banner))}" alt="${esc(site.nome)}" width="1600" height="400">` : ''}
  <div class="miolo">
    <p class="subtitulo">${esc(site.subtitulo)}</p>
    <p class="boas-vindas">${esc(site.boas_vindas)}</p>
    <a class="botao" href="#servicos">Ver serviços</a>
  </div>
</section>
<section id="servicos" class="secao">
  <div class="miolo">
    <h2>Escolha sua leitura</h2>
    <div class="abas" role="group" aria-label="Categorias" hidden>
      ${categorias.map(c => `<button type="button" data-aba="${c.id}" aria-pressed="false">${esc(c.nome)} <small>${c.itens.length}</small></button>`).join('\n      ')}
    </div>
    ${categorias.map(c => `<div class="grupo" data-grupo-lista="${c.id}">
      <h3 class="grupo-titulo">${esc(c.nome)}</h3>
      <div class="grade">
      ${c.itens.map(cartao).join('\n')}
      </div>
    </div>`).join('\n    ')}
    ${categorias.length ? '' : '<p class="centro">Novos atendimentos em breve.</p>'}
  </div>
</section>
${(site.como_funciona || []).length ? `<section class="secao destaque">
  <div class="miolo">
    <h2>Como funciona</h2>
    <ol class="passos">
      ${site.como_funciona.map(p => `<li><h3>${esc(p.titulo)}</h3><p>${esc(p.texto)}</p></li>`).join('\n      ')}
    </ol>
  </div>
</section>` : ''}
<section id="sobre" class="secao">
  <div class="miolo sobre">
    <div class="sobre-arte${midia(sobre.foto) ? '' : ' sem-foto'}"><img src="${esc(midia(sobre.foto) || url('/assets/img/cupido.png'))}" alt="" loading="lazy"></div>
    <div>
      <h2>${esc(sobre.titulo)}</h2>
      ${comIdade(paragrafos(sobre.texto))}
      ${zapGeral ? `<a class="botao contorno" href="${esc(zapGeral)}" target="_blank" rel="noopener">Fale comigo</a>` : ''}
    </div>
  </div>
</section>
${(site.duvidas || []).length ? `<section id="duvidas" class="secao">
  <div class="miolo estreito">
    <h2>Dúvidas</h2>
    ${site.duvidas.map(d => `<details><summary>${esc(d.pergunta)}</summary>${paragrafos(d.resposta)}</details>`).join('\n    ')}
  </div>
</section>` : ''}`,
}));

for (const s of servicos) {
  const cat = CATEGORIAS.find(c => c.id === s.categoria);
  const duvida = zap(`Olá, Lore! Tenho uma dúvida sobre: ${s.nome}.`);
  grava(`servico/${s.slug}/index.html`, pagina({
    caminho: `/servico/${s.slug}/`,
    titulo: s.nome,
    descricao: texto(s.resumo) || `${s.nome} no ${site.nome}`,
    corpo: `<article class="secao">
  <div class="miolo produto">
    ${arte(s, 'produto-arte')}
    <div>
      <p class="trilha"><a href="${url(`/#${cat.id}`)}">‹ ${esc(cat.nome)}</a></p>
      <h1>${esc(s.nome)}</h1>
      ${preco(s, 'grande')}
      ${texto(s.prazo) ? `<p class="prazo">${esc(s.prazo)}</p>` : ''}
      ${paragrafos(s.descricao) || paragrafos(s.resumo) || '<p>Quer saber mais sobre esta leitura? Me chame no WhatsApp.</p>'}
      ${texto(s.aviso) ? `<p class="aviso">${esc(s.aviso)}</p>` : ''}
      ${agenda ? `<p class="prazo" data-proximo-dia="${s.slug}" hidden></p>` : ''}
      <div class="acoes">
        ${botaoComprar(s)}
        ${duvida ? `<a class="botao contorno" href="${esc(duvida)}" target="_blank" rel="noopener">Tirar dúvida</a>` : ''}
      </div>
      <p class="nota">Ao comprar, você concorda com o uso dos seus dados conforme a <a href="${url('/privacidade/')}">política de privacidade</a>.</p>
    </div>
  </div>
</article>`,
  }));
}

// ---------- agenda ----------
const formularioAgenda = () => `<form id="agendar" class="agenda">
  <p id="agenda-teste" class="aviso" hidden>Agenda em modo de teste. Não preencha com dados reais.</p>
  <label>Serviço
    <select name="servico" required>
      <option value="">Escolha…</option>
      ${servicos.map(s => `<option value="${s.slug}" data-grupo="${s.categoria}" data-prazo="${esc(texto(s.prazo))}">${esc(s.nome)}</option>`).join('')}
    </select></label>
  <fieldset><legend>Dias disponíveis (escolha um)</legend><div id="dias" class="dias"></div></fieldset>
  <h2>Seus dados</h2>
  <label>Nome completo (ou nome social)<input name="nome" autocomplete="name" maxlength="200" required></label>
  <label>Data de nascimento<input name="nascimento" type="date" min="1900-01-01" required></label>
  <label>Telefone com DDD<input name="telefone" type="tel" autocomplete="tel" minlength="10" maxlength="30" required></label>
  <label>Como prefere receber?
    <select name="formato"><option>Foto das cartas + áudio</option><option>Foto das cartas + texto digitado</option></select></label>
  <label>Envolvidos: nomes e datas de nascimento (se houver)<textarea name="envolvidos" rows="2" maxlength="2000"></textarea></label>
  <label>Suas perguntas<textarea name="perguntas" rows="4" maxlength="3000"></textarea></label>
  <label>Contexto (se quiser)<textarea name="contexto" rows="3" maxlength="3000"></textarea></label>
  <label>Sua sexualidade e se já teve relacionamentos<textarea name="sexualidade" rows="3" maxlength="1000"></textarea></label>
  <label class="marcar"><input name="consentimento" type="checkbox" required><span>Autorizo o uso destes dados para realizar meu atendimento, conforme a <a href="${url('/privacidade/')}" target="_blank">política de privacidade</a>.</span></label>
  <p id="agenda-aviso" role="status" hidden></p>
  <button class="botao" type="submit" disabled>Reservar meu dia</button>
</form>
<div id="agenda-confirmada" class="situacao" role="status" hidden><strong></strong><p></p></div>`;

const pr = site.pagamento_recebido || {};
const formulario = linkSeguro(site.formulario?.link);
const perguntas = (site.formulario?.perguntas_whatsapp || []).map(texto).filter(Boolean);
grava('pagamento-recebido/index.html', pagina({
  caminho: '/pagamento-recebido/',
  titulo: pr.titulo,
  indexar: false,
  corpo: `<section class="secao">
  <div class="miolo estreito recebido">
    <img src="${url('/assets/img/sol.png')}" alt="" width="130" height="130">
    <h1>${esc(pr.titulo)}</h1>
    <p id="situacao" class="situacao" role="status" hidden></p>
    <p id="pedido" class="nota" hidden></p>
    ${agenda ? `<p id="agenda-intro">Agora escolha o dia do seu atendimento e preencha seus dados. A vaga é reservada quando você enviar.</p>
    ${formularioAgenda()}
    <div class="ajuda">
      <p>Precisa de ajuda?</p>
      ${digitos ? `<a id="whatsapp" class="botao contorno" href="${esc(zap('Olá, Lore! Fiz um pagamento pelo site.'))}" target="_blank" rel="noopener">Falar no WhatsApp</a>` : ''}
    </div>` : `${paragrafos(pr.texto)}
    <ol class="passos coluna">
      <li><h2>Seus dados</h2><p>${esc(pr.passo_formulario)}</p>
        ${formulario ? `<a id="formulario" class="botao" href="${esc(formulario)}" target="_blank" rel="noopener">Preencher formulário</a>` : '<p class="nota">Envie suas respostas junto com a mensagem do botão abaixo.</p>'}
      </li>
      <li><h2>WhatsApp</h2><p>${esc(pr.passo_whatsapp)}</p>
        ${digitos ? `<a id="whatsapp" class="botao" href="${esc(zap('Olá, Lore! Fiz um pagamento pelo site.'))}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}
      </li>
    </ol>`}
  </div>
</section>`,
  script: `<script id="retorno" type="application/json">${json({ whatsapp: digitos, perguntas: formulario || agenda ? [] : perguntas })}</script>
<script src="${url('/assets/retorno.js')}" defer></script>`,
}));

if (agenda) grava('carrinho/index.html', pagina({
  caminho: '/carrinho/',
  titulo: 'Carrinho',
  indexar: false,
  corpo: `<section class="secao">
  <div class="miolo estreito agenda">
    <h1>Seu carrinho</h1>
    <p id="carrinho-vazio">Seu carrinho está vazio. <a href="${url('/#servicos')}">Ver serviços</a></p>
    <div id="carrinho" hidden>
      <ul id="carrinho-itens" class="carrinho-itens"></ul>
      <p id="carrinho-total" class="preco"></p>
      <details>
        <summary>Tem cupom?</summary>
        <form id="carrinho-cupom">
          <label>Cupom<input name="cupom" maxlength="40" autocapitalize="characters" autocomplete="off"></label>
          <label>Seu telefone com DDD (o mesmo do formulário)<input name="telefone" type="tel" maxlength="30" autocomplete="tel"></label>
          <button class="botao contorno" type="submit">Aplicar cupom</button>
        </form>
      </details>
      <p id="carrinho-aviso" role="status" hidden></p>
      <button id="carrinho-pagar" class="botao" type="button">Pagar</button>
      <p class="nota">Depois de pagar, você preenche seus dados uma vez e escolhe o dia de cada serviço. <a href="${url('/#servicos')}">Adicionar mais</a></p>
    </div>
  </div>
</section>`,
}));

// Lido pela planilha para conferir se o valor pago bate com o preço.
grava('precos.json', JSON.stringify(servicos.map(s => ({
  slug: s.slug, nome: s.nome, grupo: s.categoria,
  centavos: s.preco ? Math.round(s.preco * 100) : null, prazo: texto(s.prazo),
}))));

grava('privacidade/index.html', pagina({
  caminho: '/privacidade/',
  titulo: 'Privacidade',
  corpo: `<section class="secao"><div class="miolo estreito"><h1>Privacidade</h1>${paragrafos(site.privacidade)}</div></section>`,
}));

grava('404.html', pagina({
  caminho: '/404.html',
  titulo: 'Página não encontrada',
  indexar: false,
  corpo: `<section class="secao"><div class="miolo estreito centro"><h1>Página não encontrada</h1><p>Esta leitura pode ter saído do catálogo.</p><a class="botao" href="${url('/#servicos')}">Ver serviços</a></div></section>`,
}));

const caminhos = ['/', '/privacidade/', ...servicos.map(s => `/servico/${s.slug}/`)];
grava('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${caminhos.map(c => `<url><loc>https://${DOMINIO}${c}</loc></url>`).join('\n')}
</urlset>
`);
grava('robots.txt', `User-agent: *\nAllow: /\nSitemap: https://${DOMINIO}/sitemap.xml\n`);
grava('CNAME', `${DOMINIO}\n`);
grava('.nojekyll', '');

console.log(`Site gerado em dist/ com ${servicos.length} serviços ativos.`);
if (!infinitetag) console.log('Aviso: sem InfiniteTag. Os botões abrem o WhatsApp em vez do pagamento.');
if (!formulario) console.log('Aviso: sem link de formulário. A página de retorno usa o WhatsApp.');
