import { describe, expect, it } from 'vitest';
import type { ChatMessage } from './types';
import { messageText, parseMemberIds, sortMessages, topicTitle } from './utils';

describe('messageText', () => {
  it('lê textos simples e objetos de conteúdo', () => {
    expect(messageText('Olá')).toBe('Olá');
    expect(messageText(42)).toBe('42');
    expect(messageText({ txt: 'Texto Drafty' })).toBe('Texto Drafty');
    expect(messageText({ text: 'Texto' })).toBe('Texto');
    expect(messageText({ content: 'Conteúdo' })).toBe('Conteúdo');
    expect(messageText(null)).toBe('');
  });
});

describe('topicTitle', () => {
  it('prioriza nome público e comentário privado', () => {
    expect(topicTitle({ public: { fn: 'Grupo Easy' } }, 'grp1')).toBe('Grupo Easy');
    expect(topicTitle({ private: { comment: 'Nota' } }, 'usr1')).toBe('Nota');
    expect(topicTitle({ name: 'grp1' }, 'fallback')).toBe('grp1');
    expect(topicTitle({}, 'usr1')).toBe('usr1');
  });
});

describe('parseMemberIds', () => {
  it('separa por vírgula ou espaço e remove duplicados', () => {
    expect(parseMemberIds('usr1, usr2\nusr1  usr3')).toEqual(['usr1', 'usr2', 'usr3']);
    expect(parseMemberIds('  ')).toEqual([]);
  });
});

describe('sortMessages', () => {
  it('ordena pelas sequências sem alterar a lista original', () => {
    const messages: ChatMessage[] = [
      { id: '2', seq: 2, from: 'usr2', text: 'dois', timestamp: new Date('2026-01-01T00:00:02Z'), own: false },
      { id: '1', seq: 1, from: 'usr1', text: 'um', timestamp: new Date('2026-01-01T00:00:01Z'), own: true },
    ];
    const sorted = sortMessages(messages);
    expect(sorted.map((message) => message.seq)).toEqual([1, 2]);
    expect(messages.map((message) => message.seq)).toEqual([2, 1]);
  });
});
