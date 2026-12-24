import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { maxHttpBufferSize: 8 * 1024 * 1024 });
const PORT = 3000;

const users = new Map();
const usersByUsername = new Map();
const sessions = new Map();
const messages = [];
const userSockets = new Map();

app.use(express.json({ limit: '8mb' }));

function publicUser(user) {
  return { id: user.id, username: user.username, displayName: user.displayName };
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 64).toString('hex') };
}

function verifyPassword(user, password) {
  const { hash } = hashPassword(password, user.salt);
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.passwordHash, 'hex'));
}

function createSession(userId) {
  const token = randomUUID();
  sessions.set(token, userId);
  return token;
}

function createUser({ displayName, username, password }) {
  const cleanName = String(displayName || '').trim();
  const cleanUsername = String(username || '').trim().replace(/^@/, '').toLowerCase();
  const cleanPassword = String(password || '');
  if (!cleanName || cleanName.length > 60) {
    throw new Error('Informe um nome de exibição válido.');
  }
  if (!/^[a-z0-9_.-]{3,32}$/.test(cleanUsername)) {
    throw new Error('O usuário deve ter de 3 a 32 caracteres: letras, números, _, . ou -.');
  }
  if (cleanPassword.length < 4) {
    throw new Error('A senha deve ter pelo menos 4 caracteres.');
  }
  if (usersByUsername.has(cleanUsername)) {
    throw new Error('Este nome de usuário já está em uso.');
  }
  const { salt, hash } = hashPassword(cleanPassword);
  const user = {
    id: randomUUID(),
    username: cleanUsername,
    displayName: cleanName,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  users.set(user.id, user);
  usersByUsername.set(cleanUsername, user.id);
  return user;
}

function createMessage(from, payload) {
  const to = payload?.to;
  if (!to || !users.has(to)) {
    throw new Error('Destinatário inválido.');
  }
  const kind = payload?.kind || 'text';
  const message = {
    id: randomUUID(),
    from,
    to,
    kind,
    createdAt: new Date().toISOString(),
    status: 'sent',
  };
  if (kind === 'text') {
    const text = String(payload.text || '').trim();
    if (!text || text.length > 4000) {
      throw new Error('Mensagem de texto inválida.');
    }
    message.text = text;
  } else if (['image', 'audio', 'file'].includes(kind)) {
    if (typeof payload.dataUrl !== 'string' || !payload.dataUrl.startsWith('data:')) {
      throw new Error('Arquivo inválido.');
    }
    message.dataUrl = payload.dataUrl;
    message.name = String(payload.name || 'arquivo');
    message.mimeType = String(payload.mimeType || 'application/octet-stream');
  } else {
    throw new Error('Tipo de mensagem inválido.');
  }
  return message;
}

app.post('/api/auth/register', (req, res) => {
  try {
    const user = createUser(req.body);
    io.emit('users:changed');
    res.json({ token: createSession(user.id), user: publicUser(user) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body.username || '').trim().replace(/^@/, '').toLowerCase();
  const userId = usersByUsername.get(username);
  const user = userId ? users.get(userId) : null;
  if (!user || !verifyPassword(user, String(req.body.password || ''))) {
    res.status(401).json({ error: 'Usuário ou senha inválidos.' });
    return;
  }
  res.json({ token: createSession(user.id), user: publicUser(user) });
});

app.post('/api/auth/demo', (_req, res) => {
  const suffix = randomUUID().slice(0, 8);
  const user = createUser({
    displayName: `Teste ${suffix}`,
    username: `demo-${suffix}`,
    password: randomUUID(),
  });
  io.emit('users:changed');
  res.json({ token: createSession(user.id), user: publicUser(user) });
});

function authenticate(req, res, next) {
  const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
  const userId = sessions.get(token);
  if (!userId) {
    res.status(401).json({ error: 'Não autenticado.' });
    return;
  }
  req.userId = userId;
  next();
}

app.get('/api/users', authenticate, (_req, res) => {
  const result = [...users.values()]
    .filter((user) => user.id !== _req.userId)
    .map(publicUser);
  res.json(result);
});

app.get('/api/messages/:peerId', authenticate, (req, res) => {
  const peerId = req.params.peerId;
  const result = messages
    .filter((message) =>
      (message.from === req.userId && message.to === peerId) ||
      (message.from === peerId && message.to === req.userId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json(result);
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const userId = sessions.get(token);
  if (!userId) {
    next(new Error('unauthorized'));
    return;
  }
  socket.data.userId = userId;
  next();
});

io.on('connection', (socket) => {
  const userId = socket.data.userId;
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId).add(socket.id);
  socket.join(`user:${userId}`);
  socket.emit('presence:list', [...userSockets.keys()]);
  socket.broadcast.emit('presence', { userId, online: true });

  socket.on('message:send', (payload, ack) => {
    try {
      const message = createMessage(userId, payload);
      messages.push(message);
      io.to(`user:${message.from}`).to(`user:${message.to}`).emit('message:new', message);
      if (typeof ack === 'function') {
        ack({ ok: true, message });
      }
    } catch (error) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: error.message });
      }
    }
  });

  socket.on('messages:read', ({ peerId }) => {
    const messageIds = [];
    for (const message of messages) {
      if (message.from === peerId && message.to === userId && message.status === 'sent') {
        message.status = 'read';
        messageIds.push(message.id);
      }
    }
    if (messageIds.length > 0) {
      io.to(`user:${peerId}`).to(`user:${userId}`).emit('messages:read', { reader: userId, messageIds });
    }
  });

  socket.on('typing', ({ to }) => {
    if (to) {
      io.to(`user:${to}`).emit('typing', { from: userId });
    }
  });

  const relay = (event, name) => {
    socket.on(event, (payload) => {
      if (payload?.to) {
        io.to(`user:${payload.to}`).emit(name, { ...payload, from: userId });
      }
    });
  };
  relay('call-user', 'incoming-call');
  relay('call-accepted', 'call-accepted');
  relay('call-rejected', 'call-rejected');
  relay('ice-candidate', 'ice-candidate');
  relay('end-call', 'end-call');

  socket.on('disconnect', () => {
    const sockets = userSockets.get(userId);
    sockets?.delete(socket.id);
    if (sockets?.size === 0) {
      userSockets.delete(userId);
      io.emit('presence', { userId, online: false });
    }
  });
});

const distPath = path.join(__dirname, '..', 'dist');
if (existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) {
      next();
      return;
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

httpServer.listen(PORT, '127.0.0.1', () => {
  console.log(`EasySpeak server running at http://localhost:${PORT}`);
});
