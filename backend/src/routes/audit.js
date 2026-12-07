const router = require('express').Router();
const pool = require('../db');

const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(authenticate);
router.use(authorize);

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// GET /audit
router.get('/', async (req, res) => {
  const role = req.user.role;

  if (!['super-admin', 'incident-commander'].includes(role)) {
    return res.status(403).json({
      error: 'Audit access denied'
    });
  }

  try {
    const category = req.query.category || 'all';

    const allowedCategories = role === 'super-admin'
      ? [
          'incident',
          'alert',
          'administration',
          'profile',
          'authentication'
        ]
      : ['incident', 'alert'];

    if (
      typeof category !== 'string' ||
      (category !== 'all' &&
       !allowedCategories.includes(category))
    ) {
      return res.status(403).json({
        error: 'Audit category not permitted'
      });
    }

    const { rows } = await pool.query(
      `SELECT *
       FROM public.audit_logs
       WHERE category = ANY($1::text[])
         AND ($2 = 'all' OR category = $2)
       ORDER BY created_at DESC, id DESC
       LIMIT 200`,
      [allowedCategories, category]
    );

    return res.json(rows);

  } catch (error) {
    console.error('Audit retrieval failed:', error.code);

    return res.status(500).json({
      error: 'Unable to retrieve audit records'
    });
  }
});

// GET /audit/incidents/:id
router.get('/incidents/:id', async (req, res) => {
  const id = req.params.id;
  const role = req.user.role;

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: 'Invalid incident ID'
    });
  }

  if (![
    'super-admin',
    'incident-commander',
    'responder'
  ].includes(role)) {
    return res.status(403).json({
      error: 'Incident audit access denied'
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT a.*
       FROM public.audit_logs a
       WHERE (
         a.incident_id = $1
         OR (
           a.resource_type = 'alert'
           AND EXISTS (
             SELECT 1 FROM alert_events ae
             WHERE ae.id = a.resource_id
               AND ae.incident_id = $1
           )
         )
       )
         AND a.category IN ('incident', 'alert')
         AND (
           $2::boolean
           OR EXISTS (
             SELECT 1
             FROM responders r
             WHERE r.incident_id = $1
               AND r.user_name = $3
               AND r.role = 'responder'
           )
         )
       ORDER BY a.created_at ASC, a.id ASC
       LIMIT 500`,
      [
        id,
        role !== 'responder',
        req.user.username
      ]
    );

    return res.json(rows);

  } catch (error) {
    console.error('Incident audit failed:', error.code);

    return res.status(500).json({
      error: 'Unable to retrieve incident activity'
    });
  }
});

module.exports = router;
