const pool = require('../db');

async function authenticate(req, res, next) {
  const userId = req.session && req.session.userId;

  if (!userId) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, username, role,
                first_name, last_name, display_name,
                auth_version
       FROM auth_users
       WHERE id = $1 AND active = TRUE`,
      [userId]
    );

    if (
      result.rows.length !== 1 ||
      result.rows[0].auth_version !==
        (req.session.authVersion ?? 0)
    ) {
      return res.status(401).json({
        error: 'Authentication required'
      });
    }

    req.user = {
      id: result.rows[0].id,
      username: result.rows[0].username,
      role: result.rows[0].role,
      first_name: result.rows[0].first_name,
      last_name: result.rows[0].last_name,
      display_name: result.rows[0].display_name,
      authenticated: true
    };

    return next();
  } catch (error) {
    console.error('Authentication lookup failed:', error.message);

    return res.status(503).json({
      error: 'Authentication service unavailable'
    });
  }
}

module.exports = authenticate;
