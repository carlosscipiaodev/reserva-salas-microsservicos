import express from 'express';
import { conectar, encerrar } from './db.js';
import { SCHEMA, SALAS_INICIAIS } from './schema.js';
import { criarRotas } from './rotas.js';

try { process.loadEnvFile(); } catch { /* sem .env: usa os valores padrão */ }

const PORTA = Number(process.env.PORT || 3001);
const BANCO = process.env.DB_NAME || 'salas_db';

const db = await conectar(SCHEMA, BANCO);

const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM salas');
if (total === 0) {
  await db.query('INSERT INTO salas (nome, capacidade, localizacao) VALUES ?', [SALAS_INICIAIS]);
  console.log(`${SALAS_INICIAIS.length} salas de exemplo cadastradas`);
}

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(criarRotas(db));

app.use((req, res) => res.status(404).json({ erro: 'rota não encontrada' }));
app.use((erro, req, res, next) => {
  if (erro.status) return res.status(erro.status).json({ erro: erro.message });
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  console.error(erro);
  res.status(500).json({ erro: 'erro interno no Serviço de Salas' });
});

const servidor = app.listen(PORTA, () => {
  console.log(`Serviço de Salas rodando em http://localhost:${PORTA}`);
});

async function desligar() {
  servidor.close();
  await db.end();
  await encerrar();
  process.exit(0);
}
process.on('SIGINT', desligar);
process.on('SIGTERM', desligar);
