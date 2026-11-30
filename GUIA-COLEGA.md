# Guia do colega: o que fazer, passo a passo

Oi! Este repositório é o nosso Trabalho 4 (Reserva de Salas em microsserviços). A minha parte (Salas, Reservas,
frontend e a nuvem) já está pronta. Aqui está tudo o que falta para a **sua parte**.

## Resumo em 30 segundos

* Você faz **2 microsserviços**: **Usuários** (pasta `servico-usuarios/`) e **Recursos + Notificações** (pasta `servico-recursos/`).
* Linguagem: **qualquer uma, menos JavaScript/TypeScript** (eu já uso JS). Sugestões: Python (FastAPI/Flask), Java (Spring Boot), C#.
* Cada serviço tem o **próprio banco MySQL**.
* As rotas que os meus serviços esperam estão definidas em [AGENTS.md](AGENTS.md), seção 4. Siga essas rotas para tudo se encaixar.
* Tudo vai pro GitHub **pelo Git** (terminal, VS Code ou GitHub Desktop). **Nunca envie arquivos pelo site do GitHub**: o professor tira pontos.

## Passo 1: preparar o ambiente

1. Aceite o convite de colaborador que chegou no seu e-mail/GitHub.
2. Instale: [Git](https://git-scm.com), [VS Code](https://code.visualstudio.com), [Node.js](https://nodejs.org) (para rodar os meus serviços) e a linguagem que você escolher.
3. Clone o repositório e configure seu nome (os commits precisam aparecer com o **seu** nome):

```bash
git clone https://github.com/carlosscipiaodev/reserva-salas-microsservicos.git
cd reserva-salas-microsservicos
git config user.name "Seu Nome"
git config user.email "seu-email-do-github@exemplo.com"
```

## Passo 2: usando IA (Claude, ChatGPT, Copilot, Cursor, Gemini...)

O arquivo [AGENTS.md](AGENTS.md) foi feito **para a IA ler**. Ele tem o contexto do trabalho, as regras do professor,
as rotas obrigatórias, como publicar na nuvem e o que entregar.

* **Claude Code, Codex, Cursor e Copilot (VS Code)** leem esse arquivo sozinhos quando você abre a pasta do projeto.
* **Em qualquer outra IA** (ChatGPT no site, Gemini...), cole o conteúdo do `AGENTS.md` e depois este pedido:

> Leia as instruções acima. Eu sou o colega do Carlos. Quero fazer os meus dois microsserviços
> (servico-usuarios e servico-recursos) em **[SUA LINGUAGEM]** com MySQL, seguindo exatamente as rotas da seção 4.
> Vá por partes: primeiro o Serviço de Usuários completo e testado, depois o de Recursos + Notificações.
> Me diga os comandos para testar cada parte e me lembre de fazer commit a cada etapa.

Dicas:
* Peça uma coisa de cada vez e teste antes de seguir.
* Faça **commit a cada parte que funcionar** (o professor vai ver a lista de commits de cada um):

```bash
git pull
git add servico-usuarios
git commit -m "feat(usuarios): cadastro e listagem de usuários"
git push
```

## Passo 3: testar junto com os meus serviços (no seu PC)

Abra 3 terminais e rode os meus serviços (só precisa do Node.js; o MySQL deles sobe sozinho):

```bash
cd servico-salas
npm install
npm start
```

```bash
cd servico-reservas
npm install
npm start
```

```bash
cd frontend
npm start
```

Abra http://localhost:8080. Com os seus serviços rodando nas portas **3003** e **3004**, os indicadores do topo ficam verdes
e a aba **Usuários e Recursos** mostra os seus dados. Para o Serviço de Reservas validar o usuário e mandar notificações,
crie o arquivo `servico-reservas/.env` com:

```
USUARIOS_URL=http://localhost:3003
NOTIFICACOES_URL=http://localhost:3004
```

## Passo 4: nuvem

Os meus serviços estão no **Render** e o banco está no **TiDB Cloud** (MySQL na nuvem). Você não precisa criar conta:

1. Crie um `Dockerfile` em cada uma das suas pastas (peça para a IA; ela sabe pelo `AGENTS.md`, seção 6).
2. Adicione os seus 2 serviços no final do arquivo `render.yaml`, usando o modelo do `AGENTS.md`.
3. Faça commit, push e **me avise**. Eu sincronizo o Render (ele não publica sozinho a cada push), coloco a senha do banco e ligo os seus serviços aos meus.

## Passo 5: suas entregas (individuais)

### Vídeo (de 1 a 5 minutos), no YouTube como "Não listado"

Mostre, nesta ordem:
1. O objetivo do sistema.
2. A arquitetura de microsserviços (o diagrama).
3. As tecnologias e linguagens usadas.
4. **A sua contribuição**: os seus dois microsserviços.
5. A aplicação funcionando e **a comunicação entre os serviços** (ex.: fazer uma reserva e mostrar a notificação chegando no seu serviço).
6. **As suas rotas**: para que serve cada uma, por que foi necessária, e quais outras rotas você achou desnecessárias e por quê.
7. **A implantação na nuvem** (o Render e o site abrindo pela URL pública).

Teste o link numa janela anônima: se o link estiver privado ou fora do ar, o professor não consegue avaliar.

### Relatório completo em PDF (envio individual: cada um mostra o que fez)

Precisa ter **todos** os requisitos do trabalho:
1. Lista de membros da equipe.
2. Link do repositório: https://github.com/carlosscipiaodev/reserva-salas-microsservicos
3. Lista de commits de **todos** os integrantes (comando abaixo).
4. Diagrama dos microsserviços (`docs/diagrama-microsservicos.pdf`).
5. Os seus microsserviços: linguagem, banco, qual é o provedor e qual é o consumidor.
6. As suas rotas e a finalidade de cada uma.
7. Prints do frontend conectando todos os serviços.
8. A implantação na nuvem (URLs e prints).
9. O link do seu vídeo no YouTube.

```bash
git log --pretty=format:"%h | %an | %ad | %s" --date=short
```

## Checklist

- [ ] Aceitei o convite e clonei o repositório
- [ ] Escolhi a linguagem e preenchi minha linha na tabela "Equipe" do `README.md`
- [ ] Serviço de Usuários pronto (porta 3003, banco `usuarios_db`)
- [ ] Serviço de Recursos + Notificações pronto (porta 3004, banco `recursos_db`)
- [ ] Testei tudo junto em http://localhost:8080
- [ ] `Dockerfile` e `render.yaml` prontos, avisei o Carlos
- [ ] Vídeo gravado e publicado como "Não listado"
- [ ] Relatório em PDF enviado
