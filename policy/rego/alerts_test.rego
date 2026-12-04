package incident.authz

import rego.v1

alert_request(role, method, path, body) := {
    "user": {
        "authenticated": true,
        "role": role
    },
    "method": method,
    "path": path,
    "body": body
}

test_commander_can_create_manual_alert if {
    allow with input as alert_request(
        "incident-commander", "POST", ["alerts"], {}
    )
}

test_responder_cannot_create_manual_alert if {
    not allow with input as alert_request(
        "responder", "POST", ["alerts"], {}
    )
}

test_alert_commander_can_acknowledge if {
    allow with input as alert_request(
        "incident-commander", "PATCH",
        ["alerts", "test-id", "acknowledge"], {}
    )
}

test_alert_responder_can_acknowledge if {
    allow with input as alert_request(
        "responder", "PATCH",
        ["alerts", "test-id", "acknowledge"], {}
    )
}

test_alert_observer_cannot_acknowledge if {
    not allow with input as alert_request(
        "observer", "PATCH",
        ["alerts", "test-id", "acknowledge"], {}
    )
}

test_alert_commander_can_convert_p0 if {
    allow with input as alert_request(
        "incident-commander", "POST",
        ["alerts", "test-id", "incident"],
        {"priority": "P0"}
    )
}

test_alert_responder_can_convert_p2 if {
    allow with input as alert_request(
        "responder", "POST",
        ["alerts", "test-id", "incident"],
        {"priority": "P2"}
    )
}

test_alert_responder_cannot_convert_p1 if {
    not allow with input as alert_request(
        "responder", "POST",
        ["alerts", "test-id", "incident"],
        {"priority": "P1"}
    )
}

test_alert_observer_cannot_convert if {
    not allow with input as alert_request(
        "observer", "POST",
        ["alerts", "test-id", "incident"],
        {"priority": "P3"}
    )
}

test_alert_invalid_priority_denied if {
    not allow with input as alert_request(
        "incident-commander", "POST",
        ["alerts", "test-id", "incident"],
        {"priority": "P9"}
    )
}

test_unauthenticated_alert_conversion_denied if {
    not allow with input as {
        "user": {
            "authenticated": false,
            "role": "incident-commander"
        },
        "method": "POST",
        "path": ["alerts", "test-id", "incident"],
        "body": {"priority": "P3"}
    }
}
