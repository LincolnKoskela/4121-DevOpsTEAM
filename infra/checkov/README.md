# Checkov Infrastructure Policies

## CKV_INCMD_001: Post-Mortem Read-Only Mount

### Rule
Post-mortem export volume mounts must be read-only.

### Threat Mitigated
Prevents compromised containers from modifying or
overwriting post-mortem reports and damaging the
incident audit trail.

### Enforcement
Checkov fails when a matching postmortem volume
mount is not configured as read-only.

### How to Extend
Add additional sensitive mount paths to the
custom Checkov policy.

### Limitations
The policy evaluates existing matching volume mounts
but does not require a post-mortem volume to exist.

### Pipeline Integration
The custom policy is executed automatically during
the infrastructure security stage in GitHub Actions.
