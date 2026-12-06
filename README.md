# IncidentCommand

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

