import { useState, type FormEvent } from 'react';
import type { Contact, Profile } from '../lib/types';
import { initials } from '../lib/utils';

interface SidebarProps {
  profile: Profile;
  contacts: Contact[];
  onlineContacts: Set<string>;
  activeContact: Contact | null;
  inviteLink: string;
  initialAddUsername: string;
  onSelectContact: (contact: Contact) => void;
  onAddContact: (username: string) => void;
  onChangeProfile: () => void;
}

export default function Sidebar({
  profile,
  contacts,
  onlineContacts,
  activeContact,
  inviteLink,
  initialAddUsername,
  onSelectContact,
  onAddContact,
  onChangeProfile,
}: SidebarProps) {
  const [addUsername, setAddUsername] = useState(initialAddUsername);
  const [copied, setCopied] = useState(false);

  function addContact(event: FormEvent) {
    event.preventDefault();
    if (addUsername.trim()) {
      onAddContact(addUsername);
      setAddUsername('');
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-slate-900">
      <header className="border-b border-slate-800 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 font-black text-slate-950">
            {initials(profile.displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-white">{profile.displayName}</p>
            <p className="truncate text-xs text-slate-400">@{profile.username}</p>
          </div>
          <button type="button" onClick={onChangeProfile} className="text-xs font-semibold text-slate-400 hover:text-white">
            Trocar
          </button>
        </div>
        <button
          type="button"
          onClick={() => void copyInvite()}
          className="mt-3 w-full rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
        >
          {copied ? 'Link copiado!' : 'Copiar meu @usuario / Link de convite'}
        </button>
      </header>

      <form onSubmit={addContact} className="border-b border-slate-800 p-4">
        <label className="text-xs font-semibold text-slate-400">Adicionar contato</label>
        <div className="mt-2 flex gap-2">
          <input
            value={addUsername}
            onChange={(event) => setAddUsername(event.target.value)}
            placeholder="@usuario"
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
          />
          <button type="submit" className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">
            Adicionar
          </button>
        </div>
      </form>

      <div className="flex-1 overflow-y-auto p-2">
        {contacts.length === 0 ? (
          <p className="p-4 text-center text-sm text-slate-500">Adicione um contato pelo @usuario.</p>
        ) : (
          contacts.map((contact) => {
            const online = onlineContacts.has(contact.username);
            return (
              <button
                type="button"
                key={contact.username}
                onClick={() => onSelectContact(contact)}
                className={`mb-1 flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${activeContact?.username === contact.username ? 'bg-slate-800' : 'hover:bg-slate-800/60'}`}
              >
                <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-700 font-bold text-slate-200">
                  {initials(contact.displayName)}
                  <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-900 ${online ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-white">{contact.displayName}</span>
                  <span className="block truncate text-xs text-slate-400">@{contact.username} · {online ? 'online' : 'offline'}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
