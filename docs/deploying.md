# Deploying

Every change moves through four environments, each one a protected branch with its own deploy workflow:

```
feature/* ─PR─▶ dev-aws ─PR─▶ dev-cf ─PR─▶ test ─PR─▶ prod
               AWS          Cloudflare   Cloudflare  Cloudflare
               (prototype)  (dev)        (staging)   (approval required)
```

| Environment | Hosting | Workflow | Media comes from | Privacy |
|---|---|---|---|---|
| `dev-aws` | S3 + CloudFront | `deploy-dev-aws.yml` | uploaded by hand to the dev media bucket | password (CloudFront function) |
| `dev-cf` | Worker `notmike-dev` + R2 `notmike-media-dev` | `deploy-dev-cf.yml` | dev-aws media bucket (S3) | Cloudflare Access |
| `test` | Worker `notmike-test` + R2 `notmike-media-test` | `deploy-test.yml` | `notmike-media-dev` | Cloudflare Access |
| `prod` | Worker `notmike-prod` + R2 `notmike-media-prod` | `deploy-prod.yml` | `notmike-media-test` | Cloudflare Access until launch |

- Pull requests must follow the flow above. The `promotion-guard` check rejects anything else, for example
  `feature/x` → `prod`.
- **dev-cf** proves the Cloudflare behaviour (Worker, R2, Access) before anything reaches test. **test** is then a
  true copy of prod.
- **Media** (art, previews, clips) is never in git. The only manual upload is to dev-aws. Each Cloudflare deploy
  copies media forward from the environment before it. The copy adds and updates files, but never deletes.
- **prod** waits for the owner's approval in GitHub. Every successful prod deploy creates a GitHub Release, with
  notes taken from the merged pull requests.
- **Rollback:**
  - Re-run the environment's deploy workflow by hand (Actions → workflow → Run workflow), with an older commit in `ref`.
  - On Cloudflare, `npx wrangler rollback --env <dev|test|prod>` is instant.

## Credentials

| Environment | Variables | Secrets |
|---|---|---|
| dev-aws | `AWS_ROLE_ARN`, `SITE_BUCKET`, `SITE_URL` | `BASIC_AUTH` |
| dev-cf | `CLOUDFLARE_ACCOUNT_ID`, `SITE_URL`, `MEDIA_READ_ROLE_ARN`, `MEDIA_SOURCE_BUCKET` | `CLOUDFLARE_API_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` |
| test, prod | `CLOUDFLARE_ACCOUNT_ID`, `SITE_URL` | the dev-cf secrets, plus `R2_SOURCE_ACCESS_KEY_ID`, `R2_SOURCE_SECRET_ACCESS_KEY` |

- **AWS:** no keys are stored. GitHub signs in through OIDC to roles that only trust one environment
  (see `infra/README.md`).
- **Cloudflare:** a Cloudflare environment skips its deploy with a notice until `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` are set.

## Setting up a Cloudflare environment (once each, in the Cloudflare dashboard)

The steps use `<env>` = `dev` for dev-cf, `test` or `prod`.

1. **R2 bucket.** Create `notmike-media-<env>` (R2 → Create bucket).
2. **Deploy token.** My Profile → API Tokens → Create Token → *Edit Cloudflare Workers* template, limited to
   this account. Save it as the `CLOUDFLARE_API_TOKEN` secret.
3. **R2 keys.**
   - R2 → Manage API tokens → *Object Read & Write*, applied to `notmike-media-<env>` only.
     Save as `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`.
   - For test and prod, also create an *Object Read only* token for the previous bucket (`notmike-media-dev` for
     test, `notmike-media-test` for prod). Save as `R2_SOURCE_ACCESS_KEY_ID` / `R2_SOURCE_SECRET_ACCESS_KEY`.
4. **Access.**
   - Zero Trust → Access → Applications → Self-hosted. Point it at the Worker's `workers.dev` hostname and allow
     your email.
   - Then Service Auth → Service Tokens → create one, and add a *Service Auth* policy for it to the application.
     Save as `CF_ACCESS_CLIENT_ID` / `CF_ACCESS_CLIENT_SECRET`.
5. **Variables.** Set `CLOUDFLARE_ACCOUNT_ID` and `SITE_URL` (`https://notmike-<env>.<subdomain>.workers.dev`).

Store each value with `gh`. It asks for the value, so nothing lands in your shell history:

```
gh secret set CLOUDFLARE_API_TOKEN --env test
gh variable set SITE_URL --env test --body https://notmike-test.<subdomain>.workers.dev
```

For full isolation at launch, move prod to its own Cloudflare account. A token can't be limited to a single Worker.

## Local commands

Needs Node ≥ 22.23.4 (`.nvmrc`).

```
npm ci
npm run dev           # local dev server
npm run check         # type check (Astro pages + Worker)
npm run build         # static site into dist/
npm run test:smoke    # Playwright smoke tests against the build
```

To deploy dev-aws by hand, use the AWS CLI profile `web-notmike-dev`:

```
aws s3 sync dist s3://notmike-fantasmas-prototype-fa0b23 --delete --exclude "media/*" --exclude "*.html" --exclude ".assetsignore" --profile web-notmike-dev
aws s3 sync dist s3://notmike-fantasmas-prototype-fa0b23 --delete --exclude "*" --include "*.html" \
  --cache-control no-cache --content-type "text/html; charset=utf-8" --profile web-notmike-dev
# media: add or update, never --delete (the bucket keeps old versions)
aws s3 sync public/media s3://notmike-media-fa0b23/media --profile web-notmike-dev
```

CloudFront caches media. After replacing a file under the same name, clear it:
`aws cloudfront create-invalidation --distribution-id E3LRT2Q8KPG8E6 --paths "/media/images/album-cover.jpg" --profile web-notmike-dev`
