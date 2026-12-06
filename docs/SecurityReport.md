
# IncidentCommand – Security Scan Report

**INET 4121 | Sprint 5 | TEAM DEVOPS**

## Overview

What stands out from our security scans is the improvement in the security posture of our application throughout the project. Several vulnerabilities were addressed by updating dependencies, replacing container base images, and removing unnecessary software from our containers.

Our latest Semgrep and Bandit scans reported zero findings. While Grype identified 40 remaining findings across our container images, none were classified as HIGH or CRITICAL. This demonstrates that having a secure pipeline does not necessarily mean eliminating every vulnerability, but rather identifying, prioritizing, and addressing vulnerabilities based on their severity.

Another significant accomplishment was making our security gates blocking. Instead of simply reporting vulnerabilities, our pipeline can now prevent builds from progressing when blocking security findings are detected. This helps integrate security into the development process rather than treating it as an afterthought.

Overall, our findings demonstrate the importance of continuous security scanning, dependency management, and container hardening in maintaining a secure application. The final Sprint 5 scans will help us validate that these security measures remain effective.



## 1. Static Application Security Testing (SAST)

| Tool | Finding | Status |
|---|---|---|
| Semgrep | TLS verification bypass (db.js) | No longer reported; fix unverified |
| Semgrep | CSRF middleware warning (index.js) | No longer reported; fix unverified |
| Bandit | Zero findings in run #84 | Passed |

The latest Semgrep and Bandit scans reported zero findings. Earlier Bandit results and exact resolution sprints are unavailable. Semgrep scanning rules also changed between scans.

## 2. Software Composition Analysis (SCA)

OWASP Dependency-Check reported zero vulnerabilities across 1,204 scanned entries on October 26. The Yarn audit analyzer was unavailable, and historical Snyk results were not collected.

### Dependency Remediation

| Dependency | Previous Version | Updated Version | Date |
|---|---|---|---|
| body-parser | 1.20.8 | 1.20.9 | Oct. 26 |
| AnyIO | Unconfirmed | 4.15.1 | Oct. 25 |
| AnyIO | Unconfirmed | 4.16.0 | Nov. 2 |
| FastAPI | 0.111.0 | 0.162.0 | Nov. 2 |
| Uvicorn | 0.30.1 | 0.54.0 | Nov. 2 |
| psycopg2-binary | 2.9.9 | 2.9.13 | Nov. 2 |
| Pydantic | 2.7.4 | 2.14.2 | Nov. 2 |

Historical CVE identifiers, CVSS scores, and exact resolution sprints could not be verified from the available records.

## 3. Container Security

### Scan Results – Sprint 4

| Container Image | Trivy Findings | Grype Findings |
|---|---:|---:|
| API | 0 | 3 |
| Frontend | 0 | 3 |
| OPA | 0 | 0 |
| Report | 0 | 17 |
| Runbook | 0 | 17 |
| **Total** | **0** | **40** |

Trivy reported zero findings within its configured severity scope.

Grype reported the following:

- Critical: 0
- High: 0
- Medium: 32
- Low: 4
- Negligible: 4

None of the remaining findings met the blocking severity threshold.

### Remaining Container Vulnerabilities

| Affected Images | Package | CVE | Severity |
|---|---|---|---|
| API, Frontend, Report, Runbook | BusyBox, busybox-binsh, ssl_client | CVE-2025-60876 | Medium |
| Report, Runbook | Python | CVE-2026-107784 | Medium |
| Report, Runbook | Python | CVE-2025-12781 | Medium |
| Report, Runbook | Python | CVE-2025-15366 | Medium |
| Report, Runbook | Python | CVE-2025-15367 | Medium |
| Report, Runbook | Python | CVE-2026-124249 | Medium |
| Report, Runbook | Python | CVE-2026-116566 | Medium |
| Report, Runbook | Python | CVE-2026-6019 | Medium |
| Report, Runbook | Python | CVE-2026-115559 | Medium |
| Report, Runbook | Python | CVE-2026-3446 | Medium |
| Report, Runbook | Python | CVE-2026-115791 | Medium |
| Report, Runbook | Python | CVE-2026-16052 | Low |
| Report, Runbook | Python | CVE-2026-103995 | Low |
| Report, Runbook | Python | CVE-2026-19552 | Negligible |
| Report, Runbook | Python | CVE-2026-3479 | Negligible |

