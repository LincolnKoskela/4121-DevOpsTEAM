const router = require('express').Router();
const pool = require('../db');

const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { csrfForWrites } = require('../middleware/csrf');
const { writeAudit } = require('../services/audit');
const { withTransaction } = require('../services/transaction');

const {
  listTemplates,
  createFromTemplate
} = require('../services/runbookTemplates');

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(authenticate);
router.use(csrfForWrites);
router.use(authorize);

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

class RunbookError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error) {
  if (error instanceof RunbookError) {
    return res.status(error.status).json({
      error: error.message
    });
  }

  console.error('Runbook operation failed:', error.code);

  return res.status(500).json({
    error: 'Runbook operation failed'
  });
}

function isCommander(user) {
  return [
    'super-admin',
    'incident-commander'
  ].includes(user.role);
}

async function getIncident(db, id, lock = false) {
  if (!UUID.test(id)) {
    throw new RunbookError(400, 'Invalid incident ID');
  }

  const { rows } = await db.query(
    `SELECT id, status
     FROM public.incidents
     WHERE id = $1
     ${lock ? 'FOR UPDATE' : ''}`,
    [id]
  );

  if (!rows.length) {
    throw new RunbookError(404, 'Incident not found');
  }

  return rows[0];
}

async function canUpdate(db, user, incident) {
  if (incident.status === 'closed') {
    return false;
  }

  if (isCommander(user)) {
    return true;
  }

  if (user.role !== 'responder') {
    return false;
  }

  const { rows } = await db.query(
    `SELECT 1
     FROM public.responders
     WHERE incident_id = $1
       AND user_name = $2
       AND role = 'responder'
     LIMIT 1`,
    [incident.id, user.username]
  );

  return rows.length > 0;
}

// GET /runbooks/templates
router.get('/templates', (req, res) => {
  return res.json(listTemplates());
});

// GET /runbooks/incident/:id
router.get('/incident/:id', async (req, res) => {
  try {
    const incident = await getIncident(
      pool, req.params.id
    );

    const writable = await canUpdate(
      pool, req.user, incident
    );

    res.set(
      'X-Runbook-Can-Update',
      String(writable)
    );

    res.set(
      'X-Runbook-Can-Assign',
      String(
        isCommander(req.user) &&
        incident.status !== 'closed'
      )
    );

    const { rows } = await pool.query(
      `SELECT id, incident_id, name,
              steps, created_at
       FROM public.runbooks
       WHERE incident_id = $1
       ORDER BY created_at DESC`,
      [incident.id]
    );

    return res.json(rows);

  } catch (error) {
    return handleError(res, error);
  }
});

// POST /runbooks/incident/:id
router.post('/incident/:id', async (req, res) => {
  if (!isCommander(req.user)) {
    return res.status(403).json({
      error: 'Commander access required'
    });
  }

  const templateKey = req.body?.template_key;
  const template = createFromTemplate(templateKey);

  if (!template) {
    return res.status(400).json({
      error: 'Invalid runbook template'
    });
  }

  try {
    const runbook = await withTransaction(
      async client => {
        const incident = await getIncident(
          client, req.params.id, true
        );

        if (incident.status === 'closed') {
          throw new RunbookError(
            409, 'Reopen the incident before assigning runbooks'
          );
        }

        const duplicate = await client.query(
          `SELECT id FROM public.runbooks
           WHERE incident_id = $1
             AND name = $2`,
          [incident.id, template.name]
        );

        if (duplicate.rows.length) {
          throw new RunbookError(
            409, 'This runbook is already assigned'
          );
        }

        const { rows } = await client.query(
          `INSERT INTO public.runbooks (
             incident_id, name, steps
           )
           VALUES ($1, $2, $3::jsonb)
           RETURNING *`,
          [
            incident.id,
            template.name,
            JSON.stringify(template.steps)
          ]
        );

        const created = rows[0];

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.runbook_assigned',
          resourceType: 'runbook',
          resourceId: created.id,
          incidentId: incident.id,
          details: {
            template_key: templateKey,
            step_count: template.steps.length
          }
        });

        return created;
      }
    );

    return res.status(201).json(runbook);

  } catch (error) {
    return handleError(res, error);
  }
});

