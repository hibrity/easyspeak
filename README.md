# EasySpeak

EasySpeak é um mensageiro web 100% frontend/estático, com conversas P2P, áudio, imagens comprimidas e chamadas de voz e vídeo via WebRTC.

## Arquitetura

- Frontend: React, TypeScript, Vite e Tailwind CSS
- Conexões P2P: PeerJS com o servidor público `0.peerjs.com`
- WebRTC: `RTCPeerConnection` e STUN público do Google
- Perfil, contatos e histórico: `localStorage` do navegador
- Sem backend Node.js, sem banco externo e sem chaves de API

## Recursos

- Perfil com nome de exibição e `@usuario` único usado como ID PeerJS
- Perfil persistente no navegador; ao reabrir, a última conversa é restaurada automaticamente
- Copia de `@usuario` e link de convite
- Adição de contatos pelo `@usuario`
- Chat P2P com texto, horário, status lido e indicador de digitando
- Status online/offline pelo canal de dados
- Gravação de áudio pelo microfone com player no chat
- Envio de imagens locais comprimidas
- Chamadas de voz e vídeo com PeerJS `MediaConnection`
- Toque de chamada gerado com Web Audio API
- Tela de chamada com vídeo remoto, miniatura local, cronômetro e controles

## Executando localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`.

## Build para GitHub Pages

```bash
npm run build
npm run preview
```

O `vite.config.ts` usa `base: './'`, então o conteúdo de `dist/` pode ser publicado diretamente no GitHub Pages sem problemas de rota.

## Rede e signaling

- Os IDs PeerJS internos usam o prefixo `easyspeak-`; a interface exibe somente `@usuario`.
- O PeerJS usa `debug: 2` e `pingInterval: 5000` para manter a conexão viva.
- São configurados STUN do Google, STUN global do Twilio e reconexão automática.
- Para usar TURN OpenRelay, defina `VITE_TURN_USERNAME` e `VITE_TURN_CREDENTIAL` no build. As credenciais não ficam fixadas no repositório.
- A barra de status mostra `Conectado como @usuario` ou `Reconectando...`.

## Teste P2P entre dois usuários

Como o perfil é salvo no `localStorage` da mesma origem, use dois navegadores ou uma janela anônima para testar com dois usuários diferentes:

1. Crie um perfil em cada navegador.
2. Copie o `@usuario` ou o link de convite de um deles.
3. Adicione esse `@usuario` como contato no outro.
4. Abra a conversa e envie mensagens, imagens ou áudios.

O PeerJS precisa de internet para a signaling inicial; depois, dados e mídia trafegam diretamente entre os navegadores quando a conexão P2P é estabelecida.

## Chamadas

As chamadas usam microfone e câmera do navegador e exigem permissão. Em produção, use HTTPS; o GitHub Pages já fornece HTTPS. Para chamadas entre redes com NAT restritivo, pode ser necessário um servidor TURN.

## APK e PWA

O build estático em `dist/` pode ser empacotado futuramente com Capacitor ou usado como base de PWA, sem alterações no backend porque não existe backend.

## Verificações

```bash
npm test
npm run typecheck
npm run build
```

Perfis, contatos e mensagens ficam apenas no navegador e podem ser apagados ao limpar os dados do site. Imagens e áudios em `localStorage` também estão sujeitos à quota do navegador.
