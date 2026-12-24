export interface ChatMessage {
  id: string;
  seq: number;
  from: string;
  text: string;
  timestamp: Date;
  own: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  kind: 'direct' | 'group';
  lastMessage: string;
  lastAt?: Date;
  unread: number;
}

export interface UserResult {
  id: string;
  name: string;
}
