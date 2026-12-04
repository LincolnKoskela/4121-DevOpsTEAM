const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const pool = require('../db');
const { writeAuditBestEffort } = require('../services/audit');
const authenticate = require('../middleware/authenticate');
const loginLimiter = require('../middleware/loginLimiter');

const { requireCsrf } = require('../middleware/csrf');

const router = express.Router();

function csrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  return req.session.csrfToken;
}

router.get('/csrf', (req, res) => {
  res.json({ csrfToken: csrfToken(req) });
});

router.post('/login', loginLimiter, requireCsrf, async (req, res) => {
  const { username, password } = req.body || {};

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !username ||
    !password
  ) {
    return res.status(400).json({
      error: 'Username and password required'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, username, password_hash, role,
                first_name, last_name, display_name,
                auth_version
       FROM auth_users
       WHERE username = $1 AND active = TRUE`,
      [username]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      await writeAuditBestEffort(pool, {
        actor: user || null,
        action: 'auth.login_failure',
        resourceType: 'authentication',
        resourceId: user?.id || null,
        outcome: 'failure'
      });
      return res.status(401).json({
        error: 'Invalid credentials'
      });
    }

    req.session.regenerate((error) => {
      if (error) {
        return res.status(503).json({
          error: 'Session creation failed'
        });
      }

      req.session.userId = user.id;
      req.session.authVersion = user.auth_version;
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');

      req.session.save(async (saveError) => {
        if (saveError) {
          return res.status(503).json({
            error: 'Session storage unavailable'
          });
        }

        await writeAuditBestEffort(pool, {
          actor: user,
          action: 'auth.login_success',
          resourceType: 'authentication',
          resourceId: user.id
        });

        return res.json({
          user: {
            id: user.id,
            username: user.username,
            role: user.role,
            first_name: user.first_name,
            last_name: user.last_name,
            display_name: user.display_name
          },
          csrfToken: req.session.csrfToken
        });
      });
    });
  } catch (error) {
    console.error('Login failed:', error.message);

    return res.status(503).json({
      error: 'Authentication service unavailable'
    });
  }
});

router.post('/logout', requireCsrf, async (req, res) => {
  let actor = null;

  if (req.session.userId) {
    try {
      const result = await pool.query(
        `SELECT id, username, role
         FROM public.auth_users
         WHERE id = $1
           AND auth_version = $2
           AND active = TRUE`,
        [
          req.session.userId,
          req.session.authVersion ?? 0
        ]
      );

      actor = result.rows[0] || null;

    } catch (error) {
      console.error('Logout actor lookup unavailable');
    }
  }

  req.session.destroy(async error => {
    if (error) {
      return res.status(503).json({
        error: 'Logout failed'
      });
    }

    if (actor) {
      await writeAuditBestEffort(pool, {
        actor,
        action: 'auth.logout',
        resourceType: 'authentication',
        resourceId: actor.id
      });
    }

    res.clearCookie('incidentcmd.sid', { path: '/' });

    return res.json({ message: 'Logged out' });
  });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

module.exports = { router, requireCsrf };
