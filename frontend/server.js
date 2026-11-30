// Frontend + API Gateway (sem dependências, só Node.js).
// - Serve a página em public/
// - Repassa /api/<recurso>/... para o microsserviço dono daquele recurso
// - GET /api/status diz quais serviços estão no ar
import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';

try { process.loadEnvFile(); } catch { /* sem .env: usa os valores padrão */ }

const PORTA = Number(process.env.PORT || 8080);
const PASTA = join(import.meta.dirname, 'public');

const SERVICOS = {
  salas: process.env.SALAS_URL || 'http://localhost:3001',
  reservas: process.env.RESERVAS_URL || 'http://localhost:3002',
  usuarios: process.env.USUARIOS_URL || 'http://localhost:3003',
  recursos: process.env.RECURSOS_URL || 'http://localhost:3004',
};

// Ordem importa: a primeira regra que casar decide o destino.
const ROTAS = [
  [/^\/salas\/\d+\/recursos/, 'recursos'],
  [/^\/salas/, 'salas'],
  [/^\/reservas/, 'reservas'],
  [/^\/(usuarios|auth)/, 'usuarios'],
  [/^\/(recursos|notificacoes)/, 'recursos'],
];

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function json(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(corpo));
}

async function statusServicos(res) {
  const entradas = await Promise.all(
    Object.entries(SERVICOS).map(async ([nome, url]) => {
      try {
        const r = await fetch(`${url}/saude`, { signal: AbortSignal.timeout(1500) });
        return [nome, r.ok];
      } catch {
        return [nome, false];
      }
    }),
  );
  json(res, 200, Object.fromEntries(entradas));
}

function repassar(req, res, caminho) {
  const regra = ROTAS.find(([re]) => re.test(caminho));
  if (!regra) return json(res, 404, { erro: 'nenhum serviço atende essa rota' });
  const nome = regra[1];
  const destino = new URL(caminho, SERVICOS[nome]);

  // Local os serviços são http://localhost; na nuvem são https://...onrender.com.
  const cliente = destino.protocol === 'https:' ? https : http;
  // Repassa só os cabeçalhos que interessam ao serviço (sem os do proxy da nuvem).
  const headers = { host: destino.host, accept: req.headers.accept ?? 'application/json' };
  if (req.headers['content-type']) headers['content-type'] = req.headers['content-type'];
  if (req.headers['content-length']) headers['content-length'] = req.headers['content-length'];

  const proxy = cliente.request(
    destino,
    { method: req.method, headers },
    (resposta) => {
      res.writeHead(resposta.statusCode, resposta.headers);
      resposta.pipe(res);
    },
  );
  proxy.on('error', () => json(res, 502, { erro: `Serviço de ${nome} indisponível` }));
  req.pipe(proxy);
}

async function servirArquivo(res, caminho) {
  const relativo = normalize(caminho === '/' ? '/index.html' : caminho);
  const arquivo = join(PASTA, relativo);
  if (!arquivo.startsWith(PASTA)) return json(res, 403, { erro: 'acesso negado' });
  try {
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
    res.end(conteudo);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Página não encontrada');
  }
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/status') return statusServicos(res);
    if (url.pathname.startsWith('/api/')) {
      return repassar(req, res, url.pathname.slice(4) + url.search);
    }
    if (req.method !== 'GET') return json(res, 405, { erro: 'método não permitido' });
    return servirArquivo(res, decodeURIComponent(url.pathname));
  })
  .listen(PORTA, () => {
    console.log(`Frontend + API Gateway em http://localhost:${PORTA}`);
    for (const [nome, url] of Object.entries(SERVICOS)) console.log(`  /api/${nome} -> ${url}`);
  });
