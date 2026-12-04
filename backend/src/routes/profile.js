const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { writeAudit } = require('../services/audit');
const { withTransaction } = require('../services/transaction');

const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const loginLimiter = require('../middleware/loginLimiter');
const { csrfForWrites } = require('../middleware/csrf');

router.use(authenticate);
router.use(csrfForWrites);
router.use(authorize);

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// GET /profile
router.get('/', (req, res) => {
  return res.json({ user: req.user });
});

// PATCH /profile
router.patch('/', async (req, res) => {
  const fields = [
    'first_name',
    'last_name',
    'display_name'
  ];

  const body = req.body || {};

  if (
    Object.keys(body).some(key => !fields.includes(key)) ||
    fields.some(key =>
      typeof body[key] !== 'string' ||
      body[key].trim().length > 80
    )
  ) {
    return res.status(400).json({
      error: 'Invalid profile fields'
    });
  }

  try {
    const updated = await withTransaction(
      async client => {
        const previous = await client.query(
          `SELECT first_name, last_name, display_name
           FROM public.auth_users
           WHERE id = $1
             AND active = TRUE
             AND auth_version = $2
           FOR UPDATE`,
          [
            req.user.id,
            req.session.authVersion ?? 0
          ]
        );

        if (!previous.rows.length) {
          return null;
        }

        const changedFields = fields.filter(
          field => previous.rows[0][field] !== body[field].trim()
        );

        const { rows } = await client.query(
          `UPDATE public.auth_users
           SET first_name = $1,
               last_name = $2,
               display_name = $3
           WHERE id = $4
           RETURNING id, username, role,
                     first_name, last_name, display_name`,
          [
            body.first_name.trim(),
            body.last_name.trim(),
            body.display_name.trim(),
            req.user.id
          ]
        );

        if (changedFields.length) {
          await writeAudit(client, {
            actor: req.user,
            action: 'profile.updated',
            resourceType: 'user',
            resourceId: req.user.id,
            details: {
              changed_fields: changedFields
            }
          });
        }

        return rows[0];
      }
    );

    if (!updated) {
      return res.status(401).json({
        error: 'Session no longer valid'
      });
    }

    return res.json({ user: updated });

  } catch (error) {
    console.error('Profile update failed:', error.code);

    return res.status(500).json({
      error: 'Unable to update profile'
    });
  }
});

// POST /profile/password
router.post('/password', loginLimiter, async (req, res) => {
  const {
    current_password,
    new_password
  } = req.body || {};

  if (
    typeof current_password !== 'string' ||
    !current_password ||
    Buffer.byteLength(current_password, 'utf8') > 72 ||
    typeof new_password !== 'string' ||
    new_password.length < 12 ||
    Buffer.byteLength(new_password, 'utf8') > 72
  ) {
    return res.status(400).json({
      error: 'New password requires at least 12 characters and no more than 72 bytes'
    });
  }

  let client;

  try {
    const existing = await pool.query(
      `SELECT password_hash, auth_version
       FROM public.auth_users
       WHERE id = $1
         AND active = TRUE
         AND auth_version = $2`,
      [
        req.user.id,
        req.session.authVersion ?? 0
      ]
    );

    const user = existing.rows[0];

    if (!user) {
      return res.status(401).json({
        error: 'Session no longer valid'
      });
    }

    if (!(await bcrypt.compare(
      current_password,
      user.password_hash
    ))) {
      return res.status(403).json({
        error: 'Current password is incorrect'
      });
    }

    if (await bcrypt.compare(
      new_password,
      user.password_hash
    )) {
      return res.status(400).json({
        error: 'Choose a different password'
      });
    }

    const hash = await bcrypt.hash(new_password, 12);

    client = await pool.connect();

    await client.query('BEGIN');

    const changed = await client.query(
      `UPDATE public.auth_users
       SET password_hash = $1,
           auth_version = auth_version + 1
       WHERE id = $2
         AND auth_version = $3
         AND password_hash = $4
         AND active = TRUE`,
      [
        hash,
        req.user.id,
        user.auth_version,
        user.password_hash
      ]
    );

    if (changed.rowCount !== 1) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        error: 'Account changed. Sign in again.'
      });
    }

    await client.query(
      `DELETE FROM public.user_sessions
       WHERE sess->>'userId' = $1`,
      [req.user.id]
    );

    await writeAudit(client, {
      actor: req.user,
      action: 'password.changed',
      resourceType: 'user',
      resourceId: req.user.id
    });

    await client.query('COMMIT');

    req.session.destroy(error => {
      if (error) {
        console.error('Session cleanup failed');
      }

      res.clearCookie('incidentcmd.sid', {
        path: '/'
      });

      return res.json({
        message: 'Password changed. Sign in again.'
      });
    });

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK');
    }

    console.error('Password change failed:', error.code);

    return res.status(500).json({
      error: 'Unable to change password'
    });

  } finally {
    if (client) client.release();
  }
});

module.exports = router;
