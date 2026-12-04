const router = require('express').Router();
const pool = require('../db');
const { writeAudit } = require('../services/audit');
const { withTransaction } = require('../services/transaction');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { csrfForWrites } = require('../middleware/csrf');

// Protect every incident endpoint.
router.use(authenticate);
router.use(csrfForWrites);
router.use(authorize);


const INCIDENT_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class IncidentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function incidentError(res, error) {
  if (error instanceof IncidentError) {
    return res.status(error.status).json({
      error: error.message
    });
  }

  console.error('Incident operation failed:', error.code);

  return res.status(500).json({
    error: 'Incident operation failed'
  });
}

async function lockIncident(client, id) {
  if (!INCIDENT_UUID.test(id)) {
    throw new IncidentError(400, 'Invalid incident UUID');
  }

  const { rows } = await client.query(
    `SELECT *
     FROM incidents
     WHERE id = $1
     FOR UPDATE`,
    [id]
  );

  if (!rows.length) {
    throw new IncidentError(404, 'Incident not found');
  }

  return rows[0];
}

// POST /incidents
router.post('/', async (req, res) => {
  const { title, priority } = req.body || {};

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.trim().length > 200 ||
    !['P0', 'P1', 'P2', 'P3'].includes(priority)
  ) {
    return res.status(400).json({
      error: 'Valid title and priority required'
    });
  }

  try {
    const incident = await withTransaction(
      async client => {
        const { rows } = await client.query(
          `INSERT INTO incidents
           (title, priority, declared_by)
           VALUES ($1, $2, $3)
           RETURNING *`,
          [
            title.trim(),
            priority,
            req.user.username
          ]
        );

        const created = rows[0];

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.created',
          resourceType: 'incident',
          resourceId: created.id,
          incidentId: created.id,
          details: { priority }
        });

        return created;
      }
    );

    return res.status(201).json(incident);

  } catch (error) {
    return incidentError(res, error);
  }
});

// GET /incidents
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM incidents ORDER BY declared_at DESC'
    );

    return res.json(rows);

  } catch (error) {
    return incidentError(res, error);
  }
});

// PATCH /incidents/:id/status
router.patch('/:id/status', async (req, res) => {
  const { status } = req.body || {};

  const transitions = {
    open: ['investigating'],
    investigating: ['resolved'],
    resolved: ['closed'],
    closed: []
  };

  if (!['open', 'investigating', 'resolved', 'closed'].includes(status)) {
    return res.status(400).json({
      error: 'Invalid status'
    });
  }

  if (
    status === 'closed' &&
    !['super-admin', 'incident-commander'].includes(req.user.role)
  ) {
    return res.status(403).json({
      error: 'Closing incidents requires a commander'
    });
  }

  try {
    const incident = await withTransaction(
      async client => {
        const previous = await lockIncident(
          client, req.params.id
        );

        if (!(transitions[previous.status] || []).includes(status)) {
          throw new IncidentError(
            409,
            'Invalid incident status transition'
          );
        }

        const { rows } = await client.query(
          `UPDATE incidents
           SET status = $1,
               resolved_at = CASE
                 WHEN $1 = 'resolved' THEN NOW()
                 ELSE resolved_at
               END
           WHERE id = $2
           RETURNING *`,
          [status, previous.id]
        );

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.status_changed',
          resourceType: 'incident',
          resourceId: previous.id,
          incidentId: previous.id,
          details: {
            previous_status: previous.status,
            new_status: status
          }
        });

        return rows[0];
      }
    );

    return res.json(incident);

  } catch (error) {
    return incidentError(res, error);
  }
});

// POST /incidents/:id/reopen
router.post('/:id/reopen', async (req, res) => {
  if (!['super-admin', 'incident-commander'].includes(req.user.role)) {
    return res.status(403).json({
      error: 'Reopening requires a commander'
    });
  }

  try {
    const incident = await withTransaction(
      async client => {
        const previous = await lockIncident(
          client, req.params.id
        );

        if (!['resolved', 'closed'].includes(previous.status)) {
          throw new IncidentError(
            409,
            'Only resolved or closed incidents can be reopened'
          );
        }

        const { rows } = await client.query(
          `UPDATE incidents
           SET status = 'investigating',
               resolved_at = NULL
           WHERE id = $1
           RETURNING *`,
          [previous.id]
        );

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.reopened',
          resourceType: 'incident',
          resourceId: previous.id,
          incidentId: previous.id,
          details: {
            previous_status: previous.status,
            new_status: 'investigating'
          }
        });

        return rows[0];
      }
    );

    return res.json(incident);

  } catch (error) {
    return incidentError(res, error);
  }
});

