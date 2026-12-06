#!/usr/bin/env bash
# One-time repo settings for vszlx4/pendulumium. Run by the repo owner, not by automation.
set -euo pipefail
repo=vszlx4/pendulumium

# Merge options: squash for features, merge commits for dev -> main releases.
gh repo edit "$repo" \
  --enable-squash-merge \
  --enable-merge-commit \
  --enable-rebase-merge=false \
  --delete-branch-on-merge

# Security: Dependabot alerts and security updates.
gh api -X PUT "repos/$repo/vulnerability-alerts"
gh api -X PUT "repos/$repo/automated-security-fixes"

# Branch protection: PR required, CI must pass, no force push, no deletion.
protect() {
  gh api -X PUT "repos/$repo/branches/$1/protection" --input - <<JSON
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["test (3.10)", "test (3.11)", "test (3.12)", "test (3.13)", "build"]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_linear_history": false
}
JSON
}
protect main
protect dev

echo "Done: merge options, Dependabot, and protection on main and dev."
