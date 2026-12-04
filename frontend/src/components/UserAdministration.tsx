import { FormEvent, useEffect, useState } from 'react';
import { apiWrite } from '../auth/client';

type ApplicationUser = {
  id: string;
  username: string;
  role: string;
  active: boolean;
  created_at: string;
};

const ROLES = [
  { value: 'super-admin', label: 'Super Admin' },
  { value: 'incident-commander', label: 'Incident Commander' },
  { value: 'responder', label: 'Responder' },
  { value: 'observer', label: 'Observer' }
];

type Props = {
  currentUserId: string | number;
};

export default function UserAdministration({
  currentUserId
}: Props) {
  const [users, setUsers] = useState<ApplicationUser[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('observer');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);

      try {
        const response = await fetch('/api/admin/users', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error(`Unable to load users: HTTP ${response.status}`);
        }

        const data: ApplicationUser[] = await response.json();

        if (!controller.signal.aborted) {
          setUsers(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setUsers([]);
          setError(err instanceof Error
            ? err.message
            : 'User retrieval failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadUsers();

    return () => controller.abort();
  }, [refresh]);

  async function perform(work: () => Promise<void>) {
    if (busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await work();
      setRefresh(value => value + 1);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Administration operation failed');
    } finally {
      setBusy(false);
    }
  }

  function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password.length < 12) {
      setError('Password must contain at least 12 characters.');
      return;
    }

    void perform(async () => {
      try {
        await apiWrite<ApplicationUser>(
          '/api/admin/users',
          'POST',
          { username: username.trim(), password, role }
        );

        setMessage('User created successfully.');
        setUsername('');
        setRole('observer');
      } finally {
        setPassword('');
      }
    });
  }

  function updateUser(
    user: ApplicationUser,
    changes: { role?: string; active?: boolean }
  ) {
    if (String(user.id) === String(currentUserId)) {
      return;
    }

    if (!window.confirm(`Update account ${user.username}?`)) {
      return;
    }

    void perform(async () => {
      await apiWrite<ApplicationUser>(
        `/api/admin/users/${encodeURIComponent(user.id)}`,
        'PATCH',
        changes
      );

      setMessage(`Account ${user.username} updated.`);
    });
  }

  const metrics = [
    { label: 'Total Users', value: users.length },
    {
      label: 'Active Users',
      value: users.filter(u => u.active).length
    },
    {
      label: 'Inactive Users',
      value: users.filter(u => !u.active).length
    },
    {
      label: 'Super Admins',
      value: users.filter(
        u => u.role === 'super-admin' && u.active
      ).length
    }
  ];

  return (
    <section className="ic-admin-page">
      <p className="ic-action-muted">
        Manage application identities, roles and account access.
      </p>

      <div className="cloudops-grid ic-admin-metrics">
        {metrics.map(metric => (
          <div className="cloudops-card" key={metric.label}>
            <small>{metric.label}</small>
            <h2>{loading ? '—' : metric.value}</h2>
          </div>
        ))}
      </div>

      <section className="cloudops-card ic-action-panel">
        <h2>Create New User</h2>

        <form
          className="ic-action-form"
          onSubmit={createUser}
        >
          <label className="ic-action-field">
            Username
            <input
              className="cloudops-input"
              value={username}
              onChange={e => setUsername(e.target.value)}
              minLength={3}
              maxLength={64}
              autoComplete="off"
              required
              disabled={busy}
            />
          </label>

          <label className="ic-action-field">
            Initial password
            <input
              className="cloudops-input"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              minLength={12}
              maxLength={72}
              autoComplete="new-password"
              required
              disabled={busy}
            />
          </label>

          <label className="ic-action-field">
            Application role
            <select
              className="cloudops-input"
              value={role}
              onChange={e => setRole(e.target.value)}
              disabled={busy}
            >
              {ROLES.map(option => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="cloudops-button ic-primary-action"
            disabled={busy || !username.trim() || password.length < 12}
          >
            {busy ? 'Processing...' : '+ Create User'}
          </button>
        </form>
      </section>

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      <section className="cloudops-card">
        <h2>Application Users</h2>

        <button
          type="button"
          className="cloudops-button"
          disabled={busy || loading}
          onClick={() => {
            setError('');
            setRefresh(value => value + 1);
          }}
        >
          Refresh Users
        </button>

        {loading && <p>Loading users...</p>}

        {!loading && !error && users.length === 0 && (
          <p>No users found.</p>
        )}

        <div className="ic-admin-table-wrap">
          <table className="ic-admin-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Application Role</th>
                <th>Status</th>
                <th>Created</th>
                <th>Account Actions</th>
              </tr>
            </thead>

            <tbody>
              {users.map(user => {
                const isSelf =
                  String(user.id) === String(currentUserId);

                return (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.username}</strong>
                      {isSelf && <small> (You)</small>}
                    </td>

                    <td>
                      <select
                        className="cloudops-input"
                        aria-label={`Role for ${user.username}`}
                        value={user.role}
                        disabled={busy || isSelf || loading}
                        onChange={e => updateUser(user, {
                          role: e.target.value
                        })}
                      >
                        {ROLES.map(option => (
                          <option
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <span className={
                        user.active
                          ? 'ic-account-active'
                          : 'ic-account-inactive'
                      }>
                        {user.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td>
                      {new Date(
                        user.created_at
                      ).toLocaleDateString()}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="cloudops-button"
                        disabled={busy || isSelf || loading}
                        onClick={() => updateUser(user, {
                          active: !user.active
                        })}
                      >
                        {user.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
