import { useEffect, useState } from 'react';

type AlertEvent = {
  id: string;
  source: string;
  payload: {
    event?: string;
    message?: string;
    severity?: string;
  };
  received_at: string;
};

type AuditEvent = {
  id: string;
  actor_username: string | null;
  action: string;
  outcome: string;
  details: Record<string, unknown>;
  created_at: string;
};

type TimelineEvent = {
  id: string;
  title: string;
  actor: string;
  description: string;
  timestamp: string;
  kind: 'alert' | 'audit';
};

type Props = {
  incidentId: string;
};

const LABELS: Record<string, string> = {
  'incident.created': 'Incident created',
  'incident.status_changed': 'Incident status changed',
  'incident.responder_assigned': 'Personnel assigned',
  'incident.responder_removed': 'Personnel removed',
  'incident.responder_reassigned': 'Personnel reassigned',
  'incident.postmortem_generated': 'Postmortem report generated',
  'incident.runbook_assigned': 'Recovery runbook assigned',
  'incident.runbook_step_updated': 'Recovery step updated',
  'incident.review_updated': 'Incident review updated',
  'incident.reopened': 'Incident reopened',
  'alert.created': 'Alert recorded',
  'alert.acknowledged': 'Alert acknowledged',
  'alert.converted': 'Alert converted to incident'
};

function describeAudit(event: AuditEvent): string {
  const d = event.details || {};

  if (event.action === 'incident.runbook_assigned') {
    return `${String(d.template_key || '')} — ${String(d.step_count || 0)} steps`;
  }

  if (event.action === 'incident.runbook_step_updated') {
    return `Step ${String(d.step_order || '')}: ${d.completed === true ? 'Completed' : 'Reopened'}`;
  }

  if (event.action === 'incident.status_changed' ||
      event.action === 'incident.reopened') {
    return `${String(d.previous_status || '')} → ${String(d.new_status || '')}`;
  }

  if (event.action === 'incident.responder_reassigned') {
    return `${String(d.previous_username || '')} → ${String(d.assigned_username || '')} (${String(d.assigned_role || '')})`;
  }

  if (
    event.action === 'incident.responder_assigned' ||
    event.action === 'incident.responder_removed'
  ) {
    return `${String(d.assigned_username || '')} — ${String(d.assigned_role || '')}`;
  }

  if (d.priority) {
    return `Priority: ${String(d.priority)}`;
  }

  return event.outcome;
}

export default function IncidentTimeline({
  incidentId
}: Props) {
  const [events, setEvents] =
    useState<TimelineEvent[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restricted, setRestricted] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(
      () => setRefresh(v => v + 1),
      15000
    );

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTimeline() {
      setLoading(true);
      setError('');
      setRestricted(false);

      const id = encodeURIComponent(incidentId);

      const options: RequestInit = {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal
      };

      try {
        const alertResponse = await fetch(
          `/api/incidents/${id}/events`,
          options
        );

        if (!alertResponse.ok) {
          throw new Error(
            `Alert history: HTTP ${alertResponse.status}`
          );
        }

        const alerts: AlertEvent[] =
          await alertResponse.json();

        const combined: TimelineEvent[] =
          alerts.map(event => ({
            id: `alert-${event.id}`,
            title: event.payload?.event || 'Alert received',
            actor: event.source,
            description:
              event.payload?.message || 'Monitoring alert',
            timestamp: event.received_at,
            kind: 'alert'
          }));

        if (!controller.signal.aborted) {
          setEvents(combined);
        }

        const auditResponse = await fetch(
          `/api/audit/incidents/${id}`,
          options
        );

        if (auditResponse.status === 403) {
          if (!controller.signal.aborted) {
            setRestricted(true);
          }
        } else {
          if (!auditResponse.ok) {
            throw new Error(
              `Audit history: HTTP ${auditResponse.status}`
            );
          }

          const records: AuditEvent[] =
            await auditResponse.json();

          combined.push(
            ...records.map(event => ({
              id: `audit-${event.id}`,
              title: LABELS[event.action] || event.action,
              actor: event.actor_username || 'System',
              description: describeAudit(event),
              timestamp: event.created_at,
              kind: 'audit' as const
            }))
          );
        }

        combined.sort(
          (a, b) =>
            Date.parse(a.timestamp) -
            Date.parse(b.timestamp)
        );

        if (!controller.signal.aborted) {
          setEvents([...combined]);
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : 'Unable to load incident history');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadTimeline();

    return () => controller.abort();
  }, [incidentId, refresh]);

  return (
    <section className="cloudops-incident-timeline">
      <div className="ic-timeline-heading">
        <h4>Incident Activity Timeline</h4>

        <button
          type="button"
          className="cloudops-button"
          onClick={() => setRefresh(v => v + 1)}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {loading && <p>Loading activity...</p>}

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {restricted && (
        <small>
          Detailed audit history is restricted for your role.
        </small>
      )}

      {!loading && !error && events.length === 0 && (
        <p>No recorded activity for this incident.</p>
      )}

      <ol className="ic-activity-timeline" tabIndex={0} aria-label="Incident activity history">
        {events.map(event => (
          <li key={event.id}>
            <div className="ic-timeline-dot" />

            <div className="ic-timeline-content">
              <strong>{event.title}</strong>

              <p>{event.description}</p>

              <small>
                {event.actor} · {event.kind}
              </small>

              <small>
                {new Date(
                  event.timestamp
                ).toLocaleString()}
              </small>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
