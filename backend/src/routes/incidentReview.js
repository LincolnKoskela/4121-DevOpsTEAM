const pool = require('../db');
const { withTransaction } = require('../services/transaction');
const { writeAudit } = require('../services/audit');

const FIELDS = [
  'description',
  'business_impact',
  'root_cause',
  'resolution_summary',
  'corrective_actions',
  'lessons_learned',
  'follow_up_owner',
  'follow_up_deadline'
];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function commander(user) {
  return ['super-admin', 'incident-commander']
    .includes(user.role);
}

async function readReview(db, id) {
  const { rows } = await db.query(
    `SELECT
       COALESCE(i.description, '') AS description,
       COALESCE(r.business_impact, '') AS business_impact,
       COALESCE(r.root_cause, '') AS root_cause,
       COALESCE(r.resolution_summary, '') AS resolution_summary,
       COALESCE(r.corrective_actions, '') AS corrective_actions,
       COALESCE(r.lessons_learned, '') AS lessons_learned,
       COALESCE(r.follow_up_owner, '') AS follow_up_owner,
       COALESCE(r.follow_up_deadline::text, '') AS follow_up_deadline,
       COALESCE(r.revision, 0) AS revision,
       r.updated_by,
       r.updated_at
     FROM public.incidents i
     LEFT JOIN public.incident_reviews r
       ON r.incident_id = i.id
     WHERE i.id = $1`,
    [id]
  );

  return rows[0] || null;
}

module.exports = function registerIncidentReview(router) {

  router.get('/:id/review', async (req, res) => {
    if (!commander(req.user)) {
      return res.status(403).json({
        error: 'Commander access required'
      });
    }

    if (!UUID.test(req.params.id)) {
      return res.status(400).json({
        error: 'Invalid incident ID'
      });
    }

    try {
      const review = await readReview(pool, req.params.id);

      if (!review) {
        return res.status(404).json({
          error: 'Incident not found'
        });
      }

      res.set('Cache-Control', 'no-store');
      return res.json(review);

    } catch (error) {
      console.error('Review retrieval failed:', error.code);
      return res.status(500).json({
        error: 'Unable to load incident review'
      });
    }
  });

  router.patch('/:id/review', async (req, res) => {
    if (!commander(req.user)) {
      return res.status(403).json({
        error: 'Commander access required'
      });
    }

    if (!UUID.test(req.params.id)) {
      return res.status(400).json({
        error: 'Invalid incident ID'
      });
    }

    const body = req.body || {};

    if (
      !Number.isInteger(body.revision) ||
      body.revision < 0 ||
      Object.keys(body).some(
        key => key !== 'revision' && !FIELDS.includes(key)
      )
    ) {
      return res.status(400).json({
        error: 'Invalid review request'
      });
    }

    const values = {};

    for (const field of FIELDS) {
      const value = body[field];

      const maxLength =
        field === 'follow_up_owner' ? 100 :
        field === 'follow_up_deadline' ? 10 : 3000;

      if (
        typeof value !== 'string' ||
        value.length > maxLength
      ) {
        return res.status(400).json({
          error: `Invalid field: ${field}`
        });
      }

      values[field] = value.trim();
    }

    const date = values.follow_up_deadline;

    if (date) {
      const parsed = new Date(`${date}T00:00:00Z`);

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date.startsWith('0000') ||
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date
      ) {
        return res.status(400).json({
          error: 'Invalid follow-up deadline'
        });
      }
    }

    try {
      const result = await withTransaction(async client => {
        const id = req.params.id;

        const incident = await client.query(
          `SELECT id FROM public.incidents
           WHERE id = $1 FOR UPDATE`,
          [id]
        );

        if (!incident.rows.length) {
          return { status: 404 };
        }

        const previous = await readReview(client, id);

        if (previous.revision !== body.revision) {
          return { status: 409 };
        }

        const changed = FIELDS.filter(
          field => previous[field] !== values[field]
        );

        if (!changed.length) {
          return { status: 200, review: previous };
        }

        if (changed.includes('description')) {
          await client.query(
            `UPDATE public.incidents
             SET description = $2
             WHERE id = $1`,
            [id, values.description]
          );
        }

        await client.query(
          `INSERT INTO public.incident_reviews (
             incident_id,
             business_impact,
             root_cause,
             resolution_summary,
             corrective_actions,
             lessons_learned,
             follow_up_owner,
             follow_up_deadline,
             updated_by
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (incident_id)
           DO UPDATE SET
             business_impact = EXCLUDED.business_impact,
             root_cause = EXCLUDED.root_cause,
             resolution_summary = EXCLUDED.resolution_summary,
             corrective_actions = EXCLUDED.corrective_actions,
             lessons_learned = EXCLUDED.lessons_learned,
             follow_up_owner = EXCLUDED.follow_up_owner,
             follow_up_deadline = EXCLUDED.follow_up_deadline,
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW(),
             revision = incident_reviews.revision + 1`,
          [
            id,
            values.business_impact,
            values.root_cause,
            values.resolution_summary,
            values.corrective_actions,
            values.lessons_learned,
            values.follow_up_owner,
            date || null,
            req.user.username
          ]
        );

        const review = await readReview(client, id);

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.review_updated',
          resourceType: 'incident',
          resourceId: id,
          incidentId: id,
          details: {
            revision: review.revision,
            changed_count: changed.length
          }
        });

        return { status: 200, review };
      });

      if (result.status === 404) {
        return res.status(404).json({
          error: 'Incident not found'
        });
      }

      if (result.status === 409) {
        return res.status(409).json({
          error: 'Review changed by another user. Reload before saving.'
        });
      }

      res.set('Cache-Control', 'no-store');
      return res.json(result.review);

    } catch (error) {
      console.error('Review update failed:', error.code);

      return res.status(500).json({
        error: 'Unable to save incident review'
      });
    }
  });
};
