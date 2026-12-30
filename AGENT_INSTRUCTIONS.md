# Agent Instructions

## Source of Truth

- Use `STATUS.md` as the only source of current status, active tasks, and suggested work.
- Use `agent_instructions.md` for repository instructions, conventions, and operational notes for assistants.
- Treat "next task" as the next item in memory; if none is in memory, use the next item in `STATUS.md`'s priority list.

## Project Overview

This is the repository for samthegeek.net, a personal website built with Astro. The goal is to recreate the existing samthegeek.net website and deploy it via GitHub Actions to Netlify with SSL via Let's Encrypt.
The homepage route `/` redirects to the newest gallery based on `publishedDate` (generated at build time).

## Important Development Workflow

**ALWAYS start a local development server when working on this project:**

```bash
# Run in background to keep it active during the session
source "$HOME/.nvm/nvm.sh" && nvm use && npm run dev
```

The dev server should run at <http://localhost:4321/> and will hot-reload when files are changed. This allows for immediate visual feedback during development.

**ALWAYS open the dev server in a browser at session start:**

```bash
open http://localhost:4321/
```

**CRITICAL**: The dev server must be restarted at the beginning of each new session:

- If VSCode was closed and reopened
- If the terminal was quit
- After any system restart or session interruption

Always check if the dev server is running and restart it if needed before making changes.

**ALWAYS run a build to verify success before marking a long task as complete.**

Note: The dev server can fail to bind under restricted sandbox permissions; it starts successfully with network access enabled.

## Branching, Commits, and PRs

- Always create and work on a feature branch (never commit directly to `main`).
- Commit all changes with a clear message once work is complete.
- Push the branch to the remote.
- After verifying the work (including required checks), create a draft PR.

## Technology Stack

- **Framework**: Astro (static site generator). Fully static, with no Netlify adapter: `src/image-service.mjs` builds the image CDN URLs, and `astro dev` serves the original photos in their place
- **Node Version**: the 24.x line via `.nvmrc` (read by NVM, GitHub Actions and Netlify); CI uses `check-latest` so each run picks up the newest 24.x security patch
- **Deployment**: Netlify (via GitHub Actions)
- **SSL**: Let's Encrypt

## Development Commands

```bash
# Install the Node version in .nvmrc
nvm install
nvm use

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Tests

- `npm test`: unit (`tests/unit/`) and content data (`tests/data/`) suites on Node's built-in `node:test`; no build or browser needed.
- `npm run test:dist`: checks the built HTML, redirects and RSS in `dist/` (`tests/dist/`); run after `npm run build`.
- `npx playwright test`: browser-only behaviour (`tests/e2e/`) in Chromium and WebKit, served from `dist/` by `tests/e2e/static-server.mjs`.
- `npm run build` gates on the data suite only, so Netlify deploys fail on broken gallery/blog data.
- Prefer asserting on `dist/` output or real behaviour over grepping source files; shared loaders live in `tests/helpers.mjs`.
- CI (`.github/workflows/ci.yml`) is one job, `ci-passed`, which the `main` ruleset requires. Script/content changes run only `npm test`; site changes also run the build, the dist checks and Playwright. Playwright runs in its own Docker image, pulled in the background meanwhile. Check the step timings before adding a job, a cache or a dependency.
- Each engine-independent browser test runs in Chromium only; WebKit covers the lightbox, layout and blog behaviour.

## Dependency Updates and CodeQL

- Dependabot opens one PR per ecosystem each week (npm, GitHub Actions), plus one for security fixes. `dependabot-automerge.yaml` turns on auto-merge, and the `main` ruleset merges it once the required checks pass.
- One package that can't be installed blocks the whole group. Ignore it in `.github/dependabot.yml`, with a comment saying when to take the entry out.
- Merges made by that workflow start no `push` workflows, so `codeql.yml` also scans `main` weekly, and can be run by hand.
- CodeQL only sees the directories in its `sparse-checkout` list. Add any new directory that holds code.

## Build Output Safety

Builds include a verification step that fails if documentation or scripts appear in `dist/`.

## Architecture

The project uses Astro's file-based routing system:

- `src/pages/` - Page components that map to routes
  - `index.astro` - Homepage that displays the newest gallery
  - `about.astro` - About page
  - `blog/index.astro` - Blog listing page
  - `blog/[...slug].astro` - Individual blog post template
  - `copenhagen.astro`, `italy.astro`, etc. - Photo gallery pages for different locations
- `src/layouts/` - Layout components for consistent page structure
  - `BaseLayout.astro` - Main layout with navigation, header, and footer
- `src/components/` - Reusable UI components
  - `Gallery.astro` - Photo gallery grid component
  - `Lightbox.astro` - Lightbox overlay
- `src/content/` - Content collections (Astro content layer)
  - `config.ts` - Content collection schemas
  - `blog/` - Markdown blog posts
- `public/` - Static assets served as-is

## Deployment Requirements

- GitHub Secrets: `NETLIFY_AUTH_TOKEN`
- GitHub Variables: `NETLIFY_SITE_ID`
- Netlify build: `npm run build`, publish directory `dist`

## Important Files

- `.github/workflows/deploy.yml` - GitHub Actions workflow for deployment
- `netlify.toml` - Netlify configuration with redirects and headers
- `Docs/DEPLOYMENT.md` - Detailed deployment and SSL setup guide
- `astro.config.mjs` - Astro configuration
- `package.json` - Project dependencies and scripts
- `src/content/galleries/*.json` - Gallery metadata
- `scripts/generate-latest-redirect.mjs` - Build-time redirect for newest gallery
- `scripts/verify-build-artifacts.mjs` - Ensure docs/scripts never ship in `dist`

## Assistant Notes

- Image downloads use `ALL_GALLERY_URLS.txt` plus `scripts/download_gallery_images.py`.
- Renaming/import scripts live in `scripts/rename_existing_gallery_images.py`, `scripts/rename_new_gallery_images.py`, and `scripts/import_live_content.py` (require `exifread` and optional `PUBLIC_GOOGLE_MAPS_EMBED_API_KEY`).
- Gallery layout uses a masonry column layout in `src/components/Gallery.astro`.
- After any change that impacts displayed metadata or metadata extraction, suggest running the `Update Photo Metadata` GitHub Actions workflow.
- Keep `.github/workflows/update-photo-metadata.yml` aligned with metadata fields shown in the site and extraction logic in `scripts/process-gallery-images.mjs`.
- Photos that display sideways lost their EXIF orientation in conversion and cannot be detected automatically; fix them with the `Rotate Images` workflow or `scripts/rotate-gallery-images.mjs` (see `Docs/IMAGE_ROTATION.md`). Any new image conversion path must call sharp's `autoOrient()` before encoding, or the rotation is lost again.
