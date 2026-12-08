
<div align="center">

# IncidentCommand

### Secure Incident Management & Response Platform

**INET 4121 — DevOps II: Advanced DevSecOps**  
University of Minnesota–Twin Cites | Fall 2026

![Version](https://img.shields.io/badge/Version-1.0.0-blue)
[![Pipeline](https://github.com/LincolnKoskela/4121-DevOpsTEAM/actions/workflows/pipeline.yml/badge.svg?branch=main)](https://github.com/LincolnKoskela/4121-DevOpsTEAM/actions/workflows/pipeline.yml)

![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?logo=nodedotjs)
![Python](https://img.shields.io/badge/Python-Services-3776AB?logo=python)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql)
![Podman](https://img.shields.io/badge/Podman-Containers-892CA0?logo=podman)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?logo=githubactions)
![OPA](https://img.shields.io/badge/OPA-Policy_as_Code-555555)

[Overview](#overview) •
[Architecture](#system-architecture) •
[Security](#devsecops-pipeline) •
[Deployment](#deployment-verification) •
[Documentation](#project-documentation) •
[Team](#project-team)

</div>

---

## Overview

IncidentCommand is an internal incident management platform designed to help organizations track incidents, coordinate responders, manage alerts, and execute standardized response procedures.

The platform provides a centralized War Room where personnel can manage incidents throughout their lifecycle and support operational decision-making.

Our objective is to demonstrate how application development, infrastructure management, and security can be integrated through a unified DevSecOps workflow.

## Key Features

| Feature | Description |
|---|---|
| Incident Management | Declare, prioritize, investigate, resolve, and close incidents. |
| War Room Dashboard | Monitor incidents, alerts, timelines, and responder assignments. |
| Responder Coordination | Assign personnel and manage incident responsibilities. |
| Runbook Automation | Execute standardized incident response procedures. |
| Webhook Integration | Receive external alerts with HMAC-SHA256 signature verification. |
| Escalation Timers | Identify incidents requiring additional attention based on priority. |
| Post-Mortem Reporting | Generate structured PDF reports following incident resolution. |
| Access Control | Enforce permissions through OPA and role-based authorization policies. |
| User Administration | Manage application users, roles, and account status. |
| Audit Logging | Maintain records of application and incident-related activity. |
| Incident Reviews | Support incident review and reopening workflows. |

---

## System Architecture

IncidentCommand uses a service-based architecture distributed across two Red Hat Enterprise Linux virtual machines.

The application server hosts containerized services using rootless Podman, while a separate database server hosts PostgreSQL.

<div align="center">

![IncidentCommand Architecture](docs/Screenshot%202026-12-08%20103655.png)

*IncidentCommand System Architecture*

</div>

### Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Frontend | React / Nginx | War Room user interface |
| Backend | Node.js / Express | Incident management and application logic |
| Runbook Service | Python / FastAPI | Incident response procedures |
| Reporting | Python / ReportLab | Post-mortem PDF generation |
| Database | PostgreSQL 18 | Persistent application data |
| Authorization | OPA / Rego | Role-based policy enforcement |
| Infrastructure | RHEL / Podman | Containerized application environments |
| CI/CD | GitHub Actions | Automated builds and security validation |

### Infrastructure

| Virtual Machine | Hostname | Purpose |
|---|---|---|
| VM-1 | caps-django-dev-app-02 | Application services and containers |
| VM-2 | caps-postgres-dev-db-01 | PostgreSQL database |

The active university deployment uses rootless Podman. The Kubernetes configuration in `infra/pod.yaml` serves as a reference architecture and has not been validated for Kubernetes deployment.

---

## Application Functionality

### Automated Incident Escalation

Introduced during Sprint 3, the escalation service monitors incidents approximately every 15 seconds and records escalations based on priority.

| Priority | Escalation Threshold |
|---|---|
| P0 — Critical | 5 minutes |
| P1 — High | 15 minutes |
| P2 — Medium | 60 minutes |

The escalation process uses an atomic database update to prevent duplicate escalation records.

External notification delivery is not currently configured. Active runtime timer configuration has not been independently verified.

Implementation: `backend/src/escalation.js`

### War Room Dashboard

The React dashboard provides:

- Incident listing and priority filtering.
- Critical incident monitoring.
- Escalation countdown and status.
- Automatic refresh functionality.
- Responder coordination.
- PDF post-mortem downloads.

### Post-Mortem Reporting

The Python reporting service generates structured incident post-mortem PDF reports using ReportLab.

API endpoint:

```http
GET /runbooks/incident/{incident_id}/postmortem
```

Original Sprint 3 implementation:

- `services/runbook/app/postmortem.py`
- `services/runbook/app/main.py`

---

## DevSecOps Pipeline

Security is integrated throughout the development lifecycle using GitHub Actions.

The pipeline automates code validation, container builds, vulnerability scanning, infrastructure validation, and authorization policy testing.

Blocking security gates prevent pipeline progression when configured security thresholds or policy requirements are violated.

### Pipeline Stages

| Stage | Tools | Purpose |
|---|---|---|
| Lint | ESLint | Code quality validation |
| SAST | Semgrep, Bandit | Static application security analysis |
| Build | Node.js, Podman | Application and container builds |
| Container Scan | Trivy, Grype | Container vulnerability detection |
| Infrastructure Policy | Checkov | Infrastructure security validation |
| Authorization Policy | OPA / Rego | Authorization policy testing |
| Deployment | Placeholder | Future deployment automation |

Snyk and OWASP Dependency-Check were introduced during development for software composition analysis (SCA). Updated SCA verification remains part of final security validation.

**Workflow:** [pipeline.yml](.github/workflows/pipeline.yml)

### Security Controls

- Rootless Podman containerization.
- Non-root container execution.
- Restricted privilege escalation.
- Dropped Linux capabilities.
- Loopback-only application access.
- Container base images pinned by digest.
- Automated vulnerability scanning.
- Blocking security gates.
- Dependency updates and vulnerability remediation.
- Removal of unnecessary runtime components.
- Role-based access control.
- HMAC-SHA256 webhook signature verification.
- Runtime secrets management.
- Application audit logging.

---

## Role-Based Access Control

IncidentCommand uses Open Policy Agent (OPA) and Rego to enforce authorization policies based on assigned application roles.

| Role | Authorized Responsibilities |
|---|---|
| Super Admin | Manage application users, roles, and administrative functions. |
| Incident Commander | Declare incidents at all priorities, assign personnel, and close or reopen incidents. |
| Responder | Declare lower-priority incidents, update incident status, and complete runbook steps. |
| Observer | View authorized incident information without modifying incident records. |

Authorization follows a default-deny approach, allowing operations only when explicitly permitted by policy.

---

## Security Assessment

### Sprint 3 — Vulnerability Remediation

Initial container scans identified Critical zlib vulnerabilities and High krb5-libs vulnerabilities.

| Package | Previous Version | Updated Version |
|---|---|---|
| zlib | 1.3.2-r1 | 1.4-r0 |
| krb5-libs | 1.22.2-r1 | 1.22.3-r0 |

Updated images were built with the `sprint3-secure` tag and rescanned on November 13, 2026.

| Image | Trivy HIGH/CRITICAL | Grype Fixable Findings |
|---|---|---|
| API | None reported | 1 Medium |
| Runbook | None reported | 14 findings |
| Frontend | None reported | None |

The previously identified Critical zlib and High krb5-libs vulnerabilities were absent from the updated reports.

Remaining findings included the API qs dependency and Python/pip dependencies.

At the time of Sprint 3 validation, security scanning operated in report-only mode, and the remediated images had not yet replaced the running containers.

### Sprint 4 — Security Gate Validation

Sprint 4 introduced blocking security gates and expanded authorization policy enforcement.

The reported December 4, 2026 security assessment produced the following results:

| Security Tool | Result |
|---|---|
| Semgrep | Zero reported findings |
| Bandit | Zero reported findings |
| Trivy | Zero HIGH or CRITICAL findings |
| Grype | Zero HIGH or CRITICAL findings |
| Checkov | Passed |
| OPA | Passed |

**Blocking findings: 0 across the reported Sprint 4 checks.**

Grype identified 40 remaining lower-severity package-level findings, none of which exceeded the established blocking threshold.

Throughout development, vulnerabilities were addressed through dependency updates, container hardening, and the removal of unnecessary runtime components.

Final Sprint 5 security scan results and updated SCA verification are not documented here.

For additional details, see the [Security Scan Report](docs/SecurityReport.md).

[View GitHub Actions](https://github.com/LincolnKoskela/4121-DevOpsTEAM/actions)

---

## Deployment Verification

### Sprint 5 — Live Deployment

Smoke tests were performed on VM-1 on December 8, 2026.

| Service | Port | Verification |
|---|---|---|
| React Frontend | 8080 | HTTP 200 OK |
| Node.js API | 3000 | HTTP 200 OK |
| Incident API | 3000 | HTTP 401 — Authentication enforced |
| Nginx API Proxy | 8080 | HTTP 401 — Authentication enforced |
| Python Reporting | 5200 | HTTPS 200 OK |
| OPA | 8181 | HTTP 200 OK |

All tested service endpoints responded as expected.

Authenticated functionality, running container status, and the latest deployed build were not independently verified.

### Accessing the Application

From an authorized local workstation, establish an SSH tunnel to the application VM:

```bash
ssh -L 8080:127.0.0.1:8080 <username>@caps-django-dev-app-02.oit.umn.edu
```

Keep the SSH session open and navigate to:

```text
http://localhost:8080
```

These access instructions are based on the reported Sprint 5 frontend port.

### Service Verification

Check running containers:

```bash
podman ps
```

Verify the frontend:

```bash
curl -I http://127.0.0.1:8080/
```

Verify the Incident API:

```bash
curl -i http://127.0.0.1:3000/incidents
```

An HTTP 401 response is expected when authentication credentials are not provided.

Verify OPA:

```bash
curl -i http://127.0.0.1:8181/health
```

### Historical Sprint 3 Deployment

The following ports were used during Sprint 3 and are retained for historical reference.

| Service | Port | Historical Status |
|---|---|---|
| Incident API | 3100 | HTTP 200 verified |
| Runbook Service | 5100 | Running |
| CloudOps Dashboard | 8082 | HTTP 200 verified |
| PostgreSQL SSH Tunnel | 15432 | Previously verified |

Use the Sprint 5 deployment table for the latest reported service ports.

---

## Development History

IncidentCommand was developed incrementally across six sprints, with each sprint introducing additional functionality and security controls.

| Sprint | Focus | Key Deliverables |
|---|---|---|
| 0 | Infrastructure | RHEL virtual machines, Podman, repository setup, CI/CD foundation |
| 1 | Core Backend | Incident API, PostgreSQL schema, secure webhooks, SAST |
| 2 | Application Integration | React War Room, Python runbook service, dependency scanning |
| 3 | Container Security | Escalation timers, post-mortem reports, container hardening |
| 4 | Policy-as-Code | RBAC, OPA, Checkov, blocking security gates |
| 5 | Final Validation | Security report, architecture documentation, threat model, deployment verification, demonstration |

---

## Repository Structure

```text
4121-DevOpsTEAM/
├── .github/
│   └── workflows/       # CI/CD pipeline
├── backend/             # Node.js / Express API
├── frontend/            # React War Room UI
├── services/            # Python application services
├── infra/
│   ├── migrations/      # Database migrations
│   ├── checkov/         # Infrastructure security policies
│   ├── pod.yaml         # Kubernetes reference architecture
│   └── schema.sql       # PostgreSQL database schema
├── policy/              # OPA / Rego authorization policies
├── docs/
│   ├── Diagram.png
│   ├── IC.png
│   ├── ICArc.png        # System architecture diagram
│   └── SecurityReport.md
└── README.md
```

---

## Known Limitations

- External escalation notifications are not implemented.
- Remaining lower-severity vulnerabilities require continued review.
- Production deployment is not automated.
- Kubernetes deployment remains a reference configuration.
- Full authenticated application testing and deployed image verification remain necessary.
- Public exposure requires additional security validation.

---

## Project Documentation

| Resource | Description |
|---|---|
| [System Architecture](docs/ICArc.png) | Application and infrastructure architecture |
| [Security Scan Report](docs/SecurityReport.md) | Security findings and remediation history |
| [Infrastructure Configuration](infra/pod.yaml) | Kubernetes reference architecture |
| [Database Schema](infra/schema.sql) | PostgreSQL database structure |
| [Authorization Policies](policy/) | OPA / Rego authorization policies |
| [CI/CD Pipeline](.github/workflows/pipeline.yml) | Automated build and security validation |

### Project Resources

- [Jira Project Board](https://inet4121-spring-2026.atlassian.net/jira/software/projects/INET/boards/34/backlog)
- [Team Charter](https://docs.google.com/document/d/1sV1QwH8ecxSYxVmtXZKglf6mhgYD3GBoIoWfkIKETIA/edit?tab=t.0)
- [GitHub Actions](https://github.com/LincolnKoskela/4121-DevOpsTEAM/actions)
- [Sprint 4 Final Branch](https://github.com/LincolnKoskela/4121-DevOpsTEAM/tree/faiso-sprint4-final)

---

## Project Team

**DevOps Team 4121**

| Name | GitHub |
|---|---|
| Lincoln Koskela | [LincolnKoskela](https://github.com/LincolnKoskela) |
| Faiso Hussein | [faisoabdirisak](https://github.com/faisoabdirisak) |
| Fenky Wah | [fenkur](https://github.com/fenkur) |
| Kirubail Yenew | [KirubailSchool](https://github.com/KirubailSchool) |
| Vang Thao | [vangthao-1102](https://github.com/vangthao-1102) |


## Future Enhancements

Future development of IncidentCommand could include:

- Real-time notifications for incidents and escalations.
- Improved dashboard design and user experience.
- Expanded incident reporting and analytics.
- Integration with external security monitoring tools.
- Additional automation and security improvements.

Our goal is to continue improving the platform's functionality, reliability, and ease of use.


---

<div align="center">

**IncidentCommand**

University of Minnesota  
INET 4121 — Advanced DevSecOps | Fall 2026

*Building security into every stage of development.*

</div>
