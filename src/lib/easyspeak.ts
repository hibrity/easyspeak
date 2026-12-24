import { Tinode } from 'tinode-sdk';
import type { ChatMessage, Conversation, UserResult } from './types';
import { messageText, sortMessages, topicTitle } from './utils';

export interface EasySpeakConfig {
  serverUrl: string;
  apiKey: string;
}

export interface EasySpeakEvents {
  onConversationsChanged: (conversations: Conversation[]) => void;
  onMessagesChanged: (topic: string, messages: ChatMessage[]) => void;
  onSearchResultsChanged: (users: UserResult[]) => void;
  onDisconnected: (message: string) => void;
}

export class EasySpeakClient {
  private tinode: any;
  private events: EasySpeakEvents;
  private currentUserId = '';
  private activeTopic = '';

  constructor(config: EasySpeakConfig, events: EasySpeakEvents) {
    this.events = events;
    this.tinode = new Tinode({
      appName: 'EasySpeak/0.1',
      host: config.serverUrl,
      apiKey: config.apiKey,
      transport: 'ws',
      secure: config.serverUrl.startsWith('https:'),
    });
    this.tinode.onDisconnect = (error?: { message?: string }) => {
      this.events.onDisconnected(error?.message || 'Conexão com o Tinode encerrada.');
    };
  }

  async authenticate(username: string, password: string, mode: 'login' | 'register', displayName?: string) {
    await this.tinode.connect();
    if (mode === 'register') {
      await this.tinode.createAccountBasic(username, password, {
        public: { fn: displayName || username },
        tags: [username],
      });
    } else {
      await this.tinode.loginBasic(username, password);
    }

    this.currentUserId = this.tinode.getCurrentUserID() || '';
    const me = this.tinode.getMeTopic();
    me.onSubsUpdated = () => this.emitConversations();
    me.onContactUpdate = () => this.emitConversations();
    me.onMetaDesc = () => this.emitConversations();
    await me.subscribe(me.startMetaQuery().withLaterSub().withDesc().build());

    const fnd = this.tinode.getFndTopic();
    fnd.onSubsUpdated = () => this.emitSearchResults();
    if (!fnd.isSubscribed()) {
      await fnd.subscribe(fnd.startMetaQuery().withSub().build());
    }
    this.emitConversations();
  }

  async openTopic(topicName: string) {
    this.activeTopic = topicName;
    const topic = this.tinode.getTopic(topicName);
    topic.onData = () => {
      this.emitMessages(topicName);
      this.emitConversations();
    };
    topic.onAllMessagesReceived = () => this.emitMessages(topicName);
    topic.onMetaDesc = () => this.emitConversations();

    if (!topic.isSubscribed()) {
      await topic.subscribe(
        topic.startMetaQuery().withLaterData(50).withLaterDesc().withLaterSub().build(),
      );
    }
    this.emitMessages(topicName);
    this.emitConversations();
  }

  async sendMessage(content: string) {
    const text = content.trim();
    if (!text) {
      return;
    }
    if (!this.activeTopic) {
      throw new Error('Selecione uma conversa antes de enviar.');
    }
    await this.tinode.getTopic(this.activeTopic).publish(text);
    this.emitConversations();
  }

  async searchUsers(query: string) {
    const fnd = this.tinode.getFndTopic();
    await fnd.setMeta({ desc: { public: query } });
    await fnd.getMeta(fnd.startMetaQuery().withSub().build());
  }

  async startDirectConversation(userId: string) {
    const topic = this.tinode.getTopic(userId);
    if (!topic.isSubscribed()) {
      await topic.subscribe(
        topic.startMetaQuery().withLaterData(50).withLaterDesc().build(),
        {
          sub: { mode: 'JRWPS' },
          desc: { defacs: { auth: 'JRWPS' } },
        },
      );
    }
  }

  async createGroup(name: string, memberIds: string[]) {
    const topic = this.tinode.getTopic(this.tinode.newGroupTopicName());
    const ctrl = await topic.subscribe(
      topic.startMetaQuery().withLaterData(50).withLaterDesc().withLaterSub().build(),
      { desc: { public: { fn: name } } },
    );
    const topicName = ctrl.topic || topic.name;
    for (const memberId of memberIds) {
      await topic.invite(memberId);
    }
    return topicName as string;
  }

  disconnect() {
    this.tinode.disconnect();
  }

  private emitConversations() {
    const conversations: Conversation[] = [];
    const me = this.tinode.getMeTopic();
    me.contacts((contact: any) => {
      const id = contact.topic || contact.name;
      if (!id) {
        return;
      }
      const latest = typeof contact.latestMessage === 'function' ? contact.latestMessage() : undefined;
      conversations.push({
        id,
        title: topicTitle(contact, id),
        kind: id.startsWith('grp') ? 'group' : 'direct',
        lastMessage: latest ? messageText(latest.content) : '',
        lastAt: contact.touched instanceof Date
          ? contact.touched
          : latest?.ts
            ? new Date(latest.ts)
            : undefined,
        unread: typeof contact.unread === 'number' ? contact.unread : 0,
      });
    });
    conversations.sort((a, b) => (b.lastAt?.getTime() || 0) - (a.lastAt?.getTime() || 0));
    this.events.onConversationsChanged(conversations);
  }

  private emitMessages(topicName: string) {
    const topic = this.tinode.getTopic(topicName);
    const messages: ChatMessage[] = [];
    topic.messages((message: any) => {
      const seq = typeof message.seq === 'number' ? message.seq : 0;
      messages.push({
        id: `${seq}-${message.from || ''}-${message.ts || ''}`,
        seq,
        from: message.from || '',
        text: messageText(message.content),
        timestamp: message.ts ? new Date(message.ts) : new Date(),
        own: message.from === this.currentUserId,
      });
    });
    this.events.onMessagesChanged(topicName, sortMessages(messages));
  }

  private emitSearchResults() {
    const users: UserResult[] = [];
    const fnd = this.tinode.getFndTopic();
    fnd.contacts((contact: any) => {
      const id = contact.user || (contact.topic?.startsWith('usr') ? contact.topic : '');
      if (!id || id === this.currentUserId) {
        return;
      }
      users.push({ id, name: topicTitle(contact, id) });
    });
    this.events.onSearchResultsChanged(users);
  }
}