// PATCH /runbooks/:id/steps/:order
router.patch('/:id/steps/:order', async (req, res) => {
  const { id, order } = req.params;
  const completed = req.body?.completed;
  const stepOrder = Number(order);

  if (
    !UUID.test(id) ||
    !/^[1-9][0-9]*$/.test(order) ||
    !Number.isSafeInteger(stepOrder) ||
    typeof completed !== 'boolean'
  ) {
    return res.status(400).json({
      error: 'Invalid runbook step request'
    });
  }

  try {
    const result = await withTransaction(
      async client => {
        const linked = await client.query(
          `SELECT incident_id
           FROM public.runbooks
           WHERE id = $1`,
          [id]
        );

        if (!linked.rows.length) {
          throw new RunbookError(
            404, 'Runbook not found'
          );
        }

        if (!linked.rows[0].incident_id) {
          throw new RunbookError(
            409, 'Runbook is not assigned to an incident'
          );
        }

        const incident = await getIncident(
          client,
          linked.rows[0].incident_id,
          true
        );

        if (!(await canUpdate(
          client, req.user, incident
        ))) {
          throw new RunbookError(
            403,
            'You cannot update runbooks for this incident'
          );
        }

        const { rows } = await client.query(
          `SELECT *
           FROM public.runbooks
           WHERE id = $1
             AND incident_id = $2
           FOR UPDATE`,
          [id, incident.id]
        );

        if (!rows.length) {
          throw new RunbookError(
            404, 'Runbook assignment not found'
          );
        }

        const runbook = rows[0];

        if (!Array.isArray(runbook.steps)) {
          throw new RunbookError(
            409, 'Invalid stored runbook structure'
          );
        }

        const matches = runbook.steps.filter(
          step => step && step.order === stepOrder
        );

        if (matches.length !== 1) {
          throw new RunbookError(
            404, 'Unique runbook step not found'
          );
        }

        const previous = matches[0];

        if (typeof previous.completed !== 'boolean') {
          throw new RunbookError(
            409, 'Invalid stored completion status'
          );
        }

        const step = {
          ...previous,
          completed
        };

        if (previous.completed !== completed) {
          const steps = runbook.steps.map(item =>
            item.order === stepOrder ? step : item
          );

          await client.query(
            `UPDATE public.runbooks
             SET steps = $1::jsonb
             WHERE id = $2`,
            [JSON.stringify(steps), id]
          );

          await writeAudit(client, {
            actor: req.user,
            action: 'incident.runbook_step_updated',
            resourceType: 'runbook',
            resourceId: id,
            incidentId: incident.id,
            details: {
              step_order: stepOrder,
              previous_completed: previous.completed,
              completed
            }
          });
        }

        return {
          runbook_id: id,
          step
        };
      }
    );

    return res.json(result);

  } catch (error) {
    return handleError(res, error);
  }
});


// GET /runbooks/incident/:id/postmortem
router.get('/incident/:id/postmortem', async (req, res) => {
  if (!isCommander(req.user)) {
    return res.status(403).json({
      error: 'Postmortem access requires a commander'
    });
  }

  try {
    const incident = await getIncident(
      pool, req.params.id
    );

    const url = 'https://127.0.0.1:5200/report';

    const reportToken = require('node:fs')
      .readFileSync('/run/secrets/report_token', 'utf8')
      .trim();

    const snapshot = await withTransaction(async client => {
      await client.query(
        'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY'
      );

      const id = incident.id;

      const record = await client.query(
        'SELECT * FROM public.incidents WHERE id = $1',
        [id]
      );

      if (!record.rows.length) {
        throw new RunbookError(404, 'Incident not found');
      }

      const responders = await client.query(
        `SELECT user_name, role, assigned_at
         FROM public.responders
         WHERE incident_id = $1
         ORDER BY assigned_at`,
        [id]
      );

      const runbooks = await client.query(
        `SELECT id, name, steps, created_at
         FROM public.runbooks
         WHERE incident_id = $1
         ORDER BY created_at`,
        [id]
      );

      const events = await client.query(
        `SELECT source, payload, received_at
         FROM public.alert_events
         WHERE incident_id = $1
         ORDER BY received_at DESC, id DESC
         LIMIT 501`,
        [id]
      );

      const audits = await client.query(
        `SELECT actor_username, action, details,
                outcome, created_at
         FROM public.audit_logs a
         WHERE a.category IN ('incident', 'alert')
           AND (
             a.incident_id = $1
             OR (
               a.resource_type = 'alert'
               AND EXISTS (
                 SELECT 1 FROM public.alert_events e
                 WHERE e.id = a.resource_id
                   AND e.incident_id = $1
               )
             )
           )
         ORDER BY created_at DESC, id DESC
         LIMIT 501`,
        [id]
      );

      const review = await client.query(
        `SELECT business_impact,
                root_cause,
                resolution_summary,
                corrective_actions,
                lessons_learned,
                follow_up_owner,
                follow_up_deadline::text,
                revision,
                updated_by,
                updated_at
         FROM public.incident_reviews
         WHERE incident_id = $1`,
        [id]
      );

      return {
        incident: record.rows[0],
        review: review.rows[0] || {},
        responders: responders.rows,
        runbooks: runbooks.rows,
        events: events.rows.slice(0, 500).reverse(),
        events_truncated: events.rows.length > 500,
        audit_logs: audits.rows.slice(0, 500).reverse(),
        audit_truncated: audits.rows.length > 500
      };
    });

    let pdf;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${reportToken}`
        },
        body: JSON.stringify(snapshot),
        redirect: 'error',
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok) {
        if (response.body) await response.body.cancel();

        throw new Error('Report service unavailable');
      }

      const contentType =
        response.headers.get('content-type') || '';

      if (
        contentType.split(';')[0].trim() !== 'application/pdf' ||
        !response.body
      ) {
        if (response.body) await response.body.cancel();

        throw new Error('Invalid report response');
      }

      const MAX_BYTES = 10 * 1024 * 1024;
      const chunks = [];
      let size = 0;

      for await (const chunk of response.body) {
        size += chunk.byteLength;

        if (size > MAX_BYTES) {
          throw new Error('Report size limit exceeded');
        }

        chunks.push(Buffer.from(chunk));
      }

      pdf = Buffer.concat(chunks);

      if (pdf.subarray(0, 5).toString() !== '%PDF-') {
        throw new Error('Invalid PDF report');
      }

    } catch (error) {
      console.error('Postmortem service request failed');

      return res.status(502).json({
        error: 'Unable to generate postmortem report'
      });
    }

    await writeAudit(pool, {
      actor: req.user,
      action: 'incident.postmortem_generated',
      resourceType: 'incident',
      resourceId: incident.id,
      incidentId: incident.id
    });

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition':
        `attachment; filename="postmortem-${incident.id}.pdf"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });

    return res.send(pdf);

  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;
