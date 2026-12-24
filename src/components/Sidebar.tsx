import type { User } from '../lib/types';
import { initials } from '../lib/utils';

interface SidebarProps {
  currentUser: User;
  users: User[];
  onlineUsers: Set<string>;
  activeUser: User | null;
  onSelectUser: (user: User) => void;
  onLogout: () => void;
}

export default function Sidebar({ currentUser, users, onlineUsers, activeUser, onSelectUser, onLogout }: SidebarProps) {
  return (
    <div className="flex h-full flex-col bg-slate-900">
      <header className="flex items-center justify-between border-b border-slate-800 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 font-black text-slate-950">
            {initials(currentUser.displayName)}
          </span>
          <div>
            <p className="font-semibold text-white">{currentUser.displayName}</p>
            <p className="text-xs text-slate-400">@{currentUser.username}</p>
          </div>
        </div>
        <button type="button" onClick={onLogout} className="text-xs font-semibold text-slate-400 hover:text-white">
          Sair
        </button>
      </header>
      <div className="border-b border-slate-800 p-4">
        <h2 className="font-bold text-white">EasySpeak</h2>
        <p className="text-xs text-slate-400">Conversas em tempo real</p>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {users.length === 0 ? (
          <p className="p-4 text-center text-sm text-slate-500">Nenhum outro usuário cadastrado.</p>
        ) : (
          users.map((user) => {
            const online = onlineUsers.has(user.id);
            return (
              <button
                type="button"
                key={user.id}
                onClick={() => onSelectUser(user)}
                className={`mb-1 flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${activeUser?.id === user.id ? 'bg-slate-800' : 'hover:bg-slate-800/60'}`}
              >
                <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-700 font-bold text-slate-200">
                  {initials(user.displayName)}
                  <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-900 ${online ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-white">{user.displayName}</span>
                  <span className="block truncate text-xs text-slate-400">@{user.username} · {online ? 'online' : 'offline'}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
