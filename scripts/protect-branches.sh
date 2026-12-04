#!/usr/bin/env bash
# Protect dev-aws, dev-cf, test and prod with one repository ruleset:
# changes only through pull requests, no force pushes, no deletion, nobody bypasses it.
#   Phase 1: scripts/protect-branches.sh
#   Phase 2: scripts/protect-branches.sh --with-checks   (after ci.yml has run green once, so the checks exist)
# Re-running updates the ruleset in place.
set -euo pipefail
REPO="${REPO:-DaemonPalace/website-notmike}"
NAME="environment-branches"

CHECKS=''
if [[ "${1:-}" == "--with-checks" ]]; then
  CHECKS=',{"type":"required_status_checks","parameters":{"strict_required_status_checks_policy":true,
    "required_status_checks":[{"context":"promotion-guard"},{"context":"pr-title"},{"context":"build"},
    {"context":"smoke"},{"context":"worker"},{"context":"dependency-review"},
    {"context":"codeql (javascript-typescript)"},{"context":"codeql (actions)"}]}}'
fi

body=$(cat <<JSON
{
  "name": "$NAME",
  "target": "branch",
  "enforcement": "active",
  "bypass_actors": [],
  "conditions": { "ref_name": { "include": ["refs/heads/dev-aws","refs/heads/dev-cf","refs/heads/test","refs/heads/prod"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["squash", "merge"] } }
    $CHECKS
  ]
}
JSON
)

id=$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name == \"$NAME\") | .id")
if [[ -n "$id" ]]; then gh api -X PUT "repos/$REPO/rulesets/$id" --input - <<<"$body" >/dev/null; echo "updated ruleset $NAME ($id)"
else gh api -X POST "repos/$REPO/rulesets" --input - <<<"$body" >/dev/null; echo "created ruleset $NAME"; fi
echo "checks: $([[ -n $CHECKS ]] && echo required || echo 'not yet (run with --with-checks after CI is green once)')"
