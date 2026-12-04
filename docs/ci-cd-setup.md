# CI/CD and repository setup

A record of how the repository, its environments and its pipelines were set up on 2026-12-04, and why.
For day-to-day use (deploying, credentials, adding a Cloudflare environment) see [deploying.md](deploying.md).

## Goals

1. **Every change goes through stages.** Nothing reaches production without passing through each environment
   first. Each environment has its own workflow.
2. **Safe dependencies and code.** CodeQL plus dependency checks, and a CI workflow on every pull request.
3. **Professional, isolated, reliable.** A tidy public repo, environments that can't touch each other, and
   automatic checks after every deploy.
4. **Nothing private in git.** Artwork, music, video, design masters, paid fonts and secrets stay out of the
   public repository.

## Promotion flow

```
feature/* | fix/* ─PR─▶ dev-aws ─PR─▶ dev-cf ─PR─▶ test ─PR─▶ prod
                        AWS          Cloudflare   Cloudflare  Cloudflare
```

- **dev-aws:** the original AWS prototype (S3 + CloudFront, password-protected).
- **dev-cf:** the Cloudflare development environment. Anything specific to Cloudflare (Worker, R2, Access) is proven
  here first. That way **test** is a true copy of prod, not the first place the Cloudflare platform gets tried.
- **prod:** private behind Cloudflare Access until launch.

The `promotion-guard` check enforces the flow. A pull request that skips a stage fails and can't be merged.
Verified: a `feature/*` → `prod` PR was blocked.

## Repository protection

**Branch ruleset `environment-branches`**, applied by `scripts/protect-branches.sh`, covers `dev-aws`, `dev-cf`,
`test` and `prod`:
- Changes only through pull requests.
- 0 approvals required, because a solo owner can't approve their own PRs.
- Review conversations must be resolved before merging.
- No force pushes, no branch deletion, and no bypass (it applies to admins too).
- Required checks: `promotion-guard`, `pr-title`, `build`, `smoke`, `worker`, `dependency-review`,
  `codeql (javascript-typescript)`, `codeql (actions)`.
- Verified: a direct push to `dev-aws` was rejected (`GH013: Changes must be made through a pull request`).

**Merge settings:**
- Squash for feature and fix branches; merge commits for promotions, so the environment branches stay in sync.
- Rebase merging is off, and merged branches are deleted automatically.

**Security settings:**
- Secret scanning with push protection.
- Private vulnerability reporting (see `SECURITY.md`).
- Dependabot alerts, automatic security fixes, and weekly version updates (`.github/dependabot.yml`, targeting
  `dev-aws`).

**Actions settings:**
- The default workflow token is read-only. Each job asks for only what it needs, for example `id-token: write`
  for AWS sign-in.
- Only GitHub-owned actions, verified creators and `aws-actions/configure-aws-credentials` may run.
- Every action is pinned to a commit SHA, and Dependabot keeps the pins current.
- Workflows from fork pull requests need the owner's approval before they run.

## Environments and isolation

| Environment | Deploys from | Hosting | Sign-in to the provider | Protection |
|---|---|---|---|---|
| `dev-aws` | branch `dev-aws` only | S3 + CloudFront | GitHub OIDC → role `notmike-gha-deploy-dev-aws` | — |
| `dev-cf` | branch `dev-cf` only | Worker `notmike-dev` + R2 | Cloudflare API token (environment secret) | — |
| `test` | branch `test` only | Worker `notmike-test` + R2 | Cloudflare API token | — |
| `prod` | branch `prod` only | Worker `notmike-prod` + R2 | Cloudflare API token | owner approval |

**Isolation:**
- Each GitHub environment holds its own variables and secrets, so a workflow for one environment can't read
  another's credentials.
- **AWS uses no stored keys.** Each role trusts GitHub's OIDC provider for exactly one environment of this repo.
  - New repositories send an immutable subject: `repo:DaemonPalace@176678192/website-notmike@1482828628:environment:<env>`.
    Renaming the repo or the account can't hijack the trust.
  - The first deploy failed until the trust policies used this form. Fixed in PR #1.
  - `notmike-gha-deploy-dev-aws` can sync the dev site bucket and clear its CloudFront cache. Nothing else.
  - `notmike-gha-media-read-dev-cf` can only read the dev media bucket, which is copied into R2.
  - Sources are in `infra/`, with the account ID as a placeholder.
- **Cloudflare limit:** a Cloudflare API token can't be limited to a single Worker. Full isolation for prod means
  its own Cloudflare account, planned for launch.

## Workflows

