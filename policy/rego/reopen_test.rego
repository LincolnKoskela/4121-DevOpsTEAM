package incident.authz

import rego.v1

reopen_request(role, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": "POST",
    "path": ["incidents", "test-id", "reopen"],
    "body": {}
}

test_admin_can_reopen if {
    allow with input as reopen_request(
        "super-admin", true
    )
}

test_commander_can_reopen if {
    allow with input as reopen_request(
        "incident-commander", true
    )
}

test_responder_cannot_reopen if {
    not allow with input as reopen_request(
        "responder", true
    )
}

test_observer_cannot_reopen if {
    not allow with input as reopen_request(
        "observer", true
    )
}

test_unauthenticated_reopen_denied if {
    not allow with input as reopen_request(
        "super-admin", false
    )
}
