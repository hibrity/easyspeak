import { useEffect, useRef, useState } from 'react';
import type { DataConnection, Peer } from 'peerjs';
import AuthScreen from './components/AuthScreen';
import CallPanel from './components/CallPanel';
import ChatWindow from './components/ChatWindow';
import Sidebar from './components/Sidebar';
import { CallManager } from './lib/callManager';
import { createPeer, peerIdForUsername, sanitizeUsername, usernameFromPeerId } from './lib/peer';
import {
  clearProfile,
  getContacts,
  getLastContactUsername,
  getMessages,
  getStoredProfile,
  saveContacts,
  saveLastContactUsername,
  saveMessages,
  saveProfile,
} from './lib/storage';
import type { CallState, ChatMessage, Contact, Profile } from './lib/types';
import { compressImage, createId, fileToDataUrl } from './lib/utils';

type PeerData =
  | { type: 'hello'; profile: Profile }
  | { type: 'typing' }
  | { type: 'read'; messageId: string }
  | { type: 'message'; message: ChatMessage };

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineContacts, setOnlineContacts] = useState<Set<string>>(new Set());
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signalStatus, setSignalStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [callState, setCallState] = useState<CallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const callManagerRef = useRef<CallManager | null>(null);
  const connectionsRef = useRef<Map<string, DataConnection>>(new Map());
  const profileRef = useRef<Profile | null>(null);
  const activeContactRef = useRef<Contact | null>(null);
  const peerReadyRef = useRef(false);
  const typingTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef(0);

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

  function schedulePeerReconnect(peer: Peer) {
    if (reconnectTimerRef.current || peerRef.current !== peer) {
      return;
    }
    const delay = Math.min(1000 * 2 ** reconnectAttemptsRef.current, 30000);
    reconnectAttemptsRef.current += 1;
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      if (peerRef.current !== peer) {
        return;
      }
      try {
        peer.reconnect();
      } catch {
        const currentProfile = profileRef.current;
        if (currentProfile && reconnectAttemptsRef.current >= 3) {
          startPeer(currentProfile, true);
        } else {
          schedulePeerReconnect(peer);
        }
      }
    }, delay);
  }

  function cleanupPeer() {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    reconnectAttemptsRef.current = 0;
    callManagerRef.current?.destroy();
    callManagerRef.current = null;
    connectionsRef.current.forEach((connection) => connection.close());
    connectionsRef.current.clear();
    const peer = peerRef.current;
    peerRef.current = null;
    peer?.destroy();
    peerReadyRef.current = false;
    setOnlineContacts(new Set());
  }

  function setupConnection(connection: DataConnection) {
    const username = usernameFromPeerId(connection.peer);
    connectionsRef.current.set(username, connection);
    connection.on('open', () => {
      setOnlineContacts((previous) => new Set(previous).add(username));
      if (profileRef.current) {
        connection.send({ type: 'hello', profile: profileRef.current });
      }
    });
    connection.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') {
        return;
      }
      handlePeerData(connection, raw as PeerData);
    });
    connection.on('close', () => {
      if (connectionsRef.current.get(username) === connection) {
        connectionsRef.current.delete(username);
        setOnlineContacts((previous) => {
          const next = new Set(previous);
          next.delete(username);
          return next;
        });
      }
    });
    connection.on('error', (cause) => {
      const message = String(cause.type) === 'peer-unavailable'
        ? 'Contato offline ou ainda não abriu o EasySpeak.'
        : cause.message || 'Erro na conexão P2P.';
      setError(message);
    });
  }

  function handlePeerData(connection: DataConnection, data: PeerData) {
    const currentProfile = profileRef.current;
    if (!currentProfile) {
      return;
    }
    const contactUsername = usernameFromPeerId(connection.peer);
    if (data.type === 'hello') {
      const displayName = data.profile?.displayName || contactUsername;
      setContacts((previous) => {
        const updated = previous.map((contact) =>
          contact.username === contactUsername ? { ...contact, displayName } : contact);
        saveContacts(currentProfile.username, updated);
        return updated;
      });
      setActiveContact((previous) => previous?.username === contactUsername
        ? { ...previous, displayName }
        : previous);
      return;
    }
    if (data.type === 'typing') {
      if (activeContactRef.current?.username === contactUsername) {
        setTyping(true);
        if (typingTimerRef.current) {
          window.clearTimeout(typingTimerRef.current);
        }
        typingTimerRef.current = window.setTimeout(() => setTyping(false), 2500);
      }
      return;
    }
    if (data.type === 'read') {
      setMessages((previous) => {
        const updated = previous.map((message) =>
          message.id === data.messageId ? { ...message, status: 'read' as const } : message);
        saveMessages(currentProfile.username, contactUsername, updated);
        return updated;
      });
      return;
    }
    if (data.type === 'message') {
      const message = data.message;
      setMessages((previous) => {
        if (previous.some((item) => item.id === message.id)) {
          return previous;
        }
        const updated = [...previous, message];
        saveMessages(currentProfile.username, contactUsername, updated);
        return updated;
      });
      connection.send({ type: 'read', messageId: message.id });
    }
  }

  function handleIncomingConnection(connection: DataConnection) {
    const username = usernameFromPeerId(connection.peer);
    setupConnection(connection);
    const currentProfile = profileRef.current;
    if (!currentProfile) {
      return;
    }
    const saved = getContacts(currentProfile.username);
    if (!saved.some((contact) => contact.username === username)) {
      const updated = [...saved, { username, displayName: username }];
      saveContacts(currentProfile.username, updated);
      setContacts(updated);
    }
  }

  function connectToContact(contact: Contact) {
    const peer = peerRef.current;
    if (!peer || !peerReadyRef.current) {
      return;
    }
    const existing = connectionsRef.current.get(contact.username);
    if (existing?.open) {
      return;
    }
    existing?.close();
    setupConnection(peer.connect(peerIdForUsername(contact.username), { reliable: true }));
  }

  function startPeer(nextProfile: Profile, activateImmediately: boolean) {
    cleanupPeer();
    setSignalStatus('connecting');
    profileRef.current = nextProfile;
    if (activateImmediately) {
      setProfile(nextProfile);
    }
    setContacts(getContacts(nextProfile.username));
    const peer = createPeer(nextProfile.username);
    peerRef.current = peer;
    const callManager = new CallManager(peer, nextProfile, {
      onStateChange: setCallState,
      onLocalStream: setLocalStream,
      onRemoteStream: setRemoteStream,
      onError: setError,
    });
    callManagerRef.current = callManager;
    peer.on('open', () => {
      reconnectAttemptsRef.current = 0;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      peerReadyRef.current = true;
      setSignalStatus('connected');
      saveProfile(nextProfile);
      setProfile(nextProfile);
      setError(null);
      const saved = getContacts(nextProfile.username);
      setContacts(saved);
      saved.forEach(connectToContact);
      const lastUsername = getLastContactUsername(nextProfile.username);
      const lastContact = saved.find((contact) => contact.username === lastUsername);
      if (lastContact) {
        selectContact(lastContact);
      }
    });
    peer.on('connection', handleIncomingConnection);
    peer.on('error', (peerError) => {
      const errorType = String(peerError.type);
      if (errorType === 'unavailable-id') {
        if (!activateImmediately) {
          profileRef.current = null;
          setError('Este @usuario já está em uso. Escolha outro nome de usuário.');
        } else if (profileRef.current) {
          setSignalStatus('reconnecting');
          const nextProfile = profileRef.current;
          if (reconnectTimerRef.current) {
            window.clearTimeout(reconnectTimerRef.current);
          }
          reconnectTimerRef.current = window.setTimeout(() => {
            if (profileRef.current === nextProfile) {
              startPeer(nextProfile, true);
            }
          }, 5000);
        }
        return;
      }
      if (errorType === 'peer-unavailable') {
        setError('Contato offline ou ainda não abriu o EasySpeak.');
        return;
      }
      setError(peerError.message);
      if (errorType === 'network' || errorType === 'server-error' || errorType === 'disconnected') {
        peerReadyRef.current = false;
        setSignalStatus('reconnecting');
        schedulePeerReconnect(peer);
      }
    });
    peer.on('disconnected', () => {
      peerReadyRef.current = false;
      setSignalStatus('reconnecting');
      try {
        peer.reconnect();
      } catch {
        schedulePeerReconnect(peer);
      }
    });
  }

  useEffect(() => {
    const stored = getStoredProfile();
    if (stored) {
      void run(async () => startPeer(stored, true));
    }
    return () => {
      cleanupPeer();
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  function handleProfileSubmit(displayName: string, username: string) {
    void run(async () => {
      const cleanUsername = sanitizeUsername(username);
      if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(cleanUsername)) {
        throw new Error('Use de 3 a 32 caracteres: letras, números, _ ou -.');
      }
      if (!displayName.trim()) {
        throw new Error('Informe seu nome de exibição.');
      }
      startPeer({ username: cleanUsername, displayName: displayName.trim() }, false);
    });
  }

  function handleChangeProfile() {
    cleanupPeer();
    clearProfile();
    profileRef.current = null;
    activeContactRef.current = null;
    setProfile(null);
    setContacts([]);
    setActiveContact(null);
    setMessages([]);
    setCallState(null);
    setError(null);
  }

  function selectContact(contact: Contact) {
    const currentProfile = profileRef.current;
    if (!currentProfile) {
      return;
    }
    activeContactRef.current = contact;
    setActiveContact(contact);
    saveLastContactUsername(currentProfile.username, contact.username);
    setTyping(false);
    setMessages(getMessages(currentProfile.username, contact.username));
    connectToContact(contact);
  }

  function backToContacts() {
    if (profileRef.current) {
      saveLastContactUsername(profileRef.current.username, null);
    }
    activeContactRef.current = null;
    setActiveContact(null);
    setMessages([]);
  }

  function addContact(username: string) {
    const currentProfile = profileRef.current;
    if (!currentProfile) {
      return;
    }
    const cleanUsername = sanitizeUsername(username);
    if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(cleanUsername)) {
      setError('Informe um @usuario válido.');
      return;
    }
    if (cleanUsername === currentProfile.username) {
      setError('Você não pode adicionar a si mesmo.');
      return;
    }
    const saved = getContacts(currentProfile.username);
    const existing = saved.find((contact) => contact.username === cleanUsername);
    if (existing) {
      selectContact(existing);
      return;
    }
    const contact = { username: cleanUsername, displayName: cleanUsername };
    const updated = [...saved, contact];
    saveContacts(currentProfile.username, updated);
    setContacts(updated);
    connectToContact(contact);
  }

  function sendPeerMessage(message: ChatMessage) {
    const currentProfile = profileRef.current;
    const contact = activeContactRef.current;
    if (!currentProfile || !contact) {
      return;
    }
    const connection = connectionsRef.current.get(contact.username);
    if (!connection?.open) {
      setError('Contato offline. Tente enviar novamente em instantes.');
      connectToContact(contact);
      return;
    }
    connection.send({ type: 'message', message });
    setMessages((previous) => {
      const updated = [...previous, message];
      saveMessages(currentProfile.username, contact.username, updated);
      return updated;
    });
  }

  function sendText(text: string) {
    const contact = activeContactRef.current;
    const currentProfile = profileRef.current;
    if (!contact || !currentProfile) {
      return;
    }
    sendPeerMessage({
      id: createId(),
      from: currentProfile.username,
      to: contact.username,
      kind: 'text',
      text,
      createdAt: new Date().toISOString(),
      status: 'sent',
    });
  }

  async function sendImage(file: File) {
    const contact = activeContactRef.current;
    const currentProfile = profileRef.current;
    if (!contact || !currentProfile) {
      return;
    }
    try {
      const dataUrl = await compressImage(file);
      sendPeerMessage({
        id: createId(),
        from: currentProfile.username,
        to: contact.username,
        kind: 'image',
        dataUrl,
        name: file.name,
        mimeType: 'image/jpeg',
        createdAt: new Date().toISOString(),
        status: 'sent',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao enviar a imagem.');
    }
  }

  async function sendAudio(blob: Blob) {
    const contact = activeContactRef.current;
    const currentProfile = profileRef.current;
    if (!contact || !currentProfile) {
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(blob);
      sendPeerMessage({
        id: createId(),
        from: currentProfile.username,
        to: contact.username,
        kind: 'audio',
        dataUrl,
        name: `audio-${Date.now()}.webm`,
        mimeType: blob.type || 'audio/webm',
        createdAt: new Date().toISOString(),
        status: 'sent',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao enviar áudio.');
    }
  }

  function sendTyping() {
    const contact = activeContactRef.current;
    if (!contact) {
      return;
    }
    connectionsRef.current.get(contact.username)?.send({ type: 'typing' });
  }

  function startCall(callType: 'voice' | 'video') {
    const contact = activeContactRef.current;
    if (!contact || !callManagerRef.current) {
      return;
    }
    void callManagerRef.current.startCall(contact.username, callType, contact.displayName)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Falha ao iniciar chamada.'));
  }

  if (!profile) {
    return (
      <AuthScreen
        busy={busy}
        error={error}
        onSubmit={handleProfileSubmit}
      />
    );
  }

  const inviteLink = `${window.location.origin}${window.location.pathname}?add=${encodeURIComponent(profile.username)}`;
  const initialAddUsername = new URLSearchParams(window.location.search).get('add') || '';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-white">
      <div className={`flex items-center justify-between gap-3 px-4 py-2 text-xs ${signalStatus === 'connected' ? 'bg-emerald-950 text-emerald-300' : 'bg-yellow-950 text-yellow-300'}`}>
        <span className="font-semibold">
          {signalStatus === 'connected'
            ? `Conectado como @${profile.username}`
            : signalStatus === 'connecting'
              ? 'Conectando...'
              : 'Reconectando...'}
        </span>
        {error && <span className="truncate text-[11px] opacity-80">{error}</span>}
      </div>
      <div className="flex min-h-0 flex-1">
      <aside className={`${activeContact ? 'hidden md:block' : 'block'} w-full shrink-0 border-r border-slate-800 md:w-80`}>
        <Sidebar
          profile={profile}
          contacts={contacts}
          onlineContacts={onlineContacts}
          activeContact={activeContact}
          inviteLink={inviteLink}
          initialAddUsername={initialAddUsername}
          onSelectContact={selectContact}
          onAddContact={addContact}
          onChangeProfile={handleChangeProfile}
        />
      </aside>
      <main className={`${activeContact ? 'block' : 'hidden md:block'} min-w-0 flex-1`}>
        {activeContact ? (
          <ChatWindow
            profile={profile}
            contact={activeContact}
            messages={messages}
            online={onlineContacts.has(activeContact.username)}
            typing={typing}
            onSendText={sendText}
            onSendImage={(file) => void sendImage(file)}
            onSendAudio={(blob) => void sendAudio(blob)}
            onTyping={sendTyping}
            onStartCall={startCall}
            onBack={backToContacts}
            onError={setError}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500 text-2xl font-black text-slate-950">ES</span>
            <h1 className="mt-6 text-3xl font-bold">Bem-vindo ao EasySpeak</h1>
            <p className="mt-2 max-w-md text-slate-400">Adicione contatos pelo @usuario para conversar P2P, enviar imagens e áudios ou iniciar chamadas.</p>
          </div>
        )}
      </main>
      </div>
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
