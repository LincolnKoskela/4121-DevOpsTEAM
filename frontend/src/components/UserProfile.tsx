import { FormEvent, useState } from 'react';
import { AuthUser, apiWrite } from '../auth/client';

type Props = {
  user: AuthUser;
  onUpdated: (user: AuthUser) => void;
  onPasswordChanged: () => void;
};

export function roleLabel(role: string) {
  const labels: Record<string, string> = {
    'super-admin': 'Super Admin',
    'incident-commander': 'Incident Commander',
    'responder': 'Responder',
    'observer': 'Observer'
  };

  return labels[role] || role;
}

export function userInitials(user: AuthUser) {
  const name = user.display_name?.trim()
    || [user.first_name, user.last_name].filter(Boolean).join(' ')
    || user.username;

  return name.split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');
}

export default function UserProfile({
  user,
  onUpdated,
  onPasswordChanged
}: Props) {
  const [firstName, setFirstName] =
    useState(user.first_name || '');

  const [lastName, setLastName] =
    useState(user.last_name || '');

  const [displayName, setDisplayName] =
    useState(user.display_name || '');

  const [currentPassword, setCurrentPassword] =
    useState('');

  const [newPassword, setNewPassword] =
    useState('');

  const [confirmation, setConfirmation] =
    useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const result = await apiWrite<{ user: AuthUser }>(
        '/api/profile',
        'PATCH',
        {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          display_name: displayName.trim()
        }
      );

      onUpdated(result.user);
      setMessage('Profile updated successfully.');

    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Profile update failed');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    setError('');
    setMessage('');

    if (newPassword !== confirmation) {
      setError('New passwords do not match.');
      return;
    }

    if (newPassword.length < 12) {
      setError('Use at least 12 characters.');
      return;
    }

    if (!window.confirm(
      'Change your password and sign out all existing sessions?'
    )) return;

    setBusy(true);

    try {
      await apiWrite(
        '/api/profile/password',
        'POST',
        {
          current_password: currentPassword,
          new_password: newPassword
        }
      );

      onPasswordChanged();

    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Password change failed');
    } finally {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setBusy(false);
    }
  }

  return (
    <div className="ic-profile-page">
      <section className="cloudops-card">
        <div className="ic-profile-heading">
          <div className="ic-avatar ic-avatar-large">
            {userInitials(user)}
          </div>

          <div>
            <h2>{user.display_name || user.username}</h2>
            <p>{roleLabel(user.role)}</p>
            <small>@{user.username}</small>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      <section className="cloudops-card ic-action-panel">
        <h2>Personal Information</h2>

        <form
          className="ic-action-form"
          onSubmit={saveProfile}
        >
          <label className="ic-action-field">
            First name
            <input
              className="cloudops-input"
              value={firstName}
              maxLength={80}
              autoComplete="given-name"
              disabled={busy}
              onChange={e => setFirstName(e.target.value)}
            />
          </label>

          <label className="ic-action-field">
            Last name
            <input
              className="cloudops-input"
              value={lastName}
              maxLength={80}
              autoComplete="family-name"
              disabled={busy}
              onChange={e => setLastName(e.target.value)}
            />
          </label>

          <label className="ic-action-field">
            Display name
            <input
              className="cloudops-input"
              value={displayName}
              maxLength={80}
              autoComplete="nickname"
              disabled={busy}
              onChange={e => setDisplayName(e.target.value)}
            />
          </label>

          <button
            className="cloudops-button ic-primary-action"
            type="submit"
            disabled={busy}
          >
            Save Profile
          </button>
        </form>

        <small>
          Username and application role are managed by your administrator.
        </small>
      </section>

      <section className="cloudops-card ic-action-panel">
        <h2>Account Security</h2>

        <p className="ic-action-muted">
          Changing your password signs out all existing sessions.
        </p>

        <form
          className="ic-security-form"
          onSubmit={changePassword}
        >
          <label className="ic-action-field">
            Current password
            <input
              type="password"
              className="cloudops-input"
              autoComplete="current-password"
              value={currentPassword}
              disabled={busy}
              required
              onChange={e => setCurrentPassword(e.target.value)}
            />
          </label>

          <label className="ic-action-field">
            New password
            <input
              type="password"
              className="cloudops-input"
              autoComplete="new-password"
              value={newPassword}
              minLength={12}
              disabled={busy}
              required
              onChange={e => setNewPassword(e.target.value)}
            />
          </label>

          <label className="ic-action-field">
            Confirm new password
            <input
              type="password"
              className="cloudops-input"
              autoComplete="new-password"
              value={confirmation}
              minLength={12}
              disabled={busy}
              required
              onChange={e => setConfirmation(e.target.value)}
            />
          </label>

          <button
            type="submit"
            className="cloudops-button ic-primary-action"
            disabled={busy}
          >
            Change Password
          </button>
        </form>
      </section>
    </div>
  );
}
