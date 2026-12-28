
#!/bin/bash
set -euo pipefail

echo "=== Setting up Track a Forgotten File ==="

cd /workspace

# Remove all previous workspace contents, including Git metadata.
find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +

# Initialize a fresh repository on main.
git init -b main

# Configure identity locally for this repository.
git config user.name "Student"
git config user.email "student@example.com"

# Verify repository initialization.
if [ ! -f .git/HEAD ]; then
    echo "ERROR: Git repository initialization failed."
    exit 1
fi

# Create the initial project file.
cat > README.md <<'EOF'
# Sample Project

A small project used to practise everyday Git workflows.
EOF

# Commit the initial project state.
git add README.md
git commit -m "Initial project setup"

# Create a file deliberately excluded from version control.
cat > project-notes.txt <<'EOF'
Project notes
=============

- Review the onboarding flow.
- Document the local development steps.
- Confirm the release checklist with the team.
EOF

# Verify the intended starting state.
if ! git ls-files --error-unmatch README.md >/dev/null 2>&1; then
    echo "ERROR: README.md is not tracked."
    exit 1
fi

if git ls-files --error-unmatch project-notes.txt >/dev/null 2>&1; then
    echo "ERROR: project-notes.txt should be untracked."
    exit 1
fi

if [ -z "$(git status --porcelain)" ]; then
    echo "ERROR: Expected an untracked file, but working tree is clean."
    exit 1
fi

echo ""
echo "========================================="
echo "TRACK A FORGOTTEN FILE - SETUP COMPLETE"
echo "========================================="
echo "Branch: $(git branch --show-current)"
echo "Initial commit: $(git log -1 --oneline)"
echo ""
echo "Expected learner task:"
echo "  1. Discover project-notes.txt"
echo "  2. Stage it"
echo "  3. Commit it with a meaningful message"
echo "  4. Finish with a clean working tree"
echo ""
git status
