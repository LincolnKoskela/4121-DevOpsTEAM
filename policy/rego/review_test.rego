package incident.authz

import rego.v1

review_request(role, method, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": ["incidents", "incident-id", "review"],
    "body": {}
}

test_admin_can_manage_review if {
    every method in {"GET", "PATCH"} {
        allow with input as review_request(
            "super-admin", method, true
        )
    }
}

test_commander_can_manage_review if {
    every method in {"GET", "PATCH"} {
        allow with input as review_request(
            "incident-commander", method, true
        )
    }
}

test_responder_cannot_manage_review if {
    every method in {"GET", "PATCH"} {
        not allow with input as review_request(
            "responder", method, true
        )
    }
}

test_observer_cannot_manage_review if {
    every method in {"GET", "PATCH"} {
        not allow with input as review_request(
            "observer", method, true
        )
    }
}

test_unauthenticated_review_denied if {
    every method in {"GET", "PATCH"} {
        not allow with input as review_request(
            "super-admin", method, false
        )
    }
}

test_review_delete_denied if {
    not allow with input as review_request(
        "super-admin", "DELETE", true
    )
}
