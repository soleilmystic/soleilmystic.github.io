# Publicar o site

## 1. Conta no GitHub

```powershell
winget install --id GitHub.cli
```

Feche e abra o terminal.

```powershell
gh auth login --hostname github.com --git-protocol https --web
```

Digite o código mostrado em `github.com/login/device`, no navegador onde a conta está conectada.

## 2. Repositório

O repositório precisa ser público para usar o Pages no plano gratuito.

Na pasta `site`:

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "Primeira versão do site"
```

```powershell
gh repo create soleilmystic --public --source . --push
```

## 3. GitHub Pages

No repositório: **Settings → Pages**.

1. Em *Source*, escolha **GitHub Actions**.
2. Em *Custom domain*, digite `soleilmystic.com.br` e salve.
3. Na aba **Actions**, abra *Publicar site* e clique em **Run workflow**. Repita sempre que trocar o domínio.

## 4. DNS no registro.br

No painel do domínio, abra a edição da zona DNS (modo avançado) e crie:

| Tipo | Nome | Valor |
|---|---|---|
| A | (vazio) | 185.199.108.153 |
| A | (vazio) | 185.199.109.153 |
| A | (vazio) | 185.199.110.153 |
| A | (vazio) | 185.199.111.153 |
| CNAME | www | `SEU-USUARIO.github.io` |

Troque `SEU-USUARIO` pelo usuário do GitHub. A propagação pode levar algumas horas. Depois, em **Settings → Pages**, marque **Enforce HTTPS**.

## 5. InfinitePay (conta da cliente)

1. No app: **Vendas → Checkout → Configurações → Habilitar Checkout Integrado**. Não é preciso criar API Key.
2. Escolha ali quem paga a taxa do parcelamento.
3. No Pages CMS, em **Textos e contatos → Pagamento**, preencha a InfiniteTag sem o `$`.

### Teste obrigatório antes de divulgar

Não existe ambiente de testes. Crie um serviço "Teste" de R$ 1,00 e confira:

- [ ] O botão **Comprar** abre a página de pagamento com nome e valor certos.
- [ ] Depois de pagar por Pix, o botão **Continuar** volta para "Pagamento recebido".
- [ ] A página mostra "Pagamento confirmado".
- [ ] O formulário recebe o nome do serviço.
- [ ] A mensagem do WhatsApp chega completa.
- [ ] A venda aparece na conta certa.

Depois, estorne a venda no app e desative o serviço de teste.

## 6. Pages CMS

1. Entre em https://app.pagescms.org com o GitHub e autorize o acesso ao repositório.
2. Abra o projeto e convide a cliente por e-mail em **Collaborators**.

A versão gratuita inclui edição, imagens e colaboradores.
