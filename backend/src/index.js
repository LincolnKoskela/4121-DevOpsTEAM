const express = require('express');
const { startEscalationTimer } = require('./escalation');
const helmet  = require('helmet');
const createSessionMiddleware = require('./middleware/session');
const { router: authRouter } = require('./routes/auth');
const app     = express();

app.use(helmet());		// Sets sercure HTTP headers
app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    req.rawBody = Buffer.from(buf);
  }
}));

// Authentication sessions must load before protected routes.
app.use(createSessionMiddleware());

// Authentication endpoints.
app.use('/auth', authRouter);

app.use('/incidents', require('./routes/incidents'));
app.use('/runbooks', require('./routes/runbooks'));
app.use('/audit', require('./routes/audit'));
app.use('/profile', require('./routes/profile'));
app.use('/admin', require('./routes/admin'));
app.use('/alerts', require('./routes/alerts'));
app.use('/webhooks',  require('./routes/webhooks'));

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'incidentcmd-api' });
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`API listening on ${HOST}:${PORT}`);

  if (process.env.DISABLE_ESCALATION_TIMER !== '1') {
    startEscalationTimer();
  }
});
