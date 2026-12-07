import { FormEvent, useState } from 'react';
import { apiWrite } from '../auth/client';

export type IncidentRecord = {
  id: string;
  title: string;
  priority: string;
  status: string;
  declared_by: string;
  declared_at: string;
  escalation_sent_at: string | null;
};

type CreateProps = {
  role: string;
  onCreated: (incident: IncidentRecord) => void;
};

export function CreateIncident({
  role,
  onCreated
}: CreateProps) {
  const priorities = role === 'responder'
    ? ['P2', 'P3']
    : ['P0', 'P1', 'P2', 'P3'];

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('P2');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!['super-admin', 'incident-commander', 'responder'].includes(role)) {
    return null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !title.trim()) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const incident = await apiWrite<IncidentRecord>(
        '/api/incidents',
        'POST',
        {
          title: title.trim(),
          priority
        }
      );

      if (!incident.id) {
        throw new Error('Invalid incident response');
      }

      setTitle('');
      setMessage('Incident created successfully.');
      onCreated(incident);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Incident creation failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cloudops-card ic-action-panel">
      <h2>Create Incident</h2>
      <p className="ic-action-muted">
        Declare a new operational or security incident.
      </p>

      <form className="ic-action-form" onSubmit={submit}>
        <label className="ic-action-field">
          Incident title
          <input
            className="cloudops-input"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Describe the incident"
            required
            maxLength={200}
            disabled={busy}
          />
        </label>

        <label className="ic-action-field">
          Priority
          <select
            className="cloudops-input"
            value={priority}
            onChange={e => setPriority(e.target.value)}
            disabled={busy}
          >
            {priorities.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          className="cloudops-button ic-primary-action"
          disabled={busy || !title.trim()}
        >
          {busy ? 'Creating...' : '+ Create Incident'}
        </button>
      </form>

      {error && <p role="alert" className="ic-action-error">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

type ActionProps = {
  incident: IncidentRecord;
  role: string;
  onUpdated: (incident: IncidentRecord) => void;

};

export default function IncidentActions({
  incident,
  role,
  onUpdated
}: ActionProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const commander =
    ['super-admin', 'incident-commander'].includes(role);
  const responder = role === 'responder';

  const status = incident.status.toLowerCase();

  const reopening =
    commander && ['resolved', 'closed'].includes(status);

  const nextStatus =
    status === 'open' && (commander || responder)
      ? 'investigating'
      : status === 'investigating' && (commander || responder)
      ? 'resolved'
      : status === 'resolved' && commander
      ? 'closed'
      : null;

  const actionLabel =
    nextStatus === 'investigating'
      ? 'Start Investigation'
      : nextStatus === 'resolved'
      ? 'Resolve Incident'
      : 'Close Incident';

  async function updateStatus() {
    if (!nextStatus || busy) return;

    if (
      nextStatus === 'closed' &&
      !window.confirm('Close this resolved incident?')
    ) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const updated = await apiWrite<IncidentRecord>(
        `/api/incidents/${encodeURIComponent(incident.id)}/status`,
        'PATCH',
        { status: nextStatus }
      );

      if (updated.id !== incident.id) {
        throw new Error('Invalid incident response');
      }

      onUpdated(updated);
      setMessage(`Incident status changed to ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Status update failed');
    } finally {
      setBusy(false);
    }
  }


  return (
    <section className="ic-action-panel">
      <h3>Incident Actions</h3>

      <p>
        Current status: <strong>{incident.status}</strong>
      </p>

      {nextStatus ? (
        <button
          type="button"
          className="cloudops-button ic-primary-action"
          disabled={busy}
          onClick={() => void updateStatus()}
        >
          {busy ? 'Processing...' : actionLabel}
        </button>
      ) : (
        <p className="ic-action-muted">
          No status transition available for your role.
        </p>
      )}

      {reopening && (
        <button
          type="button"
          className="cloudops-button ic-reopen-action"
          disabled={busy}
          onClick={async () => {
            if (busy || !window.confirm('Reopen this incident?')) return;

            setBusy(true);
            setError('');
            setMessage('');

            try {
              const updated = await apiWrite<IncidentRecord>(
                `/api/incidents/${encodeURIComponent(incident.id)}/reopen`,
                'POST'
              );

              if (updated.id !== incident.id) {
                throw new Error('Invalid incident response');
              }

              onUpdated(updated);
              setMessage('Incident reopened successfully.');

            } catch (err) {
              setError(err instanceof Error
                ? err.message
                : 'Unable to reopen incident');
            } finally {
              setBusy(false);
            }
          }}
        >
          Reopen Incident
        </button>
      )}

      

      

      {error && <p role="alert" className="ic-action-error">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
