// Keep the full-size gallery photos off the open web.
//
// Every gallery <img> carries its original's path in data-full-src, and the
// originals average ~5 MB, so one bot walking the galleries costs ~2 GB. The
// site itself only ever shows resized copies from the Netlify image CDN, at
// most 2400px wide (the cap in Lightbox.astro).
//
// So: refuse direct requests for gallery originals, and refuse image CDN
// requests that ask for one unresized or wider than the lightbox needs.
// Blog and about images are small, linked directly, and left alone.
//
// This relies on the image CDN reading its source files without going through
// edge functions. If photos ever stop loading, look here first.
//
// Plain JavaScript, no imports, so Netlify's Deno runtime and the Node unit
// tests can both load it.

export const MAX_WIDTH = 2400;

const OPEN_FOLDERS = new Set(['blog', 'about']);

/** True for a path inside a gallery folder; new galleries count by default. */
export function isGalleryOriginal(pathname) {
  let path;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  const [root, folder, file] = path.split('/').filter(Boolean);
  return root === 'images' && Boolean(file) && !OPEN_FOLDERS.has(folder);
}

/** True when an image CDN request asks for more of a gallery photo than the site does. */
export function isOversizedRender(url) {
  let source;
  try {
    source = new URL(url.searchParams.get('url') ?? '', url);
  } catch {
    return false;
  }
  if (!isGalleryOriginal(source.pathname)) return false;
  const width = Number(url.searchParams.get('w'));
  return !(width > 0 && width <= MAX_WIDTH);
}

export default function protectOriginals(request) {
  const url = new URL(request.url);
  const refuse = url.pathname.startsWith('/.netlify/images')
    ? isOversizedRender(url)
    : isGalleryOriginal(url.pathname);
  if (!refuse) {
    return; // fall through to the site
  }
  return new Response('Forbidden\n', {
    status: 403,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export const config = {
  path: ['/images/*', '/.netlify/images'],
  // A crash here must never take the photos down; skip the check instead.
  onError: 'bypass',
};
