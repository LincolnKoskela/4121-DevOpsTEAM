package incident.authz

<<<<<<< HEAD
import rego.v1

default allow := false

valid_roles := {
    "super-admin",
    "incident-commander",
    "responder",
    "observer",
}

valid_priorities := {"P0", "P1", "P2", "P3"}

is_commander if {
    input.user.role in {"super-admin", "incident-commander"}
}

is_responder if {
    input.user.role == "responder"
}

is_authenticated if {
    input.user.authenticated == true
    input.user.role in valid_roles
}

# POLICY-05: Authenticated roles can list incidents.
allow if {
    is_authenticated
    input.method == "GET"
    input.path == ["incidents"]
}

# Authenticated roles can read incident responders and events.
allow if {
    is_authenticated
    input.method == "GET"
    count(input.path) == 3
    input.path[0] == "incidents"
    input.path[2] in {"responders", "events"}
}

# POLICY-01: Commanders can declare all priorities.
allow if {
    is_authenticated
    is_commander
    input.method == "POST"
    input.path == ["incidents"]
    input.body.priority in valid_priorities
}

# Responders can declare P2/P3 incidents.
allow if {
    is_authenticated
    is_responder
    input.method == "POST"
    input.path == ["incidents"]
    input.body.priority in {"P2", "P3"}
}

# POLICY-02: Only commanders can close incidents.
allow if {
    is_authenticated
    is_commander
    input.method == "PATCH"
    count(input.path) == 3
    input.path[0] == "incidents"
    input.path[2] == "status"
    input.body.status == "closed"
}

# POLICY-03: Commanders and responders can update status.
allow if {
    is_authenticated
    input.user.role in {"super-admin", "incident-commander", "responder"}
    input.method == "PATCH"
    count(input.path) == 3
    input.path[0] == "incidents"
    input.path[2] == "status"
    input.body.status in {"investigating", "resolved"}
}

# POLICY-04: Only commanders can assign commander roles.
allow if {
    is_authenticated
    is_commander
    input.method == "POST"
    count(input.path) == 3
    input.path[0] == "incidents"
    input.path[2] == "responders"
    input.body.role in {
        "incident-commander",
        "responder",
        "observer",
    }
}

# POLICY-05: Observers cannot perform write operations.
# No write allow rule exists for the observer role.

# POLICY-06: Authenticated roles can read alert events.
allow if {
    is_authenticated
    input.method == "GET"
    input.path == ["alerts"]
}

# POLICY-07: Alert management

# Only commanders can manually record new alerts.
allow if {
    is_authenticated
    is_commander
    input.method == "POST"
    input.path == ["alerts"]
}

# Commanders and responders can acknowledge alerts.
allow if {
    is_authenticated
    input.user.role in {
        "super-admin",
        "incident-commander",
        "responder"
    }
    input.method == "PATCH"
    count(input.path) == 3
    input.path[0] == "alerts"
    input.path[2] == "acknowledge"
}

# Commanders can convert alerts into any priority.
allow if {
    is_authenticated
    is_commander
    input.method == "POST"
    count(input.path) == 3
    input.path[0] == "alerts"
    input.path[2] == "incident"
    input.body.priority in valid_priorities
}

# Responders can convert alerts into P2/P3 incidents.
allow if {
    is_authenticated
    is_responder
    input.method == "POST"
    count(input.path) == 3
    input.path[0] == "alerts"
    input.path[2] == "incident"
    input.body.priority in {"P2", "P3"}
}


# POLICY-08: User administration

is_super_admin if {
    is_authenticated
    input.user.role == "super-admin"
}

# Only Super Admin can list application users.
allow if {
    is_super_admin
    input.method == "GET"
    input.path == ["admin", "users"]
}

# Only Super Admin can create application users.
allow if {
    is_super_admin
    input.method == "POST"
    input.path == ["admin", "users"]
}

# Only Super Admin can update user roles and account status.
allow if {
    is_super_admin
    input.method == "PATCH"
    count(input.path) == 3
    input.path[0] == "admin"
    input.path[1] == "users"
}

