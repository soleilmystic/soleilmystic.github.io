# Soleil Mystic

Site estático em Node (sem dependências), publicado no GitHub Pages por GitHub Actions e editado no Pages CMS.

| Pasta ou arquivo | O que é |
|---|---|
| `content/servicos/` | Um arquivo por serviço |
| `content/site.json` | Textos, contatos, InfiniteTag e link do formulário |
| `uploads/` | Imagens enviadas pelo Pages CMS |
| `assets/` | Estilo, scripts e desenhos |
| `src/build.mjs` | Gera o site em `dist/` |
| `.pages.yml` | Telas de edição do Pages CMS |
| `.github/workflows/publicar.yml` | Publicação automática |

## Ver no computador

```
node src/build.mjs
node src/servir.mjs
```

Abra http://localhost:4173.

## Pagamento

Se o serviço tem `link_pagamento`, o botão abre esse link. Senão, com a InfiniteTag preenchida, o navegador de quem compra pede um link novo à InfinitePay (`https://api.checkout.infinitepay.io/links`), sem chave secreta. Sem InfiniteTag, o botão abre o WhatsApp.

**Atenção:** como o valor é enviado pelo navegador, uma pessoa com conhecimento técnico pode gerar um pagamento com valor menor. Confira sempre o valor no app da InfinitePay antes de atender.

## Guias

- [Publicar o site](PUBLICAR.md)
- [Montar o formulário no Tally](FORMULARIO.md)
- [Guia da cliente](GUIA-DA-CLIENTE.md)