// POST /incidents/:id/responders
router.post('/:id/responders', async (req, res) => {
  const { user_name, role } = req.body || {};

  if (
    typeof user_name !== 'string' ||
    !user_name.trim() ||
    user_name.length > 64 ||
    !['incident-commander', 'responder', 'observer'].includes(role)
  ) {
    return res.status(400).json({
      error: 'Valid username and incident role required'
    });
  }

  try {
    const assigned = await withTransaction(
      async client => {
        const incident = await lockIncident(
          client, req.params.id
        );

        if (incident.status === 'closed') {
          throw new IncidentError(
            409,
            'Reopen the incident before assigning personnel'
          );
        }

        const user = await client.query(
          `SELECT username, role
           FROM public.auth_users
           WHERE username = $1
             AND active = TRUE
           FOR SHARE`,
          [user_name.trim()]
        );

        if (!user.rows.length) {
          throw new IncidentError(
            404,
            'Active registered user not found'
          );
        }

        const target = user.rows[0];

        const roleMatches =
          target.role === role ||
          (
            target.role === 'super-admin' &&
            role === 'incident-commander'
          );

        if (!roleMatches) {
          throw new IncidentError(
            400,
            'Incident role must match the application role'
          );
        }

        const existing = await client.query(
          `SELECT id FROM responders
           WHERE incident_id = $1
             AND user_name = $2`,
          [incident.id, target.username]
        );

        if (existing.rows.length) {
          throw new IncidentError(
            409,
            'User is already assigned to this incident'
          );
        }

        const { rows } = await client.query(
          `INSERT INTO responders
           (incident_id, user_name, role)
           VALUES ($1, $2, $3)
           RETURNING *`,
          [
            incident.id,
            target.username,
            role
          ]
        );

        await writeAudit(client, {
          actor: req.user,
          action: 'incident.responder_assigned',
          resourceType: 'responder',
          resourceId: rows[0].id,
          incidentId: incident.id,
          details: {
            assigned_username: target.username,
            assigned_role: role
          }
        });

        return rows[0];
      }
    );

    return res.status(201).json(assigned);

  } catch (error) {
    return incidentError(res, error);
  }
});


// GET /incidents/assignable-users
router.get('/assignable-users', async (req, res) => {
  if (![
    'super-admin',
    'incident-commander'
  ].includes(req.user.role)) {
    return res.status(403).json({
      error: 'Personnel management access required'
    });
  }

  res.set('Cache-Control', 'no-store');

  try {
    const { rows } = await pool.query(`
      SELECT id,
             username,
             COALESCE(
               NULLIF(display_name, ''),
               username
             ) AS display_name,
             CASE
               WHEN role = 'super-admin'
               THEN 'incident-commander'
               ELSE role
             END AS role
      FROM public.auth_users
      WHERE active = TRUE
      ORDER BY username ASC
    `);

    const permission = await pool.query(`
      SELECT has_table_privilege(
        current_user,
        'public.responders',
        'DELETE'
      ) AS can_remove
    `);

    res.set(
      'X-Personnel-Can-Remove',
      String(permission.rows[0].can_remove)
    );

    return res.json(rows);

  } catch (error) {
    console.error(
      'Personnel retrieval failed:',
      error.code
    );

    return res.status(500).json({
      error: 'Unable to retrieve personnel'
    });
  }
});


// DELETE /incidents/:id/responders/:assignmentId
router.delete('/:id/responders/:assignmentId', async (req, res) => {
  if (!['super-admin', 'incident-commander'].includes(req.user.role)) {
    return res.status(403).json({
      error: 'Personnel management access required'
    });
  }

  const { id, assignmentId } = req.params;

  if (!INCIDENT_UUID.test(assignmentId)) {
    return res.status(400).json({
      error: 'Invalid assignment ID'
    });
  }

  try {
    await withTransaction(async client => {
      const incident = await lockIncident(client, id);

      if (incident.status === 'closed') {
        throw new IncidentError(
          409, 'Reopen the incident before changing personnel'
        );
      }

      const permission = await client.query(`
        SELECT has_table_privilege(
          current_user,
          'public.responders',
          'DELETE'
        ) AS can_remove
      `);

      if (!permission.rows[0].can_remove) {
        throw new IncidentError(
          403,
          'Personnel removal is not enabled by the database administrator'
        );
      }

      const result = await client.query(
        `DELETE FROM responders
         WHERE id = $1
           AND incident_id = $2
         RETURNING *`,
        [assignmentId, incident.id]
      );

      if (!result.rows.length) {
        throw new IncidentError(404, 'Assignment not found');
      }

      const removed = result.rows[0];

      await writeAudit(client, {
        actor: req.user,
        action: 'incident.responder_removed',
        resourceType: 'responder',
        resourceId: removed.id,
        incidentId: incident.id,
        details: {
          assigned_username: removed.user_name,
          assigned_role: removed.role
        }
      });
    });

    return res.json({
      message: 'Personnel removed successfully'
    });

  } catch (error) {
    return incidentError(res, error);
  }
});

