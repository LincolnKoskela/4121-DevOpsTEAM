package incident.authz

import rego.v1

postmortem_request(role, method, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": [
        "runbooks",
        "incident",
        "incident-id",
        "postmortem"
    ],
    "body": {}
}

test_admin_can_generate_postmortem if {
    allow with input as postmortem_request(
        "super-admin", "GET", true
    )
}

test_commander_can_generate_postmortem if {
    allow with input as postmortem_request(
        "incident-commander", "GET", true
    )
}

test_responder_postmortem_denied if {
    not allow with input as postmortem_request(
        "responder", "GET", true
    )
}

test_observer_postmortem_denied if {
    not allow with input as postmortem_request(
        "observer", "GET", true
    )
}

test_unauthenticated_postmortem_denied if {
    not allow with input as postmortem_request(
        "super-admin", "GET", false
    )
}

test_postmortem_unsupported_method_denied if {
    not allow with input as postmortem_request(
        "super-admin", "POST", true
    )
}
