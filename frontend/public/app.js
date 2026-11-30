// Toda chamada passa pelo API Gateway (/api/...), que encaminha para o microsserviço certo.
const $ = (sel) => document.querySelector(sel);
const hoje = () => new Date().toLocaleDateString('sv-SE');
let servicos = {};

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function toast(msg, erro = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast visivel${erro ? ' erro' : ''}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = 'toast'), 3500);
}

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// No plano grátis da nuvem os serviços "dormem" e levam até ~1 min para acordar.
// Enquanto isso a nuvem responde 502/503: tenta de novo por até ~75 s.
async function api(caminho, opcoes = {}) {
  let r;
  for (let tentativa = 0; tentativa < 15; tentativa++) {
    r = await fetch(`/api${caminho}`, {
      ...opcoes,
      headers: { 'Content-Type': 'application/json' },
      body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
    });
    if (![502, 503, 504].includes(r.status)) break;
    if (tentativa === 0) toast('Acordando os serviços na nuvem, aguarde alguns segundos…');
    await espera(5000);
  }
  const corpo = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new Error(corpo?.erro ?? `erro ${r.status}`);
  return corpo;
}

// ---------------- status dos serviços ----------------
async function atualizarStatus() {
  try {
    servicos = await api('/status');
  } catch {
    servicos = {};
  }
  const nomes = { salas: 'Salas', reservas: 'Reservas', usuarios: 'Usuários', recursos: 'Recursos' };
  $('#status').innerHTML = Object.entries(nomes)
    .map(([k, n]) => `<li class="${servicos[k] ? 'on' : ''}" title="${servicos[k] ? 'no ar' : 'fora do ar'}">${n}</li>`)
    .join('');
}

// ---------------- abas ----------------
document.querySelectorAll('.aba').forEach((botao) => {
  botao.addEventListener('click', () => {
    document.querySelectorAll('.aba').forEach((b) => b.classList.toggle('ativa', b === botao));
    document.querySelectorAll('.painel').forEach((p) => (p.hidden = p.id !== `aba-${botao.dataset.aba}`));
    if (botao.dataset.aba === 'salas') carregarSalas();
    if (botao.dataset.aba === 'colega') carregarColega();
  });
});

// ---------------- reservas ----------------
async function carregarOpcoesReserva() {
  try {
    const salas = await api('/salas?status=ATIVA');
    $('#r-sala').innerHTML = salas
      .map((s) => `<option value="${s.id}">${esc(s.nome)} (${s.capacidade} lugares)</option>`)
      .join('');
  } catch (e) {
    $('#r-sala').innerHTML = '<option value="">Serviço de Salas fora do ar</option>';
  }

  // Se o Serviço de Usuários do colega estiver no ar, mostra a lista para escolher.
  const select = $('#r-usuario-select');
  const input = $('#r-usuario');
  if (servicos.usuarios) {
    try {
      const usuarios = await api('/usuarios');
      select.innerHTML = usuarios.map((u) => `<option value="${esc(u.id)}">${esc(u.nome)} (${esc(u.tipo ?? '')})</option>`).join('');
      select.hidden = false;
      input.hidden = true;
      input.required = false;
      return;
    } catch { /* cai no campo de texto */ }
  }
  select.hidden = true;
  input.hidden = false;
  input.required = true;
}

function dadosReserva() {
  return {
    usuarioId: $('#r-usuario-select').hidden ? $('#r-usuario').value.trim() : $('#r-usuario-select').value,
    salaId: Number($('#r-sala').value),
    data: $('#r-data').value,
    inicio: $('#r-inicio').value,
    fim: $('#r-fim').value,
    motivo: $('#r-motivo').value.trim(),
  };
}

function mostrarDisp(texto, ok) {
  const p = $('#r-disp');
  p.textContent = texto;
  p.className = `aviso ${ok ? 'ok' : 'erro'}`;
  p.hidden = false;
}

