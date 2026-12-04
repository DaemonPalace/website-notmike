# NotMike — website

[![ci](https://github.com/DaemonPalace/website-notmike/actions/workflows/ci.yml/badge.svg?branch=dev-aws)](https://github.com/DaemonPalace/website-notmike/actions/workflows/ci.yml)
[![codeql](https://github.com/DaemonPalace/website-notmike/actions/workflows/codeql.yml/badge.svg?branch=dev-aws)](https://github.com/DaemonPalace/website-notmike/actions/workflows/codeql.yml)
[![deploy prod](https://github.com/DaemonPalace/website-notmike/actions/workflows/deploy-prod.yml/badge.svg)](https://github.com/DaemonPalace/website-notmike/actions/workflows/deploy-prod.yml)

The official site of NotMike, starting with the *Fantasmas* vinyl release. Built with [Astro](https://astro.build)
as a static site, plus a small Cloudflare Worker that serves media.

## How changes ship

```
feature/* ─PR─▶ dev-aws ─PR─▶ dev-cf ─PR─▶ test ─PR─▶ prod
```

Each environment is a protected branch with its own deploy workflow. **dev-aws** runs on AWS. **dev-cf**, **test**
and **prod** run on Cloudflare. Pull requests run CI, CodeQL and dependency review, and prod deploys need approval.
Details, credentials and setup are in **[docs/deploying.md](docs/deploying.md)**.

## Structure

```
├── src/
│   ├── layouts/Layout.astro   shared shell: <head>, global CSS, menu tag, Spotify drawer, footer, dark mode switch
│   ├── pages/index.astro      homepage: cover/disc scene, album preview player, countdown
│   └── styles/dark.css        homepage dark mode
├── worker/index.ts            Cloudflare Worker: serves /media/* from R2, everything else from the build
├── public/                    copied into the build as-is
│   ├── resources/icons/       Flaticon UIcons (SVG)
│   └── media/                 NOT in git: art, song previews, clips (served at /media/*)
├── tests/smoke.spec.ts        Playwright smoke tests (CI, and after every deploy)
├── infra/                     AWS IAM documents (dev-aws deploy role, media read role, dev CLI user)
├── scripts/                   repo maintenance (branch protection)
├── docs/                      deploying, notes
├── mockups/                   early design mockups, offline only
├── wrangler.jsonc             Cloudflare environments (dev, test, prod)
└── design-assets/             NOT in git: masters, paid fonts, screenshots
```

## Working on it

Needs Node ≥ 22.23.4 (see `.nvmrc`).

```
npm ci
npm run dev           # http://localhost:4321
npm run check         # type check
npm run build         # static site into dist/
npm run test:smoke    # smoke tests against the build
```

**Conventions:**
- **Layouts:** pages use `Layout.astro`. Page-only CSS goes in `slot="head"`; scripts that need the footer go in
  `slot="scripts"`.
- **Dark mode:** it's `html[data-theme="dark"]`, set before first paint from the visitor's saved choice or the
  device setting. Page-specific dark rules are scoped `[data-theme="dark"] …`.
- **Paths:** reference files with absolute paths (`/resources/…`, `/media/…`).
- **Never in git:** media, masters, paid fonts and secrets. Everything in `public/` (except `public/media/`) is
  published.
- **Pull requests:** titles follow [Conventional Commits](https://www.conventionalcommits.org) (`feat: …`, `fix: …`).

## Security

Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## License

All rights reserved; see [LICENSE](LICENSE). Art, music and brand are not part of this repository.
