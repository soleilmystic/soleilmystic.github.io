// Abas do catálogo e botão de compra.
(() => {
  const config = JSON.parse(document.getElementById('config').textContent);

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

  document.addEventListener('click', async evento => {
    const botao = evento.target.closest('[data-comprar]');
    if (!botao) return;
    const { slug, nome, grupo, centavos } = botao.dataset;
    const sorteio = Math.random().toString(36).slice(2, 7);
    const pedido = {
      slug, nome, grupo,
      centavos: Number(centavos) || null,
      nsu: `${slug}__${Date.now().toString(36)}${sorteio}`,
      quando: Date.now(),
    };
    lembrar(pedido);
    if (botao.tagName === 'A') return; // link de pagamento colado à mão

    const rotulo = botao.textContent;
    botao.disabled = true;
    botao.textContent = 'Abrindo pagamento…';
    try {
      const resposta = await fetch('https://api.checkout.infinitepay.io/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: config.infinitetag,
          order_nsu: pedido.nsu,
          redirect_url: new URL(`${config.base}/pagamento-recebido/`, location.origin).href,
          items: [{ quantity: 1, price: pedido.centavos, description: nome }],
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
    document.querySelectorAll('button[data-comprar]:disabled').forEach(b => { b.disabled = false; b.textContent = 'Comprar'; });
  });
})();
