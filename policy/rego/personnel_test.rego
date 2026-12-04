package incident.authz

import rego.v1

personnel_request(role, method, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": ["incidents", "assignable-users"],
    "body": {}
}

test_admin_can_list_personnel if {
    allow with input as personnel_request(
        "super-admin", "GET", true
    )
}

test_commander_can_list_personnel if {
    allow with input as personnel_request(
        "incident-commander", "GET", true
    )
}

test_responder_cannot_list_personnel if {
    not allow with input as personnel_request(
        "responder", "GET", true
    )
}

test_observer_cannot_list_personnel if {
    not allow with input as personnel_request(
        "observer", "GET", true
    )
}

test_unauthenticated_personnel_denied if {
    not allow with input as personnel_request(
        "super-admin", "GET", false
    )
}

test_personnel_post_denied if {
    not allow with input as personnel_request(
        "super-admin", "POST", true
    )
}
