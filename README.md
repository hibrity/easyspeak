# EasySpeak

EasySpeak é um chat web geral para conversas individuais e grupos, integrado ao servidor [Tinode](https://github.com/tinode/chat).

## Funcionalidades

- Cadastro e login no Tinode
- Busca de usuários
- Conversas individuais e grupos
- Histórico de mensagens
- Envio e recebimento em tempo real via WebSocket
- Layout responsivo para desktop e celular

## Stack

- React + TypeScript + Vite
- Tinode SDK JavaScript
- PostgreSQL + Tinode via Docker Compose
- Nginx para servir o build de produção

## Configuração

Copie o arquivo de exemplo e preencha a chave de API válida para o seu servidor Tinode:

```bash
cp .env.example .env
```

```dotenv
VITE_TINODE_URL=http://localhost:6060
VITE_TINODE_API_KEY=sua-chave-api-aqui
```

A chave de API pode ser gerada com a utility `keygen` do Tinode. Não versione credenciais reais no repositório.

## Executando localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`.

## Executando com Docker

```bash
cp .env.example .env
docker compose up --build
```

O chat ficará em `http://localhost:5173` e o Tinode em `http://localhost:6060`.

Para usar em outro servidor, altere `VITE_TINODE_URL` para o endereço público do Tinode antes de buildar a imagem.

## GitHub Pages

O workflow `.github/workflows/pages.yml` gera e publica o site quando há uma alteração no `main`.

Para usar um servidor Tinode próprio no site publicado, configure no GitHub:

- Variável de repositório `VITE_TINODE_URL` com a URL do servidor.
- Secret de repositório `VITE_TINODE_API_KEY` com a chave de API.

Sem essas configurações, o site usa o sandbox do Tinode como endereço padrão e permite informar a chave na tela de login.

## Verificações

```bash
npm test
npm run typecheck
npm run build
```

## Licença e produção

O servidor Tinode usa GPLv3; o SDK JavaScript usa Apache 2.0. Verifique as obrigações da licença antes de distribuir ou comercializar o produto.

Para produção, configure TLS, credenciais de banco seguras, backups, monitoramento e os serviços STUN/TURN necessários para chamadas de voz e vídeo.
