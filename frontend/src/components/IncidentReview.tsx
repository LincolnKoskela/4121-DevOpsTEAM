import { useEffect, useState, FormEvent } from 'react';
import { apiWrite } from '../auth/client';

const fields = [
  ['description', 'Incident Description'],
  ['business_impact', 'Business Impact'],
  ['root_cause', 'Root Cause Analysis'],
  ['resolution_summary', 'Resolution Summary'],
  ['corrective_actions', 'Corrective and Preventive Actions'],
  ['lessons_learned', 'Lessons Learned'],
  ['follow_up_owner', 'Follow-up Owner'],
  ['follow_up_deadline', 'Target Completion Date']
] as const;

type Field = typeof fields[number][0];

type Review = Record<Field, string> & {
  revision: number;
  updated_by: string | null;
  updated_at: string | null;
};

export default function IncidentReview({
  incidentId
}: {
  incidentId: string;
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);

  const endpoint =
    `/api/incidents/${encodeURIComponent(incidentId)}/review`;

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setReview(null);
    setDirty(false);
    setError('');

    async function load() {
      try {
        const response = await fetch(endpoint, {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data: Review = await response.json();

        if (!controller.signal.aborted) {
          setReview(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : 'Unable to load review');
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

  function update(field: Field, value: string) {
    setReview(previous =>
      previous ? { ...previous, [field]: value } : previous
    );

    setDirty(true);
    setMessage('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!review || saving || !dirty) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const body = {
        ...Object.fromEntries(
          fields.map(([key]) => [key, review[key]])
        ),
        revision: review.revision
      };

      const saved = await apiWrite<Review>(
        endpoint, 'PATCH', body
      );

      setReview(saved);
      setDirty(false);
      setMessage('Incident review saved successfully.');

    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : 'Unable to save review');
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="ic-review-panel">
      <summary>
        <strong>Post-Incident Review</strong>
        {dirty && ' — Unsaved changes'}
      </summary>

      <p className="ic-action-muted">
        Document investigation findings and actions for the
        incident report. Reviews may be updated after closure.
      </p>

      {loading && <p>Loading incident review...</p>}

      {error && (
        <p role="alert" className="ic-action-error">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      <button
        type="button"
        className="cloudops-button"
        disabled={loading || saving}
        onClick={() => {
          if (
            dirty &&
            !window.confirm('Discard unsaved review changes?')
          ) return;

          setMessage('');
          setRefresh(v => v + 1);
        }}
      >
        Reload Review
      </button>

      {review && (
        <form className="ic-review-form" onSubmit={save}>

          {fields.map(([key, label]) => (
            <label className="ic-action-field" key={key}>
              {label}

              {key === 'follow_up_owner' ||
               key === 'follow_up_deadline' ? (
                <input
                  className="cloudops-input"
                  type={key === 'follow_up_deadline'
                    ? 'date'
                    : 'text'}
                  value={review[key]}
                  maxLength={100}
                  disabled={saving}
                  onChange={e => update(key, e.target.value)}
                />
              ) : (
                <textarea
                  className="cloudops-input"
                  rows={4}
                  value={review[key]}
                  maxLength={3000}
                  disabled={saving}
                  onChange={e => update(key, e.target.value)}
                />
              )}
            </label>
          ))}

          <button
            type="submit"
            className="cloudops-button ic-primary-action"
            disabled={saving || !dirty}
          >
            {saving ? 'Saving...' : 'Save Incident Review'}
          </button>

          {review.updated_at && (
            <small>
              Revision {review.revision}
              {' · Updated by '}
              {review.updated_by}
              {' · '}
              {new Date(review.updated_at).toLocaleString()}
            </small>
          )}
        </form>
      )}
    </details>
  );
}
