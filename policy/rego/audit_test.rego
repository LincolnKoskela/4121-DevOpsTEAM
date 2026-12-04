package incident.authz

import rego.v1

audit_request(role, method, path, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": path,
    "body": {}
}

test_admin_can_read_audit if {
    allow with input as audit_request(
        "super-admin", "GET", ["audit"], true
    )
}

test_commander_can_read_audit if {
    allow with input as audit_request(
        "incident-commander", "GET", ["audit"], true
    )
}

test_responder_cannot_read_global_audit if {
    not allow with input as audit_request(
        "responder", "GET", ["audit"], true
    )
}

test_observer_cannot_read_audit if {
    not allow with input as audit_request(
        "observer", "GET", ["audit"], true
    )
}

test_responder_can_request_incident_audit if {
    allow with input as audit_request(
        "responder", "GET",
        ["audit", "incidents", "test-id"], true
    )
}

test_observer_cannot_read_incident_audit if {
    not allow with input as audit_request(
        "observer", "GET",
        ["audit", "incidents", "test-id"], true
    )
}

test_unauthenticated_audit_denied if {
    not allow with input as audit_request(
        "super-admin", "GET", ["audit"], false
    )
}

test_admin_cannot_delete_audit if {
    not allow with input as audit_request(
        "super-admin", "DELETE", ["audit"], true
    )
}

test_admin_cannot_modify_audit if {
    not allow with input as audit_request(
        "super-admin", "PATCH", ["audit"], true
    )
}

test_admin_cannot_create_fake_audit if {
    not allow with input as audit_request(
        "super-admin", "POST", ["audit"], true
    )
}
