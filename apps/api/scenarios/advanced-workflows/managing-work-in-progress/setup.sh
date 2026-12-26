#!/bin/bash
set -e

echo "=== Starting managing-work-in-progress setup ==="
cd /workspace

echo "=== Removing previous Git metadata ==="
rm -rf /workspace/.git

echo "=== Initializing repository ==="
git init
git config user.name "Git Workflow Simulator"
git config user.email "simulator@example.com"
git config core.editor nano

echo "=== Creating main branch and initial project ==="
git checkout -b main
mkdir -p src docs

cat > README.md <<'MD'
# Checkout Service

Internal checkout service used by the storefront.
MD

cat > src/checkout.py <<'PY'
def calculate_total(items):
    return sum(items)
PY

cat > docs/notes.md <<'MD'
# Checkout notes

Initial implementation notes.
MD

git add .
git commit -m "Initialize checkout service"
git branch -f scenario-checkout-main-baseline main

echo "=== Creating feature branch ==="
git checkout -b feature/checkout

cat > src/checkout.py <<'PY'
def calculate_total(items):
    subtotal = sum(items)
    return subtotal
PY

git add src/checkout.py
git commit -m "Refactor checkout total calculation"
git branch -f scenario-checkout-feature-baseline feature/checkout

echo "=== Creating an older, unrelated stash entry ==="
cat > docs/notes.md <<'MD'
# Checkout notes

Older saved note about payment integration.
MD

git stash push -m "older work: payment integration notes"

echo "=== Preparing unfinished checkout work ==="
cat > src/checkout.py <<'PY'
def calculate_total(items):
    subtotal = sum(items)
    tax_rate = 0.08
    return subtotal + (subtotal * tax_rate)
PY

# Stage one file so the learner must preserve the index state.
cat > src/tax.py <<'PY'
DEFAULT_TAX_RATE = 0.08
PY
git add src/tax.py

# Leave a separate tracked modification unstaged.
cat > README.md <<'MD'
# Checkout Service

Internal checkout service with tax calculation in progress.
MD

# Leave an untracked file that must also be stashed.
mkdir -p drafts
cat > drafts/checkout-test-cases.txt <<'TXT'
- Calculates subtotal correctly
- Applies the configured tax rate
- Handles an empty cart
TXT

echo "=== Returning to a clean branch reference state ==="
git status --short

echo ""
echo "========================================"
echo " Scenario setup complete"
echo "========================================"
echo "Current branch: feature/checkout"
echo "Working tree intentionally contains:"
echo "  - staged: src/tax.py"
echo "  - unstaged: src/checkout.py and README.md"
echo "  - untracked: drafts/checkout-test-cases.txt"
echo "An older unrelated stash entry is already present."
echo ""
echo "Goal: stash all current work (including untracked files),"
echo "switch to main and back, inspect the stash list, then"
echo "restore the checkout work without removing its stash entry."
echo ""
