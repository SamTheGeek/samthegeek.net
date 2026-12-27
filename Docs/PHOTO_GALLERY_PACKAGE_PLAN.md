# Plan: one photo gallery for all three sites

Status: proposed, nothing built yet. Written 2026-12-27 from a read of the code in all three repositories.

## Goal

One Astro package provides the photo grid, the zoom lightbox and the photo details panel for samthegeek.net,
sargaux.com and margauxancel.com. A fix made once reaches each site as a version bump, and each site keeps its own look.

**Not in scope:** the photo import and rotation scripts, sargaux.com's iCloud and login code, the lookbook and couple
pages on sargaux.com, and any redesign.

## Approach

- Start from sargaux.com's `PhotoLightbox.astro`. It is a later rewrite of this site's lightbox, with a smoother
  opening animation on iOS, previous/next, swipe and focus handling.
- Add this site's details panel and map to it.
- The package never knows where photos are hosted. Each site turns its own data into one standard photo list.
- The lightbox works with any marked-up photo, not only the package's grid. margauxancel.com can therefore keep its own
  row layout and take only the lightbox.

## What the package contains

| Part | Purpose | Used by |
| --- | --- | --- |
| `Gallery.astro` | Masonry grid, 3/2/1 columns, with the first-row fix for very tall or wide photos | samthegeek.net, sargaux.com |
| `Lightbox.astro` | Zoom, previous/next, swipe, keyboard, `?photo=` links. Once per page | All three |
| Details panel | Date, camera, lens, settings, optional map. Part of `Lightbox.astro`, off by default | samthegeek.net |
| `photoAttrs()` | Marks up a site's own link or button so the lightbox can open it | margauxancel.com |
| `registerResolver()` | Lets a site supply photo URLs late, in the browser | sargaux.com |

margauxancel.com's row layout stays in that site. It can move into the package later if a second site wants it.

### Photo list

```ts
interface Photo {
  id: string;                 // used in ?photo=; unique on the page
  alt: string;
  thumb: { src?: string; srcset?: string; sizes?: string; width: number; height: number };
  full: { src: string; srcset?: string; width: number; height: number };
  href?: string;              // where the tile goes without JavaScript
  details?: {
    date?: string; camera?: string; lens?: string; settings?: string[];
    location?: { label?: string; latitude: number; longitude: number };
  };
}
```

`thumb.src` is left out only when a resolver supplies it. `full.width` and `full.height` are always required, so the
zoom's end size is known before the large image loads.

### Usage

```astro
<Gallery photos={photos} />
<Lightbox details map={{ provider: 'google-static', key }} />
```

### Decisions built into the design

- **Location is opt-in at build time.** Without the `map` option, coordinates are left out of the HTML, not just hidden.
- **Keys and text are passed in.** The package reads no environment variables. All labels are props, because
  sargaux.com is in English and French.
- **Styling is through CSS variables** (`--pg-gap`, `--pg-tile-bg`, `--pg-radius`, `--pg-backdrop`, `--pg-control-bg`,
  `--pg-focus`, `--pg-duration`). Astro's scoped styles cannot be overridden reliably from outside.
- **Extra buttons go in a slot.** The lightbox announces `open`, `settle`, `step` and `close` as events.
  sargaux.com's download and share code stays in that repository and uses these.
- **The large image uses a fixed set of widths up to 2400px.** Today the width depends on each visitor's screen, which
  creates many one-off image renders. The 2400px cap must stay: `protect-originals.js` refuses anything wider.

## Phases

Each phase is its own pull request, and each site stays on its old code until its own phase merges.

### 1. Prove the packaging

Create the `astro-photo-gallery` repository with a tiny component containing a style and a script. Install it from a
packed tarball in local copies of all three sites, and run both `astro dev` and `astro build`.

**Done when** all three work, including sargaux.com under both its Netlify and Node adapters. This comes first because
everything else depends on it.

### 2. Build the package

1. Port the sargaux.com lightbox. Remove its IDs, strings, wedding types and download code.
2. Port the masonry grid, working for any number of galleries on a page.
3. Add the details panel and map.
4. Add the slot, events, `photoAttrs()` and `registerResolver()`.
5. Build a small demo site with fixtures: several galleries, a single photo, slow URLs, missing details, cropped
   thumbnails, and page transitions on and off.
6. Move the generic browser tests from both sites to the demo. Run them in Chromium and WebKit, with axe.

Problems to solve here, which neither existing version handles:

