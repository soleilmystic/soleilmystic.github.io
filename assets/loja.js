// Abas do catálogo e botão de compra.
(() => {
  const config = JSON.parse(document.getElementById('config').textContent);

  // ----- ano do rodapé: muda sozinho na virada do ano -----
  document.querySelectorAll('[data-ano]').forEach(e => { e.textContent = new Date().getFullYear(); });

  // ----- idade no "Sobre mim": muda sozinha no dia do aniversário -----
  document.querySelectorAll('[data-nascimento]').forEach(campo => {
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    const nascimento = campo.dataset.nascimento;
    const antes = hoje.slice(5) < nascimento.slice(5); // ainda não fez aniversário este ano
    campo.textContent = Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4)) - (antes ? 1 : 0);
  });

  // ----- abas -----
  const abas = document.querySelector('.abas');
  if (abas) {
    const botoes = [...abas.querySelectorAll('[data-aba]')];
    const grupos = [...document.querySelectorAll('[data-grupo-lista]')];
    const mostrar = id => {
      botoes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.aba === id)));
      grupos.forEach(g => { g.hidden = g.dataset.grupoLista !== id; });
      // No celular, deixa a aba escolhida visível na barra que rola para o lado.
      const ativa = botoes.find(b => b.dataset.aba === id);
      abas.scrollLeft += ativa.getBoundingClientRect().left - abas.getBoundingClientRect().left - 16;
    };
    if (botoes.length > 1) {
      abas.hidden = false;
      document.body.classList.add('com-abas');
      const doEndereco = () => botoes.find(b => b.dataset.aba === location.hash.slice(1));
      mostrar((doEndereco() || botoes[0]).dataset.aba);
      if (doEndereco()) abas.scrollIntoView();
      botoes.forEach(b => b.addEventListener('click', () => mostrar(b.dataset.aba)));
      addEventListener('hashchange', () => {
        const b = doEndereco();
        if (b) { mostrar(b.dataset.aba); abas.scrollIntoView(); }
      });
    }
  }

  // ----- pagamento sem dia escolhido -----
  if (config.agenda && !document.getElementById('agendar')) {
    let pendente = null;
    try { pendente = JSON.parse(localStorage.getItem('soleil-pendente')); } catch { /* sem armazenamento */ }
    if (pendente && pendente.busca?.startsWith('?') && Date.now() - pendente.quando < 60 * 864e5) {
      const faixa = document.createElement('div');
      faixa.className = 'lembrete';
      faixa.setAttribute('role', 'status');
      const texto = document.createElement('span');
      texto.textContent = 'Você ainda não concluiu o seu agendamento.';
      const link = document.createElement('a');
      link.href = `${config.base}/pagamento-recebido/${pendente.busca}`;
      link.textContent = 'Concluir agora';
      const fechar = document.createElement('button');
      fechar.type = 'button';
      fechar.textContent = '×';
      fechar.setAttribute('aria-label', 'Dispensar lembrete');
      fechar.addEventListener('click', () => { localStorage.removeItem('soleil-pendente'); faixa.remove(); });
      faixa.append(texto, link, fechar);
      document.querySelector('main').before(faixa);
    }
  }

  // ----- compra -----
  const lembrar = pedido => {
    try { localStorage.setItem('soleil-pedido', JSON.stringify(pedido)); } catch { /* sem armazenamento */ }
  };

  const avisar = (botao, mensagem) => {
    botao.parentElement.querySelector('.erro')?.remove();
    const p = document.createElement('p');
    p.className = 'erro';
    p.setAttribute('role', 'alert');
    p.textContent = mensagem;
    botao.after(p);
  };

  document.addEventListener('click', evento => {
    const botao = evento.target.closest('[data-em-breve]');
    if (!botao) return;
    avisar(botao, 'O pagamento pelo site estará disponível em breve. ');
    if (!botao.dataset.emBreve) return;
    const link = document.createElement('a');
    link.href = botao.dataset.emBreve;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Comprar pelo WhatsApp';
    botao.parentElement.querySelector('.erro').append(link);
  });

  // Produto com vagas limitadas: pergunta à planilha se ainda há vaga antes de abrir o pagamento.
  const vagasRestantes = async slug => {
    try {
      const endereco = new URL(config.agenda);
      endereco.searchParams.set('servico', slug);
      const dados = await (await fetch(endereco, { signal: AbortSignal.timeout(10000) })).json();
      return dados.ok && Number.isInteger(dados.restantes) ? dados.restantes : null;
    } catch { return null; } // sem resposta: não impede a compra
  };
  const marcarEsgotado = botao => {
    botao.textContent = 'Esgotado';
    botao.disabled = true;
    botao.dataset.esgotado = '1';
    avisar(botao, 'Esta edição esgotou. Chame no WhatsApp para saber se abrirão novas vagas.');
  };

  document.addEventListener('click', async evento => {
    const botao = evento.target.closest('[data-comprar]');
    if (!botao) return;
    const { slug, nome, grupo, centavos } = botao.dataset;
    const sorteio = Math.random().toString(36).slice(2, 7);
    const pedido = {
      slug, nome, grupo,
      centavos: Number(centavos) || null,
      nsu: botao.dataset.nsu || `${slug}__${Date.now().toString(36)}${sorteio}`, // com cupom, a planilha cria o pedido
      quando: Date.now(),
    };
    lembrar(pedido);
    // Compra simulada: existe só na prévia do computador.
    if (config.simular && ['localhost', '127.0.0.1'].includes(location.hostname)) {
      const volta = new URLSearchParams({ order_nsu: pedido.nsu, transaction_nsu: `sim-${pedido.nsu}`, slug: 'simulado', simulado: '1' });
      if (config.agenda) {
        // Imita o aviso que a InfinitePay manda para a planilha.
        botao.disabled = true;
        await fetch(config.agenda, {
          method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ order_nsu: pedido.nsu, transaction_nsu: `sim-${pedido.nsu}`, invoice_slug: 'simulado', amount: pedido.centavos }),
          signal: AbortSignal.timeout(20000),
        }).catch(erro => console.error('Aviso simulado:', erro));
      }
      location.href = `${config.base}/pagamento-recebido/?${volta}`;
      return;
    }
    if (botao.tagName === 'A') return; // link de pagamento colado à mão

    const rotulo = botao.textContent;
    botao.disabled = true;
    botao.textContent = 'Abrindo pagamento…';
    if (botao.dataset.limitado && config.agenda && await vagasRestantes(slug) === 0) { marcarEsgotado(botao); return; }
    try {
      const resposta = await fetch('https://api.checkout.infinitepay.io/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: config.infinitetag,
          order_nsu: pedido.nsu,
          redirect_url: new URL(`${config.base}/pagamento-recebido/`, location.origin).href,
          items: [{ quantity: 1, price: pedido.centavos, description: nome }],
          // Avisa a planilha do pagamento, mesmo que a pessoa não volte ao site.
          ...(config.agenda ? { webhook_url: config.agenda } : {}),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const dados = await resposta.json();
      const destino = dados.url || dados.link || dados.checkout_url;
      if (!resposta.ok || !/^https:\/\//.test(destino || '')) throw new Error(`resposta ${resposta.status}`);
      location.href = destino;
    } catch (erro) {
      console.error('Pagamento:', erro);
      botao.disabled = false;
      botao.textContent = rotulo;
      avisar(botao, 'Não consegui abrir o pagamento agora. Tente de novo ou me chame no WhatsApp.');
    }
  });

  // Ao voltar pelo botão "voltar" do navegador, libera o botão de novo.
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    document.querySelectorAll('button[data-comprar]:disabled:not([data-esgotado])').forEach(b => { b.disabled = false; b.textContent = 'Comprar'; });
  });
})();
