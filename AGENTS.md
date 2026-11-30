# Instruções para assistentes de IA (Claude, ChatGPT/Codex, Copilot, Cursor, Gemini...)

Leia este arquivo inteiro antes de mexer em qualquer coisa. Ele explica o projeto, o que já está pronto,
o que falta fazer e as regras do professor. O guia para humanos está em [GUIA-COLEGA.md](GUIA-COLEGA.md).

## 1. Contexto

Trabalho 4 de Arquitetura de Sistemas: transformar o sistema **Gerenciamento e Reserva de Salas**
(antes um monólito Java: https://github.com/carlosscipiaodev/Gerenciamento-e-Reserva-de-Salas-)
em **microsserviços**. A equipe tem 2 integrantes e usa este repositório como **monorepo**.

### Requisitos do professor (valem para a nota)

1. Repositório público no GitHub (este). Todos os integrantes são colaboradores.
2. Controle de versão obrigatório: commits pela linha de comando, GitHub Desktop ou VS Code.
   **Enviar arquivos pela interface do site do GitHub tira pontos.**
3. Cada integrante cria **pelo menos dois microsserviços** (se possível, um **provedor** e um **consumidor**).
   * Cada integrante usa uma **linguagem de programação diferente**.
   * Cada serviço tem **o próprio banco de dados**.
4. Um frontend (pode ser um HTML único) que conecta todos os serviços. Os serviços pertencem ao mesmo contexto.
5. A aplicação precisa estar **implantada na nuvem**.
6. Entrega **individual**: relatório em PDF + vídeo no YouTube (detalhes na seção 7).

## 2. Divisão e situação atual

| Pasta | Serviço | Responsável | Linguagem | Porta | Banco | Situação |
|---|---|---|---|---|---|---|
| `servico-salas/` | Salas (**provedor**) | Carlos | JavaScript (Node.js + Express) | 3001 | `salas_db` | ✅ pronto e na nuvem |
| `servico-reservas/` | Reservas (**consumidor**) | Carlos | JavaScript (Node.js + Express) | 3002 | `reservas_db` | ✅ pronto e na nuvem |
| `frontend/` | Página HTML + API Gateway | Carlos | JavaScript | 8080 | – | ✅ pronto e na nuvem |
| `servico-usuarios/` | Usuários (**provedor**) | **Victor Hugo (@stopzx)** | **qualquer uma, menos JavaScript/TypeScript** | 3003 | `usuarios_db` | ❌ a fazer |
| `servico-recursos/` | Recursos + Notificações (**consumidor**) | **Victor Hugo (@stopzx)** | a mesma do colega | 3004 | `recursos_db` | ❌ a fazer |

Se você é a IA do colega, **a sua tarefa é construir `servico-usuarios/` e `servico-recursos/`**.
Pergunte ao colega qual linguagem ele quer usar (Java/Spring Boot, Python/FastAPI ou Flask, C#/.NET, Go, PHP...)
caso ele ainda não tenha dito. Os dois serviços dele podem usar a mesma linguagem.

## 3. Regras de trabalho

* **Não altere** `servico-salas/`, `servico-reservas/` nem `frontend/`. Se precisar de algo ali, peça ao colega para falar com o Carlos.
  Exceções: a linha do colega na tabela "Equipe" do `README.md` e os serviços dele no `render.yaml`.
* Banco: **MySQL** (local ou TiDB Cloud na nuvem). Leia a conexão de variáveis de ambiente:
  `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL` (`true` na nuvem: TLS obrigatório).
  Crie o banco e as tabelas automaticamente ao iniciar (`CREATE DATABASE/TABLE IF NOT EXISTS`).
* Porta pela variável `PORT` (o Render define essa variável); padrão 3003 e 3004.
* Respostas sempre em JSON. Erros no formato `{ "erro": "mensagem" }` com status HTTP certo (400, 404, 409...).
* `GET /saude` em todo serviço, respondendo `200 { "servico": "<nome>", "status": "ok" }`.
* Senhas: guarde só o hash (bcrypt ou similar) e **nunca devolva senha** em resposta nenhuma.
* Nunca faça commit de `.env`, senhas ou chaves. Use `.env.example` com valores vazios.
* Git: commits pequenos e frequentes, mensagens em português, **com o nome e o e-mail do GitHub do colega**
  (o professor avalia a lista de commits de cada um). Faça `git pull` antes de `git push`.
  Não adicione linhas de coautoria de IA nos commits.
* Escreva um `README.md` dentro de cada pasta explicando como instalar, rodar e quais rotas existem.

## 4. Contratos que os serviços do Carlos já usam (obrigatório seguir)

Detalhes em `servico-usuarios/README.md` e `servico-recursos/README.md`. Resumo:

### Serviço de Usuários (3003), provedor

| Método | Rota | Resposta |
|---|---|---|
| GET | `/saude` | `{ "servico": "usuarios", "status": "ok" }` |
| GET | `/usuarios` | `[ { "id", "nome", "email", "tipo", "ativo" } ]` |
| GET | `/usuarios/:id` | `{ "id", "nome", "email", "tipo", "ativo" }` ou `404` |
| POST | `/usuarios` | cadastra `{ nome, email, senha, telefone?, tipo }`, responde `201` |
| PUT | `/usuarios/:id` | atualiza cadastro |
| POST | `/auth/login` | `{ email, senha }`, responde `200 { id, nome, tipo }` ou `401` |
| POST | `/auth/recuperar` | `{ email }`, simula o envio de recuperação de senha |

`tipo` é `ALUNO`, `PROFESSOR` ou `ADMINISTRADOR` (enum `TipoUsuario` do sistema Java).
O Serviço de Reservas recusa reservas de usuário com `"ativo": false`.

### Serviço de Recursos + Notificações (3004), consumidor

| Método | Rota | O que faz |
|---|---|---|
| GET | `/saude` | `{ "servico": "recursos", "status": "ok" }` |
| GET | `/recursos` | `[ { "id", "nome", "descricao", "tipo" } ]` (`tipo`: `PROJETOR`, `QUADRO`, `AR_CONDICIONADO`, `COMPUTADOR`, `OUTROS`) |
| POST | `/recursos` | cadastra recurso |
| POST | `/salas/:id/recursos` | vincula recurso a uma sala. **Consome o Serviço de Salas**: `GET {SALAS_URL}/salas/:id` (404 = sala não existe) |
| GET | `/salas/:id/recursos` | recursos de uma sala |
| POST | `/notificacoes` | recebe `{ tipo, usuarioId, reservaId, mensagem }` do Serviço de Reservas, **consome o Serviço de Usuários** (`GET {USUARIOS_URL}/usuarios/:id`) para pegar o e-mail, grava a notificação e responde `201` |
| GET | `/notificacoes?usuarioId=` | lista notificações enviadas |

Variáveis extras do Serviço de Recursos: `SALAS_URL` e `USUARIOS_URL`.

## 5. Testar junto com o resto do sistema (local)

Requisito: Node.js 20.12+ para os serviços do Carlos.

```bash
cd servico-salas && npm install && npm start        # 3001 (sobe um MySQL embutido sozinho)
cd servico-reservas && npm install && npm start     # 3002
cd frontend && npm start                            # 8080 -> abrir http://localhost:8080
```

Para o Serviço de Reservas usar os serviços do colega, crie `servico-reservas/.env` com:

```
USUARIOS_URL=http://localhost:3003
NOTIFICACOES_URL=http://localhost:3004
```

O gateway (`frontend/server.js`) já encaminha `/api/usuarios`, `/api/auth`, `/api/recursos`,
`/api/notificacoes` e `/api/salas/:id/recursos` para as portas 3003 e 3004.
No topo da página, os indicadores ficam verdes quando `GET /saude` responde.

## 6. Nuvem (Render + TiDB Cloud)

Os serviços do Carlos estão publicados no **Render** (plano grátis), configurados pelo `render.yaml` na raiz.
O banco é um cluster **TiDB Cloud** (compatível com MySQL, porta 4000, TLS obrigatório), na conta do Carlos.

Para publicar os serviços do colega:

1. Crie um `Dockerfile` em cada pasta (`servico-usuarios/` e `servico-recursos/`). O servidor deve escutar
   em `0.0.0.0` na porta da variável `PORT`.
2. Adicione os serviços no fim do `render.yaml`, seguindo este modelo:

   ```yaml
     - type: web
       name: reservasalas-usuarios
       runtime: docker
       plan: free
       region: virginia
       rootDir: servico-usuarios
       dockerfilePath: ./Dockerfile
       healthCheckPath: /saude
       envVars:
         - key: DB_HOST
           sync: false
         - key: DB_PORT
           value: "4000"
         - key: DB_USER
           sync: false
         - key: DB_PASSWORD
           sync: false
         - key: DB_SSL
           value: "true"
         - key: DB_NAME
           value: usuarios_db
   ```

   Para `reservasalas-recursos`, use `DB_NAME=recursos_db` e acrescente
   `SALAS_URL=https://reservasalas-salas.onrender.com` e `USUARIOS_URL=https://reservasalas-usuarios.onrender.com`.
3. Faça commit e push e **avise o Carlos**. O Render está ligado ao repositório pelo link público (sem publicação
   automática): o Carlos abre o Blueprint `reserva-salas` no Render e clica em **Manual Sync** para criar os serviços novos.
   Mudanças de código também só entram no ar depois de um **Manual Deploy** do serviço.
4. O Carlos preenche as variáveis secretas (`DB_HOST`, `DB_USER`, `DB_PASSWORD`) no painel do Render
   e liga os serviços: `USUARIOS_URL` e `NOTIFICACOES_URL` em `reservasalas-reservas`;
   `USUARIOS_URL` e `RECURSOS_URL` em `reservasalas-web`.

Endereços na nuvem:

| Serviço | URL |
|---|---|
| Frontend | https://reservasalas-web.onrender.com |
| Salas | https://reservasalas-salas.onrender.com |
| Reservas | https://reservasalas-reservas.onrender.com |
| Usuários (colega) | https://reservasalas-usuarios.onrender.com |
| Recursos (colega) | https://reservasalas-recursos.onrender.com |

No plano grátis, cada serviço "dorme" após 15 minutos sem uso e leva até 1 minuto para acordar.
Antes de gravar o vídeo, abra o frontend e espere os indicadores ficarem verdes.

## 7. Entregas individuais (cada integrante faz as suas)

### Relatório completo em PDF (envio individual: cada integrante mostra o que fez)

Precisa conter **todos** os requisitos do trabalho:

1. Lista de membros da equipe.
2. Endereço do repositório público: https://github.com/carlosscipiaodev/reserva-salas-microsservicos
3. Listagem de commits de **todos** os integrantes:
   `git log --pretty=format:"%h | %an | %ad | %s" --date=short`
4. Diagrama dos microsserviços (`docs/diagrama-microsservicos.pdf`; o colega deve atualizar a parte dele se mudar algo).
5. Os microsserviços do integrante: linguagem, banco, qual é provedor e qual é consumidor.
6. As rotas (endpoints) que o integrante criou, com a finalidade de cada uma.
7. O frontend conectando todos os serviços (prints).
8. A implantação na nuvem (URLs e prints do Render/TiDB).
9. O link do vídeo no YouTube.

### Vídeo (1 a 5 minutos, YouTube "Não listado", link no relatório)

Roteiro mínimo exigido pelo professor:

1. Objetivo do sistema.
2. Arquitetura de microsserviços (mostrar o diagrama).
3. Tecnologias e linguagens usadas.
4. A contribuição individual: quais microsserviços o integrante fez.
5. Demonstração da aplicação funcionando e da **comunicação entre os serviços**.
6. As rotas criadas: a finalidade de cada uma, por que foram necessárias, e por que outras rotas possíveis
   foram consideradas desnecessárias ou não foram criadas.
7. A **implantação na nuvem** (mostrar o Render e o sistema rodando pela URL pública).

Link privado ou indisponível impede a avaliação: confira se o vídeo abre numa janela anônima.

## 8. Checklist do colega

- [ ] Aceitar o convite de colaborador e clonar o repositório
- [ ] Escolher a linguagem (não pode ser JavaScript/TypeScript)
- [ ] `servico-usuarios/`: rotas da seção 4, MySQL próprio, `GET /saude`, README
- [ ] `servico-recursos/`: rotas da seção 4, consumindo Salas e Usuários, MySQL próprio, `GET /saude`, README
- [ ] Testar localmente com os serviços do Carlos e o frontend (seção 5)
- [ ] `Dockerfile` nos dois serviços e entradas no `render.yaml` (seção 6); avisar o Carlos
- [ ] Preencher nome, GitHub e linguagem na tabela "Equipe" do `README.md`
- [ ] Gravar o vídeo e publicar como "Não listado"
- [ ] Montar e enviar o relatório individual em PDF
