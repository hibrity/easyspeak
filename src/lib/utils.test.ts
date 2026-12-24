import { describe, expect, it } from 'vitest';
import { formatTime, initials } from './utils';

describe('initials', () => {
  it('gera iniciais a partir do nome', () => {
    expect(initials('Maria Silva')).toBe('MS');
    expect(initials('Ana')).toBe('A');
    expect(initials('')).toBe('?');
  });
});

describe('formatTime', () => {
  it('formata horário no padrão de duas posições', () => {
    expect(formatTime('2026-01-01T12:30:00Z')).toMatch(/^\d{2}:\d{2}$/);
  });
});
