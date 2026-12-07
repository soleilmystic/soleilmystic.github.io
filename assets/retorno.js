// Página "pagamento recebido": identifica o pedido, confere o pagamento e prepara os botões.
(() => {
  const config = JSON.parse(document.getElementById('config').textContent);
  const retorno = JSON.parse(document.getElementById('retorno').textContent);
  const q = new URLSearchParams(location.search);

  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem('soleil-pedido')); } catch { /* sem armazenamento */ }
  const nsu = q.get('order_nsu') || '';
  // Só usa o pedido salvo se for o mesmo que voltou do pagamento (ou recente, no link manual).
  const mesmo = salvo && (nsu ? salvo.nsu === nsu : Date.now() - salvo.quando < 6 * 3600e3);
  const pedido = mesmo ? salvo : null;
  const comprovante = /^https:\/\//.test(q.get('receipt_url') || '') ? q.get('receipt_url') : '';
  const codigo = nsu || pedido?.nsu || '';
  const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const mostrar = (id, mensagem) => {
    const el = document.getElementById(id);
    el.textContent = mensagem;
    el.hidden = false;
  };

  if (pedido) mostrar('pedido', `Serviço: ${pedido.nome}`);

  const preparar = valorPago => {
    const formulario = document.getElementById('formulario');
    if (formulario) {
      const destino = new URL(formulario.href);
      const campos = {
        servico: pedido?.nome,
        grupo: pedido?.grupo,
        valor: valorPago || (pedido?.centavos ? reais(pedido.centavos) : ''),
        pedido: codigo,
        comprovante,
      };
      for (const [chave, valor] of Object.entries(campos)) if (valor) destino.searchParams.set(chave, valor);
      formulario.href = destino.href;
    }
    const whatsapp = document.getElementById('whatsapp');
    if (whatsapp) {
      const linhas = ['Olá, Lore! Fiz um pagamento pelo site.'];
      if (pedido) linhas.push(`Serviço: ${pedido.nome}`);
      if (valorPago) linhas.push(`Valor: ${valorPago}`);
      if (codigo) linhas.push(`Pedido: ${codigo}`);
      if (comprovante) linhas.push(`Comprovante: ${comprovante}`);
      if (retorno.perguntas.length) linhas.push('', ...retorno.perguntas.map(p => `${p}: `));
      whatsapp.href = `https://wa.me/${retorno.whatsapp}?text=${encodeURIComponent(linhas.join('\n'))}`;
    }
  };
  preparar();
  // Guarda o caminho de volta enquanto o dia não for escolhido.
  if (config.agenda && nsu && q.get('transaction_nsu')) {
    try {
      if (localStorage.getItem('soleil-agendado') !== nsu) {
        localStorage.setItem('soleil-pendente', JSON.stringify({ busca: location.search, quando: Date.now() }));
      }
    } catch { /* sem armazenamento */ }
  }
  const proximoPasso = config.agenda ? '. Preencha seus dados abaixo.' : '';
  if (config.simular && q.has('simulado')) {
    mostrar('situacao', `Compra simulada, nada foi cobrado${proximoPasso}`);
    return;
  }

  const transacao = q.get('transaction_nsu');
  const slug = q.get('slug');
  if (!config.infinitetag || !nsu || !transacao || !slug) return;
  fetch('https://api.checkout.infinitepay.io/payment_check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle: config.infinitetag, order_nsu: nsu, transaction_nsu: transacao, slug }),
    signal: AbortSignal.timeout(15000),
  })
    .then(r => r.json())
    .then(dados => {
      if (dados.paid === true) {
        const valor = Number(dados.amount) ? reais(Number(dados.amount)) : '';
        mostrar('situacao', `✓ Pagamento confirmado${valor ? `: ${valor}` : ''}${proximoPasso}`);
        preparar(valor);
      } else {
        mostrar('situacao', 'A confirmação ainda não chegou. Envie o comprovante pelo WhatsApp.');
      }
    })
    .catch(erro => console.error('Conferência do pagamento:', erro));
})();
