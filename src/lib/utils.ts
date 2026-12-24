import type { ChatMessage } from './types';

export interface TopicLike {
  name?: string;
  topic?: string;
  public?: { fn?: unknown };
  private?: { comment?: unknown };
}

export function messageText(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (typeof content === 'number') {
    return String(content);
  }
  if (content && typeof content === 'object') {
    const record = content as Record<string, unknown>;
    for (const key of ['txt', 'text', 'content']) {
      const value = record[key];
      if (typeof value === 'string') {
        return value;
      }
    }
  }
  return '';
}

export function topicTitle(topic: TopicLike, fallback = ''): string {
  if (typeof topic.public?.fn === 'string' && topic.public.fn.trim()) {
    return topic.public.fn;
  }
  if (typeof topic.private?.comment === 'string' && topic.private.comment.trim()) {
    return topic.private.comment;
  }
  return topic.name || topic.topic || fallback;
}

export function parseMemberIds(value: string): string[] {
  const ids = value
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(ids)];
}

export function sortMessages(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => {
    if (a.seq !== b.seq) {
      return a.seq - b.seq;
    }
    return a.timestamp.getTime() - b.timestamp.getTime();
  });
}
