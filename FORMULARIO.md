# Formulário no Tally

Crie o formulário em https://tally.so, de preferência na conta da cliente.

## 1. Campos ocultos

Digite `/hidden` e crie, com estes nomes exatos (minúsculos, sem acento):

`servico`, `grupo`, `valor`, `pedido`, `comprovante`

O site preenche esses campos sozinho. Valores de `grupo`: `fimdeano`, `promocoes`, `amor`, `canalizados`, `financeiro`, `atracao`, `metodos`, `perguntas`, `video`, `rituais`.

Os campos ocultos vêm do endereço e podem ser alterados por quem preenche. Confirme o pagamento no app da InfinitePay.

## 2. Perguntas

Texto de abertura: "Seja muito bem-vinda(o) ao Soleil Mystic! Eu sou a Lore e será um prazer te atender."

| Pergunta | Tipo | Obrigatória | Quando aparece |
|---|---|---|---|
| Qual serviço você escolheu? | Texto curto | Sim | `servico` vazio |
| Nome completo (caso tenha nome social, coloque seu nome social) | Texto curto | Sim | Sempre |
| Data de nascimento | Data | Sim | Sempre |
| Seu número de telefone (com DDD) | Telefone | Sim | Sempre |
| Você prefere que seu atendimento seja enviado de qual forma? Opções: "Foto das cartas + áudio" e "Foto das cartas + texto digitado" | Múltipla escolha | Não | Sempre |
| Se houver envolvidos (namorado/a, parentes etc.), nomes e datas de nascimento | Texto longo | Não | Sempre |
| Insira suas perguntas (diga se quer resposta detalhada ou objetiva) | Texto longo | Sim | `grupo` é `perguntas` |
| Contexto (caso queira) | Texto longo | Não | Sempre |
| Sua sexualidade e se já teve relacionamentos anteriores | Texto longo | Sim | `servico` contém "Almas Gêmeas" |
| Autorizo o uso destes dados somente para realizar meu atendimento. Link: https://soleilmystic.com.br/privacidade/ | Caixa de seleção | Sim | Sempre |
| Comprovante de pagamento (opcional) | Envio de arquivo | Não | `comprovante` vazio |

Para mostrar uma pergunta só em um caso, use a **lógica condicional** do Tally (`/logic`).

Se renomear o serviço "Canalização de Almas Gêmeas" no site, ajuste a condição aqui.

## 3. Finalização

Texto da página de agradecimento: "Recebi seus dados! Agora me avise no WhatsApp para entrar na fila. Obrigada por confiar em mim!", com o link https://wa.me/5511920076582.

Ative o aviso de resposta por e-mail nas configurações.

## 4. Ligar ao site

Publique o formulário, copie o link e cole no Pages CMS em **Textos e contatos → Formulário da consulta**.

Enquanto o campo estiver vazio, o site envia as perguntas pela mensagem do WhatsApp.
