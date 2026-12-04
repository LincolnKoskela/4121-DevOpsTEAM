package incident.authz

import rego.v1

profile_request(role, method, path, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": path,
    "body": {}
}

test_all_roles_can_read_profile if {
    every role in valid_roles {
        allow with input as profile_request(
            role, "GET", ["profile"], true
        )
    }
}

test_all_roles_can_update_profile if {
    every role in valid_roles {
        allow with input as profile_request(
            role, "PATCH", ["profile"], true
        )
    }
}

test_all_roles_can_change_password if {
    every role in valid_roles {
        allow with input as profile_request(
            role, "POST", ["profile", "password"], true
        )
    }
}

test_unauthenticated_profile_denied if {
    not allow with input as profile_request(
        "super-admin", "GET", ["profile"], false
    )
}

test_unknown_role_profile_denied if {
    not allow with input as profile_request(
        "unknown", "PATCH", ["profile"], true
    )
}

test_other_user_profile_denied if {
    not allow with input as profile_request(
        "responder", "PATCH",
        ["profile", "another-user"], true
    )
}

test_profile_delete_denied if {
    not allow with input as profile_request(
        "super-admin", "DELETE", ["profile"], true
    )
}
