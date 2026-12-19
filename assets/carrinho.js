// Carrinho: junta vários serviços, faz um pagamento só e depois agenda o dia de cada um.
(() => {
  const config = JSON.parse(document.getElementById('config').textContent);
  const { base, agenda, infinitetag } = config;
  if (!agenda) return;
  const simular = config.simular && ['localhost', '127.0.0.1'].includes(location.hostname);
  const CHAVE = 'soleil-carrinho';
  const MAXIMO = 10;
  const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const criar = (marca, atributos = {}, ...filhos) => {
    const el = Object.assign(document.createElement(marca), atributos);
    el.append(...filhos);
    return el;
  };
  const ler = () => {
    try {
      const itens = JSON.parse(localStorage.getItem(CHAVE));
      return Array.isArray(itens) ? itens : [];
    } catch { return []; }
  };
  const salvar = itens => {
    try { localStorage.setItem(CHAVE, JSON.stringify(itens)); } catch { /* sem armazenamento */ }
    contar();
  };
  const contar = () => {
    const link = document.getElementById('link-carrinho');
    if (!link) return;
    const total = ler().length;
    link.hidden = !total;
    link.textContent = `Carrinho (${total})`;
  };
  const enviarParaPlanilha = async corpo => {
    const resposta = await fetch(agenda, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo), signal: AbortSignal.timeout(45000),
    });
    return resposta.json();
  };

  // ----- página do serviço: botão "Adicionar ao carrinho" (só quando a planilha aceita carrinho) -----
  const oferecer = () => {
    const comprar = document.querySelector('button[data-comprar]');
    if (!comprar) return;
    const { slug, nome, centavos } = comprar.dataset;
    const botao = criar('button', { type: 'button', className: 'botao contorno', textContent: 'Adicionar ao carrinho' });
    const aviso = criar('p', { className: 'nota', hidden: true });
    aviso.setAttribute('role', 'status');
    comprar.after(botao);
    botao.closest('.acoes').after(aviso);
    botao.addEventListener('click', () => {
      const itens = ler();
      if (itens.length >= MAXIMO) aviso.textContent = `O carrinho aceita até ${MAXIMO} itens.`;
      else {
        salvar(itens.concat({ slug, nome, centavos: Number(centavos) }));
        aviso.replaceChildren('Adicionado. ', criar('a', { href: `${base}/carrinho/`, textContent: 'Ver carrinho' }));
      }
      aviso.hidden = false;
    });
  };

  // Voltou de um pagamento: o cupom não fica guardado para a próxima compra.
  if (new URLSearchParams(location.search).get('transaction_nsu')) {
    try { localStorage.removeItem('soleil-cupom'); } catch { /* sem armazenamento */ }
  }

  // ----- página do carrinho -----
  const pagina = () => {
    const caixa = document.getElementById('carrinho');
    if (!caixa) return;
    const lista = document.getElementById('carrinho-itens');
    const total = document.getElementById('carrinho-total');
    const form = document.getElementById('carrinho-cupom');
    const pagar = document.getElementById('carrinho-pagar');
    const aviso = document.getElementById('carrinho-aviso');
    let pedido = null; // pedido já criado na planilha (com os preços conferidos)

    // O código aplicado fica guardado no aparelho, para sobreviver a um F5.
    const guardarCupom = codigo => {
      try { codigo ? localStorage.setItem('soleil-cupom', codigo) : localStorage.removeItem('soleil-cupom'); } catch { /* sem armazenamento */ }
    };


    const avisar = (mensagem, erro = true) => {
      aviso.textContent = mensagem;
      aviso.className = erro ? 'erro' : 'nota';
      aviso.hidden = !mensagem;
    };
    const desenhar = () => {
      const itens = ler();
      document.getElementById('carrinho-vazio').hidden = Boolean(itens.length);
      caixa.hidden = !itens.length;
      lista.replaceChildren(...itens.map((item, i) => {
        const remover = criar('button', { type: 'button', className: 'remover', textContent: 'Remover' });
        remover.addEventListener('click', () => { const atual = ler(); atual.splice(i, 1); pedido = null; salvar(atual); avisar(''); desenhar(); });
        const valor = pedido ? pedido.itens[i].centavos : item.centavos;
        const preco = criar('strong', { textContent: reais(valor) });
        // Com cupom: o preço de antes aparece riscado ao lado do novo.
        if (valor < item.centavos) preco.prepend(criar('s', { textContent: reais(item.centavos) }), ' ');
        return criar('li', {}, criar('span', { textContent: item.nome }), remover, preco);
      }));
      const cheio = itens.reduce((soma, item) => soma + item.centavos, 0);
      const final = itens.reduce((soma, item, i) => soma + (pedido ? pedido.itens[i].centavos : item.centavos), 0);
      total.replaceChildren(`Total: ${reais(final)}`);
      if (final < cheio) {
        total.prepend(
          criar('span', { className: 'resumo-cupom', textContent: `Sem cupom: ${reais(cheio)}` }),
          criar('span', { className: 'resumo-cupom', textContent: `Desconto do cupom: − ${reais(cheio - final)}` }));
      }
    };
    const criarPedido = async () => {
      const campos = Object.fromEntries(new FormData(form));
      const r = await enviarParaPlanilha({ acao: 'carrinho', itens: ler().map(i => i.slug), ...campos });
      if (!r.ok) throw Object.assign(new Error(r.erro), { paraPessoa: true });
      pedido = r;
      desenhar();
      return r;
    };
    const falha = erro => {
      console.error('Carrinho:', erro);
      avisar(erro.paraPessoa ? erro.message : 'Não consegui falar com a agenda agora. Tente de novo ou chame no WhatsApp.');
    };

    form.addEventListener('input', () => { pedido = null; guardarCupom(''); desenhar(); });
    form.addEventListener('submit', async evento => {
      evento.preventDefault();
      if (!form.elements.cupom.value.trim()) { avisar('Digite o cupom.'); return; }
      avisar('Conferindo o cupom…', false);
      try {
        const r = await criarPedido();
        // A porcentagem sai dos itens que de fato tiveram desconto.
        const com = ler().map((item, i) => [item.centavos, r.itens[i].centavos]).filter(([antes, depois]) => depois < antes);
        const soma = i => com.reduce((total, par) => total + par[i], 0);
        const pct = Math.round((1 - soma(1) / soma(0)) * 100);
        const brinde = r.brinde ? ` + ${r.brinde === 2 ? 'duas' : r.brinde} perguntas detalhadas de brinde sobre qualquer tema` : '';
        guardarCupom(form.elements.cupom.value.trim());
        avisar(`Cupom aplicado: você ganhou ${pct}% de desconto${brinde}!`, false);
      } catch (erro) {
        if (erro.paraPessoa) guardarCupom(''); // cupom recusado: não insiste na próxima vez
        falha(erro);
      }
    });

    pagar.addEventListener('click', async () => {
      if (!simular && !infinitetag) { avisar('O pagamento pelo site estará disponível em breve.'); return; }
      pagar.disabled = true;
      pagar.textContent = 'Abrindo pagamento…';
      try {
        const atual = pedido || await criarPedido();
        const centavos = atual.itens.reduce((soma, i) => soma + i.centavos, 0);
        try {
          localStorage.setItem('soleil-pedido', JSON.stringify({
            nsu: atual.pedido, nome: atual.itens.map(i => i.nome).join(', '), centavos, quando: Date.now(),
          }));
        } catch { /* sem armazenamento */ }
        if (simular) {
          await enviarParaPlanilha({ order_nsu: atual.pedido, transaction_nsu: `sim-${atual.pedido}`, invoice_slug: 'simulado', amount: centavos });
          location.href = `${base}/pagamento-recebido/?${new URLSearchParams({ order_nsu: atual.pedido, transaction_nsu: `sim-${atual.pedido}`, slug: 'simulado', simulado: '1' })}`;
          return;
        }
        const resposta = await fetch('https://api.checkout.infinitepay.io/links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            handle: infinitetag,
            order_nsu: atual.pedido,
            redirect_url: new URL(`${base}/pagamento-recebido/`, location.origin).href,
            items: atual.itens.map(i => ({ quantity: 1, price: i.centavos, description: i.nome })),
            webhook_url: agenda,
          }),
          signal: AbortSignal.timeout(15000),
        });
        const dados = await resposta.json();
        const destino = dados.url || dados.link || dados.checkout_url;
        if (!resposta.ok || !/^https:\/\//.test(destino || '')) throw new Error(`resposta ${resposta.status}`);
        location.href = destino;
      } catch (erro) {
        falha(erro);
        pagar.disabled = false;
        pagar.textContent = 'Pagar';
      }
    });
    addEventListener('pageshow', e => { if (e.persisted) { pagar.disabled = false; pagar.textContent = 'Pagar'; } });
    desenhar();

    // Voltou à página (F5): reaplica o código guardado, conferindo de novo na planilha.
    let guardado = '';
    try { guardado = localStorage.getItem('soleil-cupom') || ''; } catch { /* sem armazenamento */ }
    if (guardado && ler().length) {
      form.elements.cupom.value = guardado;
      form.closest('details').open = true;
      form.requestSubmit();
    }
  };

  // ----- depois do pagamento: um formulário, um dia para cada serviço -----
  const formulario = () => {
    const form = document.getElementById('agendar');
    const q = new URLSearchParams(location.search);
    const nsu = q.get('order_nsu') || '';
    if (!form || !nsu.startsWith('carrinho__')) return;
    if (q.get('transaction_nsu')) salvar([]); // já foi pago: esvazia o carrinho

    const aviso = document.getElementById('agenda-aviso');
    const enviar = form.querySelector('[type=submit]');
    const avisar = (mensagem, erro = true) => {
      aviso.textContent = mensagem;
      aviso.className = erro ? 'erro' : 'nota';
      aviso.hidden = !mensagem;
    };
    // Campo escondido não pode travar o envio.
    const mostrar = (nome, sim, obrigatorio) => {
      const campo = form.elements[nome];
      campo.closest('label').hidden = !sim;
      campo.disabled = !sim;
      campo.required = Boolean(sim && obrigatorio);
    };
    const servico = form.elements.servico.closest('label');
    servico.hidden = true;
    form.elements.servico.disabled = true;
    mostrar('perguntas', false);
    const caixa = document.getElementById('dias').closest('fieldset');
    const porServico = criar('div');
    caixa.replaceWith(porServico);
    document.getElementById('agenda-intro').textContent = 'Agora escolha o dia de cada atendimento e preencha seus dados. As vagas são reservadas quando você enviar.';
    let itens = [];

    const desenhar = () => {
      // Mantém o que a pessoa já escolheu e escreveu.
      const antes = Object.fromEntries(new FormData(form));
      porServico.replaceChildren(...itens.map((item, i) => {
        const bloco = criar('fieldset', {}, criar('legend', { textContent: item.nome }));
        if (item.semDia) bloco.append(criar('p', { className: 'nota', textContent: 'Este não tem escolha de dia: a Lorena combina com você.' }));
        else {
          const dias = criar('div', { className: 'dias' });
          dias.append(...item.dias.map(dia => criar('label', {},
            criar('input', { type: 'radio', name: `dia-${i}`, value: dia.data, required: true, checked: antes[`dia-${i}`] === dia.data }),
            criar('span', { textContent: dia.rotulo }))));
          if (item.dias.length) bloco.append(criar('p', { textContent: 'Dias disponíveis (escolha um):' }));
          bloco.append(item.dias.length ? dias : criar('p', { className: 'erro', textContent: 'Sem dias com vaga no momento. Chame no WhatsApp.' }));
        }
        if (item.grupo === 'perguntas' || item.grupo === 'video') {
          bloco.append(criar('label', {}, 'Suas perguntas',
            criar('textarea', { name: `perguntas-${i}`, rows: 3, maxLength: item.brinde ? 1900 : 3000, required: item.grupo === 'perguntas', value: antes[`perguntas-${i}`] || '' })));
        }
        return bloco;
      }));
      // O brinde tem um quadro só dele, separado dos serviços.
      const comBrinde = itens.find(i => i.brinde);
      if (comBrinde) {
        porServico.append(criar('fieldset', { className: 'brinde' },
          criar('legend', { textContent: `✨ Suas ${comBrinde.brinde} perguntas de brinde` }),
          criar('label', {}, 'Perguntas detalhadas, sobre qualquer tema',
            criar('textarea', { name: 'brinde', rows: 4, maxLength: 1000, value: antes.brinde || '' }))));
      }
      mostrar('sexualidade', itens.some(i => ['canalizacao-de-almas-gemeas', 'templo-de-afrodite'].includes(i.slug)), true);
      mostrar('formato', itens.some(i => i.grupo !== 'video'));
      enviar.textContent = itens.every(i => i.semDia) ? 'Enviar meus dados' : 'Reservar meus dias';
      enviar.disabled = itens.some(i => !i.semDia && !i.dias.length);
    };

    const carregar = async () => {
      enviar.disabled = true;
      try {
        const endereco = new URL(agenda);
        endereco.searchParams.set('carrinho', nsu);
        const r = await (await fetch(endereco, { signal: AbortSignal.timeout(45000) })).json();
        if (!r.ok) { avisar(r.erro); return; }
        itens = r.itens;
        document.getElementById('agenda-teste').hidden = !r.teste;
        desenhar();
      } catch (erro) {
        console.error('Carrinho:', erro);
        avisar('Não consegui buscar os dias agora. Recarregue a página ou chame no WhatsApp.');
      }
    };

    const confirmar = r => {
      try {
        localStorage.setItem('soleil-agendado', nsu);
        localStorage.removeItem('soleil-pendente');
      } catch { /* sem armazenamento */ }
      form.hidden = true;
      document.getElementById('agenda-intro').hidden = true;
      document.getElementById('situacao').hidden = true;
      const fim = document.getElementById('agenda-confirmada');
      fim.querySelector('strong').textContent = r.repetido ? 'Você já está na fila' : 'Tudo certo, você está na fila';
      fim.querySelector('p').replaceChildren(...r.itens.map(i => criar('span', { className: 'linha-confirmada', textContent: `${i.servico}: ${i.semDia ? 'sem dia marcado' : i.rotulo}. ${i.mensagem}` })));
      fim.hidden = false;
      fim.scrollIntoView({ block: 'center' });
    };

    form.addEventListener('submit', async evento => {
      evento.preventDefault();
      const campos = Object.fromEntries(new FormData(form));
      const rotulo = enviar.textContent;
      enviar.disabled = true;
      enviar.textContent = 'Reservando…';
      avisar('');
      try {
        const r = await enviarParaPlanilha({
          ...campos,
          consentimento: campos.consentimento === 'on',
          // Na planilha o brinde vai na coluna Perguntas, com o título, junto do serviço que o carrega.
          itens: itens.map((item, i) => ({
            dia: campos[`dia-${i}`] || '',
            perguntas: [campos[`perguntas-${i}`], item.brinde && campos.brinde && `PERGUNTAS DE BRINDE:\n${campos.brinde}`].filter(Boolean).join('\n\n'),
          })),
          pedido: nsu,
          transacao: q.get('transaction_nsu') || '',
          fatura: q.get('slug') || '',
          comprovante: q.get('receipt_url') || '',
        });
        if (r.ok) { confirmar(r); return; }
        if (r.codigo === 'dia') await carregar();
        avisar(r.erro);
      } catch (erro) {
        console.error('Carrinho:', erro);
        avisar('Não consegui confirmar a reserva. Tente de novo: o mesmo pagamento não é agendado duas vezes. Ou chame no WhatsApp.');
      }
      enviar.textContent = rotulo;
      enviar.disabled = false;
    });
    carregar();
  };

  // "Comprar" leva o serviço para o carrinho. Com cupom já aplicado na página do serviço, segue direto.
  // Fase de captura: roda antes do pagamento direto do loja.js.
  document.addEventListener('click', evento => {
    const botao = evento.target.closest('button[data-comprar]');
    if (!botao || botao.dataset.nsu) return;
    const { slug, nome, centavos } = botao.dataset;
    const itens = ler();
    // Já está no carrinho: só abre. Para levar dois iguais existe o "Adicionar ao carrinho".
    if (!itens.some(i => i.slug === slug)) {
      if (itens.length >= MAXIMO) { location.href = `${base}/carrinho/`; return; }
      salvar(itens.concat({ slug, nome, centavos: Number(centavos) }));
    }
    if (!ler().length) return; // sem armazenamento no navegador: deixa o pagamento direto
    evento.stopImmediatePropagation();
    location.href = `${base}/carrinho/`;
  }, true);

  window.soleilCarrinho = { oferecer };
  contar();
  pagina();
  formulario();
})();
