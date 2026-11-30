import { Router } from 'express';
import { ErroHttp, idValido, periodoValido } from './validacao.js';
import { salas, usuarios, notificacoes } from './clientes.js';


function formatar(l) {
  return {
    id: l.id,
    usuarioId: l.usuario_id,
    salaId: l.sala_id,
    salaNome: l.sala_nome,
    data: l.data,
    inicio: l.inicio.slice(0, 5),
    fim: l.fim.slice(0, 5),
    motivo: l.motivo,
    status: l.status,
    criadoEm: l.criado_em,
  };
}

// Data de hoje no fuso do servidor, no formato AAAA-MM-DD.
const hoje = () => new Date().toLocaleDateString('sv-SE');

export function criarRotas(db) {
  const r = Router();

  async function buscarReserva(id) {
    const [linhas] = await db.query('SELECT * FROM reservas WHERE id = ?', [id]);
    if (!linhas.length) throw new ErroHttp(404, 'reserva não encontrada');
    return linhas[0];
  }

  r.get('/saude', (req, res) => res.json({ servico: 'reservas', status: 'ok' }));

  // Lista com filtros opcionais: ?usuarioId=&salaId=&data=&status=
  r.get('/reservas', async (req, res) => {
    const filtros = [];
    const valores = [];
    const { usuarioId, salaId, data, status } = req.query;
    if (usuarioId) { filtros.push('usuario_id = ?'); valores.push(String(usuarioId)); }
    if (salaId) { filtros.push('sala_id = ?'); valores.push(idValido(salaId, 'salaId')); }
    if (data) { filtros.push('data = ?'); valores.push(String(data)); }
    if (status) { filtros.push('status = ?'); valores.push(String(status).toUpperCase()); }
    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const [linhas] = await db.query(`SELECT * FROM reservas ${where} ORDER BY data, inicio`, valores);
    res.json(linhas.map(formatar));
  });

  r.get('/reservas/:id', async (req, res) => {
    res.json(formatar(await buscarReserva(idValido(req.params.id))));
  });

  // Realizar reserva: este serviço é o CONSUMIDOR que orquestra os demais.
  r.post('/reservas', async (req, res) => {
    const corpo = req.body ?? {};
    const usuarioId = String(corpo.usuarioId ?? '').trim();
    if (!usuarioId) throw new ErroHttp(400, 'usuarioId é obrigatório');
    const salaId = idValido(corpo.salaId, 'salaId');
    const periodo = periodoValido(corpo);
    if (periodo.data < hoje()) throw new ErroHttp(400, 'não é possível reservar uma data que já passou');
    const motivo = corpo.motivo ? String(corpo.motivo).slice(0, 255) : 'Reserva de sala';

    // 1. Usuários (colega): o usuário existe e está ativo?
    await usuarios.validar(usuarioId);

    // 2. Salas (provedor): a sala existe, está ativa e livre nesse horário?
    const sala = await salas.buscar(salaId);
    if (sala.status !== 'ATIVA') throw new ErroHttp(409, 'sala desativada');
    const disp = await salas.disponibilidade(salaId, periodo);
    if (!disp.disponivel) throw new ErroHttp(409, `sala indisponível: ${disp.motivo}`);

    // 3. Grava a reserva no banco deste serviço.
    const [resultado] = await db.query(
      `INSERT INTO reservas (usuario_id, sala_id, sala_nome, data, inicio, fim, motivo)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [usuarioId, salaId, sala.nome, periodo.data, periodo.inicio, periodo.fim, motivo],
    );
    const id = resultado.insertId;

    // 4. Ocupa o horário na agenda da sala. Se outra reserva pegou o horário
    //    entre a consulta e agora, desfaz a gravação (compensação).
    try {
      await salas.ocupar(salaId, id, periodo);
    } catch (erro) {
      await db.query('DELETE FROM reservas WHERE id = ?', [id]);
      throw erro;
    }

    const reserva = formatar(await buscarReserva(id));

    // 5. Notificações (colega): avisa o usuário, sem bloquear a resposta.
    notificacoes.enviar({
      tipo: 'RESERVA_CRIADA',
      usuarioId,
      reservaId: id,
      mensagem: `Reserva da sala ${sala.nome} em ${periodo.data}, ${periodo.inicio}–${periodo.fim} (pendente de confirmação).`,
    });

    res.status(201).json(reserva);
  });

  r.patch('/reservas/:id/confirmar', async (req, res) => {
    const id = idValido(req.params.id);
    const atual = await buscarReserva(id);
    if (atual.status !== 'PENDENTE') {
      throw new ErroHttp(409, `só reservas PENDENTES podem ser confirmadas (status atual: ${atual.status})`);
    }
    await db.query("UPDATE reservas SET status = 'CONFIRMADA' WHERE id = ?", [id]);
    notificacoes.enviar({
      tipo: 'RESERVA_CONFIRMADA',
      usuarioId: atual.usuario_id,
      reservaId: id,
      mensagem: `Sua reserva da sala ${atual.sala_nome} em ${atual.data} foi confirmada.`,
    });
    res.json(formatar(await buscarReserva(id)));
  });

  r.patch('/reservas/:id/cancelar', async (req, res) => {
    const id = idValido(req.params.id);
    const atual = await buscarReserva(id);
    if (atual.status === 'CANCELADA') throw new ErroHttp(409, 'a reserva já está cancelada');

    // Libera o horário na sala antes de marcar como cancelada.
    await salas.liberar(atual.sala_id, id);
    await db.query("UPDATE reservas SET status = 'CANCELADA' WHERE id = ?", [id]);
    notificacoes.enviar({
      tipo: 'RESERVA_CANCELADA',
      usuarioId: atual.usuario_id,
      reservaId: id,
      mensagem: `Sua reserva da sala ${atual.sala_nome} em ${atual.data} foi cancelada.`,
    });
    res.json(formatar(await buscarReserva(id)));
  });


  return r;
}
