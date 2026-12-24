import { useState, type FormEvent } from 'react';

interface AuthScreenProps {
  busy: boolean;
  error: string | null;
  onLogin: (username: string, password: string) => void;
  onRegister: (displayName: string, username: string, password: string) => void;
  onDemo: () => void;
}

export default function AuthScreen({ busy, error, onLogin, onRegister, onDemo }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mode === 'login') {
      onLogin(username, password);
    } else {
      onRegister(displayName, username, password);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <section className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-xl font-black text-slate-950">
            ES
          </div>
          <h1 className="text-3xl font-bold text-white">EasySpeak</h1>
          <p className="mt-2 text-sm text-slate-400">Mensagens, áudio, arquivos e chamadas WebRTC.</p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${mode === 'login' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${mode === 'register' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && (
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
          )}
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
          </label>
          <label className="block text-sm font-medium text-slate-300">
            Senha
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
              placeholder="Sua senha"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>
          {error && <p className="rounded-xl bg-red-950 p-3 text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-500 px-4 py-3 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar minha conta'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
          <span className="h-px flex-1 bg-slate-700" />
          ou
          <span className="h-px flex-1 bg-slate-700" />
        </div>
        <button
          type="button"
          onClick={onDemo}
          disabled={busy}
          className="w-full rounded-xl border border-slate-700 px-4 py-3 font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
        >
          Teste rápido: criar conta de demonstração
        </button>
      </section>
    </main>
  );
}
