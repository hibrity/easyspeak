# EasySpeak

EasySpeak é um mensageiro web completo de uso geral, com chat em tempo real, envio de áudio, imagens e arquivos, além de chamadas de voz e vídeo com WebRTC nativo.

## Stack

- Frontend: React, TypeScript, Vite e Tailwind CSS
- Backend: Node.js, Express e Socket.io
- Armazenamento: memória no servidor
- Chamadas: WebRTC nativo com STUN público gratuito

## Recursos

- Cadastro e login com nome de exibição, usuário e senha
- Login rápido com conta de demonstração
- Lista automática de usuários e presença online/offline
- Mensagens de texto com horário e status enviado/lido
- Indicador de digitando em tempo real
- Gravação de áudio pelo microfone
- Envio de imagens e arquivos locais
- Ligações de voz e vídeo com sinalização Socket.io
- Toque de chamada gerado com Web Audio API
- Controles de microfone, câmera e encerramento da chamada

## Executando localmente

```bash
npm install
npm run dev
```

O frontend estará em `http://localhost:5173` e o backend em `http://localhost:3000`.

Para testar em duas abas:

1. Abra `http://localhost:5173` em duas abas ou janelas.
2. Em cada uma, clique em **Teste rápido** para criar uma conta de demonstração diferente.
3. Selecione o outro usuário na lista de contatos.
4. Envie mensagens, áudio, imagens ou inicie uma chamada.

O microfone e a câmera exigem permissão do navegador. Em produção, use HTTPS; em desenvolvimento local, `localhost` é considerado ambiente seguro.

## Build e execução de produção

```bash
npm run build
npm start
```

O servidor Express passa a servir o frontend e o Socket.io na mesma origem, em `http://localhost:3000`.

## Verificações

```bash
npm test
npm run typecheck
npm run build
```

## Armazenamento e chamadas

Usuários, sessões e mensagens ficam apenas em memória e são perdidos quando o servidor reinicia. Não são necessários bancos externos, serviços pagos ou chaves de API.

As chamadas usam somente `RTCPeerConnection` e os servidores STUN públicos `stun:stun.l.google.com:19302` e `stun:stun1.l.google.com:19302`. Para chamadas entre redes com NAT restritivo, pode ser necessário configurar um servidor TURN.