These findings remain non-blocking. Remediation or formal risk acceptance has not been verified.

### Container Remediation

| Image | Remediation | Date |
|---|---|---|
| API | Pinned base image by digest, implemented multi-stage builds, and removed unnecessary npm and Yarn utilities | Nov. 2 |
| Frontend | Pinned Nginx base image, updated file permissions, and configured non-root execution | Nov. 2 |
| Runbook | Pinned Python base image, updated dependencies, and implemented dependency consistency checks | Nov. 2 |
| Runbook | Removed unused SQLite components, pip, and ensurepip | Dec. 4 |

## 4. Security Gate Enforcement

During Sprint 4, security gates were configured to block the pipeline when findings meet the applicable severity threshold or violate established policies.

- Semgrep and Bandit enforce static application security.
- Trivy and Grype block HIGH and CRITICAL container vulnerabilities.
- Checkov enforces infrastructure security policies.
- OPA enforces authorization policies.

This ensures that security scanning is part of the development process rather than simply a reporting mechanism.

## 5. Significance of Findings

What stands out from our security scans is the improvement in the security posture of our application throughout the project. Several vulnerabilities were addressed by updating dependencies, replacing container base images, and removing unnecessary software from our containers.

Our latest Semgrep and Bandit scans reported zero findings. While Grype identified 40 remaining findings, none were classified as HIGH or CRITICAL. This demonstrates the importance of identifying, prioritizing, and addressing vulnerabilities based on their severity.

Another significant accomplishment was making our security gates blocking. Instead of simply reporting vulnerabilities, our pipeline can now prevent builds from progressing when blocking security findings are detected.

Overall, our findings demonstrate the importance of continuous security scanning, dependency management, and container hardening in maintaining a secure application.

## 6. Final Sprint 5 Scan Results

Pending final Sprint 5 pipeline execution.

| Security Tool | Final Result |
|---|---|
| Semgrep | Pending |
| Bandit | Pending |
| Snyk | Pending |
| OWASP Dependency-Check | Pending |
| Trivy | Pending |
| Grype | Pending |
| Checkov | Pending |
| OPA | Pending |

### Sprint 5 Scan Evidence

<!-- Insert final Sprint 5 screenshots or exported scan reports here. -->

## References

- GitHub Actions run #84
- Semgrep and Bandit scan reports
- Trivy and Grype container scan reports
- OWASP Dependency-Check report – October 26, 2026
- Git commit `86d3160` – AnyIO vulnerability patch
- Git commit `1d5c5dd` – body-parser vulnerability patch
- Git commit `2aa40a2` – Container security remediation
- Git commit `6658c67` – Blocking security gates
- Git commit `3862d13` – Removal of vulnerable SQLite components

Historical scan coverage is incomplete. Final Sprint 5 results will be added following the final pipeline execution.


## Overall Security Assessment

Based on our security scan results, IncidentCommand has demonstrated a strong security foundation from a DevSecOps perspective. Our latest Semgrep and Bandit scans reported zero findings, while Trivy and Grype reported zero HIGH or CRITICAL container vulnerabilities. Although Grype identified 40 remaining lower-severity findings, none exceeded our established blocking threshold.

Throughout the project, we improved the security of our application by updating vulnerable dependencies, pinning container base images, removing unnecessary software, and configuring containers to run as non-root users. These measures helped reduce the application's attack surface. Additionally, our Checkov and OPA checks passed, demonstrating compliance with the infrastructure and authorization policies tested by our pipeline.

One of our most significant accomplishments was implementing blocking security gates. Rather than simply reporting vulnerabilities, our pipeline now prevents builds from progressing when blocking security findings or policy violations are detected. This integrates security directly into our development process and reduces the likelihood of introducing vulnerable components into the application.

Areas for improvement include maintaining more complete historical scan records, monitoring remaining vulnerabilities, and verifying dependency security through updated SCA scans.

Overall, our findings demonstrate that we have successfully incorporated several fundamental DevSecOps practices into our application and CI/CD pipeline. While these results do not guarantee that our application is completely secure, they demonstrate a proactive approach to vulnerability management and security enforcement. The final Sprint 5 scans will provide additional validation of our security measures.
