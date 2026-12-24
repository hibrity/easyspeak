import { useEffect, useRef, useState } from 'react';
import ChatView from './components/ChatView';
import LoginForm, { type LoginValues } from './components/LoginForm';
import { EasySpeakClient } from './lib/easyspeak';
import type { ChatMessage, Conversation, UserResult } from './lib/types';

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeTopic, setActiveTopic] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [searchResults, setSearchResults] = useState<UserResult[]>([]);
  const clientRef = useRef<EasySpeakClient | null>(null);
  const activeTopicRef = useRef('');
  const intentionalDisconnectRef = useRef(false);

  useEffect(() => () => {
    intentionalDisconnectRef.current = true;
    clientRef.current?.disconnect();
  }, []);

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

  async function openTopic(topic: string) {
    activeTopicRef.current = topic;
    setActiveTopic(topic);
    setMessages([]);
    await clientRef.current?.openTopic(topic);
  }

  function handleLogin(values: LoginValues) {
    void run(async () => {
      intentionalDisconnectRef.current = false;
      const instance = new EasySpeakClient(
        { serverUrl: values.serverUrl, apiKey: values.apiKey },
        {
          onConversationsChanged: setConversations,
          onMessagesChanged: (topic, items) => {
            if (topic === activeTopicRef.current) {
              setMessages(items);
            }
          },
          onSearchResultsChanged: setSearchResults,
          onDisconnected: (message) => {
            if (intentionalDisconnectRef.current) {
              return;
            }
            setError(message);
            setAuthenticated(false);
            clientRef.current = null;
          },
        },
      );
      clientRef.current = instance;
      try {
        await instance.authenticate(values.username, values.password, values.mode, values.displayName);
      } catch (cause) {
        intentionalDisconnectRef.current = true;
        instance.disconnect();
        clientRef.current = null;
        throw cause;
      }
      setCurrentUser(values.username);
      setAuthenticated(true);
    });
  }

  function handleSelectTopic(topic: string) {
    void run(() => openTopic(topic));
  }

  function handleSendMessage(text: string) {
    void run(async () => {
      await clientRef.current?.sendMessage(text);
    });
  }

  function handleSearchUsers(query: string) {
    void run(async () => {
      await clientRef.current?.searchUsers(query);
    });
  }

  function handleStartDirect(userId: string) {
    void run(async () => {
      await clientRef.current?.startDirectConversation(userId);
      await openTopic(userId);
    });
  }

  function handleCreateGroup(name: string, memberIds: string[]) {
    void run(async () => {
      const topic = await clientRef.current?.createGroup(name, memberIds);
      if (topic) {
        await openTopic(topic);
      }
    });
  }

  function handleLogout() {
    intentionalDisconnectRef.current = true;
    clientRef.current?.disconnect();
    clientRef.current = null;
    activeTopicRef.current = '';
    setAuthenticated(false);
    setCurrentUser('');
    setConversations([]);
    setActiveTopic('');
    setMessages([]);
    setSearchResults([]);
    setError(null);
  }

  if (!authenticated) {
    return (
      <LoginForm
        initialServerUrl={import.meta.env.VITE_TINODE_URL || 'http://localhost:6060'}
        initialApiKey={import.meta.env.VITE_TINODE_API_KEY || ''}
        busy={busy}
        error={error}
        onSubmit={handleLogin}
      />
    );
  }

  return (
    <ChatView
      currentUser={currentUser}
      conversations={conversations}
      activeTopic={activeTopic}
      messages={messages}
      searchResults={searchResults}
      busy={busy}
      error={error}
      onSelectTopic={handleSelectTopic}
      onSendMessage={handleSendMessage}
      onSearchUsers={handleSearchUsers}
      onStartDirect={handleStartDirect}
      onCreateGroup={handleCreateGroup}
      onLogout={handleLogout}
    />
  );
}
