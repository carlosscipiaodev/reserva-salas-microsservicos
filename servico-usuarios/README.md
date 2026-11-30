# Serviço de Usuários (a fazer pelo colega)

**Responsável:** Victor Hugo ([@stopzx](https://github.com/stopzx))
**Linguagem:** qualquer uma, **menos JavaScript/TypeScript** (o Carlos já usa JavaScript). Por exemplo: Java (Spring Boot), Python (Flask/FastAPI), C# (.NET), Go, PHP.
**Porta:** `3003`
**Banco de dados:** próprio (ex.: `usuarios_db`), separado dos bancos de Salas e Reservas.

No sistema original em Java, este serviço corresponde às classes `Usuario`, `Aluno`, `Professor`, `Administrador` e `TipoUsuario` (`ALUNO`, `PROFESSOR`, `ADMINISTRADOR`).

## O que os outros serviços esperam daqui

Para o Serviço de Reservas e o frontend funcionarem com o seu serviço, ele precisa ter pelo menos:

| Método | Rota | Resposta |
|---|---|---|
| GET | `/saude` | `200 { "servico": "usuarios", "status": "ok" }` |
| GET | `/usuarios` | `200 [ { "id", "nome", "email", "tipo", "ativo" }, ... ]` |
| GET | `/usuarios/:id` | `200 { "id", "nome", "email", "tipo", "ativo" }` ou `404` se não existir |

Regras importantes:

* O `id` pode ser número ou texto. O Serviço de Reservas guarda como texto.
* Se `ativo` vier `false`, o Serviço de Reservas recusa a reserva com `403`.
* **Nunca devolva a senha** nas respostas.
* Responda com JSON (`Content-Type: application/json`).

Endpoints sugeridos no diagrama, para completar o serviço:

| Método | Rota | Descrição |
|---|---|---|
| POST | `/usuarios` | cadastrar usuário |
| PUT | `/usuarios/:id` | atualizar cadastro |
| POST | `/auth/login` | login (`{ email, senha }`), responde `{ id, nome, tipo }` ou `401` |
| POST | `/auth/recuperar` | recuperar senha |

## Como ligar no resto do sistema

1. Suba o seu serviço na porta 3003.
2. No `servico-reservas/.env`, descomente `USUARIOS_URL=http://localhost:3003`. Sem essa linha, Reservas pula a validação do usuário.
3. O gateway (`frontend/server.js`) já encaminha `/api/usuarios` e `/api/auth` para `http://localhost:3003`.
4. Quando o serviço estiver no ar, a aba **Usuários e Recursos** lista os usuários e o formulário de reserva troca o campo de texto por uma lista para escolher o usuário.

A especificação completa está em [AGENTS.md](../AGENTS.md), seção 4. Substitua este README pelo do seu serviço quando começar, explicando como instalar e rodar.
