import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import AuthScreen from './components/AuthScreen';
import CallPanel from './components/CallPanel';
import ChatWindow from './components/ChatWindow';
import Sidebar from './components/Sidebar';
import {
  clearSession,
  demoLogin,
  fetchMessages,
  fetchUsers,
  getStoredSession,
  login,
  register,
  saveSession,
  type Session,
} from './lib/api';
import { CallManager } from './lib/callManager';
import { createSocket } from './lib/socket';
import type { CallState, ChatMessage, User } from './lib/types';
import { fileToDataUrl } from './lib/utils';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [callState, setCallState] = useState<CallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const callManagerRef = useRef<CallManager | null>(null);
  const activeUserRef = useRef<User | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ocorreu um erro inesperado.');
    } finally {
      setBusy(false);
    }
  }

  async function startSession(nextSession: Session) {
    callManagerRef.current?.destroy();
    socketRef.current?.disconnect();
    const socket = createSocket(nextSession.token);
    socketRef.current = socket;
    const callManager = new CallManager(socket, nextSession.user, {
      onStateChange: setCallState,
      onLocalStream: setLocalStream,
      onRemoteStream: setRemoteStream,
      onError: setError,
    });
    callManagerRef.current = callManager;

    socket.on('presence:list', (ids: string[]) => setOnlineUsers(new Set(ids)));
    socket.on('presence', ({ userId, online }: { userId: string; online: boolean }) => {
      setOnlineUsers((previous) => {
        const next = new Set(previous);
        if (online) {
          next.add(userId);
        } else {
          next.delete(userId);
        }
        return next;
      });
    });
    socket.on('message:new', (message: ChatMessage) => {
      const active = activeUserRef.current;
      if (active && (message.from === active.id || message.to === active.id)) {
        setMessages((previous) => previous.some((item) => item.id === message.id) ? previous : [...previous, message]);
      }
      if (message.to === nextSession.user.id && active?.id === message.from) {
        socket.emit('messages:read', { peerId: message.from });
      }
    });
    socket.on('messages:read', ({ reader, messageIds }: { reader: string; messageIds: string[] }) => {
      if (activeUserRef.current?.id === reader) {
        setMessages((previous) => previous.map((message) =>
          messageIds.includes(message.id) ? { ...message, status: 'read' } : message));
      }
    });
    socket.on('typing', ({ from }: { from: string }) => {
      if (activeUserRef.current?.id === from) {
        setTyping(true);
        if (typingTimerRef.current) {
          window.clearTimeout(typingTimerRef.current);
        }
        typingTimerRef.current = window.setTimeout(() => setTyping(false), 2500);
      }
    });
    socket.on('users:changed', () => {
      void fetchUsers(nextSession.token).then(setUsers).catch((cause) => setError(cause.message));
    });
    socket.on('connect_error', (cause) => setError(cause.message));

    const userList = await fetchUsers(nextSession.token);
    setUsers(userList);
    setSession(nextSession);
    saveSession(nextSession);
  }

  useEffect(() => {
    const stored = getStoredSession();
    if (stored) {
      void run(() => startSession(stored));
    }
    return () => {
      callManagerRef.current?.destroy();
      socketRef.current?.disconnect();
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  function handleLogin(username: string, password: string) {
    void run(async () => {
      const nextSession = await login(username, password);
      await startSession(nextSession);
    });
  }

  function handleRegister(displayName: string, username: string, password: string) {
    void run(async () => {
      const nextSession = await register(displayName, username, password);
      await startSession(nextSession);
    });
  }

  function handleDemo() {
    void run(async () => {
      const nextSession = await demoLogin();
      await startSession(nextSession);
    });
  }

  function handleLogout() {
    callManagerRef.current?.destroy();
    socketRef.current?.disconnect();
    clearSession();
    setSession(null);
    setUsers([]);
    setActiveUser(null);
    activeUserRef.current = null;
    setMessages([]);
    setOnlineUsers(new Set());
    setCallState(null);
    setError(null);
  }

  function selectUser(user: User) {
    if (!session) {
      return;
    }
    activeUserRef.current = user;
    setActiveUser(user);
    setMessages([]);
    setTyping(false);
    void fetchMessages(session.token, user.id)
      .then((history) => {
        setMessages(history);
        socketRef.current?.emit('messages:read', { peerId: user.id });
      })
      .catch((cause) => setError(cause.message));
  }

  function backToUsers() {
    activeUserRef.current = null;
    setActiveUser(null);
    setMessages([]);
  }

  function sendText(text: string) {
    if (!activeUserRef.current || !socketRef.current) {
      return;
    }
    socketRef.current.emit('message:send', {
      to: activeUserRef.current.id,
      kind: 'text',
      text,
    }, (response: { ok: boolean; error?: string }) => {
      if (!response.ok) {
        setError(response.error || 'Falha ao enviar mensagem.');
      }
    });
  }

  async function sendFile(file: File, kind: 'image' | 'file') {
    if (!activeUserRef.current || !socketRef.current) {
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      socketRef.current.emit('message:send', {
        to: activeUserRef.current.id,
        kind,
        dataUrl,
        name: file.name,
        mimeType: file.type,
      }, (response: { ok: boolean; error?: string }) => {
        if (!response.ok) {
          setError(response.error || 'Falha ao enviar arquivo.');
        }
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao ler o arquivo.');
    }
  }

  async function sendAudio(blob: Blob) {
    if (!activeUserRef.current || !socketRef.current) {
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(blob);
      socketRef.current.emit('message:send', {
        to: activeUserRef.current.id,
        kind: 'audio',
        dataUrl,
        name: `audio-${Date.now()}.webm`,
        mimeType: blob.type || 'audio/webm',
      }, (response: { ok: boolean; error?: string }) => {
        if (!response.ok) {
          setError(response.error || 'Falha ao enviar áudio.');
        }
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao enviar áudio.');
    }
  }

  function sendTyping() {
    if (activeUserRef.current) {
      socketRef.current?.emit('typing', { to: activeUserRef.current.id });
    }
  }

  function startCall(callType: 'voice' | 'video') {
    if (!activeUserRef.current || !callManagerRef.current) {
      return;
    }
    void callManagerRef.current.startCall(activeUserRef.current, callType)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Falha ao iniciar chamada.'));
  }

  if (!session) {
    return (
      <AuthScreen
        busy={busy}
        error={error}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onDemo={handleDemo}
      />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-white">
      <aside className={`${activeUser ? 'hidden md:block' : 'block'} w-full shrink-0 border-r border-slate-800 md:w-80`}>
        <Sidebar
          currentUser={session.user}
          users={users}
          onlineUsers={onlineUsers}
          activeUser={activeUser}
          onSelectUser={selectUser}
          onLogout={handleLogout}
        />
      </aside>
      <main className={`${activeUser ? 'block' : 'hidden md:block'} min-w-0 flex-1`}>
        {activeUser ? (
          <ChatWindow
            currentUser={session.user}
            peer={activeUser}
            messages={messages}
            online={onlineUsers.has(activeUser.id)}
            typing={typing}
            onSendText={sendText}
            onSendFile={(file, kind) => void sendFile(file, kind)}
            onSendAudio={(blob) => void sendAudio(blob)}
            onTyping={sendTyping}
            onStartCall={startCall}
            onBack={backToUsers}
            onError={setError}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500 text-2xl font-black text-slate-950">ES</span>
            <h1 className="mt-6 text-3xl font-bold">Bem-vindo ao EasySpeak</h1>
            <p className="mt-2 max-w-md text-slate-400">Selecione um contato para conversar, enviar arquivos ou iniciar uma chamada de voz e vídeo.</p>
          </div>
        )}
      </main>
      <CallPanel
        call={callState}
        localStream={localStream}
        remoteStream={remoteStream}
        onAccept={() => void callManagerRef.current?.acceptCall()}
        onReject={() => callManagerRef.current?.rejectCall()}
        onEnd={() => callManagerRef.current?.endCall()}
        onToggleMicrophone={() => callManagerRef.current?.toggleMicrophone() || false}
        onToggleCamera={() => callManagerRef.current?.toggleCamera() || false}
      />
      {error && (
        <div className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200 shadow-xl">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">×</button>
        </div>
      )}
    </div>
  );
}
