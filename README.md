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

## Configuração de chaves

O Tinode utiliza um par de valores:

- **API key**: configurada no cliente web.
- **HMAC salt**: configurado no servidor Tinode.

Gere os valores localmente com o utilitário oficial do Tinode:

```bash
git clone https://github.com/tinode/chat.git
cd chat
go run ./keygen
```

O utilitário exibirá a `API key` e o `HMAC salt`. Preencha os arquivos de configuração locais:

```bash
cp .env.example .env
cp .env.server.example .env.server
```

```dotenv
# .env
VITE_TINODE_URL=http://localhost:6060
VITE_TINODE_API_KEY=<api-key-gerada>
```

```dotenv
# .env.server
API_KEY_SALT=<hmac-salt-gerado>
```

Os arquivos `.env` e `.env.server` estão ignorados pelo Git e pelo Docker. Não versione credenciais reais.

## Executando localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`.

## Executando com Docker

Configure `.env` e `.env.server` como descrito acima e execute:

```bash
docker compose up --build
```

O chat ficará em `http://localhost:5173` e o Tinode em `http://localhost:6060`.

Para usar em outro servidor, altere `VITE_TINODE_URL` para o endereço público do Tinode antes de buildar a imagem.

## GitHub Pages

O workflow `.github/workflows/pages.yml` gera e publica o site quando há uma alteração no `main`.

Configure no GitHub:

- Variável de repositório `VITE_TINODE_URL` com a URL do servidor.
- Secret de repositório `VITE_TINODE_API_KEY` com a chave de API.

O `API_KEY_SALT` permanece somente no servidor Tinode e não deve ser configurado no GitHub Actions.

## Verificações

```bash
npm test
npm run typecheck
npm run build
```

## Licença e produção

O servidor Tinode usa GPLv3; o SDK JavaScript usa Apache 2.0. Verifique as obrigações da licença antes de distribuir ou comercializar o produto.

Para produção, configure TLS, credenciais de banco seguras, backups, monitoramento e os serviços STUN/TURN necessários para chamadas de voz e vídeo.
