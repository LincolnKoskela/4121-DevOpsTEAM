const EVENTS = Object.freeze({
  'incident.created': 'incident',
  'incident.status_changed': 'incident',
  'incident.responder_assigned': 'incident',
  'incident.responder_removed': 'incident',
  'incident.responder_reassigned': 'incident',
  'incident.reopened': 'incident',
  'incident.review_updated': 'incident',
  'incident.runbook_assigned': 'incident',
  'incident.postmortem_generated': 'incident',
  'incident.runbook_step_updated': 'incident',

  'alert.created': 'alert',
  'alert.acknowledged': 'alert',
  'alert.converted': 'alert',

  'user.created': 'administration',
  'user.role_changed': 'administration',
  'user.status_changed': 'administration',

  'profile.updated': 'profile',
  'password.changed': 'profile',

  'auth.login_success': 'authentication',
  'auth.login_failure': 'authentication',
  'auth.logout': 'authentication',
  'auth.access_denied': 'authentication'
});

const ALLOWED_DETAILS = Object.freeze({
  'incident.created': ['priority'],
  'incident.status_changed': ['previous_status', 'new_status'],
  'incident.responder_assigned': ['assigned_username', 'assigned_role'],
  'incident.responder_removed': [
    'assigned_username', 'assigned_role'
  ],
  'incident.responder_reassigned': [
    'previous_username', 'previous_role',
    'assigned_username', 'assigned_role'
  ],
  'incident.reopened': ['previous_status', 'new_status'],
  'incident.review_updated': ['revision', 'changed_count'],
  'incident.runbook_assigned': ['template_key', 'step_count'],
  'incident.postmortem_generated': [],
  'incident.runbook_step_updated': [
    'step_order', 'previous_completed', 'completed'
  ],

  'alert.created': ['source'],
  'alert.acknowledged': [],
  'alert.converted': ['priority'],

  'user.created': ['target_username', 'new_role'],
  'user.role_changed': ['previous_role', 'new_role'],
  'user.status_changed': ['previous_active', 'new_active'],

  'profile.updated': ['changed_fields'],
  'password.changed': [],

  'auth.login_success': [],
  'auth.login_failure': [],
  'auth.logout': [],
  'auth.access_denied': ['method', 'status_code']
});

function sanitizeDetails(action, details = {}) {
  const safe = {};

  for (const key of ALLOWED_DETAILS[action] || []) {
    const value = details[key];

    if (key === 'changed_fields' && Array.isArray(value)) {
      safe[key] = value.filter(field =>
        ['first_name', 'last_name', 'display_name'].includes(field)
      );
    } else if (
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      typeof value === 'number'
    ) {
      safe[key] = typeof value === 'string'
        ? value.slice(0, 200)
        : value;
    }
  }

  return safe;
}

async function writeAudit(db, event) {
  if (!Object.prototype.hasOwnProperty.call(
    EVENTS, event.action
  )) {
    throw new Error('Unsupported audit event');
  }

  const actor = event.actor || {};

  const result = await db.query(
    `INSERT INTO public.audit_logs (
       actor_id,
       actor_username,
       actor_role,
       category,
       action,
       resource_type,
       resource_id,
       incident_id,
       outcome,
       details
     )
     VALUES (
       $1, $2, $3, $4, $5,
       $6, $7, $8, $9, $10::jsonb
     )
     RETURNING id, created_at`,
    [
      actor.id || null,
      actor.username || null,
      actor.role || null,
      EVENTS[event.action],
      event.action,
      event.resourceType,
      event.resourceId || null,
      event.incidentId || null,
      event.outcome || 'success',
      JSON.stringify(
        sanitizeDetails(event.action, event.details)
      )
    ]
  );

  return result.rows[0];
}

module.exports = {
  writeAudit,
  sanitizeDetails
};


// Authentication/security telemetry must not block logout.
async function writeAuditBestEffort(db, event) {
  try {
    return await writeAudit(db, event);
  } catch (error) {
    console.error(
      'Security audit write failed:',
      event.action,
      error.code || 'internal-error'
    );
    return null;
  }
}

module.exports.writeAuditBestEffort = writeAuditBestEffort;
