package incident.authz

import rego.v1

admin_request(role, method, path, body) := {
    "user": {
        "authenticated": true,
        "role": role
    },
    "method": method,
    "path": path,
    "body": body
}

test_super_admin_can_list_users if {
    allow with input as admin_request(
        "super-admin", "GET",
        ["admin", "users"], {}
    )
}

test_super_admin_can_create_users if {
    allow with input as admin_request(
        "super-admin", "POST",
        ["admin", "users"],
        {"role": "responder"}
    )
}

test_super_admin_can_update_users if {
    allow with input as admin_request(
        "super-admin", "PATCH",
        ["admin", "users", "test-id"],
        {"role": "observer"}
    )
}

test_commander_cannot_create_users if {
    not allow with input as admin_request(
        "incident-commander", "POST",
        ["admin", "users"], {}
    )
}

test_responder_cannot_list_users if {
    not allow with input as admin_request(
        "responder", "GET",
        ["admin", "users"], {}
    )
}

test_observer_cannot_update_users if {
    not allow with input as admin_request(
        "observer", "PATCH",
        ["admin", "users", "test-id"], {}
    )
}

test_super_admin_can_create_p0 if {
    allow with input as admin_request(
        "super-admin", "POST",
        ["incidents"], {"priority": "P0"}
    )
}

test_super_admin_can_close_incident if {
    allow with input as admin_request(
        "super-admin", "PATCH",
        ["incidents", "test-id", "status"],
        {"status": "closed"}
    )
}

test_super_admin_can_acknowledge_alert if {
    allow with input as admin_request(
        "super-admin", "PATCH",
        ["alerts", "test-id", "acknowledge"], {}
    )
}

test_super_admin_cannot_delete_users if {
    not allow with input as admin_request(
        "super-admin", "DELETE",
        ["admin", "users", "test-id"], {}
    )
}

test_unauthenticated_admin_denied if {
    not allow with input as {
        "user": {
            "authenticated": false,
            "role": "super-admin"
        },
        "method": "GET",
        "path": ["admin", "users"],
        "body": {}
    }
}
