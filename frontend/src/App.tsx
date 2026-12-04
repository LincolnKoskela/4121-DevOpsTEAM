import { useEffect, useState } from 'react';
import './App.css';
import './Workspace.css';
import IncidentWorkspaceTabs from './components/IncidentWorkspaceTabs';
import IncidentPersonnel from './components/IncidentPersonnel';
import IncidentReview from './components/IncidentReview';

import Login from './auth/Login';
import { AuthUser, currentUser, logout } from './auth/client';

import StatusBar from './components/StatusBar';
import IncidentTimeline from './components/IncidentTimeline';
import ResponderList from './components/ResponderList';
import RunbookViewer from './components/RunbookViewer';
import AlertFeed from './components/AlertFeed';
import SeverityChart from './components/SeverityChart';
import CloudOpsSidebar from './components/CloudOpsSidebar';
import UserAdministration from './components/UserAdministration';
import AuditLogs from './components/AuditLogs';
import UserProfile, { roleLabel, userInitials } from './components/UserProfile';
import IncidentActions, { CreateIncident } from './components/IncidentActions';

type Incident = {
  id: string;
  title: string;
  priority: string;
  status: string;
  declared_by: string;
  declared_at: string;
  escalation_sent_at: string | null;
};

type Page = 'Overview' | 'Incidents' | 'Alerts' | 'Runbooks' | 'Administration' | 'My Profile' | 'Audit Logs';
type Theme = 'light' | 'dark';

const ESCALATION_MINUTES: Record<string, number> = {
  P0: 5,
  P1: 15,
  P2: 60,
};

