const router = require('express').Router();
const pool = require('../db');
const { writeAudit } = require('../services/audit');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { csrfForWrites } = require('../middleware/csrf');

router.use(authenticate);
router.use(csrfForWrites);
router.use(authorize);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PRIORITIES = ['P0', 'P1', 'P2', 'P3'];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: error.message
    });
  }

  console.error('Alert operation failed:', error.message);

  return res.status(500).json({
    error: 'Alert operation failed'
  });
}

async function transaction(work) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await work(client);

    await client.query('COMMIT');

    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function lockAlert(client, id) {
  if (!UUID_PATTERN.test(id)) {
    throw new HttpError(400, 'Invalid alert UUID');
  }

  const result = await client.query(
    `SELECT *
     FROM alert_events
     WHERE id = $1
     FOR UPDATE`,
    [id]
  );

  if (!result.rows.length) {
    throw new HttpError(404, 'Alert not found');
  }

  return result.rows[0];
}

// GET /alerts
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        ae.id,
        ae.incident_id,
        ae.source,
        ae.payload,
        ae.received_at,
        i.title AS incident_title,
        aa.acknowledged_by,
        aa.acknowledged_at
      FROM alert_events ae
      LEFT JOIN incidents i
        ON ae.incident_id = i.id
      LEFT JOIN alert_acknowledgements aa
        ON ae.id = aa.alert_id
      ORDER BY ae.received_at DESC, ae.id DESC
      LIMIT 50
    `);

    return res.json(rows);
  } catch (error) {
    return handleError(res, error);
  }
});

// POST /alerts
// Manually record an unassigned alert.
router.post('/', async (req, res) => {
  const { title, message } = req.body || {};

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.trim().length > 200 ||
    typeof message !== 'string' ||
    message.length > 2000
  ) {
    return res.status(400).json({
      error: 'Valid title and message required'
    });
  }

  try {
    const payload = {
      event: title.trim(),
      message: message.trim(),
      reported_by: req.user.username
    };

    const alert = await transaction(async client => {
      const { rows } = await client.query(
      `INSERT INTO alert_events
       (incident_id, source, payload)
       VALUES (NULL, $1, $2::jsonb)
       RETURNING *`,
      [
        'manual',
        JSON.stringify(payload)
      ]
    );

    const created = rows[0];

      await writeAudit(client, {
        actor: req.user,
        action: 'alert.created',
        resourceType: 'alert',
        resourceId: created.id,
        details: { source: 'manual' }
      });

      return created;
    });

    return res.status(201).json(alert);
  } catch (error) {
    return handleError(res, error);
  }
});

// PATCH /alerts/:id/acknowledge
router.patch('/:id/acknowledge', async (req, res) => {
  try {
    const acknowledgement = await transaction(
      async client => {
        const alert = await lockAlert(client, req.params.id);

        const inserted = await client.query(
          `INSERT INTO alert_acknowledgements
           (alert_id, acknowledged_by)
           VALUES ($1, $2)
           ON CONFLICT (alert_id) DO NOTHING`,
          [
            req.params.id,
            req.user.username
          ]
        );

        const result = await client.query(
          `SELECT alert_id,
                  acknowledged_by,
                  acknowledged_at
           FROM alert_acknowledgements
           WHERE alert_id = $1`,
          [req.params.id]
        );

        if (inserted.rowCount === 1) {
          await writeAudit(client, {
            actor: req.user,
            action: 'alert.acknowledged',
            resourceType: 'alert',
            resourceId: alert.id,
            incidentId: alert.incident_id
          });
        }

        return result.rows[0];
      }
    );

    return res.json(acknowledgement);
  } catch (error) {
    return handleError(res, error);
  }
});

// POST /alerts/:id/incident
router.post('/:id/incident', async (req, res) => {
  const { title, priority } = req.body || {};

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.trim().length > 200 ||
    !PRIORITIES.includes(priority)
  ) {
    return res.status(400).json({
      error: 'Valid title and priority required'
    });
  }

  try {
    const result = await transaction(
      async client => {
        const alert = await lockAlert(
          client,
          req.params.id
        );

        if (alert.incident_id) {
          throw new HttpError(
            409,
            'Alert is already linked to an incident'
          );
        }

        const description =
          typeof alert.payload?.message === 'string'
            ? alert.payload.message.slice(0, 2000)
            : '';

        const incidentResult = await client.query(
          `INSERT INTO incidents
           (title, description, priority, declared_by)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [
            title.trim(),
            description,
            priority,
            req.user.username
          ]
        );

        const incident = incidentResult.rows[0];

        const linked = await client.query(
          `UPDATE alert_events
           SET incident_id = $1
           WHERE id = $2
             AND incident_id IS NULL`,
          [incident.id, alert.id]
        );

        if (linked.rowCount !== 1) {
          throw new HttpError(
            409,
            'Alert is already linked'
          );
        }

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.created',
          resourceType: 'incident',
          resourceId: incident.id,
          incidentId: incident.id,
          details: { priority }
        });

        await writeAudit(client, {
          actor: req.user,
          action: 'alert.converted',
          resourceType: 'alert',
          resourceId: alert.id,
          incidentId: incident.id,
          details: { priority }
        });

        return {
          alert_id: alert.id,
          incident
        };
      }
    );

    return res.status(201).json(result);
  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;