# POLICY-09: User profiles

allow if {
    is_authenticated
    input.method == "GET"
    input.path == ["profile"]
}

allow if {
    is_authenticated
    input.method == "PATCH"
    input.path == ["profile"]
}

allow if {
    is_authenticated
    input.method == "POST"
    input.path == ["profile", "password"]
}

# POLICY-10: Audit logging

# Global audit dashboard.
allow if {
    is_authenticated
    input.method == "GET"
    input.path == ["audit"]
    input.user.role in {
        "super-admin",
        "incident-commander"
    }
}

# Incident-specific audit history.
# Responder assignment is checked by the API and PostgreSQL.
allow if {
    is_authenticated
    input.method == "GET"
    count(input.path) == 3
    input.path[0] == "audit"
    input.path[1] == "incidents"
    input.user.role in {
        "super-admin",
        "incident-commander",
        "responder"
    }
}

# POLICY-11: Incident reopening

allow if {
    is_authenticated
    is_commander
    input.method == "POST"
    count(input.path) == 3
    input.path[0] == "incidents"
    input.path[2] == "reopen"
}

# POLICY-12: Registered personnel

allow if {
    is_authenticated
    is_commander
    input.method == "GET"
    input.path == ["incidents", "assignable-users"]
}

# POLICY-13: Personnel management

allow if {
    is_authenticated
    is_commander
    input.method in {"PATCH", "DELETE"}
    count(input.path) == 4
    input.path[0] == "incidents"
    input.path[2] == "responders"
}

# POLICY-14: Runbook authorization

allow if {
    is_authenticated
    input.method == "GET"
    input.path == ["runbooks", "templates"]
}

allow if {
    is_authenticated
    input.method == "GET"
    count(input.path) == 3
    input.path[0] == "runbooks"
    input.path[1] == "incident"
}

allow if {
    is_authenticated
    is_commander
    input.method == "POST"
    count(input.path) == 3
    input.path[0] == "runbooks"
    input.path[1] == "incident"
}

allow if {
    is_authenticated
    input.user.role in {
        "super-admin",
        "incident-commander",
        "responder"
    }
    input.method == "PATCH"
    count(input.path) == 4
    input.path[0] == "runbooks"
    input.path[2] == "steps"
}

# POLICY-15: Postmortem authorization

allow if {
    is_authenticated
    is_commander
    input.method == "GET"
    count(input.path) == 4
    input.path[0] == "runbooks"
    input.path[1] == "incident"
    input.path[3] == "postmortem"
}

# POLICY-16: Incident review

allow if {
    is_authenticated
    is_commander
    input.method in {"GET", "PATCH"}
    count(input.path) == 3
    input.path[0] == "incidents"
    input.path[2] == "review"
}
=======
# Deny by default — everything is denied unless explicitly allowed
default allow := false

# POLICY-01: Only incident-commander may declare a P0 
allow if { 
    input.method == "POST"
    input.path == ["incidents"]
    input.user.role == "incident-commander"
    input.body.priority == "P0"
} 

# POLICY-02: Any role may declare P1, P2, and P3
allow if { 
    input.method == "POST" 
    input.path == ["incidents"]
    input.body.priority != "P0"
}

# POLICY-03: Only incident-commander may close
allow if { 
    input.method == "PATCH"
    input.path = ["incidents", _, "status"]
    input.user.role == "incident-commander"
    input.body.status == "closed"
}

# POLICY-04: Responders and commanders may move to investigating or resolved
allow if {
    input.method == "PATCH"
    input.path = ["incidents", _, "status"]
    input.user.role in {"incident-commander", "responder"}
    input.body.status in {"investigating", "resolved"}
}

# POLICY-05: Observers have no write access
deny_observer if {
    input.user.role == "observer"
    input.method in {"POST", "PATCH", "PUT", "DELETE"}
}











>>>>>>> origin/sprint4-policy-as-code
