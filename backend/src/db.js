const { Pool } = require('pg');
const fs = require('node:fs');

function readSecret(name, fallback) {
  const file = process.env[`${name}_FILE`];

  if (!file) return fallback;

  return fs.readFileSync(file, 'utf8').trimEnd();
}
const pool = new Pool({
  host:     process.env.DB_HOST,
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user:     process.env.DB_USER,
  password: readSecret('DB_PASSWORD', process.env.DB_PASSWORD),  // injected by Podman secret
  ssl:      process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});
module.exports = pool;