$('#btn-disp').addEventListener('click', async () => {
  const d = dadosReserva();
  if (!d.salaId || !d.data) return mostrarDisp('Escolha a sala e a data.', false);
  try {
    const q = new URLSearchParams({ data: d.data, inicio: d.inicio, fim: d.fim });
    const r = await api(`/salas/${d.salaId}/disponibilidade?${q}`);
    mostrarDisp(r.disponivel ? 'Sala livre nesse horário.' : `Indisponível: ${r.motivo}.`, r.disponivel);
  } catch (e) {
    mostrarDisp(e.message, false);
  }
});

$('#form-reserva').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const r = await api('/reservas', { method: 'POST', body: dadosReserva() });
    toast(`Reserva #${r.id} criada (pendente de confirmação).`);
    $('#r-disp').hidden = true;
    $('#r-motivo').value = '';
    carregarReservas();
  } catch (e) {
    toast(e.message, true);
  }
});

async function carregarReservas() {
  const q = new URLSearchParams();
  if ($('#f-usuario').value.trim()) q.set('usuarioId', $('#f-usuario').value.trim());
  if ($('#f-status').value) q.set('status', $('#f-status').value);
  const corpo = $('#lista-reservas');
  try {
    const reservas = await api(`/reservas?${q}`);
    corpo.innerHTML = reservas.length
      ? reservas.map((r) => `
        <tr>
          <td>${r.id}</td>
          <td>${esc(r.salaNome)}</td>
          <td>${r.data.split('-').reverse().join('/')}</td>
          <td>${r.inicio}–${r.fim}</td>
          <td>${esc(r.usuarioId)}</td>
          <td><span class="selo ${r.status}">${r.status}</span></td>
          <td class="botoes">
            ${r.status === 'PENDENTE' ? `<button class="mini" data-acao="confirmar" data-id="${r.id}">Confirmar</button>` : ''}
            ${r.status !== 'CANCELADA' ? `<button class="mini perigo" data-acao="cancelar" data-id="${r.id}">Cancelar</button>` : ''}
          </td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="vazio">Nenhuma reserva encontrada.</td></tr>';
  } catch (e) {
    corpo.innerHTML = `<tr><td colspan="7"><div class="offline">${esc(e.message)}</div></td></tr>`;
  }
}

$('#lista-reservas').addEventListener('click', async (ev) => {
  const botao = ev.target.closest('button[data-acao]');
  if (!botao) return;
  const { acao, id } = botao.dataset;
  if (acao === 'cancelar' && !confirm(`Cancelar a reserva #${id}?`)) return;
  try {
    await api(`/reservas/${id}/${acao}`, { method: 'PATCH' });
    toast(acao === 'confirmar' ? `Reserva #${id} confirmada.` : `Reserva #${id} cancelada.`);
    carregarReservas();
  } catch (e) {
    toast(e.message, true);
  }
});

let filtroTimer;
$('#f-usuario').addEventListener('input', () => {
  clearTimeout(filtroTimer);
  filtroTimer = setTimeout(carregarReservas, 300);
});
$('#f-status').addEventListener('change', carregarReservas);

// ---------------- salas ----------------
async function carregarSalas() {
  const lista = $('#lista-salas');
  const data = $('#agenda-data').value;
  try {
    const salas = await api('/salas');
    const agendas = await Promise.all(
      salas.map((s) => api(`/salas/${s.id}/ocupacoes?data=${data}`).catch(() => [])),
    );
    lista.innerHTML = salas.map((s, i) => `
      <article class="sala ${s.status}">
        <h3>${esc(s.nome)}</h3>
        <p class="info">${s.capacidade} lugares · ${esc(s.localizacao)} · <span class="selo ${s.status}">${s.status}</span></p>
        <ul class="agenda">
          ${agendas[i].length
            ? agendas[i].map((o) => `<li>${o.inicio.slice(0, 5)}–${o.fim.slice(0, 5)} · reserva #${esc(o.reservaId)}</li>`).join('')
            : '<li class="vazio">Livre o dia todo</li>'}
        </ul>
        <div class="acoes">
          <button class="mini secundario" data-acao="editar" data-id="${s.id}">Editar</button>
          ${s.status === 'ATIVA'
            ? `<button class="mini perigo" data-acao="desativar" data-id="${s.id}">Desativar</button>`
            : `<button class="mini" data-acao="ativar" data-id="${s.id}">Reativar</button>`}
        </div>
      </article>`).join('') || '<p class="vazio">Nenhuma sala cadastrada.</p>';
    lista.salas = salas;
  } catch (e) {
    lista.innerHTML = `<div class="offline">${esc(e.message)}</div>`;
  }
}

function limparFormSala() {
  $('#form-sala').reset();
  $('#s-id').value = '';
  $('#titulo-form-sala').textContent = 'Cadastrar sala';
  $('#btn-cancelar-edicao').hidden = true;
}

$('#lista-salas').addEventListener('click', async (ev) => {
  const botao = ev.target.closest('button[data-acao]');
  if (!botao) return;
  const { acao, id } = botao.dataset;
  if (acao === 'editar') {
    const s = $('#lista-salas').salas.find((x) => String(x.id) === id);
    $('#s-id').value = s.id;
    $('#s-nome').value = s.nome;
    $('#s-capacidade').value = s.capacidade;
    $('#s-local').value = s.localizacao;
    $('#titulo-form-sala').textContent = `Editar sala #${s.id}`;
    $('#btn-cancelar-edicao').hidden = false;
    $('#s-nome').focus();
    return;
  }
  try {
    await api(`/salas/${id}/${acao}`, { method: 'PATCH' });
    toast(acao === 'desativar' ? 'Sala desativada.' : 'Sala reativada.');
    carregarSalas();
    carregarOpcoesReserva();
  } catch (e) {
    toast(e.message, true);
  }
});

