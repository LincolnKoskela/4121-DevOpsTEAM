package incident.authz

import rego.v1

runbook_request(role, method, path, authenticated) := {
    "user": {
        "authenticated": authenticated,
        "role": role
    },
    "method": method,
    "path": path,
    "body": {}
}

test_all_roles_can_read_runbooks if {
    every role in valid_roles {
        allow with input as runbook_request(
            role, "GET",
            ["runbooks", "incident", "incident-id"],
            true
        )
    }
}

test_all_roles_can_read_templates if {
    every role in valid_roles {
        allow with input as runbook_request(
            role, "GET", ["runbooks", "templates"], true
        )
    }
}

test_admin_can_assign_runbook if {
    allow with input as runbook_request(
        "super-admin", "POST",
        ["runbooks", "incident", "incident-id"], true
    )
}

test_commander_can_assign_runbook if {
    allow with input as runbook_request(
        "incident-commander", "POST",
        ["runbooks", "incident", "incident-id"], true
    )
}

test_responder_cannot_assign_runbook if {
    not allow with input as runbook_request(
        "responder", "POST",
        ["runbooks", "incident", "incident-id"], true
    )
}

test_observer_cannot_assign_runbook if {
    not allow with input as runbook_request(
        "observer", "POST",
        ["runbooks", "incident", "incident-id"], true
    )
}

test_admin_can_update_runbook_step if {
    allow with input as runbook_request(
        "super-admin", "PATCH",
        ["runbooks", "runbook-id", "steps", "1"], true
    )
}

test_commander_can_update_runbook_step if {
    allow with input as runbook_request(
        "incident-commander", "PATCH",
        ["runbooks", "runbook-id", "steps", "1"], true
    )
}

test_responder_can_request_step_update if {
    allow with input as runbook_request(
        "responder", "PATCH",
        ["runbooks", "runbook-id", "steps", "1"], true
    )
}

test_observer_cannot_update_runbook_step if {
    not allow with input as runbook_request(
        "observer", "PATCH",
        ["runbooks", "runbook-id", "steps", "1"], true
    )
}

test_unauthenticated_runbook_denied if {
    not allow with input as runbook_request(
        "super-admin", "GET",
        ["runbooks", "incident", "incident-id"], false
    )
}

test_runbook_delete_denied if {
    not allow with input as runbook_request(
        "super-admin", "DELETE",
        ["runbooks", "runbook-id"], true
    )
}
