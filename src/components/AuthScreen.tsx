import { useState, type FormEvent } from 'react';

interface AuthScreenProps {
  busy: boolean;
  error: string | null;
  onSubmit: (displayName: string, username: string) => void;
}

export default function AuthScreen({ busy, error, onSubmit }: AuthScreenProps) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(displayName, username);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <section className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-xl font-black text-slate-950">
            ES
          </div>
          <h1 className="text-3xl font-bold text-white">EasySpeak</h1>
          <p className="mt-2 text-sm text-slate-400">Mensageiro P2P estático, sem backend e sem chaves de API.</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-slate-300">
            Nome de exibição
            <input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
              placeholder="Seu nome"
              required
            />
          </label>
          <label className="block text-sm font-medium text-slate-300">
            Nome de usuário
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
              placeholder="@usuario"
              autoComplete="username"
              required
            />
            <span className="mt-1 block text-xs text-slate-500">Será seu ID único no PeerJS.</span>
          </label>
          {error && <p className="rounded-xl bg-red-950 p-3 text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-500 px-4 py-3 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? 'Conectando...' : 'Criar perfil e entrar'}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-500">
          Seu perfil, contatos e mensagens ficam salvos somente neste navegador.
        </p>
      </section>
    </main>
  );
}
