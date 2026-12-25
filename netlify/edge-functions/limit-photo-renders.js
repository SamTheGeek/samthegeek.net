// Refuse image CDN renders of gallery photos bigger than the site ever uses.
//
// The gallery originals average ~5 MB. The site only shows resized copies from
// the Netlify image CDN, at most 2400px wide (the cap in Lightbox.astro), but
// the CDN will render any size or format it is asked for.
//
// Do NOT add /images/* to the paths here. The image CDN fetches its source
// files through edge functions, so refusing direct requests for the originals
// also answers every resized photo with a 403 (seen on a deploy preview).
//
// Plain JavaScript, no imports, so Netlify's Deno runtime and the Node unit
// tests can both load it.

export const MAX_WIDTH = 2400;
// Tall panoramas: the largest srcset entry the site builds is under this.
export const MAX_HEIGHT = 5000;
const ALLOWED_PARAMS = new Set(['url', 'w', 'h', 'fm', 'dpl']);

const OPEN_FOLDERS = new Set(['blog', 'about']);

/** True for a path inside a gallery folder; new galleries count by default. */
export function isGalleryPhoto(pathname) {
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
  if (!isGalleryPhoto(source.pathname)) return false;

  const { searchParams } = url;
  // Anything else (fit, q, position) can inflate a render, and the site uses none.
  if ([...searchParams.keys()].some((key) => !ALLOWED_PARAMS.has(key))) return true;
  if (searchParams.has('fm') && searchParams.get('fm') !== 'webp') return true;

  const width = Number(searchParams.get('w'));
  const height = Number(searchParams.get('h') ?? 1);
  return !(width > 0 && width <= MAX_WIDTH && height > 0 && height <= MAX_HEIGHT);
}

export default function limitPhotoRenders(request) {
  if (!isOversizedRender(new URL(request.url))) {
    return; // fall through to the site
  }
  return new Response('Forbidden\n', {
    status: 403,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export const config = {
  path: '/.netlify/images',
  // A crash here must never take the photos down; skip the check instead.
  onError: 'bypass',
};
