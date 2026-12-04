import { FormEvent, useEffect, useState } from 'react';
import { apiWrite } from '../auth/client';
import { roleLabel } from './UserProfile';

type Personnel = {
  id: string;
  username: string;
  display_name: string;
  role: string;
};

type Assignment = {
  id: string;
  user_name: string;
  role: string;
  assigned_at: string;
};

type Props = {
  incidentId: string;
  disabled?: boolean;
  onChanged: () => void;
};

export default function IncidentPersonnel({
  incidentId,
  disabled = false,
  onChanged
}: Props) {
  const [users, setUsers] = useState<Personnel[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const [replacement, setReplacement] = useState<Assignment | null>(null);
  const [busy, setBusy] = useState(false);
  const [canRemove, setCanRemove] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const endpoint =
    `/api/incidents/${encodeURIComponent(incidentId)}/responders`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');

      try {
        const options: RequestInit = {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal
        };

        const [directory, assigned] = await Promise.all([
          fetch('/api/incidents/assignable-users', options),
          fetch(endpoint, options)
        ]);

        if (!directory.ok || !assigned.ok) {
          throw new Error(
            `Personnel retrieval failed: HTTP ${
              !directory.ok ? directory.status : assigned.status
            }`
          );
        }

        const directoryData: Personnel[] = await directory.json();
        const assignedData: Assignment[] = await assigned.json();

        if (!controller.signal.aborted) {
          setCanRemove(
            directory.headers.get('X-Personnel-Can-Remove') === 'true'
          );
          setUsers(directoryData);
          setAssignments(assignedData);
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setCanRemove(false);
          setUsers([]);
          setAssignments([]);
          setError(err instanceof Error
            ? err.message
            : 'Unable to load personnel');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [endpoint, refresh]);

  const assignedNames = new Set(
    assignments.map(item => item.user_name)
  );

  const eligible = users.filter(
    user => !assignedNames.has(user.username)
  );

  const available = eligible.filter(user =>
    [
      user.username,
      user.display_name,
      roleLabel(user.role)
    ].join(' ').toLowerCase().includes(
      search.trim().toLowerCase()
    )
  );

  const selectedUser = eligible.find(
    user => user.username === selected
  );

  const locked = disabled || busy || loading;

  function resetSelection() {
    setReplacement(null);
    setSelected('');
    setSearch('');
  }

  async function perform(work: () => Promise<void>) {
    if (locked) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await work();

      resetSelection();
      setRefresh(value => value + 1);
      onChanged();

    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Personnel operation failed');
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedUser || locked) return;

    if (replacement) {
      if (!window.confirm(
        `Replace ${replacement.user_name} with ${selectedUser.username}?`
      )) return;

      void perform(async () => {
        await apiWrite(
          `${endpoint}/${encodeURIComponent(replacement.id)}`,
          'PATCH',
          { user_name: selectedUser.username }
        );

        setMessage('Personnel reassigned successfully.');
      });

    } else {
      void perform(async () => {
        await apiWrite(
          endpoint,
          'POST',
          {
            user_name: selectedUser.username,
            role: selectedUser.role
          }
        );

        setMessage('Personnel assigned successfully.');
      });
    }
  }

  function remove(assignment: Assignment) {
    if (
      locked ||
      !window.confirm(
        `Remove ${assignment.user_name} from this incident?`
      )
    ) return;

    void perform(async () => {
      await apiWrite(
        `${endpoint}/${encodeURIComponent(assignment.id)}`,
        'DELETE'
      );

      setMessage('Personnel removed successfully.');
    });
  }

  return (
    <section className="ic-personnel-panel">
      <div className="ic-personnel-heading">
        <h3>Incident Personnel</h3>

        <button
          type="button"
          className="cloudops-button"
          disabled={locked}
          onClick={() => setRefresh(v => v + 1)}
        >
          Refresh
        </button>
      </div>

      {loading && <p>Loading registered personnel...</p>}

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      {!loading && !canRemove && (
        <p className="ic-action-muted">
          Personnel removal is temporarily unavailable.
          Contact the database administrator.
          Assignment and reassignment remain available.
        </p>
      )}

      <div className="ic-personnel-list">
        {assignments.map(assignment => (
          <div
            className="ic-personnel-row"
            key={assignment.id}
          >
            <div className="ic-avatar">
              {assignment.user_name.slice(0, 2).toUpperCase()}
            </div>

            <div className="ic-personnel-identity">
              <strong>{assignment.user_name}</strong>

              <small>{roleLabel(assignment.role)}</small>
            </div>

            <button
              type="button"
              className="cloudops-button"
              disabled={locked}
              onClick={() => {
                setReplacement(assignment);
                setSelected('');
                setSearch('');
                setMessage('');
              }}
            >
              Replace
            </button>

            <button
              type="button"
              className="cloudops-button ic-personnel-remove"
              disabled={locked || !canRemove}
              title={canRemove
                ? 'Remove personnel'
                : 'Database DELETE permission required'}
              onClick={() => remove(assignment)}
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      {!loading && !assignments.length && (
        <p className="ic-action-muted">
          No personnel currently assigned.
        </p>
      )}

      <h4>
        {replacement
          ? `Replace ${replacement.user_name}`
          : 'Assign Registered User'}
      </h4>

      <form onSubmit={submit} className="ic-personnel-form">
        <label className="ic-action-field">
          Search registered users

          <input
            className="cloudops-input"
            placeholder="Search by name, username or role"
            value={search}
            disabled={locked}
            onChange={e => {
              setSearch(e.target.value);
              setSelected('');
            }}
          />
        </label>

        <label className="ic-action-field">
          Available users

          <select
            className="cloudops-input"
            value={selected}
            onChange={e => setSelected(e.target.value)}
            disabled={locked || available.length === 0}
            required
          >
            <option value="">Select a registered user</option>

            {available.map(user => (
              <option
                key={user.id}
                value={user.username}
              >
                {user.display_name} ({user.username})
                {' — '}
                {roleLabel(user.role)}
              </option>
            ))}
          </select>
        </label>

        {!loading && available.length === 0 && (
          <p className="ic-action-muted">
            No eligible users match your search.
          </p>
        )}

        <label className="ic-action-field">
          Assigned incident role

          <input
            className="cloudops-input"
            value={
              selectedUser
                ? roleLabel(selectedUser.role)
                : 'Select a user first'
            }
            readOnly
          />
        </label>

        <div className="ic-personnel-buttons">
          <button
            type="submit"
            className="cloudops-button ic-primary-action"
            disabled={locked || !selectedUser}
          >
            {busy
              ? 'Processing...'
              : replacement
              ? 'Confirm Replacement'
              : '+ Assign User'}
          </button>

          {replacement && (
            <button
              type="button"
              className="cloudops-button"
              disabled={busy}
              onClick={resetSelection}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
