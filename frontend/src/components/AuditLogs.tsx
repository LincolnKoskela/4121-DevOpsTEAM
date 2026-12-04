import { useEffect, useState } from 'react';

type AuditRecord = {
  id: string;
  actor_username: string | null;
  actor_role: string | null;
  category: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  incident_id: string | null;
  outcome: string;
  details: Record<string, unknown>;
  created_at: string;
};

const ACTION_LABELS: Record<string, string> = {
  'incident.created': 'Incident created',
  'incident.status_changed': 'Incident status changed',
  'incident.responder_assigned': 'Responder assigned',
  'incident.responder_removed': 'Personnel removed',
  'incident.responder_reassigned': 'Personnel reassigned',
  'incident.postmortem_generated': 'Postmortem report generated',
  'incident.runbook_assigned': 'Recovery runbook assigned',
  'incident.runbook_step_updated': 'Recovery step updated',
  'incident.review_updated': 'Incident review updated',
  'incident.reopened': 'Incident reopened',
  'alert.created': 'Alert recorded',
  'alert.acknowledged': 'Alert acknowledged',
  'alert.converted': 'Alert converted to incident',
  'user.created': 'User created',
  'user.role_changed': 'User role changed',
  'user.status_changed': 'Account status changed',
  'profile.updated': 'Profile updated',
  'password.changed': 'Password changed',
  'auth.login_success': 'Login successful',
  'auth.login_failure': 'Login failed',
  'auth.logout': 'User signed out',
  'auth.access_denied': 'Access denied'
};

type Props = {
  role: string;
};

export default function AuditLogs({ role }: Props) {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const categories = role === 'super-admin'
    ? [
        'all', 'incident', 'alert',
        'administration', 'profile', 'authentication'
      ]
    : ['all', 'incident', 'alert'];

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(
          `/api/audit?category=${encodeURIComponent(category)}`,
          {
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal
          }
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data: AuditRecord[] = await response.json();

        if (!controller.signal.aborted) {
          setRecords(data);
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setRecords([]);
          setError(err instanceof Error
            ? err.message
            : 'Unable to retrieve audit logs');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [category, refresh]);

  const filtered = records.filter(record =>
    [
      record.actor_username || '',
      record.action,
      ACTION_LABELS[record.action] || '',
      record.category,
      record.resource_id || ''
    ].join(' ').toLowerCase().includes(
      search.toLowerCase()
    )
  );

  return (
    <section className="cloudops-card">
      <h2>Security and Activity Logs</h2>

      <p className="ic-action-muted">
        Review recorded operational and security activity.
        Displays up to 200 recent permitted events.
      </p>

      <div className="ic-action-form">
        <label className="ic-action-field">
          Search activity
          <input
            className="cloudops-input"
            value={search}
            placeholder="Search user, action or resource..."
            onChange={e => setSearch(e.target.value)}
          />
        </label>

        <label className="ic-action-field">
          Category
          <select
            className="cloudops-input"
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            {categories.map(item => (
              <option key={item} value={item}>
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="cloudops-button"
          onClick={() => setRefresh(v => v + 1)}
          disabled={loading}
        >
          Refresh Logs
        </button>
      </div>

      {loading && <p>Loading audit records...</p>}

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {!loading && !error && filtered.length === 0 && (
        <p>No matching audit events recorded.</p>
      )}

      <div className="ic-admin-table-wrap">
        <table className="ic-admin-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Activity</th>
              <th>Category</th>
              <th>Outcome</th>
              <th>Details</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map(record => (
              <tr key={record.id}>
                <td>
                  {new Date(
                    record.created_at
                  ).toLocaleString()}
                </td>

                <td>
                  <strong>
                    {record.actor_username || 'Unknown'}
                  </strong>
                  <br />
                  <small>{record.actor_role}</small>
                </td>

                <td>
                  {ACTION_LABELS[record.action]
                    || record.action}
                </td>

                <td>{record.category}</td>
                <td>{record.outcome}</td>

                <td>
                  <details>
                    <summary>View details</summary>

                    <pre style={{
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      maxWidth: 280
                    }}>
                      {JSON.stringify({
                        resource_type: record.resource_type,
                        resource_id: record.resource_id,
                        incident_id: record.incident_id,
                        ...record.details
                      }, null, 2)}
                    </pre>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
