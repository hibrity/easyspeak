import { useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage, Conversation, UserResult } from '../lib/types';
import { parseMemberIds } from '../lib/utils';

interface ChatViewProps {
  currentUser: string;
  conversations: Conversation[];
  activeTopic: string;
  messages: ChatMessage[];
  searchResults: UserResult[];
  busy: boolean;
  error: string | null;
  onSelectTopic: (topic: string) => void;
  onSendMessage: (text: string) => void;
  onSearchUsers: (query: string) => void;
  onStartDirect: (userId: string) => void;
  onCreateGroup: (name: string, memberIds: string[]) => void;
  onLogout: () => void;
}

function formatTime(date: Date) {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export default function ChatView({
  currentUser,
  conversations,
  activeTopic,
  messages,
  searchResults,
  busy,
  error,
  onSelectTopic,
  onSendMessage,
  onSearchUsers,
  onStartDirect,
  onCreateGroup,
  onLogout,
}: ChatViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [groupName, setGroupName] = useState('');
  const [memberIds, setMemberIds] = useState('');
  const [draft, setDraft] = useState('');
  const [showNewConversation, setShowNewConversation] = useState(false);
  const activeConversation = conversations.find((conversation) => conversation.id === activeTopic);

  function searchUsers(event: FormEvent) {
    event.preventDefault();
    if (searchQuery.trim()) {
      onSearchUsers(searchQuery.trim());
    }
  }

  function createGroup(event: FormEvent) {
    event.preventDefault();
    const members = parseMemberIds(memberIds);
    if (groupName.trim() && members.length > 0) {
      onCreateGroup(groupName.trim(), members);
      setGroupName('');
      setMemberIds('');
    }
  }

  function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (draft.trim() && !busy) {
      onSendMessage(draft);
      setDraft('');
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (draft.trim() && !busy) {
        onSendMessage(draft);
        setDraft('');
      }
    }
  }

  return (
    <div className="chat-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand brand-small">
            <span className="brand-mark">ES</span>
            <div>
              <strong>EasySpeak</strong>
              <span>{currentUser}</span>
            </div>
          </div>
          <button type="button" className="icon-button" onClick={onLogout} title="Sair">
            Sair
          </button>
        </div>

        <button type="button" className="new-conversation-button" onClick={() => setShowNewConversation((value) => !value)}>
          {showNewConversation ? 'Fechar' : '+ Nova conversa'}
        </button>

        {showNewConversation && (
          <div className="new-conversation-panel">
            <form onSubmit={searchUsers} className="compact-form">
              <label>
                Buscar usuário
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Nome ou usuário"
                />
              </label>
              <button type="submit" className="secondary-button" disabled={busy}>Buscar</button>
            </form>
            {searchResults.length > 0 && (
              <div className="search-results">
                {searchResults.map((user) => (
                  <button type="button" key={user.id} onClick={() => onStartDirect(user.id)}>
                    <strong>{user.name}</strong>
                    <span>{user.id}</span>
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={createGroup} className="compact-form group-form">
              <label>
                Nome do grupo
                <input
                  type="text"
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="Ex.: Família"
                />
              </label>
              <label>
                IDs dos membros
                <input
                  type="text"
                  value={memberIds}
                  onChange={(event) => setMemberIds(event.target.value)}
                  placeholder="usr..., usr..."
                />
              </label>
              <button type="submit" className="secondary-button" disabled={busy}>Criar grupo</button>
            </form>
          </div>
        )}

        <div className="conversation-list">
          {conversations.length === 0 ? (
            <p className="empty-state">Nenhuma conversa ainda. Comece uma nova.</p>
          ) : (
            conversations.map((conversation) => (
              <button
                type="button"
                key={conversation.id}
                className={`conversation-item ${conversation.id === activeTopic ? 'selected' : ''}`}
                onClick={() => onSelectTopic(conversation.id)}
              >
                <span className="conversation-avatar">{conversation.kind === 'group' ? 'G' : 'U'}</span>
                <span className="conversation-content">
                  <strong>{conversation.title}</strong>
                  <span>{conversation.lastMessage || 'Sem mensagens ainda'}</span>
                </span>
                {conversation.unread > 0 && <span className="unread-badge">{conversation.unread}</span>}
              </button>
            ))
          )}
        </div>
      </aside>

      <main className="chat-main">
        {error && <div className="error-banner" role="alert">{error}</div>}
        {activeTopic ? (
          <>
            <header className="chat-header">
              <div>
                <h2>{activeConversation?.title || activeTopic}</h2>
                <span>{activeConversation?.kind === 'group' ? 'Grupo' : 'Conversa individual'}</span>
              </div>
            </header>
            <section className="messages" aria-live="polite">
              {messages.length === 0 ? (
                <p className="empty-state">Nenhuma mensagem ainda. Envie a primeira.</p>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className={`message-row ${message.own ? 'own' : ''}`}>
                    <div className="message-bubble">
                      <p>{message.text}</p>
                      <time>{formatTime(message.timestamp)}</time>
                    </div>
                  </div>
                ))
              )}
            </section>
            <form onSubmit={sendMessage} className="composer">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Escreva uma mensagem..."
                rows={2}
              />
              <button type="submit" className="primary-button" disabled={busy || !draft.trim()}>
               Enviar
              </button>
            </form>
          </>
        ) : (
          <section className="welcome-panel">
            <span className="brand-mark large">ES</span>
            <h2>Bem-vindo ao EasySpeak</h2>
            <p>Selecione uma conversa ou crie uma nova para começar.</p>
          </section>
        )}
      </main>
    </div>
  );
}
