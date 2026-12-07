package incident.authz

import rego.v1

management_request(role, method, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": [
        "incidents",
        "incident-id",
        "responders",
        "assignment-id"
    ],
    "body": {}
}

test_admin_can_remove_personnel if {
    allow with input as management_request(
        "super-admin", "DELETE", true
    )
}

test_commander_can_remove_personnel if {
    allow with input as management_request(
        "incident-commander", "DELETE", true
    )
}

test_responder_cannot_remove_personnel if {
    not allow with input as management_request(
        "responder", "DELETE", true
    )
}

test_observer_cannot_remove_personnel if {
    not allow with input as management_request(
        "observer", "DELETE", true
    )
}

test_unauthenticated_removal_denied if {
    not allow with input as management_request(
        "super-admin", "DELETE", false
    )
}

test_admin_can_reassign_personnel if {
    allow with input as management_request(
        "super-admin", "PATCH", true
    )
}

test_commander_can_reassign_personnel if {
    allow with input as management_request(
        "incident-commander", "PATCH", true
    )
}

test_responder_cannot_reassign_personnel if {
    not allow with input as management_request(
        "responder", "PATCH", true
    )
}

test_observer_cannot_reassign_personnel if {
    not allow with input as management_request(
        "observer", "PATCH", true
    )
}

test_unauthenticated_reassignment_denied if {
    not allow with input as management_request(
        "super-admin", "PATCH", false
    )
}
