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
  const dados = `data-comprar data-slug="${s.slug}" data-nome="${esc(s.nome)}" data-grupo="${s.categoria}" data-centavos="${s.preco ? Math.round(s.preco * 100) : ''}"`;
  const manual = linkSeguro(s.link_pagamento);
  if (manual) return `<a class="${classe}" href="${esc(manual)}" ${dados}>Comprar</a>`;
  if (infinitetag && s.preco && s.preco >= 1) return `<button class="${classe}" type="button" ${dados}>Comprar</button>`;
  const msg = `Olá, Lore! Quero agendar: ${s.nome}${s.preco ? ` (${moeda(s.preco)})` : ''}.`;
  return zap(msg)
    ? `<a class="${classe}" href="${esc(zap(msg))}" target="_blank" rel="noopener">Agendar pelo WhatsApp</a>`
    : '';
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
<link rel="icon" href="${url('/assets/img/favicon.png')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Playfair+Display:wght@500;700&display=swap">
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
  </div>
</footer>
<script id="config" type="application/json">${json({ base, infinitetag })}</script>
<script src="${url('/assets/loja.js')}" defer></script>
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
    ${texto(site.banner) ? `<img class="banner" src="${esc(midia(site.banner))}" alt="${esc(site.nome)}" width="1600" height="400">` : ''}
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
      ${paragrafos(sobre.texto)}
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
    ${paragrafos(pr.texto)}
    <ol class="passos coluna">
      <li><h2>Seus dados</h2><p>${esc(pr.passo_formulario)}</p>
        ${formulario ? `<a id="formulario" class="botao" href="${esc(formulario)}" target="_blank" rel="noopener">Preencher formulário</a>` : '<p class="nota">Envie suas respostas junto com a mensagem do botão abaixo.</p>'}
      </li>
      <li><h2>WhatsApp</h2><p>${esc(pr.passo_whatsapp)}</p>
        ${digitos ? `<a id="whatsapp" class="botao" href="${esc(zap('Olá, Lore! Fiz um pagamento pelo site.'))}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}
      </li>
    </ol>
  </div>
</section>`,
  script: `<script id="retorno" type="application/json">${json({ whatsapp: digitos, perguntas: formulario ? [] : perguntas })}</script>
<script src="${url('/assets/retorno.js')}" defer></script>`,
}));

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
