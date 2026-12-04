# infra

AWS IAM documents for the dev-aws environment and the media copy into Cloudflare. `ACCOUNT_ID` is a
placeholder: substitute it when applying (`sed "s/ACCOUNT_ID/$ACCOUNT/g" file.json`).

| Role / user | Who uses it | Can do |
|---|---|---|
| user `web-notmike-dev` (`web-notmike-dev-policy.json`) | a developer, CLI profile `web-notmike-dev` | deploy dev-aws by hand, manage its CloudFront and `notmike-media-*` buckets |
| role `notmike-gha-deploy-dev-aws` (`github-deploy-dev-aws-*.json`) | GitHub Actions, environment `dev-aws` only | sync the dev site bucket, clear the CloudFront cache |
| role `notmike-gha-media-read-dev-cf` (`github-media-read-dev-cf-*.json`) | GitHub Actions, environment `dev-cf` only | read the dev media bucket (copied into R2) |

The roles trust GitHub's OIDC provider for this repo and one environment, so no AWS keys are stored in GitHub.