| Workflow | Runs on | What it does |
|---|---|---|
| `ci.yml` | every PR and push to an environment branch | `promotion-guard`, `pr-title` (Conventional Commits), `build` (npm ci, `npm audit --omit=dev`, type check of pages and Worker, build), `smoke` (Playwright, desktop and phone), `worker` (`wrangler deploy --dry-run` for dev/test/prod) |
| `codeql.yml` | PRs, pushes, weekly | security-extended analysis of JavaScript/TypeScript and of the workflows |
| `dependency-review.yml` | PRs | fails on new high or critical vulnerabilities, or licences outside the allow-list |
| `deploy-dev-aws.yml` | push to `dev-aws` | build, OIDC sign-in, S3 sync (code only, never media), smoke test against the live site |
| `deploy-dev-cf.yml`, `deploy-test.yml`, `deploy-prod.yml` | push to their branch | call `_deploy-cloudflare.yml`: build, copy media from the previous environment, `wrangler deploy`, smoke test through Access |

**Notes:**
- **Licence allow-list:** LGPL-3.0-or-later is allowed. It's libvips inside `sharp`, Astro's build-time image
  tool, which is never shipped to visitors.
- **Smoke tests:** the same tests run in CI (against `astro preview`) and after every deploy (against the real
  URL, with the environment's credentials). After a deploy, missing media also fails the run.
- **Releases:** a successful prod deploy creates a GitHub Release (`vYYYY.MM.DD.<run>`) with notes generated from
  the merged PRs.
- **Rollback:** every deploy workflow accepts `workflow_dispatch` with a `ref`. On Cloudflare,
  `npx wrangler rollback --env <env>` is instant.
- **Concurrency:** one deploy per environment at a time, never cancelled midway.
- **Skipping:** Cloudflare deploys skip with a notice until the environment's Cloudflare secrets exist.

## Media and private files

- **Never in git:** media (art, song previews, clips) and design masters. See `.gitignore`: `public/media/` and
  `design-assets/`.
- **dev-aws:** media lives in the private, versioned bucket `notmike-media-fa0b23`, served at `/media/*`. It's
  uploaded by hand with the `web-notmike-dev` profile.
- **Cloudflare environments:** the Worker (`worker/index.ts`) serves `/media/*` from the environment's R2 bucket,
  with support for range requests so audio and video can seek.
  - Media is copied forward on each deploy (dev-aws → dev-cf → test → prod). The copy adds and updates files,
    but never deletes.
  - `public/.assetsignore` keeps local media out of the Worker's static assets.
- **Before the first push:**
  - Screenshots containing the cover art were moved from `docs/` to `design-assets/screenshots/`.
  - `git ls-files` was checked for media, fonts and secrets.
  - A pattern scan for keys and passwords was clean.

## Repository presentation

- **README:** status badges, the flow, the structure and conventions.
- **Policies:** `LICENSE` (all rights reserved; art, music and brand are excluded) and `SECURITY.md`.
- **GitHub housekeeping:** `CODEOWNERS`, a PR template, bug and feature issue forms (blank issues are off),
  `.editorconfig`.
- **Repo profile:** the description and topics are set. Wiki and Projects are off.

## Verification done

| Check | Result |
|---|---|
| Local: build, `astro check`, `tsc -p worker`, 8 smoke tests, `wrangler deploy --dry-run` ×3 | passed |
| First push: `ci` and `codeql` on all four branches | passed |
| `deploy-dev-aws` (after the OIDC fix): sync + 8 smoke tests against the live site, media included | passed |
| PR #1: all 9 checks | passed, merged |
| Direct push to `dev-aws` | rejected by the ruleset |
| PR `feature/*` → `prod` | `promotion-guard` failed, merge blocked (PR #2, closed) |
| `deploy-dev-cf` / `deploy-test` | skipped with a notice (Cloudflare not set up yet) |

## Open items

1. **Cloudflare setup** for dev-cf, test and prod, following [deploying.md](deploying.md): R2 buckets, API tokens,
   R2 keys, Access plus service tokens. Then promote `dev-aws` → `dev-cf`.
2. **Root sign-in:** the admin CLI profile signs in as root through `aws login` (temporary browser-session
   credentials, no stored keys). IAM changes need it today, and are made only with the owner's explicit approval.
   Confirm root has no access keys and has MFA. Consider an admin IAM user or IAM Identity Center for day-to-day
   admin work.
3. **Old file versions:** add lifecycle rules that expire them in the versioned S3 buckets, so storage stays cheap.
4. **At launch:**
   - Move prod to its own Cloudflare account.
   - Remove Access from prod and attach the domain.
   - Add an uptime monitor and budget alerts.
5. **gitleaks:** add it to CI as a second secret scanner, alongside GitHub's own secret scanning.
