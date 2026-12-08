const jwt = require('jsonwebtoken');

function demonstrateSecureSigning(payload) {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('Signing secret is required');
  }

  return jwt.sign(payload, secret);
}

module.exports = demonstrateSecureSigning;
