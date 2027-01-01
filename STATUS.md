# Project Status (Consolidated)

This file is the single source of truth for current status, progress, and next tasks.

## Current State

- Build: `npm run build` succeeds and generates `public/_redirects`.
- Upgraded to Astro 7 (`astro@7.3.1`); content collections stay in `src/content.config.ts` with explicit loaders.
- Astro 7 brings the Rust compiler, the Sätteri Markdown pipeline and Vite 8. Rendered markup and content are byte-identical to the Astro 6 output once scope hashes, asset hashes and insignificant whitespace are normalized.
- Astro 7's stricter Rust compiler rejects a nested template literal containing an HTML element inside a function body; `BlogList.astro`'s excerpt builder was refactored to hoist the embed markup into a variable.
- `vite.build.cssTarget` is pinned so the Vite 8 CSS minifier keeps `@media (max-width: …)` instead of Level 4 range syntax, which would drop the responsive breakpoints on Safari 16.0-16.3.
- Resolves the three Astro XSS advisories affecting `astro <= 7.0.9`.
- Node floats on the 24.x line via `.nvmrc` (`24`), which NVM, every GitHub Actions workflow (with `check-latest: true`, so runners don't fall back to an older cached 24.x) and Netlify read; currently resolves to 24.22.1, the 2026-10-21 security release.
- 2026-10-21 dependency sweep (astro 7.4.2, @astrojs/netlify 8.2.10, @netlify/blobs 11.1.6, sharp 0.35.5, Playwright 1.64.1, vite 8.3.5 and patched transitive deps) supersedes Dependabot PRs #164, #169, #171, #174-#176 and #178-#185. `npm audit` is down to the `braces` → `micromatch` → `fast-glob` chain in `@netlify/zip-it-and-ship-it`, which has no patched `braces` release yet.
- 2026-11-09 dependency bump (astro 7.4.8, @astrojs/netlify 8.2.12, @netlify/blobs 11.1.9) supersedes Dependabot PRs #189, #190 and #192, whose CI failed at `npm ci` ("Missing: @emnapi/core / @emnapi/runtime from lock file"). Those packages are only reached through optional `wasm32` bindings (`@astrojs/compiler-binding-wasm32-wasi`, `@img/sharp-wasm32`), and Dependabot's lockfile rewrite — and `npm install` under npm 11.6.2 — prunes them. npm 11.21.2 and 12.2.2 keep them, so `packageManager` is now pinned to `npm@11.21.2`. If a lockfile ever loses them again, regenerate it with `npx npm@11.21.2 install` and confirm with `npm ci`. npm 12 also works (install, tests, build all pass) but blocks esbuild's `postinstall` until it is added to `allowScripts`; worth a separate upgrade.
- `netlify/edge-functions/protect-originals.js` answers direct requests for gallery originals (`/images/<gallery>/*`) with a 403, and refuses image CDN renders of them wider than 2400px (the lightbox cap), without a width, or using parameters the site does not. The image CDN reads its sources through edge functions, so the function marks those reads (`?image-cdn-read`) and lets them through; an unconditional block breaks every photo. `images/blog` and `images/about` stay open.
- Local/CI gallery validation now accepts existing `.webp` assets when JSON `src` points to legacy JPG/JPEG paths.
- Dev server: starts successfully when network access is allowed; fails under restricted sandbox.
- Test suite rewritten (2026-10): `node:test` unit/data/dist suites replace `scripts/run-tests.mjs` and the source-grep Playwright tests; Playwright now covers only browser behaviour, in Chromium and WebKit, with axe on about/gallery/lightbox/blog pages. CI adds a browser-free `checks` job, so `scripts/**` and gallery-JSON PRs are tested too; blog tests always run. The fixed blog `urlId`/`guid` uniqueness check was previously a no-op (double-escaped regex).
- Fixed: `?photo=` deep links to lazy-loaded (7th and later) gallery photos never opened the lightbox; `waitForImageReady` now switches the thumbnail to eager loading before `decode()`.
- Known a11y issues on the blog (axe rules disabled by name in `tests/e2e/site.spec.ts`): post-body links are distinguished by colour only (`link-in-text-block`) and embedded YouTube iframes lack a `title` (`frame-title`).
- CodeQL (`.github/workflows/codeql.yml`) scans JavaScript/TypeScript, Python and the workflows in `src/`, `netlify/`, `scripts/`, `tests/`, `.github/` and the root, on relevant PRs and pushes and weekly on `main`. Until 2026-12-30 it missed `netlify/`, `scripts/` and all Python, and never scanned `main` after a Dependabot merge.
- Build speed (2026-12-30): dropped `@astrojs/netlify` (the built files are byte-identical, and the SSR function it deployed was never reached), and merged CI's four jobs into one that runs Playwright from its Docker image. Keep `@netlify/blobs`: nothing here imports it, but the build on Netlify fails with exit code 2 without it, and CI doesn't show that.
- Dependabot groups everything into one PR per ecosystem, plus one for security fixes (2026-12-30). It has no fix for the open `css-what` and `domutils` alerts: they come in through `astro`'s `svgo`, whose version ranges exclude the patched majors.
- `Update Photo Metadata` workflow now discovers galleries via GitHub API, runs per-gallery matrix jobs, uses sparse checkout + `blob:none`, and opens per-gallery PR branches to reduce clone overhead and improve PR reliability.
- Deployment: Netlify site is live; live-site redirect and SSL pending (after design refinements).
- Galleries: all images downloaded locally; see the gallery status list below.
- Lightbox design refresh + EXIF/map integration completed; awaiting approval.
- Lightbox photo details popover now shows geocoded location only once (above the map).
- Added metadata refresh automation guidance: run the `Update Photo Metadata` workflow after metadata extraction/display changes.
- Added an image rotation workflow (`Rotate Images` + `scripts/rotate-gallery-images.mjs`) for photos that lost their EXIF orientation during WebP conversion: paste URLs, pick CW/CCW/180, get a PR with the rotation baked into the pixels. `process-gallery-images.mjs` now auto-orients on conversion so new imports keep their rotation. See `Docs/IMAGE_ROTATION.md`.
- Rotated 45 sideways photos (5 CW, 39 CCW, 1 upside-down across Los Angeles, France, Japan and Canada) at quality 100, and removed the misfiled `italy/DSCF6211` (a Copenhagen photo already present in that gallery). Lossless was tried first and reverted: the sources are already lossy WebP, so it preserved existing artefacts at roughly double the bytes without recovering any detail.
- Shortened all 215 full-UUID photo filenames to the last 8 characters of their UUID via `scripts/shorten-image-names.mjs`; no collisions.
- `process-gallery-images.mjs` now bakes the rotation in at conversion time and keeps it that way: every WebP it writes is auto-oriented and states `Orientation = 1`, encodes through a temp file that is renamed into place, and records the size the encoder reports. Runs also check the WebP files whose JPEG source is gone - re-encoding any that still carry an orientation tag, and correcting `width`/`height` that disagree with the file on disk. Covered by a test that converts a synthetic portrait frame and checks the pixels; it fails if either `autoOrient()` or the `Orientation = 1` is removed.
- Re-synced the 40 Italy entries whose JSON recorded pre-WebP dimensions (task 15), as output of the run above; six of them were recorded landscape while the file is portrait.


## Pending Tasks (Priority Order)

1. Add custom fonts and styling to reflect the original site's intent, even if using different fonts.
2. Use an AI service to automatically add alt text for every photo
3. Add a "Bicycling" information page adjacent to the "About" page
4. Update the about page information, including a more-recent what I do and also listing the tools I used to make this website. I'd like to be cute and also include a list of things I did while the agent was running to create the site
5. Investigate lightbox embedded map sizing on iPhone Pro screen sizes.
6. Monitor CI runtime after Playwright slimming changes and decide whether to further trim browser test coverage.
7. Smoothly animate on the width breakpoint for responsive design.
8. Add smooth view transitions when opening blog posts. (Guideline: <https://developer.chrome.com/docs/web-platform/view-transitions/cross-document>)
9. Go through all old blog posts and reformat them using modern markdown, fixing any markdown warnings.
10. Write a new blog post updating the synology icpl downloader
11. Write a blog post about writing this site
12. Redesign the blog again to make it good (note to self: use the Claude UI skill).
13. Fix the lightbox map embed to make it use mapbox styled to look like the website
14. Accessibility and performance audit (beyond current automated checks).
15. Make the photos WebP for faster loading, maintaining a jpeg fallback. Create a pipeline that automatically converts + extracts metadata using github actions whenever a new photo or photos is checked in — automatically creating a gallery page if that exists at the same time. This script should only run after a PR is merged with those photos, opening a new PR with the new gallery + converted images. Tests should be updated to handle these kinds of cases. Also we need a workflow that will convert all the existing images and open a new PR, but this should only be run manually.
16. Move the photo gallery and lightbox into a package shared with sargaux.com and margauxancel.com. Plan and open decisions: `Docs/PHOTO_GALLERY_PACKAGE_PLAN.md`.

## Completed Tasks

Archived in `Docs/completed-tasks.md`.
