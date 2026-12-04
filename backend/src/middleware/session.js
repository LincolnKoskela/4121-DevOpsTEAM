const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');
const pool = require('../db');

const PgSession = connectPgSimple(session);

function createSessionMiddleware() {
  const secret = process.env.SESSION_SECRET_FILE
    ? require('node:fs')
        .readFileSync(process.env.SESSION_SECRET_FILE, 'utf8')
        .trimEnd()
    : process.env.SESSION_SECRET;

  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error(
      'SESSION_SECRET must be configured with at least 32 bytes'
    );
  }

  const production = process.env.NODE_ENV === 'production';

  return session({
    name: 'incidentcmd.sid',

    store: new PgSession({
      pool,
      tableName: 'user_sessions',
      createTableIfMissing: false,
      pruneSessionInterval: 60 * 15
    }),

    secret,

    resave: false,
    saveUninitialized: false,

    cookie: {
      httpOnly: true,
      secure: production,
      sameSite: 'lax',
      maxAge: 30 * 60 * 1000,
      path: '/'
    }
  });
}

module.exports = createSessionMiddleware;