- **Scrolling the details panel.** sargaux.com's lightbox blocks all wheel, touch and scroll keys. The panel must be
  exempt, and a swipe that starts in it must not change the photo.
- **Cropped thumbnails.** margauxancel.com crops tall photos on phones. The current zoom would stretch them, so it needs
  to reveal the crop instead.
- **Resolver timing.** A `?photo=` link can run before the site has registered its resolver. The lightbox must wait for
  it, then fall back to the plain URL.

**Done when** the demo tests pass and the animation has been checked on a real iPhone. WebKit in Playwright does not
show the iOS stutter that the rewrite fixed.

### 3. Publish a beta

Publish `1.0.0-beta` to public npm. Netlify's deploy previews need a version they can install, and public npm needs no
access token there. Publish 1.0.0 once samthegeek.net works on its preview.

### 4. Move samthegeek.net

1. Add one function that turns gallery JSON into the photo list, and use it on all seven gallery pages.
2. Update the page template inside `scripts/process-gallery-images.mjs`, or new galleries will use the old component.
3. Delete `src/components/Gallery.astro` and `Lightbox.astro`.
4. Update `tests/e2e/site.spec.ts` and `tests/dist/built-site.test.mjs` for the new markup.

Must stay the same:

- Old `?photo=` links, including `DSCF1829.JPG` matching `DSCF1829.webp`.
- Image loading: the first six eager, the first at high priority, and `src` no wider than 1200px.
- Tiles link to `?photo=…`, never to the original file, which the edge function refuses.

Visible changes to expect: previous/next buttons, swipe, tiles reachable by keyboard, and possibly larger photos in the
lightbox. The current code appears to size a photo from its thumbnail; compare screenshots before and after.

**Done when** `npm test`, the build, the dist checks and Playwright pass, and a deploy preview shows real photos and
the map. Local servers cannot check Netlify's image resizing. Switch from the beta to 1.0.0 before merging.

### 5. Move sargaux.com

1. Wrap `src/scripts/photo-urls.ts` as the resolver. Keep its batching, caching and fallback as they are.
2. Move download and share into a site component placed in the lightbox slot.
3. Pass the translated labels and the `data-elastic-ignore` attribute.
4. Leave the details panel and map off.

Highest-risk phase. Its existing `tests/photos.spec.ts` is the check: selectors may change, expected behavior may not.

**Done when** that suite passes and opening, stepping, saving a photo and page transitions work on a real iPhone.

### 6. Move margauxancel.com

Needs Margaux's agreement first: that repository's `AGENTS.md` rules out new dependencies and design changes unless asked.

1. Keep `Gallery.astro` and its rows. Use `photoAttrs()` in `Photo.astro` and replace the built-in viewer with `Lightbox`.
2. Match the existing dark backdrop, close button and corner radius with CSS variables.
3. Work on the `design` branch, the only one with a preview. Merging to `main` is a separate decision to publish.

**Done when** `npm run verify` passes and the pages are checked at 1440, 820 and 390px, as that repository requires.

## Releases after 1.0

- Semantic versions: anything that changes markup, CSS variable names or props is a major version.
- Keep this package out of Dependabot auto-merge, at least at first: tests will not notice an animation that looks wrong.
  samthegeek.net and sargaux.com label every npm update `automerge` and group everything matching `astro*`, so a name
  starting with `astro` would be merged along with Astro itself. In both repositories, exclude the package from that
  group and from auto-merge.
- To undo a migration, revert that site's pull request. The old components come back with it.

## Decisions needed

| Decision | Recommendation | Needed by |
| --- | --- | --- |
| Package name and home | `astro-photo-gallery`, public, under SamTheGeek. The name was free on npm on 2026-12-27 | Phase 1 |
| License | MIT. This site's code is CC BY-NC 4.0, which is awkward for a site promoting consulting work | Phase 2 |
| npm account | Sam publishes the first version, then GitHub Actions publishes later ones | Phase 3 |
| Photo locations on samthegeek.net | Round to two decimals (about 1 km) in the HTML. Default if undecided: keep today's exact pins | Phase 4 |
| Previous/next on samthegeek.net | Turn on | Phase 4 |
| Margaux's approval | Ask with a preview from the `design` branch | Phase 6 |

Rounding only changes what the site shows. The gallery JSON in this public repository, and its history, would still
hold the exact coordinates.

## Existing problem to fix separately

None of the 335 photos has a saved place name, so the panel shows only "Location" above the map. The import script
supports place names; the galleries need a metadata refresh, and someone should check why past runs saved none.
