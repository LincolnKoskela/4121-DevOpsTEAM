const pool = require('../db');
const { writeAuditBestEffort } = require('../services/audit');

const OPA_URL =
  process.env.OPA_URL ||
  'http://127.0.0.1:8181/v1/data/incident/authz/allow';

async function authorize(req, res, next) {
  // Identity must be established by trusted authentication.
  if (
    !req.user ||
    req.user.authenticated !== true ||
    !['super-admin', 'incident-commander', 'responder', 'observer'].includes(req.user.role)
  ) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const path = `${req.baseUrl}${req.path}`
      .split('/')
      .filter(Boolean);

    const response = await fetch(OPA_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        input: {
          method: req.method,
          path,
          user: {
            authenticated: true,
            role: req.user.role
          },
          body: {
            priority: req.body?.priority,
            status: req.body?.status,
            role: req.body?.role
          }
        }
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`OPA returned HTTP ${response.status}`);
    }

    const decision = await response.json();

    if (decision.result === true) {
      return next();
    }

    if (decision.result === false) {
      await writeAuditBestEffort(pool, {
        actor: req.user,
        action: 'auth.access_denied',
        resourceType: 'authorization',
        outcome: 'denied',
        details: {
          method: req.method,
          status_code: 403
        }
      });
      return res.status(403).json({
        error: 'Access denied by security policy'
      });
    }

    throw new Error('OPA returned an invalid decision');

  } catch (error) {
    console.error('OPA authorization failed:', error.message);

    return res.status(503).json({
      error: 'Authorization service unavailable'
    });

  } finally {
    clearTimeout(timeout);
  }
}

module.exports = authorize;
