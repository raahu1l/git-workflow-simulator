# Contributing

Thanks for your interest in contributing to **Git Workflow Simulator**! Contributions are welcome, especially new Git scenarios, bug fixes, and documentation improvements.

## 1. Set Up Locally

### Requirements
- Node.js 20+
- npm
- Git
- Docker

### Installation

Fork and clone the repository, then run:

```bash
npm ci
docker build -t git-sandbox docker
```

Create local environment files from the examples:
- `apps/api/.env.example`
- `apps/web/.env.example`

Start the API and web app in separate terminals:

```bash
npm run dev:api
npm run dev:web
```

## 2. Adding a Scenario

Create a folder at:

```text
apps/api/scenarios/<category>/<scenario-id>/
```

Every scenario must contain exactly:

| File | Purpose |
|---|---|
| `scenario.json` | Scenario metadata, tasks, hints, and Alex reactions |
| `setup.sh` | Creates the initial Git workspace in `/workspace` |
| `validate.js` | Checks Git state and returns `success`, `progress`, and `message` |

**Requirements:**
- Use a unique kebab-case scenario ID matching the folder name.
- Match every `whatToDo[].id` with its corresponding `alex.situations` key.
- Make `setup.sh` repeatable and ensure it initializes the intended starting state.
- Make validation accurately check the learning objectives.
- Do not store session state in `/scenarios` or modify shared application architecture unnecessarily.
- Never include credentials, tokens, or private information.

### Test Your Scenario

Run:

```bash
npm run check:scenarios
npm run test:scenario-setups
```

Also test the scenario in the sandbox to verify that the instructions, commands, and validation work correctly.

## 3. Code and Documentation

- Keep changes focused and follow existing project conventions.
- Do not commit `.env` files, credentials, `node_modules`, or build output.
- Update documentation when necessary.
- Run relevant checks before submitting.

## 4. Submit a Pull Request

1. Create a focused branch.
2. Commit your changes.
3. Push your branch to your fork.
4. Open a pull request against the main repository.

Include a short explanation of what changed, why it is needed, and which checks you ran. For scenarios, describe the intended learner workflow.

Maintainers may request changes before merging. Final merge decisions rest with the project maintainer.

## 5. License

Git Workflow Simulator is licensed under the [MIT License](LICENSE).

You retain copyright ownership of your original contributions. By submitting a pull request, you agree to make your contribution available under the MIT License.