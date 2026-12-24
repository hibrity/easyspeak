export interface Profile {
  username: string;
  displayName: string;
}

export interface Contact {
  username: string;
  displayName: string;
}

export type MessageKind = 'text' | 'image' | 'audio';

export interface ChatMessage {
  id: string;
  from: string;
  to: string;
  kind: MessageKind;
  text?: string;
  dataUrl?: string;
  name?: string;
  mimeType?: string;
  createdAt: string;
  status: 'sent' | 'read';
}

export type CallType = 'voice' | 'video';

export interface CallState {
  callId: string;
  peerId: string;
  peerName: string;
  callType: CallType;
  direction: 'incoming' | 'outgoing';
  status: 'incoming' | 'ringing' | 'active';
}
