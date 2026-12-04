const crypto = require('node:crypto');

function requireCsrf(req, res, next) {
  const supplied = req.get('X-CSRF-Token');
  const expected = req.session && req.session.csrfToken;

  if (
    typeof supplied !== 'string' ||
    typeof expected !== 'string' ||
    supplied.length !== expected.length ||
    !crypto.timingSafeEqual(
      Buffer.from(supplied),
      Buffer.from(expected)
    )
  ) {
    return res.status(403).json({
      error: 'Invalid CSRF token'
    });
  }

  return next();
}

function csrfForWrites(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  return requireCsrf(req, res, next);
}

module.exports = { requireCsrf, csrfForWrites };
