import { FormEvent, useState } from 'react';
import { AuthUser, login } from './client';
import './Login.css';

type Props = {
  onLogin: (user: AuthUser) => void;
};

export default function Login({ onLogin }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);

    try {
      const user = await login(username.trim(), password);
      setPassword('');
      onLogin(user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Login failed'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ic-login-page">
      <section className="ic-login-card">
        <div className="ic-login-logo">☁</div>

        <p className="ic-login-eyebrow">
          INCIDENT COMMAND · DEVSECOPS
        </p>

        <h1>CloudOps War Room</h1>

        <p className="ic-login-subtitle">
          Secure incident response workspace
        </p>

        <form onSubmit={submit}>
          <label htmlFor="ic-username">Username</label>
          <input
            id="ic-username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />

          <label htmlFor="ic-password">Password</label>
          <input
            id="ic-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <p className="ic-login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in to War Room'}
          </button>
        </form>

        <p className="ic-login-footer">
          Protected by session authentication and OPA authorization
        </p>
      </section>
    </main>
  );
}
