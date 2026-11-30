import { Router } from 'express';
import { ErroHttp, idValido, periodoValido, dadosSalaValidos } from './validacao.js';

// Conflito de horário: [inicio, fim) de uma ocupação existente cruza com o período pedido.
const SQL_CONFLITO = `
  SELECT id, reserva_id AS reservaId, inicio, fim FROM ocupacoes
  WHERE sala_id = ? AND data = ? AND inicio < ? AND fim > ?`;

export function criarRotas(db) {
  const r = Router();

  async function buscarSala(id, conexao = db) {
    const [linhas] = await conexao.query('SELECT * FROM salas WHERE id = ?', [id]);
    if (!linhas.length) throw new ErroHttp(404, 'sala não encontrada');
    return linhas[0];
  }

  r.get('/saude', (req, res) => res.json({ servico: 'salas', status: 'ok' }));

  // ---------- CRUD de salas ----------
  r.get('/salas', async (req, res) => {
    const filtros = [];
    const valores = [];
    if (req.query.status) {
      filtros.push('status = ?');
      valores.push(String(req.query.status).toUpperCase());
    }
    if (req.query.capacidadeMin) {
      filtros.push('capacidade >= ?');
      valores.push(Number(req.query.capacidadeMin));
    }
    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const [linhas] = await db.query(`SELECT * FROM salas ${where} ORDER BY nome`, valores);
    res.json(linhas);
  });

  r.get('/salas/:id', async (req, res) => {
    res.json(await buscarSala(idValido(req.params.id)));
  });

  r.post('/salas', async (req, res) => {
    const s = dadosSalaValidos(req.body ?? {});
    const [resultado] = await db.query(
      'INSERT INTO salas (nome, capacidade, localizacao) VALUES (?, ?, ?)',
      [s.nome, s.capacidade, s.localizacao],
    );
    res.status(201).json(await buscarSala(resultado.insertId));
  });

  r.put('/salas/:id', async (req, res) => {
    const id = idValido(req.params.id);
    await buscarSala(id);
    const s = dadosSalaValidos(req.body ?? {});
    await db.query('UPDATE salas SET nome = ?, capacidade = ?, localizacao = ? WHERE id = ?', [
      s.nome, s.capacidade, s.localizacao, id,
    ]);
    res.json(await buscarSala(id));
  });

  r.patch('/salas/:id/desativar', async (req, res) => {
    const id = idValido(req.params.id);
    await buscarSala(id);
    await db.query("UPDATE salas SET status = 'DESATIVADA' WHERE id = ?", [id]);
    res.json(await buscarSala(id));
  });

  r.patch('/salas/:id/ativar', async (req, res) => {
    const id = idValido(req.params.id);
    await buscarSala(id);
    await db.query("UPDATE salas SET status = 'ATIVA' WHERE id = ?", [id]);
    res.json(await buscarSala(id));
  });

  // ---------- Disponibilidade (consultada pelo Serviço de Reservas) ----------
  r.get('/salas/:id/disponibilidade', async (req, res) => {
    const id = idValido(req.params.id);
    const sala = await buscarSala(id);
    const p = periodoValido(req.query);

    if (sala.status !== 'ATIVA') {
      return res.json({ salaId: id, ...p, disponivel: false, motivo: 'sala desativada' });
    }
    const [conflitos] = await db.query(SQL_CONFLITO, [id, p.data, p.fim, p.inicio]);
    res.json({
      salaId: id,
      ...p,
      disponivel: conflitos.length === 0,
      ...(conflitos.length && { motivo: 'já existe reserva nesse horário', conflitos }),
    });
  });

  // ---------- Agenda da sala (ocupações registradas pelo Serviço de Reservas) ----------
  r.get('/salas/:id/ocupacoes', async (req, res) => {
    const id = idValido(req.params.id);
    await buscarSala(id);
    const valores = [id];
    let filtroData = '';
    if (req.query.data) {
      filtroData = 'AND data = ?';
      valores.push(req.query.data);
    }
    const [linhas] = await db.query(
      `SELECT reserva_id AS reservaId, data, inicio, fim FROM ocupacoes
       WHERE sala_id = ? ${filtroData} ORDER BY data, inicio`,
      valores,
    );
    res.json(linhas);
  });

  r.post('/salas/:id/ocupacoes', async (req, res) => {
    const id = idValido(req.params.id);
    const p = periodoValido(req.body ?? {});
    const reservaId = String(req.body?.reservaId ?? '').trim();
    if (!reservaId) throw new ErroHttp(400, 'reservaId é obrigatório');

    // Transação com a linha da sala travada: duas reservas ao mesmo tempo
    // não conseguem ocupar o mesmo horário.
    const conexao = await db.getConnection();
    try {
      await conexao.beginTransaction();
      const [salas] = await conexao.query('SELECT * FROM salas WHERE id = ? FOR UPDATE', [id]);
      if (!salas.length) throw new ErroHttp(404, 'sala não encontrada');
      if (salas[0].status !== 'ATIVA') throw new ErroHttp(409, 'sala desativada');

      const [conflitos] = await conexao.query(SQL_CONFLITO, [id, p.data, p.fim, p.inicio]);
      if (conflitos.length) throw new ErroHttp(409, 'já existe reserva nesse horário');

      await conexao.query(
        'INSERT INTO ocupacoes (sala_id, reserva_id, data, inicio, fim) VALUES (?, ?, ?, ?, ?)',
        [id, reservaId, p.data, p.inicio, p.fim],
      );
      await conexao.commit();
      res.status(201).json({ salaId: id, reservaId, ...p });
    } catch (erro) {
      await conexao.rollback();
      if (erro.code === 'ER_DUP_ENTRY') throw new ErroHttp(409, 'essa reserva já ocupa um horário');
      throw erro;
    } finally {
      conexao.release();
    }
  });

  r.delete('/salas/:id/ocupacoes/:reservaId', async (req, res) => {
    const id = idValido(req.params.id);
    const [resultado] = await db.query('DELETE FROM ocupacoes WHERE sala_id = ? AND reserva_id = ?', [
      id, req.params.reservaId,
    ]);
    if (!resultado.affectedRows) throw new ErroHttp(404, 'ocupação não encontrada');
    res.status(204).end();
  });

  return r;
}
