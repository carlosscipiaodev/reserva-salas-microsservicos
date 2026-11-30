# Serviço de Recursos e Notificações (a fazer pelo colega)

**Responsável:** _(nome do colega)_
**Linguagem:** a mesma do Serviço de Usuários ou outra, **menos JavaScript/TypeScript**.
**Porta:** `3004`
**Banco de dados:** próprio (ex.: `recursos_db`).

No sistema original em Java, os recursos correspondem às classes `Recurso` e `RecursoTipo` (`PROJETOR`, `QUADRO`, `AR_CONDICIONADO`, `COMPUTADOR`, `OUTROS`).

## O que os outros serviços esperam daqui

| Método | Rota | Resposta / uso |
|---|---|---|
| GET | `/saude` | `200 { "servico": "recursos", "status": "ok" }` |
| GET | `/recursos` | `200 [ { "id", "nome", "descricao", "tipo" }, ... ]`, listado na aba **Usuários e Recursos** |
| POST | `/notificacoes` | recebe os avisos do Serviço de Reservas e responde `201` |

O Serviço de Reservas envia para `POST /notificacoes` um JSON assim:

```json
{
  "tipo": "RESERVA_CRIADA",
  "usuarioId": "1",
  "reservaId": 12,
  "mensagem": "Reserva da sala Auditório Central em 2026-12-01, 08:00–10:00 (pendente de confirmação)."
}
```

`tipo` pode ser `RESERVA_CRIADA`, `RESERVA_CONFIRMADA` ou `RESERVA_CANCELADA`. O serviço pode guardar a notificação no banco e, se quiser, buscar o e-mail do usuário no Serviço de Usuários para "enviar" a mensagem (um log já serve).

Endpoints sugeridos no diagrama:

| Método | Rota | Descrição |
|---|---|---|
| POST | `/recursos` | cadastrar recurso |
| POST | `/salas/:id/recursos` | vincular recurso a uma sala (o gateway já manda essa rota para cá) |
| GET | `/salas/:id/recursos` | recursos de uma sala |

## Como ligar no resto do sistema

1. Suba o serviço na porta 3004.
2. No `servico-reservas/.env`, descomente `NOTIFICACOES_URL=http://localhost:3004`.
3. O gateway já encaminha `/api/recursos`, `/api/notificacoes` e `/api/salas/:id/recursos` para `http://localhost:3004`.

Substitua este README pelo do seu serviço quando começar.