// PATCH /incidents/:id/responders/:assignmentId
router.patch('/:id/responders/:assignmentId', async (req, res) => {
  if (!['super-admin', 'incident-commander'].includes(req.user.role)) {
    return res.status(403).json({
      error: 'Personnel management access required'
    });
  }

  const { id, assignmentId } = req.params;
  const { user_name } = req.body || {};

  if (
    !INCIDENT_UUID.test(assignmentId) ||
    typeof user_name !== 'string' ||
    !user_name.trim() ||
    user_name.length > 64
  ) {
    return res.status(400).json({
      error: 'Valid assignment ID and username required'
    });
  }

  try {
    const updated = await withTransaction(async client => {
      const incident = await lockIncident(client, id);

      if (incident.status === 'closed') {
        throw new IncidentError(
          409, 'Reopen the incident before changing personnel'
        );
      }

      const existing = await client.query(
        `SELECT *
         FROM responders
         WHERE id = $1
           AND incident_id = $2
         FOR UPDATE`,
        [assignmentId, incident.id]
      );

      if (!existing.rows.length) {
        throw new IncidentError(404, 'Assignment not found');
      }

      const previous = existing.rows[0];

      const targetResult = await client.query(
        `SELECT username, role
         FROM public.auth_users
         WHERE username = $1
           AND active = TRUE
         FOR SHARE`,
        [user_name.trim()]
      );

      if (!targetResult.rows.length) {
        throw new IncidentError(
          404, 'Active registered user not found'
        );
      }

      const target = targetResult.rows[0];

      const role = target.role === 'super-admin'
        ? 'incident-commander'
        : target.role;

      if (previous.user_name === target.username) {
        throw new IncidentError(
          409, 'Select a different registered user'
        );
      }

      const duplicate = await client.query(
        `SELECT id
         FROM responders
         WHERE incident_id = $1
           AND user_name = $2
           AND id <> $3`,
        [incident.id, target.username, assignmentId]
      );

      if (duplicate.rows.length) {
        throw new IncidentError(
          409, 'User is already assigned to this incident'
        );
      }

      const result = await client.query(
        `UPDATE responders
         SET user_name = $1,
             role = $2,
             assigned_at = NOW()
         WHERE id = $3
           AND incident_id = $4
         RETURNING *`,
        [
          target.username,
          role,
          assignmentId,
          incident.id
        ]
      );

      await writeAudit(client, {
        actor: req.user,
        action: 'incident.responder_reassigned',
        resourceType: 'responder',
        resourceId: assignmentId,
        incidentId: incident.id,
        details: {
          previous_username: previous.user_name,
          previous_role: previous.role,
          assigned_username: target.username,
          assigned_role: role
        }
      });

      return result.rows[0];
    });

    return res.json(updated);

  } catch (error) {
    return incidentError(res, error);
  }
});

// GET /incidents/:id/responders
router.get('/:id/responders', async (req, res) => {
  const { id } = req.params;

  // Validate incident UUID
  const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: 'Invalid incident UUID'
    });
  }

  try {
    const incident = await pool.query(
      'SELECT id FROM incidents WHERE id = $1',
      [id]
    );

    if (incident.rows.length === 0) {
      return res.status(404).json({
        error: 'Incident not found'
      });
    }

    const { rows } = await pool.query(
      `SELECT id, incident_id, user_name, role, assigned_at
       FROM responders
       WHERE incident_id = $1
       ORDER BY assigned_at ASC`,
      [id]
    );

    return res.json(rows);
  } catch (error) {
    console.error('Failed to retrieve responders:', error.message);

    return res.status(500).json({
      error: 'Unable to retrieve responders'
    });
  }
});


// GET /incidents/:id/events
router.get('/:id/events', async (req, res) => {
  const { id } = req.params;

  const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: 'Invalid incident UUID'
    });
  }

  try {
    const incident = await pool.query(
      'SELECT id FROM incidents WHERE id = $1',
      [id]
    );

    if (incident.rows.length === 0) {
      return res.status(404).json({
        error: 'Incident not found'
      });
    }

    const { rows } = await pool.query(
      `SELECT id, incident_id, source, payload, received_at
       FROM alert_events
       WHERE incident_id = $1
       ORDER BY received_at ASC, id ASC`,
      [id]
    );

    return res.json(rows);

  } catch (error) {
    console.error('Failed to retrieve alert events:', error.message);

    return res.status(500).json({
      error: 'Unable to retrieve alert events'
    });
  }
});

require('./incidentReview')(router);

module.exports = router;
