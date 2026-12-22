# Security Policy

## Supported Versions

Security fixes are made against the latest default branch.

## Reporting a Vulnerability

- **General bugs:** Report them through [GitHub Issues](../../issues).
- **Security vulnerabilities:** Use GitHub's private vulnerability reporting or Security Advisories, if available. Otherwise, contact the maintainer privately through their GitHub profile.

Please avoid posting sensitive vulnerability details publicly.

## What to Include

Provide a description, affected component, reproduction steps, potential impact, and relevant logs or screenshots without secrets.

## Response

The maintainer will review reports and coordinate fixes where practical. No fixed response time is guaranteed.

## Deployment Security

Learner commands run inside Docker containers. Container isolation is not a perfect security boundary. Deployments should restrict Docker access, apply resource and network controls, use HTTPS, and review scenario scripts before accepting contributions.