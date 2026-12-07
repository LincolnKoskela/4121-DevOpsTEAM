const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { writeAudit } = require('../services/audit');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { csrfForWrites } = require('../middleware/csrf');

const ROLES = [
  'super-admin',
  'incident-commander',
  'responder',
  'observer'
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(authenticate);
router.use(csrfForWrites);
router.use(authorize);

// Defense in depth: OPA approval is also required.
router.use((req, res, next) => {
  if (req.user.role !== 'super-admin') {
    return res.status(403).json({
      error: 'Super Admin access required'
    });
  }

  return next();
});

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

  if (error.code === '23505') {
    return res.status(409).json({
      error: 'Username already exists'
    });
  }

  console.error(
    'Administration operation failed:',
    error.code || 'internal-error'
  );

  return res.status(500).json({
    error: 'Administration operation failed'
  });
}

// Serialize administrator mutations and recheck permissions.
async function adminTransaction(req, work) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      'LOCK TABLE public.auth_users IN SHARE ROW EXCLUSIVE MODE'
    );

    const actor = await client.query(
      `SELECT id
       FROM public.auth_users
       WHERE id = $1
         AND active = TRUE
         AND role = 'super-admin'`,
      [req.user.id]
    );

    if (!actor.rows.length) {
      throw new HttpError(
        403,
        'Administrator permissions changed'
      );
    }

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

// GET /admin/users
router.get('/users', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id,
             username,
             role,
             active,
             created_at
      FROM public.auth_users
      ORDER BY created_at DESC, username
    `);

    res.set('Cache-Control', 'no-store');

    return res.json(rows);

  } catch (error) {
    return handleError(res, error);
  }
});

// POST /admin/users
router.post('/users', async (req, res) => {
  const {
    username,
    password,
    role
  } = req.body || {};

  if (
    typeof username !== 'string' ||
    !/^[A-Za-z0-9_.-]{3,64}$/.test(username)
  ) {
    return res.status(400).json({
      error: 'Username must contain 3–64 valid characters'
    });
  }

  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      error: 'Password must contain at least 12 characters and no more than 72 bytes'
    });
  }

  if (!ROLES.includes(role)) {
    return res.status(400).json({
      error: 'Invalid application role'
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await adminTransaction(
      req,
      async client => {
        const { rows } = await client.query(
          `INSERT INTO public.auth_users
           (username, password_hash, role, active)
           VALUES ($1, $2, $3, TRUE)
           RETURNING id,
                     username,
                     role,
                     active,
                     created_at`,
          [username, passwordHash, role]
        );

        await writeAudit(client, {
          actor: req.user,
          action: 'user.created',
          resourceType: 'user',
          resourceId: rows[0].id,
          details: {
            target_username: username,
            new_role: role
          }
        });

        return rows[0];
      }
    );

    return res.status(201).json(user);

  } catch (error) {
    return handleError(res, error);
  }
});

// PATCH /admin/users/:id
router.patch('/users/:id', async (req, res) => {
  const id = req.params.id;

  const {
    role,
    active
  } = req.body || {};

  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({
      error: 'Invalid user identifier'
    });
  }

  if (
    role === undefined &&
    active === undefined
  ) {
    return res.status(400).json({
      error: 'Provide a role or account status'
    });
  }

  if (
    role !== undefined &&
    !ROLES.includes(role)
  ) {
    return res.status(400).json({
      error: 'Invalid application role'
    });
  }

  if (
    active !== undefined &&
    typeof active !== 'boolean'
  ) {
    return res.status(400).json({
      error: 'Invalid account status'
    });
  }

  // Administrators cannot demote or deactivate themselves.
  if (id.toLowerCase() === req.user.id.toLowerCase()) {
    return res.status(409).json({
      error: 'You cannot modify your own administrator role or account status'
    });
  }

  try {
    const user = await adminTransaction(
      req,
      async client => {
        const existing = await client.query(
          `SELECT id, role, active
           FROM public.auth_users
           WHERE id = $1
           FOR UPDATE`,
          [id]
        );

        if (!existing.rows.length) {
          throw new HttpError(
            404,
            'User not found'
          );
        }

        const current = existing.rows[0];

        const nextRole = role ?? current.role;
        const nextActive = active ?? current.active;

        if (
          current.role === 'super-admin' &&
          current.active &&
          (
            nextRole !== 'super-admin' ||
            !nextActive
          )
        ) {
          const count = await client.query(`
            SELECT COUNT(*)::int AS total
            FROM public.auth_users
            WHERE role = 'super-admin'
              AND active = TRUE
          `);

          if (count.rows[0].total <= 1) {
            throw new HttpError(
              409,
              'At least one active Super Admin is required'
            );
          }
        }

        const { rows } = await client.query(
          `UPDATE public.auth_users
           SET role = $1,
               active = $2,
               auth_version = auth_version + CASE
                 WHEN role IS DISTINCT FROM $1
                   OR active IS DISTINCT FROM $2
                 THEN 1 ELSE 0
               END
           WHERE id = $3
           RETURNING id,
                     username,
                     role,
                     active,
                     created_at`,
          [nextRole, nextActive, id]
        );

        if (nextRole !== current.role) {
          await writeAudit(client, {
            actor: req.user,
            action: 'user.role_changed',
            resourceType: 'user',
            resourceId: id,
            details: {
              previous_role: current.role,
              new_role: nextRole
            }
          });
        }

        if (nextActive !== current.active) {
          await writeAudit(client, {
            actor: req.user,
            action: 'user.status_changed',
            resourceType: 'user',
            resourceId: id,
            details: {
              previous_active: current.active,
              new_active: nextActive
            }
          });
        }

        // Revoke existing sessions for changed accounts.
        if (
          nextRole !== current.role ||
          nextActive !== current.active
        ) {
          await client.query(
            `DELETE FROM public.user_sessions
             WHERE sess->>'userId' = $1`,
            [id]
          );
        }

        return rows[0];
      }
    );

    return res.json(user);

  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;
