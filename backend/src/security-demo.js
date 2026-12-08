const jwt = require('jsonwebtoken');

function demonstrateInsecureSigning(payload) {
  return jwt.sign(payload, "synthetic_demo_secret_123");
}

module.exports = demonstrateInsecureSigning;
