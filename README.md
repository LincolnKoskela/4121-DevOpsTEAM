# IncidentCommand

[![Pipeline](https://github.com/LincolnKoskela/4121-DevOpsTEAM/actions/workflows/pipeline.yml/badge.svg?branch=main)](https://github.com/LincolnKoskela/4121-DevOpsTEAM/actions/workflows/pipeline.yml)

**INET 4121 – DevOps II: Advanced DevSecOps**  
University of Minnesota | Fall 2026

## Overview

IncidentCommand is an internal incident management platform designed to help organizations track incidents, coordinate responders, manage alerts, and execute standardized response procedures.

The platform brings these functions together into a centralized system, providing personnel with an organized way to manage incidents and support operational decision-making.

Our objective is to deliver a reliable, secure, and scalable application through a service-based architecture supported by containerization, automated security testing, and continuous integration.

## Key Features

- **Incident Management:** Declare, prioritize, track, and resolve incidents.
- **War Room Dashboard:** View incident timelines, alerts, responder assignments, and incident status.
- **Responder Coordination:** Assign personnel and manage responsibilities during incidents.
- **Runbook Automation:** Access and execute standardized incident response procedures.
- **Webhook Integration:** Receive external alerts with HMAC-SHA256 signature verification.
- **Escalation Timers:** Automatically identify incidents requiring additional attention based on priority.
- **Post-Mortem Reports:** Generate structured PDF reports following incident resolution.
- **Role-Based Access Control (RBAC):** Enforce permissions based on assigned user roles.

## Platform Architecture

IncidentCommand uses a service-based architecture distributed across two RHEL virtual machines.

The application server hosts containerized application services using rootless Podman, while a separate database server hosts PostgreSQL.

| Component | Technology | Purpose |
|---|---|---|
| Frontend | React / Nginx | Provides the War Room user interface |
| Backend | Node.js / Express | Manages incidents, responders, alerts, and application logic |
| Runbook Service | Python / FastAPI | Manages incident response procedures |
| Reporting | Python / ReportLab | Generates post-mortem PDF reports |
| Database | PostgreSQL | Stores incident and response data |
| Authorization | OPA / Rego | Evaluates role-based access policies |
| Containerization | Podman | Provides isolated application environments |
| CI/CD | GitHub Actions | Automates builds and security validation |

### System Architecture

<!-- Insert architecture diagram here -->

## DevSecOps Pipeline

Security is integrated throughout the development lifecycle using GitHub Actions. The pipeline automates code validation, container builds, vulnerability scanning, and policy enforcement.

Security gates are configured to prevent builds from progressing when blocking vulnerabilities or policy violations are detected.

### Security Tools

| Category | Tools | Purpose |
|---|---|---|
| SAST | Semgrep, Bandit | Identify vulnerabilities in application source code |
| SCA | Snyk, OWASP Dependency-Check | Identify vulnerable third-party dependencies |
| Container Security | Trivy, Grype | Identify vulnerabilities within container images |
| Policy-as-Code | OPA / Rego | Enforce application authorization policies |
| Infrastructure Security | Checkov | Validate infrastructure security configurations |

### Security Measures

- Rootless Podman and non-root container execution.
- Container base images pinned by digest.
- Dependency vulnerability scanning and remediation.
- Removal of unnecessary runtime components.
- Role-based access control.
- HMAC-SHA256 webhook signature verification.
- Blocking security gates.
- Runtime secrets management.

## Role-Based Access Control

IncidentCommand uses OPA and Rego to define and enforce authorization policies.

| Role | Responsibilities |
|---|---|
| Incident Commander | Declare high-priority incidents, assign commanders, and close incidents |
| Responder | Update incident status and complete runbook steps |
| Observer | View incident information without modifying records |

Authorization policies help protect sensitive incident data and prevent unauthorized actions.

## Development History

IncidentCommand was developed incrementally across six sprints, with each sprint introducing additional functionality and security controls.

| Sprint | Focus | Key Deliverables |
|---|---|---|
| Sprint 0 | Infrastructure | RHEL VMs, Podman, repository setup, CI/CD foundation |
| Sprint 1 | Core Backend | Incident API, PostgreSQL schema, secure webhooks, SAST |
| Sprint 2 | Application Integration | React War Room, Python runbook service, dependency scanning |
| Sprint 3 | Container Security | Escalation timers, post-mortem reports, container hardening |
| Sprint 4 | Policy-as-Code | RBAC, OPA, Checkov, blocking security gates |
| Sprint 5 | Final Validation | Security report, architecture documentation, threat model, demonstration |

## Security Assessment

Throughout development, we addressed security vulnerabilities by updating dependencies, hardening container images, and removing unnecessary software.

Our latest Sprint 4 security assessment produced the following results:

| Security Tool | Result |
|---|---|
| Semgrep | Zero findings |
| Bandit | Zero findings |
| Trivy | Zero HIGH or CRITICAL findings |
| Grype | Zero HIGH or CRITICAL findings |
| Checkov | Passed |
| OPA | Passed |

Grype identified 40 remaining lower-severity findings, none of which exceeded the established blocking threshold.

Final Sprint 5 validation and updated SCA verification are pending.

## Repository Structure

    IncidentCommand/
    ├── frontend/           # React War Room UI
    ├── backend/            # Node.js Incident API
    ├── services/           # Python application services
    ├── infra/              # Infrastructure configurations
    ├── policy/             # OPA/Rego authorization policies
    └── .github/workflows/  # CI/CD pipeline

## Project Documentation

- System Architecture Diagram
- Security Scan Report
- Threat Model
- Security Policy Documentation
- Project Demonstration

## Conclusion

IncidentCommand demonstrates how application development, infrastructure management, and security can be integrated into a unified DevSecOps workflow.

By incorporating automated security scanning, containerization, and policy enforcement throughout development, we established a foundation for a secure and maintainable incident management platform.

## DevOps Team 4121

| Name | Email | Github | Role | 
| ---- | ----- | ------ | ---- |
| Lincoln Koskela | koske113@umn.edu | LincolnKoskela | Project Lead |
| Faiso Hussein | husse553@umn.edu | faisoabdirisak | Sprint Cordinator | 
| Fenky Wah | wah00021@umn.edu | fenkur | Reviewer / QA |
| Kirubail Yenew | yenew004@umn.edu | KirubailSchool | Tech Lead |
| Vang Thao | thao1102@umn.edu | vangthao-1102 | Documentation | 

## Jira Board 
| Sprint # | 
| -------- |
| [Incident Command](https://inet4121-spring-2026.atlassian.net/jira/software/projects/INET/boards/34/backlog) | 


## Port Status
| Port # | Service | 
| ------ | ------- | 
| 8082 | User | 
| 8082 | Frontend (React) | 
| 5100 | Runbook Service | 
| 3100 | Backend (Node.js) | 
| 5432 | Database | 

## System Architecture

![IncidentCommand Architecture](docs/ICArc.png)

## Links

- [Team Charter](https://docs.google.com/document/d/1sV1QwH8ecxSYxVmtXZKglf6mhgYD3GBoIoWfkIKETIA/edit?tab=t.0)
- [Jira](https://inet4121-spring-2026.atlassian.net/jira/software/projects/INET/boards/34/backlog)


---

## Sprint 3 — Incident Command DevSecOps

### Overview

Sprint 3 enhances the Incident Command platform with automated incident escalation, a React CloudOps dashboard, PDF post-mortem reporting, container security hardening, and an automated DevSecOps CI/CD pipeline.

### System Architecture

| Component | Technology | Purpose |
|---|---|---|
| Incident API | Node.js / Express | Incident management and escalation |
| Runbook Service | Python / FastAPI | Runbook operations and PDF reporting |
| CloudOps Dashboard | React / Nginx | Incident monitoring and reporting |
| Database | PostgreSQL 18 | Persistent incident data |
| Containers | Rootless Podman | Application deployment |
| CI/CD | GitHub Actions | Automated build and security checks |

### Deployment Environment

| Service | VM Port | Status |
|---|---|---|
| Incident API | 3100 | Verified HTTP 200 |
| Runbook Service | 5100 | Running |
| CloudOps Dashboard | 8082 | Verified HTTP 200 |
| PostgreSQL SSH tunnel | 15432 | Previously verified |

Application services run on caps-django-dev-app-02.
PostgreSQL runs on caps-postgres-dev-db-01.

### Sprint 3 Features

#### Automated Incident Escalation

The Incident API monitors incidents approximately every 15 seconds and records escalations using these thresholds:

| Priority | Escalation Threshold |
|---|---|
| P0 — Critical | 5 minutes |
| P1 — High | 15 minutes |
| P2 — Medium | 60 minutes |

The escalation process uses an atomic database update to prevent duplicate escalation records.

External notification delivery is not currently configured.

Implementation: backend/src/escalation.js

#### CloudOps Dashboard

The React dashboard provides:

- Incident listing and priority filtering
- P0 critical incident monitoring
- Escalation countdown and status
- Automatic refresh every 15 seconds
- PDF post-mortem download

Implementation: frontend/src/App.tsx

#### PDF Post-Mortem Reports

The Runbook service generates incident post-mortem PDF reports using ReportLab.

Endpoint:

GET /runbooks/incident/{incident_id}/postmortem

Implementation:

- services/runbook/app/postmortem.py
- services/runbook/app/main.py

### Container Security

Sprint 3 implements:

- Rootless Podman containers
- Non-root application users
- Restricted privilege escalation
- Dropped Linux capabilities
- Loopback-only application access
- Digest-pinned base images
- Alpine Linux security package updates

### DevSecOps CI/CD Pipeline

Workflow: .github/workflows/pipeline.yml

| Stage | Tools | Purpose |
|---|---|---|
| Lint | ESLint | Code quality |
| SAST | Semgrep, Bandit | Static security analysis |
| Build | Node.js, Podman | Application and container builds |
| Scan | Trivy, Grype | Container vulnerability scanning |
| Policy | Checkov | Infrastructure security checks |
| Deploy | Placeholder | Future deployment automation |

GitHub Actions validation checks passed.

Security scanning currently operates in report-only mode, so passing checks do not guarantee zero vulnerabilities.

### Security Vulnerability Remediation

Initial scans identified Critical zlib vulnerabilities and High krb5-libs vulnerabilities.

| Package | Previous Version | Updated Version |
|---|---|---|
| zlib | 1.3.2-r1 | 1.4-r0 |
| krb5-libs | 1.22.2-r1 | 1.22.3-r0 |

Updated images were built with the sprint3-secure tag and rescanned on November 13, 2026.

| Image | Trivy HIGH/CRITICAL | Grype Fixable Findings |
|---|---|---|
| API | None reported | 1 Medium |
| Runbook | None reported | 14 findings |
| Frontend | None reported | None |

The previously identified Critical zlib and High krb5-libs vulnerabilities were absent from the updated reports.

Remaining findings include the API qs dependency and Python/pip dependencies.

The remediated images have not yet replaced the running Sprint 3 containers.

### Verification Commands

Check running containers:

    podman ps

Verify Incident API:

    curl -i http://127.0.0.1:3100/incidents

Verify Runbook service:

    curl -i http://127.0.0.1:5100/

Verify CloudOps dashboard:

    curl -I http://127.0.0.1:8082/

The /runbooks endpoint accepts POST requests. GET returns HTTP 405 by design.

### Known Limitations

- Outstanding dependency vulnerabilities require further review.
- External escalation notifications are not implemented.
- Production deployment is not automated.
- PDF endpoint authentication and authorization require review before public exposure.
- Remediated images require functional verification before deployment.

### Sprint 3 Completion Summary

Sprint 3 delivered automated incident escalation, a React CloudOps dashboard, PDF post-mortem generation, container security improvements, and automated DevSecOps validation.


## Sprint 5 Live Deployment Verification

Smoke tests performed on VM-1 on December 8, 2026.

| Service | Port | Result |
|---|---|---|
| React Frontend | 8080 | HTTP 200 OK |
| Node.js API | 3000 | HTTP 200 OK |
| Incident API | 3000 | HTTP 401 - Authentication enforced |
| Nginx API Proxy | 8080 | HTTP 401 - Authentication enforced |
| Python Reporting | 5200 | HTTPS 200 OK |
| OPA | 8181 | HTTP 200 OK |

All tested service endpoints responded as expected.
Authenticated functionality, running container status,
and the latest deployed build were not independently verified.
