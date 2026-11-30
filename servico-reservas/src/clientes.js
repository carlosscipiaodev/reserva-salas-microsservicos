import { ErroHttp } from './validacao.js';

// Clientes HTTP dos serviços que o Serviço de Reservas consome.
// Salas é obrigatório. Usuários e Notificações são do colega: se a URL
// não estiver no .env, a etapa é pulada (útil enquanto o serviço dele não existe).

const SALAS_URL = () => process.env.SALAS_URL || 'http://localhost:3001';
const USUARIOS_URL = () => process.env.USUARIOS_URL;
const NOTIFICACOES_URL = () => process.env.NOTIFICACOES_URL;

// Na nuvem grátis (Render) um serviço parado leva até ~1 min para acordar.
const TEMPO_LIMITE = Number(process.env.TIMEOUT_MS || 60000);

async function chamar(nomeServico, url, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(url, {
      ...opcoes,
      headers: { 'Content-Type': 'application/json', ...opcoes.headers },
      signal: AbortSignal.timeout(TEMPO_LIMITE),
    });
  } catch {
    throw new ErroHttp(503, `Serviço de ${nomeServico} indisponível`);
  }
  const corpo = resposta.status === 204 ? null : await resposta.json().catch(() => null);
  return { status: resposta.status, corpo };
}

export const salas = {
  async buscar(salaId) {
    const r = await chamar('Salas', `${SALAS_URL()}/salas/${salaId}`);
    if (r.status === 404) throw new ErroHttp(404, 'sala não encontrada');
    if (r.status !== 200) throw new ErroHttp(502, 'resposta inesperada do Serviço de Salas');
    return r.corpo;
  },

  async disponibilidade(salaId, { data, inicio, fim }) {
    const q = new URLSearchParams({ data, inicio, fim });
    const r = await chamar('Salas', `${SALAS_URL()}/salas/${salaId}/disponibilidade?${q}`);
    if (r.status !== 200) throw new ErroHttp(r.status === 404 ? 404 : 502, r.corpo?.erro ?? 'erro no Serviço de Salas');
    return r.corpo;
  },

  async ocupar(salaId, reservaId, periodo) {
    const r = await chamar('Salas', `${SALAS_URL()}/salas/${salaId}/ocupacoes`, {
      method: 'POST',
      body: JSON.stringify({ reservaId: String(reservaId), ...periodo }),
    });
    if (r.status === 201) return;
    throw new ErroHttp(r.status === 409 ? 409 : 502, r.corpo?.erro ?? 'erro no Serviço de Salas');
  },

  async liberar(salaId, reservaId) {
    const r = await chamar('Salas', `${SALAS_URL()}/salas/${salaId}/ocupacoes/${reservaId}`, {
      method: 'DELETE',
    });
    // 404 = a ocupação já não existia; a reserva pode ser cancelada mesmo assim.
    if (r.status !== 204 && r.status !== 404) throw new ErroHttp(502, 'erro ao liberar o horário da sala');
  },
};

export const usuarios = {
  async validar(usuarioId) {
    if (!USUARIOS_URL()) return null; // serviço do colega ainda não configurado
    const r = await chamar('Usuários', `${USUARIOS_URL()}/usuarios/${encodeURIComponent(usuarioId)}`);
    if (r.status === 404) throw new ErroHttp(400, 'usuário não encontrado');
    if (r.status !== 200) throw new ErroHttp(502, 'resposta inesperada do Serviço de Usuários');
    if (r.corpo?.ativo === false) throw new ErroHttp(403, 'usuário inativo');
    return r.corpo;
  },
};

export const notificacoes = {
  // "Dispara e esquece": uma falha ao notificar não desfaz a reserva.
  enviar(evento) {
    if (!NOTIFICACOES_URL()) return;
    fetch(`${NOTIFICACOES_URL()}/notificacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(evento),
      signal: AbortSignal.timeout(TEMPO_LIMITE),
    }).catch(() => console.warn(`não foi possível notificar (${evento.tipo})`));
  },
};
