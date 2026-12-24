# EasySpeak

Chat web geral para conversas individuais e grupos, integrado ao servidor [Tinode](https://github.com/tinode/chat).

## Stack

- React + TypeScript + Vite
- Tinode SDK para WebSocket, autenticação e mensagens
- PostgreSQL + Tinode via Docker Compose

## Executando localmente

```bash
npm install
cp .env.example .env
docker compose up -d
npm run dev
```

Abra `http://localhost:5173`. O servidor Tinode fica disponível em `http://localhost:6060`.

## Licença

O servidor Tinode usa GPLv3; o SDK JavaScript usa Apache 2.0. Verifique as obrigações da licença antes de distribuir ou comercializar o produto.
