import type { ChatMessage, Contact, Profile } from './types';

const PROFILE_KEY = 'easyspeak-profile';
const contactsKey = (username: string) => `easyspeak-contacts-${username}`;
const messagesKey = (username: string, contactUsername: string) => `easyspeak-messages-${username}-${contactUsername}`;
const lastContactKey = (username: string) => `easyspeak-last-contact-${username}`;

function readJson<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getStoredProfile(): Profile | null {
  return readJson<Profile | null>(PROFILE_KEY, null);
}

export function saveProfile(profile: Profile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function clearProfile() {
  localStorage.removeItem(PROFILE_KEY);
}

export function getContacts(username: string): Contact[] {
  return readJson<Contact[]>(contactsKey(username), []);
}

export function saveContacts(username: string, contacts: Contact[]) {
  localStorage.setItem(contactsKey(username), JSON.stringify(contacts));
}

export function getMessages(username: string, contactUsername: string): ChatMessage[] {
  return readJson<ChatMessage[]>(messagesKey(username, contactUsername), []);
}

export function saveMessages(username: string, contactUsername: string, messages: ChatMessage[]) {
  localStorage.setItem(messagesKey(username, contactUsername), JSON.stringify(messages));
}

export function getLastContactUsername(username: string): string | null {
  return localStorage.getItem(lastContactKey(username));
}

export function saveLastContactUsername(username: string, contactUsername: string | null) {
  if (contactUsername) {
    localStorage.setItem(lastContactKey(username), contactUsername);
  } else {
    localStorage.removeItem(lastContactKey(username));
  }
}
