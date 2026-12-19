// Agenda por dia: mostra o próximo dia com vaga e envia o formulário.
(() => {
  const { base, agenda } = JSON.parse(document.getElementById('config').textContent);
  if (!agenda) return;

  const consultar = async (servico, pedido) => {
    const endereco = new URL(agenda);
    if (servico) endereco.searchParams.set('servico', servico);
    if (pedido) endereco.searchParams.set('pedido', pedido);
    const resposta = await fetch(endereco, { signal: AbortSignal.timeout(30000) });
    const dados = await resposta.json();
    if (!dados.ok) throw new Error(dados.erro);
    return dados;
  };

  // ----- cupom: só aparece se a planilha tiver um cupom valendo para o serviço -----
  const oferecerCupom = (slug, oferta) => {
    const botao = document.querySelector('button[data-comprar]');
    if (!botao) return;
    const caixa = document.createElement('details');
    caixa.className = 'agenda';
    caixa.innerHTML = `<summary>Tem cupom?</summary><form>
      <p class="nota"></p>
      <label>Cupom<input name="cupom" required maxlength="40" autocapitalize="characters" autocomplete="off"></label>
      <label>Seu telefone com DDD<input name="telefone" type="tel" required maxlength="30" autocomplete="tel"></label>
      <button class="botao contorno" type="submit">Aplicar cupom</button>
      <p role="status" hidden></p></form>`;
    botao.closest('.acoes').after(caixa);
    const form = caixa.querySelector('form');
    if (oferta) {
      form.querySelector('.nota').textContent = `Cupom limitado: ${oferta.desconto}% de desconto${oferta.brinde ? ` e ${oferta.brinde} perguntas de brinde` : ''}. Vale uma vez por telefone, até ${oferta.ate}.`;
    }
    const aviso = form.querySelector('[role=status]');
    const enviar = form.querySelector('[type=submit]');
    const avisar = (mensagem, erro) => { aviso.textContent = mensagem; aviso.className = erro ? 'erro' : 'nota'; aviso.hidden = false; };
    form.addEventListener('submit', async evento => {
      evento.preventDefault();
      enviar.disabled = true;
      try {
        const resposta = await fetch(agenda, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ acao: 'cupom', servico: slug, ...Object.fromEntries(new FormData(form)) }),
          signal: AbortSignal.timeout(30000),
        });
        const r = await resposta.json();
        if (!r.ok) { avisar(r.erro, true); enviar.disabled = false; return; }
        const cheio = Number(botao.dataset.centavos);
        const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        botao.dataset.centavos = r.centavos;
        botao.dataset.nsu = r.pedido;
        avisar(`Cupom aplicado: de ${reais(cheio)} por ${reais(r.centavos)} (você economiza ${reais(cheio - r.centavos)})${r.brinde ? ` e ganha ${r.brinde} perguntas` : ''}. Agora é só clicar em Comprar.`);
      } catch (erro) {
        console.error('Cupom:', erro);
        avisar('Não consegui conferir o cupom agora. Tente de novo.', true);
        enviar.disabled = false;
      }
    });
  };

  // ----- página do serviço -----
  const proximo = document.querySelector('[data-proximo-dia]');
  if (proximo) {
    consultar(proximo.dataset.proximoDia).then(({ dias, semDia, restantes, temCupom, oferta, carrinho }) => {
      if (carrinho && restantes !== 0) window.soleilCarrinho?.oferecer();
      if (temCupom) oferecerCupom(proximo.dataset.proximoDia, oferta);
      const partes = [];
      if (!semDia && dias.length) {
        const vagas = dias[0].vagas; // planilhas antigas não informam: mostra só o dia
        partes.push(`Próximo dia com vaga: ${dias[0].rotulo}${Number.isInteger(vagas) ? ` (${vagas} ${vagas === 1 ? 'vaga' : 'vagas'} nesse dia)` : ''}`);
      }
      if (Number.isInteger(restantes)) partes.push(restantes > 0 ? `Restam ${restantes} ${restantes === 1 ? 'vaga' : 'vagas'}` : 'Esgotado');
      if (restantes === 0) {
        document.querySelectorAll('button[data-comprar]').forEach(b => { b.disabled = true; b.textContent = 'Esgotado'; b.dataset.esgotado = '1'; });
      }
      if (!partes.length) return;
      proximo.textContent = partes.join(' · ');
      proximo.hidden = false;
    }).catch(erro => console.error('Agenda:', erro));
  }

  // ----- formulário -----
  const form = document.getElementById('agendar');
  if (!form) return;
  const q = new URLSearchParams(location.search);
  if ((q.get('order_nsu') || '').startsWith('carrinho__')) return; // pedido de carrinho: quem cuida é o carrinho.js
  const aviso = document.getElementById('agenda-aviso');
  const caixaDias = document.getElementById('dias');
  const enviar = form.querySelector('[type=submit]');
  const seletor = form.elements.servico;
  const intro = document.getElementById('agenda-intro');
  const textoIntro = intro?.textContent;
  let semDia = false; // produto em que a pessoa não escolhe o dia

  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem('soleil-pedido')); } catch { /* sem armazenamento */ }
  const nsu = q.get('order_nsu') || '';
  const mesmo = salvo && (nsu ? salvo.nsu === nsu : Date.now() - salvo.quando < 6 * 3600e3);
  const codigoInicial = (mesmo && salvo.slug) || nsu.split('__')[0] || '';
  // Quem veio de uma compra não escolhe o serviço de novo. A lista só aparece se ele for desconhecido.
  if (codigoInicial && [...seletor.options].some(o => o.value === codigoInicial)) {
    seletor.value = codigoInicial;
    seletor.closest('label').hidden = true;
    const resumo = document.getElementById('pedido');
    resumo.textContent = `Serviço: ${seletor.selectedOptions[0].textContent}`;
    resumo.hidden = false;
  }

  const avisar = (mensagem, erro = true) => {
    aviso.textContent = mensagem;
    aviso.className = erro ? 'erro' : 'nota';
    aviso.hidden = !mensagem;
  };

  const ajustarCampos = () => {
    const opcao = seletor.selectedOptions[0];
    const grupo = opcao?.dataset.grupo || '';
    const mostrar = (nome, sim, obrigatorio) => {
      const campo = form.elements[nome];
      campo.closest('label').hidden = !sim;
      campo.disabled = !sim;
      campo.required = Boolean(sim && obrigatorio);
    };
    mostrar('perguntas', grupo === 'perguntas' || grupo === 'video', grupo === 'perguntas');
    mostrar('sexualidade', seletor.value === 'canalizacao-de-almas-gemeas', true);
    mostrar('formato', grupo !== 'video', false);
  };

  let pedidoDeDias = 0;
  const carregarDias = async () => {
    const vez = ++pedidoDeDias;
    caixaDias.replaceChildren();
    enviar.disabled = true;
    if (!seletor.value) { avisar('Escolha o serviço para ver os dias com vaga.', false); return; }
    avisar('Buscando dias com vaga…', false);
    try {
      const { dias, teste, semDia: semDiaDoProduto, brinde } = await consultar(seletor.value, nsu);
      if (vez !== pedidoDeDias) return; // a pessoa trocou de serviço nesse meio tempo
      if (brinde) { // cupom com perguntas de brinde: abre o campo para escrever
        const campo = form.elements.perguntas;
        campo.closest('label').hidden = false;
        campo.disabled = false;
        campo.placeholder = `Seu cupom dá ${brinde} perguntas de brinde. Escreva aqui.`;
      }
      document.getElementById('agenda-teste').hidden = !teste;
      semDia = Boolean(semDiaDoProduto);
      caixaDias.closest('fieldset').hidden = semDia;
      if (intro) intro.textContent = semDia ? 'Agora preencha seus dados para a Lorena começar o seu atendimento.' : textoIntro;
      if (semDia) { enviar.textContent = 'Enviar meus dados'; enviar.disabled = false; avisar(''); return; }
      enviar.textContent = 'Reservar meu dia';
      for (const dia of dias) {
        const rotulo = document.createElement('label');
        const opcao = document.createElement('input');
        Object.assign(opcao, { type: 'radio', name: 'dia', value: dia.data, required: true });
        const texto = document.createElement('span');
        texto.textContent = dia.rotulo;
        rotulo.append(opcao, texto);
        caixaDias.append(rotulo);
      }
      enviar.disabled = !dias.length;
      avisar(dias.length ? '' : 'Não há dias com vaga no momento. Chame no WhatsApp.', !dias.length);
    } catch (erro) {
      console.error('Agenda:', erro);
      if (vez === pedidoDeDias) avisar('Não consegui buscar os dias agora. Recarregue a página ou chame no WhatsApp.');
    }
  };

  const mostrarConfirmacao = r => {
    form.hidden = true;
    try {
      localStorage.removeItem('soleil-pendente');
      if (nsu) localStorage.setItem('soleil-agendado', nsu);
    } catch { /* sem armazenamento */ }
    document.getElementById('agenda-intro').hidden = true;
    const situacao = document.getElementById('situacao');
    situacao.textContent = situacao.textContent.replace('. Preencha seus dados abaixo.', '');
    const caixa = document.getElementById('agenda-confirmada');
    caixa.querySelector('strong').textContent = r.semDia ? 'Dados recebidos!' : `Dia do seu atendimento: ${r.rotulo}`;
    // Vídeo chamada precisa de horário; alguns serviços têm prazo próprio.
    const { grupo = '', prazo = '' } = seletor.selectedOptions[0]?.dataset || {};
    const video = grupo === 'video' && !r.semDia;
    const detalhe = r.semDia ? r.mensagem : video ? 'O horário da vídeo chamada é combinado pelo WhatsApp.' : prazo || r.mensagem;
    caixa.querySelector('p').textContent = `${r.servico}. ${detalhe}`;
    caixa.hidden = false;
    const zap = document.getElementById('whatsapp');
    if (zap) {
      const url = new URL(zap.href);
      const mensagem = r.semDia
        ? `Olá, Lore! Enviei meus dados pelo site.\nServiço: ${r.servico}${nsu ? `\nPedido: ${nsu}` : ''}`
        : `Olá, Lore! Agendei pelo site.\nServiço: ${r.servico}\nDia: ${r.rotulo}${nsu ? `\nPedido: ${nsu}` : ''}`;
      zap.href = `${url.origin}${url.pathname}?text=${encodeURIComponent(video ? `${mensagem}\nQuero combinar o horário.` : mensagem)}`;
      if (video) {
        zap.textContent = 'Combinar horário no WhatsApp';
        zap.classList.remove('contorno');
        zap.previousElementSibling.textContent = 'Falta combinar o horário:';
      }
    }
    caixa.scrollIntoView({ block: 'center' });
  };

  form.addEventListener('submit', async evento => {
    evento.preventDefault();
    const campos = Object.fromEntries(new FormData(form));
    const opcao = seletor.selectedOptions[0];
    enviar.disabled = true;
    enviar.textContent = 'Reservando…';
    avisar('');
    try {
      const resposta = await fetch(agenda, {
        method: 'POST',
        // text/plain evita a verificação prévia do navegador, que o Google não responde.
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          ...campos,
          consentimento: campos.consentimento === 'on',
          servicoNome: opcao.textContent,
          grupo: opcao.dataset.grupo,
          pedido: nsu,
          transacao: q.get('transaction_nsu') || '',
          fatura: q.get('slug') || '',
          comprovante: q.get('receipt_url') || '',
        }),
        signal: AbortSignal.timeout(45000),
      });
      const r = await resposta.json();
      if (r.ok) { mostrarConfirmacao(r); return; }
      if (r.codigo === 'dia') await carregarDias();
      avisar(r.erro);
    } catch (erro) {
      console.error('Agenda:', erro);
      avisar('Não consegui confirmar a reserva. Tente de novo: o mesmo pagamento não é agendado duas vezes. Ou chame no WhatsApp.');
    }
    enviar.textContent = semDia ? 'Enviar meus dados' : 'Reservar meu dia';
    enviar.disabled = !semDia && !caixaDias.childElementCount;
  });

  seletor.addEventListener('change', () => { ajustarCampos(); carregarDias(); });
  ajustarCampos();
  carregarDias();
})();
