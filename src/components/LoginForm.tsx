import { useState, type FormEvent } from 'react';

export interface LoginValues {
  serverUrl: string;
  apiKey: string;
  username: string;
  password: string;
  displayName: string;
  mode: 'login' | 'register';
}

interface LoginFormProps {
  initialServerUrl: string;
  initialApiKey: string;
  busy: boolean;
  error: string | null;
  onSubmit: (values: LoginValues) => void;
}

export default function LoginForm({ initialServerUrl, initialApiKey, busy, error, onSubmit }: LoginFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [serverUrl, setServerUrl] = useState(initialServerUrl);
  const [apiKey, setApiKey] = useState(initialApiKey);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit({
      serverUrl: serverUrl.trim(),
      apiKey: apiKey.trim(),
      username: username.trim(),
      password,
      displayName: displayName.trim(),
      mode,
    });
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="brand">
          <span className="brand-mark">ES</span>
          <div>
            <h1>EasySpeak</h1>
            <p>Conversas gerais, simples e em tempo real.</p>
          </div>
        </div>

        <div className="mode-switch" aria-label="Modo de acesso">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
            Entrar
          </button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
            Criar conta
          </button>
        </div>

        <form onSubmit={submit} className="login-form">
          <label>
            Servidor Tinode
            <input
              type="url"
              value={serverUrl}
              onChange={(event) => setServerUrl(event.target.value)}
              placeholder="http://localhost:6060"
              required
            />
          </label>
          <label>
            Chave de API
            <input
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="Chave fornecida pelo servidor"
              autoComplete="off"
              required
            />
          </label>
          {mode === 'register' && (
            <label>
              Nome de exibição
              <input
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Como você aparece nas conversas"
              />
            </label>
          )}
          <label>
            Usuário
            <input
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="seu-usuario"
              autoComplete="username"
              required
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Sua senha"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? 'Conectando...' : mode === 'login' ? 'Entrar no EasySpeak' : 'Criar minha conta'}
          </button>
        </form>
        <p className="login-help">Use as credenciais e a chave de API configuradas no seu servidor Tinode.</p>
      </section>
    </main>
  );
}