function getEscalationStatus(incident: Incident, now: number) {
  const priority = incident.priority.toUpperCase();
  const threshold = ESCALATION_MINUTES[priority];

  if (incident.escalation_sent_at) {
    return {
      label: 'Escalation Recorded',
      detail: new Date(incident.escalation_sent_at).toLocaleString(),
      color: '#15803d',
    };
  }

  if (['resolved', 'closed'].includes(incident.status.toLowerCase())) {
    return {
      label: 'Incident Closed',
      detail: 'No escalation recorded',
      color: '#64748b',
    };
  }

  if (!threshold) {
    return {
      label: 'Not Applicable',
      detail: 'No automatic escalation configured',
      color: '#64748b',
    };
  }

  const declared = new Date(incident.declared_at).getTime();

  if (!Number.isFinite(declared)) {
    return {
      label: 'Unknown',
      detail: 'Invalid declaration timestamp',
      color: '#64748b',
    };
  }

  const remaining = declared + threshold * 60000 - now;

  if (remaining <= 0) {
    return {
      label: 'Escalation Overdue',
      detail: `${threshold}-minute threshold exceeded`,
      color: '#dc2626',
    };
  }

  return {
    label: 'Escalation Pending',
    detail: `${Math.ceil(remaining / 60000)} minute(s) remaining`,
    color: '#d97706',
  };
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const authenticatedUser = await currentUser();
        if (active) setUser(authenticatedUser);
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error ? error.message : 'Session verification failed'
          );
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    }

    void restoreSession();
    return () => { active = false; };
  }, []);

  async function handleLogout() {
    setAuthError('');
    try {
      await logout();
      setPage('Overview');
      setUser(null);
      setIncidents([]);
      setSelectedId(null);
      setLastUpdated(null);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Logout failed'
      );
    }
  }

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<Page>('Overview');
  const [theme, setTheme] = useState<Theme>('light');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  function handleIncidentUpdated(updated: Incident) {
    setIncidents(previous =>
      previous.some(item => item.id === updated.id)
        ? previous.map(item => item.id === updated.id ? updated : item)
        : [updated, ...previous]
    );

    setRefreshVersion(previous => previous + 1);
  }

  function handleIncidentCreated(created: Incident) {
    handleIncidentUpdated(created);
    setSelectedId(created.id);
    setSearch('');
    setPriorityFilter('All');
    setPage('Incidents');
  }

 useEffect(() => {
  const timer = window.setInterval(() => {
    setNow(Date.now());
  }, 1000);

  return () => window.clearInterval(timer);
}, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();

  async function loadIncidents() {
    try {
      const response = await fetch('/api/incidents', {
        signal: controller.signal,
      });

      if (response.status === 401) {
        if (!controller.signal.aborted) {
          setUser(null);
          setIncidents([]);
          setSelectedId(null);
          setLastUpdated(null);
          setPage('Overview');
        }
        return;
      }

      if (!response.ok) {
        throw new Error(`API returned HTTP ${response.status}`);
      }

      const data: Incident[] = await response.json();

      if (!controller.signal.aborted) {
        setIncidents(data);

        setSelectedId((previous) =>
          previous && data.some((incident) => incident.id === previous)
            ? previous
            : data[0]?.id ?? null
        );

        setError(null);
        setLastUpdated(Date.now());
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error ? err.message : 'Failed to load incidents'
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  void loadIncidents();

  const interval = window.setInterval(() => {
    void loadIncidents();
  }, 15000);

  return () => {
    controller.abort();
    window.clearInterval(interval);
  };
}, [user, refreshVersion]);


  const activeIncidents = incidents.filter(
    (incident) =>
      !['resolved', 'closed'].includes(incident.status.toLowerCase())
  );

  const criticalIncidents = incidents.filter(
  (incident) => ['P0', 'P1'].includes(incident.priority.toUpperCase())
);

  const filteredIncidents = incidents.filter((incident) => {
    const matchesSearch = incident.title
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesPriority =
      priorityFilter === 'All' ||
      incident.priority.toUpperCase() === priorityFilter;

    return matchesSearch && matchesPriority;
  });

  const selectedIncident =
    incidents.find((incident) => incident.id === selectedId) ?? null;

  const metrics = [
    { label: 'Total Incidents', value: incidents.length, icon: '📋' },
    { label: 'Active Incidents', value: activeIncidents.length, icon: '⚡' },
    { label: 'High Severity / P0–P1', value: criticalIncidents.length, icon: '🚨' }
  ];

  if (authLoading) {
    return (
      <div className="ic-login-page">
        <p style={{ color: 'white' }}>Verifying secure session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Login
        onLogin={(authenticatedUser) => {
          setAuthError('');
          setLoading(true);
          setUser(authenticatedUser);
        }}
      />
    );
  }

  return (
    <div className="cloudops-app" data-theme={theme}>
      <div className="cloudops-layout">
        <CloudOpsSidebar
          page={page}
          onNavigate={setPage}
          role={user.role}
        />

        <div className="cloudops-content">

<header className="ic-app-header">
  <div className="ic-header-brand">
    <h2>☁ CloudOps Control Tower</h2>
    <small>Incident Command · DevSecOps Operations</small>
  </div>

  <div className="ic-header-actions">
    <div className="ic-header-status" role="status">
      <span style={{
        color: error ? '#dc2626'
          : lastUpdated ? '#15803d' : '#64748b'
      }}>
        {error ? '● API Disconnected'
          : lastUpdated ? '● API Connected'
          : '● Connecting'}
      </span>

      {lastUpdated && (
        <small>
          Updated {new Date(lastUpdated).toLocaleTimeString()}
        </small>
      )}
    </div>

    <button
      type="button"
      className="cloudops-button ic-theme-toggle"
      aria-label="Toggle color theme"
      onClick={() =>
        setTheme(theme === 'light' ? 'dark' : 'light')
      }
    >
      {theme === 'light' ? '☾' : '☀'}
    </button>

    <details className="ic-account-menu">
      <summary>
        <span className="ic-avatar">
          {userInitials(user)}
        </span>

        <span className="ic-account-identity">
          <strong>{user.display_name || user.username}</strong>
          <small>{roleLabel(user.role)}</small>
        </span>

        <span aria-hidden="true">▾</span>
      </summary>

      <div className="ic-account-dropdown">
        <button
          type="button"
          onClick={e => {
            e.currentTarget.closest('details')
              ?.removeAttribute('open');
            setPage('My Profile');
          }}
        >
          My Profile
        </button>

        <button
          type="button"
          onClick={e => {
            e.currentTarget.closest('details')
              ?.removeAttribute('open');
            setPage('My Profile');
          }}
        >
          Account Security
        </button>

        <button
          type="button"
          className="ic-signout"
          onClick={() => void handleLogout()}
        >
          Sign Out
        </button>
      </div>
    </details>
  </div>
</header>


        <main className="cloudops-main">
        <h1 style={{ marginBottom: 6 }}>
          {page === 'Overview'
            ? 'Infrastructure Overview'
            : page === 'Incidents'
            ? 'Incident Management'
            : page === 'Alerts'
            ? 'Security Alerts'
            : page === 'Administration'
            ? 'User Administration'
            : page === 'My Profile'
            ? 'My Profile'
            : page === 'Audit Logs'
            ? 'Audit Logs'
            : 'Recovery Runbooks'}
        </h1>

        <p style={{ color: 'var(--cloud-muted)' }}>
          Centralized operational visibility and incident response
        </p>

        {loading && <p>Loading incidents...</p>}

        {authError && (
          <p role="alert">Authentication: {authError}</p>
        )}
        {error && <p role="alert">Error: {error}</p>}

        {page === 'My Profile' && (
            <UserProfile
              key={user.id}
              user={user}
              onUpdated={setUser}
              onPasswordChanged={() => {
                setUser(null);
                setIncidents([]);
                setSelectedId(null);
                setLastUpdated(null);
                setPage('Overview');
              }}
            />
          )}

          {!loading && !error && (
          <>
            {(page === 'Overview' || page === 'Incidents') && (
              <>
                <div className="cloudops-grid" style={{ margin: '24px 0' }}>
                  {metrics.map((metric) => (
                    <div className="cloudops-card" key={metric.label}>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <span style={{ color: 'var(--cloud-muted)' }}>
                          {metric.label}
                        </span>
                        <span aria-hidden="true">{metric.icon}</span>
                      </div>
                      <h2 style={{ fontSize: 32, marginBottom: 0 }}>
                        {metric.value}
                      </h2>
                    </div>
                  ))}
                </div>

                {page === "Overview" && (
                  <div style={{ marginBottom: 20 }}>
                    <SeverityChart incidents={incidents} />
                  </div>
                )}

                <CreateIncident
                  role={user.role}
                  onCreated={handleIncidentCreated}
                />

                <div className="ic-incident-console">
<section className="cloudops-card ic-incident-explorer">
                  <h2>Incident Explorer</h2>

                  <div style={{
                    display: 'flex',
                    gap: 12,
                    flexWrap: 'wrap',
                    marginBottom: 20
                  }}>
                    <input
                      className="cloudops-input"
                      style={{ flex: '1 1 220px' }}
                      placeholder="Search incidents..."
                      aria-label="Search incidents"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />

                    <select
                      className="cloudops-input"
                      style={{ flex: '0 1 140px' }}
                      aria-label="Filter by priority"
                      value={priorityFilter}
                      onChange={(event) =>
                        setPriorityFilter(event.target.value)
                      }
                    >
                      <option value="All">All priorities</option>
                      <option value="P0">P0</option>
                      <option value="P1">P1</option>
                      <option value="P2">P2</option>
                      <option value="P3">P3</option>
                    </select>
                  </div>

                  <div className="ic-incident-list" role="region" aria-label="Incident list" tabIndex={0}>
{filteredIncidents.length === 0 ? (
                    <p>No incidents match your search.</p>
                  ) : (
                    filteredIncidents.map((incident) => (
                      <button
                          type="button"
                          key={incident.id}
                          className={`cloudops-incident-card ${
                            selectedId === incident.id ? 'is-selected' : ''
                          }`}
                          data-priority={incident.priority.toUpperCase()}
data-status={incident.status.toLowerCase()}
                          aria-pressed={selectedId === incident.id}
                          onClick={() => setSelectedId(incident.id)}
                        >
                          <div className="cloudops-incident-card-top">
                            <span className="cloudops-incident-priority">
                              {incident.priority.toUpperCase()}
                            </span>
                            {selectedId === incident.id && (
                              <span className="cloudops-incident-selection">Selected</span>
                            )}
                          </div>
                          <strong className="cloudops-incident-title">{incident.title}</strong>
                          <div className="cloudops-incident-card-bottom">
                            <span>Declared by: {incident.declared_by}</span>
                            <span className="cloudops-incident-status">{incident.status}</span>
                          </div>
                      </button>
                    ))
                  )}

    </div>
    {selectedIncident && (
      <a
        className="ic-workspace-jump"
        href="#ic-selected-incident"
      >
        Go to selected incident workspace
      </a>
    )}
</section>

                {selectedIncident && (

<section
  className="cloudops-card ic-incident-workspace"
  id="ic-selected-incident"
>
  <div className="ic-workspace-header">
    <div>
      <span className="ic-eyebrow">INCIDENT WORKSPACE</span>
      <h2>{selectedIncident.title}</h2>
      <p>
        Declared by {selectedIncident.declared_by}
      </p>
    </div>

    <div className="ic-workspace-status">
      <span
        className="ic-priority-tag"
        data-priority={selectedIncident.priority.toUpperCase()}
      >
        {selectedIncident.priority}
      </span>

      <span
        className="ic-status-tag"
        data-status={selectedIncident.status.toLowerCase()}
      >
        {selectedIncident.status}
      </span>
    </div>
  </div>

  <IncidentWorkspaceTabs
    key={selectedIncident.id}
    sections={[
      {
        id: 'overview',
        label: 'Overview',
        icon: '◫',
        content: (
          <>
<IncidentActions
                      key={selectedIncident.id}
                      incident={selectedIncident}
                      role={user.role}
                      onUpdated={handleIncidentUpdated}

                    />

                    <StatusBar
                      priority={selectedIncident.priority}
                      status={selectedIncident.status}
                    />

                    <div
  className="cloudops-card cloudops-escalation-panel"
  style={{ marginTop: 20, marginBottom: 20 }}
>
  <h3>⏱ Escalation Monitoring</h3>

  {(() => {
    const escalation = getEscalationStatus(selectedIncident, now);

    return (
      <>
        <p>
          <strong>Priority:</strong> {selectedIncident.priority}
        </p>

        <p>
          <strong>Threshold:</strong>{' '}
          {ESCALATION_MINUTES[selectedIncident.priority.toUpperCase()]
            ? `${ESCALATION_MINUTES[
                selectedIncident.priority.toUpperCase()
              ]} minutes`
            : 'Not configured'}
        </p>

        <p>
          <strong>Status:</strong>{' '}
          <span
            className="cloudops-escalation-badge"
            style={{ color: escalation.color }}
          >
            {escalation.label}
          </span>
        </p>

        <div className="cloudops-escalation-timestamp">
          <span aria-hidden="true">🕒</span>
          <span>{escalation.detail}</span>
        </div>
      </>
    );
  })()}

  <hr style={{ margin: '20px 0' }} />

  <h3>📄 Incident Post-Mortem</h3>

  <p style={{ color: 'var(--cloud-muted)' }}>
    Download the incident report with its details,
    alert events, and runbook activities.
  </p>

  {['super-admin', 'incident-commander'].includes(user.role) ? (
    <a
    className="cloudops-button cloudops-download-button"
    href={`/api/runbooks/incident/${selectedIncident.id}/postmortem`}
    download={`postmortem-${selectedIncident.id}.pdf`}
    style={{
      display: 'inline-block',
      textDecoration: 'none',
    }}
  >
    ⬇ Download Post-Mortem PDF
  </a>
  ) : (
    <p className="ic-action-muted">
      Postmortem reports require commander access.
    </p>
  )}
</div>

          </>
        )
      },
      {
        id: 'personnel',
        label: 'Personnel',
        icon: '◎',
        content: (
          ['super-admin', 'incident-commander'].includes(user.role) &&
          selectedIncident.status.toLowerCase() !== 'closed'
            ? (
              <IncidentPersonnel
                key={selectedIncident.id}
                incidentId={selectedIncident.id}
                onChanged={() =>
                  setRefreshVersion(previous => previous + 1)
                }
              />
            )
            : (
              <ResponderList
                key={`${selectedIncident.id}:${refreshVersion}`}
                incidentId={selectedIncident.id}
              />
            )
        )
      },
      {
        id: 'recovery',
        label: 'Recovery',
        icon: '☷',
        content: (
          <RunbookViewer
            key={`${selectedIncident.id}:${selectedIncident.status}:${refreshVersion}`}
            incidentId={selectedIncident.id}
          />
        )
      },
      {
        id: 'activity',
        label: 'Activity',
        icon: '◷',
        content: (
          <IncidentTimeline
            key={selectedIncident.id}
            incidentId={selectedIncident.id}
          />
        )
      },
      ...(
        ['super-admin', 'incident-commander'].includes(user.role)
          ? [
              {
                id: 'review',
                label: 'Review',
                icon: '▤',
                preserve: true,
                content: (
                  <IncidentReview
                    key={selectedIncident.id}
                    incidentId={selectedIncident.id}
                  />
                )
              }
            ]
          : []
      )
    ]}
  />
</section>
                )}
</div>

              </>
            )}

            {page === 'Alerts' && (
              <section className="cloudops-card">
                <AlertFeed
                  role={user.role}
                  onIncidentCreated={handleIncidentCreated}
                  onOpenIncident={(id) => {
                    setSelectedId(id);
                    setSearch('');
                    setPriorityFilter('All');
                    setPage('Incidents');
                    setRefreshVersion(v => v + 1);
                  }}
                />
              </section>
            )}

            {page === 'Administration' &&
              user.role === 'super-admin' && (
                <UserAdministration currentUserId={user.id} />
              )}

            {page === 'Audit Logs' &&
              ['super-admin', 'incident-commander'].includes(user.role) && (
                <AuditLogs role={user.role} />
              )}


{page === 'Runbooks' && (
  <section className="cloudops-card ic-runbook-library">
    <h2>Recovery Runbooks</h2>

    <p className="ic-action-muted">
      Select an incident to manage its recovery procedures.
    </p>

    <label className="ic-action-field">
      Select incident

      <select
        className="cloudops-input"
        value={selectedId || ''}
        onChange={e => setSelectedId(e.target.value || null)}
      >
        <option value="">Choose an incident</option>

        {incidents.map(incident => (
          <option key={incident.id} value={incident.id}>
            {incident.priority} - {incident.title} ({incident.status})
          </option>
        ))}
      </select>
    </label>

    {incidents
      .filter(incident => incident.id === selectedId)
      .map(incident => (
        <div
          className="ic-library-incident"
          key={incident.id}
        >
          <h3>{incident.title}</h3>

          <RunbookViewer
            key={`${incident.id}:${incident.status}:${refreshVersion}`}
            incidentId={incident.id}
          />
        </div>
      ))}

    {!selectedId && (
      <p>Select an incident to display its runbooks.</p>
    )}
</section>
            )}
          </>
        )}
        </main>
        </div>
      </div>
    </div>
  );
}

export default App;
