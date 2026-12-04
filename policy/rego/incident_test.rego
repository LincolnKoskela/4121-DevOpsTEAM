package incident.authz

import rego.v1

test_commander_can_declare_p0 if {
    allow with input as {
        "method": "POST",
        "path": ["incidents"],
        "user": {
            "authenticated": true,
            "role": "incident-commander"
        },
        "body": {"priority": "P0"}
    }
}

test_responder_cannot_declare_p0 if {
    not allow with input as {
        "method": "POST",
        "path": ["incidents"],
        "user": {
            "authenticated": true,
            "role": "responder"
        },
        "body": {"priority": "P0"}
    }
}

test_responder_can_declare_p2 if {
    allow with input as {
        "method": "POST",
        "path": ["incidents"],
        "user": {
            "authenticated": true,
            "role": "responder"
        },
        "body": {"priority": "P2"}
    }
}

test_observer_cannot_create_incident if {
    not allow with input as {
        "method": "POST",
        "path": ["incidents"],
        "user": {
            "authenticated": true,
            "role": "observer"
        },
        "body": {"priority": "P3"}
    }
}

test_commander_can_close_incident if {
    allow with input as {
        "method": "PATCH",
        "path": ["incidents", "123", "status"],
        "user": {
            "authenticated": true,
            "role": "incident-commander"
        },
        "body": {"status": "closed"}
    }
}

test_responder_cannot_close_incident if {
    not allow with input as {
        "method": "PATCH",
        "path": ["incidents", "123", "status"],
        "user": {
            "authenticated": true,
            "role": "responder"
        },
        "body": {"status": "closed"}
    }
}

test_responder_can_investigate if {
    allow with input as {
        "method": "PATCH",
        "path": ["incidents", "123", "status"],
        "user": {
            "authenticated": true,
            "role": "responder"
        },
        "body": {"status": "investigating"}
    }
}

test_observer_cannot_update_status if {
    not allow with input as {
        "method": "PATCH",
        "path": ["incidents", "123", "status"],
        "user": {
            "authenticated": true,
            "role": "observer"
        },
        "body": {"status": "resolved"}
    }
}

test_commander_can_assign_commander if {
    allow with input as {
        "method": "POST",
        "path": ["incidents", "123", "responders"],
        "user": {
            "authenticated": true,
            "role": "incident-commander"
        },
        "body": {"role": "incident-commander"}
    }
}

test_responder_cannot_assign_commander if {
    not allow with input as {
        "method": "POST",
        "path": ["incidents", "123", "responders"],
        "user": {
            "authenticated": true,
            "role": "responder"
        },
        "body": {"role": "incident-commander"}
    }
}

test_observer_can_read_incidents if {
    allow with input as {
        "method": "GET",
        "path": ["incidents"],
        "user": {
            "authenticated": true,
            "role": "observer"
        }
    }
}

test_unauthenticated_user_denied if {
    not allow with input as {
        "method": "GET",
        "path": ["incidents"],
        "user": {
            "authenticated": false,
            "role": "observer"
        }
    }
}

test_missing_user_denied if {
    not allow with input as {
        "method": "POST",
        "path": ["incidents"],
        "body": {"priority": "P2"}
    }
}

test_responder_cannot_declare_p1 if {
    not allow with input as {
        "method": "POST",
        "path": ["incidents"],
        "user": {"authenticated": true, "role": "responder"},
        "body": {"priority": "P1"}
    }
}

test_observer_cannot_assign_responder if {
    not allow with input as {
        "method": "POST",
        "path": ["incidents", "test-id", "responders"],
        "user": {"authenticated": true, "role": "observer"},
        "body": {"role": "responder"}
    }
}

test_unknown_incident_get_route_denied if {
    not allow with input as {
        "method": "GET",
        "path": ["incidents", "test-id", "unknown"],
        "user": {"authenticated": true, "role": "observer"}
    }
}

test_unauthenticated_events_denied if {
    not allow with input as {
        "method": "GET",
        "path": ["incidents", "test-id", "events"],
        "user": {"authenticated": false, "role": "observer"}
    }
}

test_observer_can_read_alerts if {
    allow with input as {
        "method": "GET",
        "path": ["alerts"],
        "user": {"authenticated": true, "role": "observer"}
    }
}

test_unauthenticated_cannot_read_alerts if {
    not allow with input as {
        "method": "GET",
        "path": ["alerts"],
        "user": {"authenticated": false, "role": "observer"}
    }
}

test_observer_cannot_post_alerts if {
    not allow with input as {
        "method": "POST",
        "path": ["alerts"],
        "user": {"authenticated": true, "role": "observer"}
    }
}
