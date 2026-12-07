# IncidentCommand Policy-as-Code

## Purpose

IncidentCommand uses Open Policy Agent (OPA) and Rego
to enforce role-based authorization for incident management.

Checkov validates infrastructure security requirements.

All security policies are tested through CI/CD.

## Roles

### incident-commander
- Declare P0, P1, P2, and P3 incidents
- Update incident status
- Close incidents
- Assign incident commanders
- Assign responders and observers
- Read incidents, events, and runbooks

### responder
- Declare P2 and P3 incidents
- Update incidents to investigating or resolved
- Complete authorized runbook steps
- Read incidents, events, and runbooks
- Cannot close incidents
- Cannot assign incident commanders

### observer
- Read incidents, events, and runbooks
- Cannot create or modify incidents
- Cannot assign roles
- Cannot modify runbooks

## Authorization Policies

POLICY-01:
Only incident-commanders may declare P0 incidents.

POLICY-02:
Only incident-commanders may close incidents.

POLICY-03:
Responders and incident-commanders may update incident
status to investigating or resolved.

POLICY-04:
Only incident-commanders may assign the
incident-commander role.

POLICY-05:
Observers have read-only access.

## Infrastructure Policies

POLICY-06:
Container secrets must use approved Podman secret
management. Secrets must not be hardcoded.

POLICY-07:
All application containers must run as non-root
and must not allow privilege escalation.

POLICY-08:
Post-mortem export mounts must be read-only
for components that consume exported reports.

## Enforcement

- OPA evaluates protected API requests.
- Unauthorized requests return HTTP 403.
- Unauthenticated requests return HTTP 401.
- OPA failures must not permit protected writes.
- Checkov validates infrastructure configuration.
- GitHub Actions fails when required security gates fail.
- Branch protection requires passing checks before merge.

## All Policies (documented) 
POLICY-01: Commanders can declare all priorities
- Rule: Only those with the assigned ccommanders role can assign any of the
  following: P0, P1, P2, P3.
- Threat mitigated: Privilege escalation — those with other roles declaring P0, P1, P2, P3
  triggers emergency escalation paths and bypasses normal triage.
- How to extend: Add a new role in the input.user.role check.
  Update the role model in policy/README.md first.

POLICY-02: Only commanders can close incidents
- Rule: Commander roles can be the only one to close incidents.
- Threat mitigated: Privilege escalation. No other roles can bypass.
- How to extend: Add a new role in the check input.user.role.

POLICY-03: Commanders and responders can update status
- Rule: Commanders, responders, and the super-admin are allowed to update incident
  status.
- Threat mitigated: Privilege escalation. No other roles can bypass.
- How to extend: Add a new role in the check input.user.role.

POLICY-04: Only commanders can assign commander roles
- Rule: Commanders can assign the commander roles to other lower level roles.
- Threat mitigated: Privilege escalation. No other roles can bypass causing security issues.
- How to extend: Add a new role in the check input.user.role.

POLICY-05: Authenticated roles can read alert events
- Rule: incident-commander, super-admin, and responder are able to read alert events.
- Threat mitigated: Privilege escalation and security escalation.
- How to extend: Add new roles into valid_roles.

POLICY-06: Alert management
- Rule: Commanders have control access to alert priority conversions, acknowledge alerts,
  and manually recording alerts. Responders can change alert priorities into P2/P3 and
  acknowledge alerts.
- Threat mitigated: Privilege escalation.
- How to extend: Add a new role in input.user.role when valid.

POLICY-09: User administration
- Rule: the super-admin role can list application users, create users,
  and update roles/status profiles.
- Threat mitigated: Privilege escalation and security escalations.
- How to extend: Not applicable.

POLICY-10: User profiles
- Rule: Any of the authorized roles have profiles on software.
- Threat mitigated: Security escalations.
- How to extend: Add more roles into input.user.role.

POLICY-11: Audit logging
- Rule: Authorized roles such as super-admin and the commander are able to see the global audit logs.
  Responders along with the mentioned roles can access specific audit logs if necessary.
- Threat mitigated: Privilege escalation. No other roles can bypass. Security escalation.
- How to extend: Add a new role.

POLICY-12: Incident reopening
- Rule: Commander is able to reopen incidents if needed.
- Threat mitigated: Privilege escalation. No other roles can bypass.
- How to extend: Add a new role in the check.

POLICY-13: Registered personnel
- Rule: Commanders can fetch the list of users who can be assigned to incidents.
- Threat mitigated: Information disclosure on one endpoint and over-exposure.
- How to extend: Add a new role in the check.

POLICY-14: Personnel management
- Rule: A logged-in commander can edit or remove a responder from an incident.
- Threat mitigated: Regular users and anyone who isn't a commander
  can't change or remove responders.
- How to extend: Give other job types smaller powers, such as a dispatcher who
  can remove responders but not edit them.

POLICY-15: Runbook authorization
- Rule: Any logged-in person can look at the list of runbook templates.
  Any logged-in person can view a runbook for a specific incident.
  A logged-in commander can add a runbook to an incident.
  A logged-in super-admin, incident-commander, or responder can edit a step in a runbook.
- Threat mitigated: Only authorized individuals/roles can see and access runbook.
- How to extend: Only let people edit steps on incidents they're part of.

POLICY-16: Postmortem authorization
- Rule: A logged-in commander can read the postmortem for a specific incident's runbook.
- Threat mitigated: Logged-out people and strangers are blocked. It's read-only.
- How to extend: Keep a log of who reads postmortems, since they can be sensitive.
  Can add more roles depending on what is necessary.

POLICY-17: Incident review
- Rule: A logged-in commander can read or edit the review for a specific incident.
- Threat mitigated: Regular users, responders, and other job types can't read or
  change incident reviews. Logged-out people and strangers are blocked.
- How to extend: Lock reviews. Super-admin can access if needed.
