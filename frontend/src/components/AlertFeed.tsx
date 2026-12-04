import { FormEvent, useEffect, useState } from 'react';
import { apiWrite } from '../auth/client';
import type { IncidentRecord } from './IncidentActions';

type AlertEvent = {
  id: string;
  incident_id: string | null;
  incident_title: string | null;
  source: string;
  payload: {
    event?: string;
    message?: string;
    severity?: string;
  };
  received_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
};

type Props = {
  role: string;
  onIncidentCreated: (incident: IncidentRecord) => void;
  onOpenIncident: (id: string) => void;
};

function alertTitle(alert: AlertEvent): string {
  return typeof alert.payload?.event === 'string'
    ? alert.payload.event
    : 'Alert received';
}

function AlertFeed({
  role,
  onIncidentCreated,
  onOpenIncident
}: Props) {
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const [priorities, setPriorities] =
    useState<Record<string, string>>({});

  const commander =
    ['super-admin', 'incident-commander'].includes(role);
  const responder = role === 'responder';
  const canWrite = commander || responder;

  const allowedPriorities = commander
    ? ['P0', 'P1', 'P2', 'P3']
    : ['P2', 'P3'];

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);

      try {
        const response = await fetch('/api/alerts', {
          signal: controller.signal,
          credentials: 'same-origin',
          cache: 'no-store'
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data: AlertEvent[] = await response.json();

        if (!controller.signal.aborted) {
          setAlerts(data);
          setError('');
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : 'Unable to load alerts');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [refresh]);

  async function perform(
    work: () => Promise<void>
  ) {
    if (busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await work();
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Alert operation failed');
    } finally {
      setBusy(false);
    }
  }

  function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    void perform(async () => {
      await apiWrite('/api/alerts', 'POST', {
        title: title.trim(),
        message: description.trim()
      });

      setTitle('');
      setDescription('');
      setMessage('Alert recorded successfully.');
      setRefresh(v => v + 1);
    });
  }

  function acknowledge(alert: AlertEvent) {
    void perform(async () => {
      await apiWrite(
        `/api/alerts/${encodeURIComponent(alert.id)}/acknowledge`,
        'PATCH',
        {}
      );

      setMessage('Alert acknowledged.');
      setRefresh(v => v + 1);
    });
  }

  function convert(alert: AlertEvent) {
    void perform(async () => {
      const result = await apiWrite<{
        alert_id: string;
        incident: IncidentRecord;
      }>(
        `/api/alerts/${encodeURIComponent(alert.id)}/incident`,
        'POST',
        {
          title: alertTitle(alert).trim().slice(0, 200)
            || 'Security alert',
          priority: priorities[alert.id] || 'P2'
        }
      );

      if (!result.incident?.id) {
        throw new Error('Invalid incident response');
      }

      onIncidentCreated(result.incident);
    });
  }

  return (
    <section className="cloudops-alert-feed">
      <h2>Security Alert Management</h2>

      <div className="cloudops-grid">
        <div className="cloudops-card">
          <small>Recent alerts</small>
          <h2>{alerts.length}</h2>
        </div>

        <div className="cloudops-card">
          <small>Unassigned</small>
          <h2>
            {alerts.filter(a => !a.incident_id).length}
          </h2>
        </div>

        <div className="cloudops-card">
          <small>Acknowledged</small>
          <h2>
            {alerts.filter(a => a.acknowledged_at).length}
          </h2>
        </div>
      </div>

      {commander && (
        <section className="ic-action-panel">
          <h3>Record Manual Alert</h3>

          <form
            className="ic-action-form"
            onSubmit={createAlert}
          >
            <label className="ic-action-field">
              Alert title
              <input
                className="cloudops-input"
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={200}
                required
                disabled={busy}
              />
            </label>

            <label className="ic-action-field">
              Alert description
              <input
                className="cloudops-input"
                value={description}
                onChange={e => setDescription(e.target.value)}
                maxLength={2000}
                disabled={busy}
              />
            </label>

            <button
              type="submit"
              className="cloudops-button ic-primary-action"
              disabled={busy || !title.trim()}
            >
              + Record Alert
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="cloudops-button"
        disabled={busy || loading}
        onClick={() => setRefresh(v => v + 1)}
      >
        Refresh Alerts
      </button>

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      {loading && <p>Loading alerts...</p>}

      {!loading && alerts.length === 0 && (
        <p>No alerts recorded.</p>
      )}

      {alerts.map(alert => (
        <article
          key={alert.id}
          className="ic-action-panel"
        >
          <h3>{alertTitle(alert)}</h3>

          <p>
            {typeof alert.payload?.message === 'string'
              ? alert.payload.message
              : 'No description provided'}
          </p>

          <p>Source: {alert.source}</p>

          <p>
            Received: {
              new Date(alert.received_at).toLocaleString()
            }
          </p>

          <p>
            Status: <strong>
              {alert.acknowledged_at
                ? 'Acknowledged'
                : 'New'}
            </strong>
          </p>

          {alert.acknowledged_at && (
            <p>
              Acknowledged by: {alert.acknowledged_by}
              {' · '}
              {new Date(
                alert.acknowledged_at
              ).toLocaleString()}
            </p>
          )}

          <p>
            Incident: {
              alert.incident_title || 'Unassigned'
            }
          </p>

          <div className="ic-action-form">

            {canWrite && !alert.acknowledged_at && (
              <button
                type="button"
                className="cloudops-button"
                disabled={busy}
                onClick={() => acknowledge(alert)}
              >
                Acknowledge
              </button>
            )}

            {alert.incident_id && (
              <button
                type="button"
                className="cloudops-button"
                onClick={() => {
                  if (alert.incident_id) {
                    onOpenIncident(alert.incident_id);
                  }
                }}
              >
                Open Linked Incident
              </button>
            )}

            {canWrite && !alert.incident_id && (
              <>
                <label className="ic-action-field">
                  Incident priority
                  <select
                    className="cloudops-input"
                    value={priorities[alert.id] || 'P2'}
                    disabled={busy}
                    onChange={e => {
                      const value = e.target.value;

                      setPriorities(previous => ({
                        ...previous,
                        [alert.id]: value
                      }));
                    }}
                  >
                    {allowedPriorities.map(priority => (
                      <option
                        key={priority}
                        value={priority}
                      >
                        {priority}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  className="cloudops-button ic-primary-action"
                  disabled={busy}
                  onClick={() => convert(alert)}
                >
                  + Create Incident
                </button>
              </>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}

export default AlertFeed;
