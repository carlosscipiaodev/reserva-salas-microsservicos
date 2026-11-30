# Reserva de Salas: Microsserviços

Sistema de gerenciamento e reserva de salas dividido em microsserviços. É o Trabalho 4 da disciplina de Arquitetura de Sistemas e evolui o sistema [Gerenciamento e Reserva de Salas](https://github.com/carlosscipiaodev/Gerenciamento-e-Reserva-de-Salas-), que era um monólito em Java.

Este é um **monorepo**: todos os serviços da equipe ficam neste repositório, um em cada pasta.

**Na nuvem:** https://reservasalas-web.onrender.com (Render, plano grátis: o primeiro acesso pode levar até 1 minuto).

> **Colega:** comece pelo [GUIA-COLEGA.md](GUIA-COLEGA.md). Se for usar IA, ela deve ler o [AGENTS.md](AGENTS.md).

## Equipe

| Integrante | GitHub | Serviços | Linguagem |
|---|---|---|---|
| Carlos Scipião | [@carlosscipiaodev](https://github.com/carlosscipiaodev) | Serviço de Salas (provedor) e Serviço de Reservas (consumidor) | JavaScript (Node.js + Express) |
| Victor Hugo | [@stopzx](https://github.com/stopzx) | Serviço de Usuários e Serviço de Recursos/Notificações | _(a definir; não pode ser JavaScript)_ |

## Arquitetura

O diagrama completo está em [docs/diagrama-microsservicos.pdf](docs/diagrama-microsservicos.pdf).

```
                           Navegador
                               │
            frontend (8080): página HTML + API Gateway (/api/...)
        ┌──────────────┬───────┴───────┬──────────────────┐
        ▼              ▼               ▼                  ▼
  Salas (3001)   Reservas (3002)  Usuários (3003)   Recursos/Notificações (3004)
  Node.js        Node.js          colega            colega
  salas_db       reservas_db      usuarios_db       recursos_db
  (MySQL)        (MySQL)

  Chamadas entre serviços (REST):
    Reservas ──► Salas          disponibilidade e agenda da sala
    Reservas ──► Usuários       valida se o usuário existe e está ativo
    Reservas ──► Notificações   avisa o usuário (criada / confirmada / cancelada)
```

* **Cada serviço tem o próprio banco de dados.** Salas usa `salas_db` e Reservas usa `reservas_db`. Um serviço nunca lê o banco do outro: tudo passa por HTTP/REST com JSON.
* **Provedor e consumidor:** o Serviço de Salas é o **provedor** (só responde e não chama ninguém). O Serviço de Reservas é o **consumidor**: para criar uma reserva ele consulta Usuários e Salas e avisa Notificações.
* **Frontend:** a página em `frontend/public` conversa só com o gateway (`/api/...`), que encaminha cada chamada para o serviço dono do recurso.

### Fluxo de uma reserva

1. A página chama `POST /api/reservas`, que o gateway encaminha para o Serviço de Reservas.
2. Reservas chama `GET /usuarios/:id` no Serviço de Usuários para saber se o usuário existe e está ativo.
3. Reservas chama `GET /salas/:id` e `GET /salas/:id/disponibilidade` no Serviço de Salas para saber se a sala está ativa e livre no horário.
4. Reservas grava a reserva como `PENDENTE` no `reservas_db`.
5. Reservas chama `POST /salas/:id/ocupacoes` no Serviço de Salas para ocupar o horário na agenda da sala. Se outra reserva pegou o mesmo horário nesse meio-tempo, a gravação é desfeita e a resposta é `409`.
6. Reservas chama `POST /notificacoes` no Serviço de Notificações para avisar o usuário. Se essa chamada falhar, a reserva continua valendo.

## Como rodar

Requisito: **Node.js 20.12 ou mais novo**. O MySQL é opcional em desenvolvimento: sem `DB_HOST` no `.env`, cada serviço sobe sozinho um MySQL embutido ([mysql-memory-server](https://www.npmjs.com/package/mysql-memory-server)). Na primeira vez ele baixa o MySQL, por isso precisa de internet. Os dados desse banco embutido somem quando o serviço para.

Abra um terminal para cada serviço:

```bash
cd servico-salas
npm install
npm start          # http://localhost:3001
```

```bash
cd servico-reservas
npm install
npm start          # http://localhost:3002
```

```bash
cd frontend
npm start          # http://localhost:8080
```

Depois abra **http://localhost:8080** no navegador. O topo da página mostra quais serviços estão no ar.

Para usar um MySQL instalado na máquina (XAMPP, MySQL Server etc.), copie o `.env.example` de cada serviço para `.env` e preencha `DB_HOST`, `DB_USER` e `DB_PASSWORD`. O banco e as tabelas são criados automaticamente.

## Portas

| Serviço | Porta | Pasta | Responsável |
|---|---|---|---|
| Frontend + API Gateway | 8080 | `frontend/` | equipe |
| Salas | 3001 | `servico-salas/` | Carlos |
| Reservas | 3002 | `servico-reservas/` | Carlos |
| Usuários | 3003 | `servico-usuarios/` | colega |
| Recursos / Notificações | 3004 | `servico-recursos/` | colega |

## Endpoints

Todo serviço responde `GET /saude` com `{ "servico": "...", "status": "ok" }`. O gateway usa isso para mostrar quem está no ar.

### Serviço de Salas (3001), provedor

| Método | Rota | Descrição |
|---|---|---|
| GET | `/salas?status=ATIVA&capacidadeMin=20` | lista salas (filtros opcionais) |
| GET | `/salas/:id` | detalhes de uma sala |
| POST | `/salas` | cadastra `{ nome, capacidade, localizacao }` |
| PUT | `/salas/:id` | atualiza nome, capacidade e localização |
| PATCH | `/salas/:id/desativar` | desativa a sala (`DESATIVADA`) |
| PATCH | `/salas/:id/ativar` | reativa a sala |
| GET | `/salas/:id/disponibilidade?data=AAAA-MM-DD&inicio=HH:MM&fim=HH:MM` | `{ disponivel, motivo? }` |
| GET | `/salas/:id/ocupacoes?data=AAAA-MM-DD` | agenda de horários ocupados |
| POST | `/salas/:id/ocupacoes` | ocupa um horário `{ reservaId, data, inicio, fim }` (usado pelo Serviço de Reservas) |
| DELETE | `/salas/:id/ocupacoes/:reservaId` | libera o horário (usado ao cancelar) |

### Serviço de Reservas (3002), consumidor

| Método | Rota | Descrição |
|---|---|---|
| GET | `/reservas?usuarioId=&salaId=&data=&status=` | lista reservas (filtros opcionais) |
| GET | `/reservas/:id` | detalhes de uma reserva |
| POST | `/reservas` | realiza reserva `{ usuarioId, salaId, data, inicio, fim, motivo? }` |
| PATCH | `/reservas/:id/confirmar` | `PENDENTE` vira `CONFIRMADA` |
| PATCH | `/reservas/:id/cancelar` | vira `CANCELADA` e libera o horário na sala |

Códigos de erro: `400` para dado inválido, `404` quando a reserva ou a sala não existe, `409` para horário ocupado, sala desativada ou mudança de status inválida, `503` quando um serviço consumido está fora do ar.

### Serviços do colega

Os contratos que o Serviço de Reservas e o frontend esperam estão em [servico-usuarios/README.md](servico-usuarios/README.md) e [servico-recursos/README.md](servico-recursos/README.md).

## Nuvem

| Parte | Onde |
|---|---|
| Serviços web (Salas, Reservas, frontend) | [Render](https://render.com), plano grátis, criados pelo [render.yaml](render.yaml); atualizações entram no ar com Manual Deploy/Sync |
| Bancos `salas_db` e `reservas_db` | [TiDB Cloud](https://tidbcloud.com) Starter (compatível com MySQL, conexão TLS) |

| Serviço | URL |
|---|---|
| Frontend + API Gateway | https://reservasalas-web.onrender.com |
| Salas | https://reservasalas-salas.onrender.com |
| Reservas | https://reservasalas-reservas.onrender.com |

As senhas do banco ficam só no painel do Render (variáveis `DB_HOST`, `DB_USER` e `DB_PASSWORD`), nunca no Git.

## Como contribuir (para o colega)

O passo a passo completo está no [GUIA-COLEGA.md](GUIA-COLEGA.md). O mais importante:

* O professor exige controle de versão. **Não envie arquivos pela interface do site do GitHub**, porque isso tira pontos. Use o Git pela linha de comando, pelo GitHub Desktop ou pelo VS Code.
* Trabalhe só nas suas pastas (`servico-usuarios/` e `servico-recursos/`) e faça commits pequenos e frequentes, com o seu nome.

Para o relatório, a listagem de commits de todos os integrantes sai com:

```bash
git log --pretty=format:"%h | %an | %ad | %s" --date=short
```
