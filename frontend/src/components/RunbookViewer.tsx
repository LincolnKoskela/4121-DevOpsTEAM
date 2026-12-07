import { useEffect, useState } from 'react';
import { apiWrite } from '../auth/client';

type RunbookStep = {
  order: number;
  title: string;
  instructions: string;
  completed: boolean;
};

type Runbook = {
  id: string;
  incident_id: string;
  name: string;
  steps: RunbookStep[];
  created_at: string;
};

type Template = {
  key: string;
  name: string;
  step_count: number;
};

type Props = {
  incidentId: string;
};

export default function RunbookViewer({
  incidentId
}: Props) {
  const [runbooks, setRunbooks] = useState<Runbook[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selected, setSelected] = useState('');
  const [canAssign, setCanAssign] = useState(false);
  const [canUpdate, setCanUpdate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);

  const endpoint =
    `/api/runbooks/incident/${encodeURIComponent(incidentId)}`;

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError('');
    setCanAssign(false);
    setCanUpdate(false);
    setRunbooks([]);

    async function load() {
      try {
        const options: RequestInit = {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal
        };

        const [response, library] = await Promise.all([
          fetch(endpoint, options),
          fetch('/api/runbooks/templates', options)
        ]);

        if (!response.ok || !library.ok) {
          throw new Error(
            `Runbook retrieval failed: HTTP ${
              !response.ok ? response.status : library.status
            }`
          );
        }

        const data: Runbook[] = await response.json();
        const available: Template[] = await library.json();

        if (!controller.signal.aborted) {
          setRunbooks(data);
          setTemplates(available);

          setCanAssign(
            response.headers.get(
              'X-Runbook-Can-Assign'
            ) === 'true'
          );

          setCanUpdate(
            response.headers.get(
              'X-Runbook-Can-Update'
            ) === 'true'
          );
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : 'Unable to load runbooks');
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

  async function perform(work: () => Promise<void>) {
    if (busy || loading) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await work();
      setRefresh(value => value + 1);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Runbook operation failed');
    } finally {
      setBusy(false);
    }
  }

  function assignTemplate() {
    if (!canAssign || !selected) return;

    void perform(async () => {
      await apiWrite(
        endpoint,
        'POST',
        { template_key: selected }
      );

      setSelected('');
      setMessage('Runbook assigned successfully.');
    });
  }

  function updateStep(
    runbookId: string,
    order: number,
    completed: boolean
  ) {
    if (!canUpdate) return;

    void perform(async () => {
      await apiWrite(
        `/api/runbooks/${encodeURIComponent(runbookId)}/steps/${order}`,
        'PATCH',
        { completed }
      );

      setMessage('Recovery step updated.');
    });
  }

  const total = runbooks.reduce(
    (sum, item) => sum + item.steps.length, 0
  );

  const completed = runbooks.reduce(
    (sum, item) =>
      sum + item.steps.filter(step => step.completed).length,
    0
  );

  const progress = total
    ? Math.round(completed / total * 100)
    : 0;

  const availableTemplates = templates.filter(
    template =>
      !runbooks.some(runbook => runbook.name === template.name)
  );

  return (
    <section className="cloudops-runbook-viewer">
      <div className="ic-personnel-heading">
        <h3>Incident Recovery Runbooks</h3>

        <button
          type="button"
          className="cloudops-button"
          disabled={busy || loading}
          onClick={() => setRefresh(value => value + 1)}
        >
          Refresh
        </button>
      </div>

      {loading && <p>Loading recovery runbooks...</p>}

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      {!loading && !error && (
        <>
          <div className="ic-runbook-overview">
            <strong>{progress}% recovery checklist complete</strong>
            <p>{completed} of {total} steps completed</p>

            <progress
              aria-label="Recovery checklist completion"
              max={100}
              value={progress}
            />
          </div>

          {canAssign && (
            <div className="ic-runbook-assign">
              <label className="ic-action-field">
                Assign recovery runbook

                <select
                  className="cloudops-input"
                  value={selected}
                  disabled={busy}
                  onChange={e => setSelected(e.target.value)}
                >
                  <option value="">Select a template</option>

                  {availableTemplates.map(template => (
                    <option
                      key={template.key}
                      value={template.key}
                    >
                      {template.name} ({template.step_count} steps)
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="cloudops-button ic-primary-action"
                disabled={busy || !selected}
                onClick={assignTemplate}
              >
                + Assign Runbook
              </button>
            </div>
          )}

          {!canUpdate && (
            <p className="ic-action-muted">
              Read-only access to this incident's recovery checklist.
            </p>
          )}

          {runbooks.length === 0 && (
            <p>No runbooks assigned to this incident.</p>
          )}

          {runbooks.map(runbook => {
            const finished = runbook.steps.filter(
              step => step.completed
            ).length;

            const allDone =
              runbook.steps.length > 0 &&
              finished === runbook.steps.length;

            return (
              <article
                key={runbook.id}
                className="ic-runbook-card"
              >
                <div className="ic-personnel-heading">
                  <h4>{runbook.name}</h4>

                  <small>
                    {allDone
                      ? 'Completed'
                      : finished
                      ? 'In Progress'
                      : 'Not Started'}
                  </small>
                </div>

                <p>
                  {finished} / {runbook.steps.length} steps
                </p>

                <progress
                  aria-label={`${runbook.name} progress`}
                  max={runbook.steps.length || 1}
                  value={finished}
                />

                <ol className="ic-runbook-steps">
                  {[...runbook.steps]
                    .sort((a, b) => a.order - b.order)
                    .map(step => (
                      <li key={step.order}>
                        <label>
                          <input
                            type="checkbox"
                            checked={step.completed}
                            disabled={!canUpdate || busy}
                            onChange={e => updateStep(
                              runbook.id,
                              step.order,
                              e.target.checked
                            )}
                          />

                          <strong>{step.title}</strong>
                        </label>

                        <p>{step.instructions}</p>
                      </li>
                    ))}
                </ol>
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
