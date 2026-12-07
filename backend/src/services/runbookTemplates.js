const templates = {
  'database-outage': {
    name: 'Database Outage Recovery',
    steps: [
      ['Assess impact', 'Identify affected applications and database services.'],
      ['Verify connectivity', 'Check authorized database connectivity and service health.'],
      ['Review database logs', 'Review errors and resource utilization.'],
      ['Plan recovery', 'Confirm the approved database recovery procedure.'],
      ['Restore service', 'Perform the authorized recovery procedure.'],
      ['Validate recovery', 'Verify connectivity and application functionality.'],
      ['Document outcome', 'Record the recovery results and remaining risks.']
    ]
  },

  'application-outage': {
    name: 'Application Service Recovery',
    steps: [
      ['Assess impact', 'Identify the affected application and users.'],
      ['Check service health', 'Review application health and container status.'],
      ['Review logs', 'Identify relevant application and infrastructure errors.'],
      ['Plan recovery', 'Select an approved restart or rollback procedure.'],
      ['Restore service', 'Perform the approved recovery operation.'],
      ['Validate application', 'Verify application health and availability.'],
      ['Document recovery', 'Record the actions taken and final outcome.']
    ]
  },

  'security-incident': {
    name: 'Security Incident Response',
    steps: [
      ['Assess the alert', 'Determine the scope and severity of the security event.'],
      ['Preserve evidence', 'Preserve relevant security logs and evidence.'],
      ['Contain the incident', 'Apply authorized containment procedures.'],
      ['Investigate root cause', 'Review affected systems and security findings.'],
      ['Remediate', 'Apply approved security fixes.'],
      ['Validate security', 'Verify that the identified issue is addressed.'],
      ['Document findings', 'Record findings and lessons learned.']
    ]
  },

  'network-outage': {
    name: 'Network Connectivity Recovery',
    steps: [
      ['Identify affected services', 'Determine the scope of connectivity problems.'],
      ['Check network health', 'Review authorized connectivity diagnostics.'],
      ['Review configuration', 'Inspect DNS, routing and firewall configuration.'],
      ['Plan remediation', 'Confirm approved network configuration changes.'],
      ['Restore connectivity', 'Apply the approved remediation procedure.'],
      ['Validate recovery', 'Verify service connectivity and availability.'],
      ['Document outcome', 'Record recovery actions and remaining issues.']
    ]
  }
};

function listTemplates() {
  return Object.entries(templates).map(([key, template]) => ({
    key,
    name: template.name,
    step_count: template.steps.length
  }));
}

function createFromTemplate(key) {
  if (
    typeof key !== 'string' ||
    !Object.prototype.hasOwnProperty.call(templates, key)
  ) {
    return null;
  }

  const template = templates[key];

  return {
    name: template.name,
    steps: template.steps.map(([title, instructions], index) => ({
      order: index + 1,
      title,
      instructions,
      completed: false
    }))
  };
}

module.exports = {
  listTemplates,
  createFromTemplate
};
