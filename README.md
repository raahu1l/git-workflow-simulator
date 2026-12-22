 <div align="center">   <img src="docs/assets/logo.png" width="140" alt="Git Workflow Simulator Logo" />

  <h1>Git Workflow Simulator</h1>

  <p><strong>Learn Git by doing.</strong></p>

  <p>     Practice real Git workflows inside isolated terminal environments.     Experiment, make mistakes, and build confidence through hands-on practice.   </p>

<p>
  <a href="https://gitworkflow.duckdns.org">
    <img src="https://img.shields.io/badge/🚀_TRY_IT_LIVE-238636?style=for-the-badge" alt="Try It Live" />
  </a>
</p>

  <p>     <img src="https://img.shields.io/github/actions/workflow/status/raahu1l/git-workflow-simulator/ci.yml?label=CI" alt="CI Status" />     <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="MIT License" />     <img src="https://img.shields.io/badge/Contributions-Welcome-brightgreen.svg" alt="Contributions Welcome" />   </p> </div>

---

## Overview

Git Workflow Simulator helps learners build practical Git skills through hands-on exercises instead of command memorization.

Choose a scenario, work inside a prepared Git repository using a browser-based terminal, and check your solution. Objectives, hints, and Alex's reactions help guide you through each challenge.

Each session runs in an isolated Docker sandbox managed by the backend. Learners using the hosted application do not need Docker installed locally.

## Features

- **Interactive terminal:** Practise real Git commands directly in the browser.
- **Isolated workspaces:** Each session gets its own Docker sandbox.
- **Scenario library:** Explore exercises covering different Git concepts and workflows.
- **Guided learning:** Follow objectives and use hints when needed.
- **Alex:** Receive contextual milestone feedback and reactions.
- **Solution validation:** Check actual repository state rather than matching individual commands.
- **Extensible scenarios:** Add new exercises using a simple three-file structure.

## Screenshots

### Home
![Git Workflow Simulator Home](docs/screenshots/home.png)

### Explore Scenarios
![Git Workflow Simulator Scenarios](docs/screenshots/scenarios.png)

### Interactive Workspace
![Git Workflow Simulator Workspace](docs/screenshots/workspace.png)

### Validation and Feedback
![Git Workflow Simulator Validation](docs/screenshots/validation.png)

## Architecture

The browser communicates with the Next.js frontend and Node.js API. The API manages Docker containers, starts scenario setup scripts, handles terminal sessions, and executes scenario validators.

```mermaid
flowchart TD
    B[User Browser]
    F[Next.js Frontend]
    A[Node.js / Express API]
    S[Scenario Files]
    D[Docker Engine]
    C[Isolated Sandbox Container]
    SET[setup.sh]
    W[Git Workspace]
    V[validate.js]

    B <-->|HTTP| F
    B <-->|WebSocket| A
    F <-->|API requests| A

    A -->|Loads| S
    A -->|Creates and controls| D
    D -->|Creates| C
    A -->|Runs setup through Docker| C
    C --> SET
    SET --> W

    A <-->|Terminal I/O via PTY and docker exec| C
    A -->|Runs validation in sandbox| V
    V -->|Progress and result| A
    A -->|Validation result| F
```

## Scenario System

Each scenario is self-contained and contains three files:

| File | Responsibility |
|---|---|
| `scenario.json` | Metadata, objectives, hints, and Alex reactions |
| `setup.sh` | Prepares the initial Git repository and workspace |
| `validate.js` | Checks the resulting Git state and returns progress and results |

## Learning Paths

Current scenario categories include:

- Git Foundations
- Branching & Collaboration
- History & Recovery
- Advanced Git Workflows

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express |
| Terminal | xterm.js, WebSocket, node-pty |
| Sandbox | Docker, Bash, Git |
| Deployment | Oracle Cloud Infrastructure, Ubuntu, Docker Compose, Caddy, GitHub Actions |

## Getting Started

### Prerequisites

- Node.js 22+
- npm
- Git
- Docker Desktop or Docker Engine

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/raahu1l/git-workflow-simulator.git
cd git-workflow-simulator
npm ci
docker build -t git-sandbox docker
```

### Environment Setup

Create local environment files from the examples.

**Windows PowerShell:**

```powershell
Copy-Item apps\api\.env.example apps\api\.env
Copy-Item apps\web\.env.example apps\web\.env.local
```

**macOS / Linux:**

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Configure the required environment variables using the example files.

### Run Locally

Start the API:

```bash
npm run dev:api
```

In a separate terminal, start the frontend:

```bash
npm run dev:web
```

Open [http://localhost:3000](http://localhost:3000).

The API must have permission to communicate with Docker.

## Testing

Run the available project checks:

```bash
npm run check:scenarios
npm run test:scenario-setups
npm run check:syntax --workspace @git-workflow-simulator/api
npm run lint:web
npm run build:web
```

These checks cover scenario structure, scenario setup scripts, API syntax, frontend linting, and production builds.

## Deployment

Git Workflow Simulator is deployed on an **Oracle Cloud Infrastructure (OCI) Ubuntu VM**.

The deployment uses:

- Ubuntu as the server operating system.
- Docker and Docker Compose to run the application services.
- Separate frontend and API containers.
- Docker-managed isolated learner sandboxes.
- Caddy as the HTTPS reverse proxy.
- DuckDNS for the public domain.

Caddy routes frontend requests to the Next.js application and API/WebSocket traffic to the backend. The backend communicates with Docker to create and manage learner environments.

**Live application:** [https://gitworkflow.duckdns.org](https://gitworkflow.duckdns.org)

### Deployment Notes

- Learners do not need Docker installed when using the hosted application.
- The backend requires Docker access on the server.
- HTTPS and WebSocket upgrades must be supported by the reverse proxy.
- Restrict access to the Docker socket and backend services.
- Sessions are currently stored in memory and are lost when the API restarts.

### CI/CD Pipeline

The project uses **GitHub Actions** for automated testing and production deployment.

**Continuous Integration (CI)**

CI runs on pushes to `main` and pull requests targeting `main`.

The pipeline includes:

- Scenario structure validation.
- Scenario setup tests.
- API syntax checks and automated tests.
- Frontend linting and tests.
- Production frontend build.

**Continuous Deployment (CD)**

Production deployment is triggered after successful CI on `main`.

The deployment workflow:

1. Checks that CI completed successfully.
2. Requests approval through the GitHub `production` environment.
3. Connects to the OCI VM using SSH with host-key verification.
4. Identifies changed components and rebuilds affected services.
5. Deploys using Docker Compose.
6. Checks API and frontend health.
7. Attempts rollback to the previous commit if deployment fails.

The `main` branch is protected by repository rules requiring pull requests and successful CI checks.

Production deployment requires an explicit approval.

## Contributing

Contributions are welcome!

You can contribute new scenarios, fix bugs, improve documentation, or suggest enhancements.

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, scenario requirements, testing, and pull request guidelines.

All contributions should be submitted through pull requests targeting `main`. GitHub Actions automatically runs the project's CI checks, and changes can be merged once the required checks pass.

## Security

For vulnerability reporting and security considerations, see [SECURITY.md](SECURITY.md).

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## Author

**Rahul Walawalkar**

- [GitHub](https://github.com/raahu1l)

If you find Git Workflow Simulator useful, consider giving the repository a ⭐ on GitHub. It helps the project reach more learners and contributors.

