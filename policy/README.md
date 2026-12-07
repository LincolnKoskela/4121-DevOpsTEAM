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