$('#btn-cancelar-edicao').addEventListener('click', limparFormSala);

$('#form-sala').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const id = $('#s-id').value;
  const corpo = {
    nome: $('#s-nome').value,
    capacidade: Number($('#s-capacidade').value),
    localizacao: $('#s-local').value,
  };
  try {
    await api(id ? `/salas/${id}` : '/salas', { method: id ? 'PUT' : 'POST', body: corpo });
    toast(id ? 'Sala atualizada.' : 'Sala cadastrada.');
    limparFormSala();
    carregarSalas();
    carregarOpcoesReserva();
  } catch (e) {
    toast(e.message, true);
  }
});

$('#agenda-data').addEventListener('change', carregarSalas);

// ---------------- serviços do colega (Usuários e Recursos) ----------------
function tabelaGenerica(itens) {
  if (!Array.isArray(itens) || !itens.length) return '<p class="vazio">Nenhum registro.</p>';
  const colunas = Object.keys(itens[0]).filter((c) => !/senha|password/i.test(c));
  return `<div class="tabela-wrap"><table>
    <thead><tr>${colunas.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${itens.map((i) => `<tr>${colunas.map((c) => `<td>${esc(typeof i[c] === 'object' ? JSON.stringify(i[c]) : i[c])}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

async function carregarColega() {
  await atualizarStatus();
  for (const [nome, caminho, alvo] of [['usuarios', '/usuarios', '#lista-usuarios'], ['recursos', '/recursos', '#lista-recursos']]) {
    if (!servicos[nome]) {
      $(alvo).innerHTML = '<div class="offline">Serviço fora do ar. Quando o colega subir o serviço, os dados aparecem aqui.</div>';
      continue;
    }
    try {
      $(alvo).innerHTML = tabelaGenerica(await api(caminho));
    } catch (e) {
      $(alvo).innerHTML = `<div class="offline">${esc(e.message)}</div>`;
    }
  }
}

// ---------------- início ----------------
$('#r-data').value = hoje();
$('#r-data').min = hoje();
$('#agenda-data').value = hoje();

(async () => {
  await atualizarStatus();
  await carregarOpcoesReserva();
  carregarReservas();
  setInterval(atualizarStatus, 10000);
})();
