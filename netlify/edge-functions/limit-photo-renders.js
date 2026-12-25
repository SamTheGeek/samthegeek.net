// Refuse image CDN renders of gallery photos bigger than the site ever uses.
//
// The gallery originals average ~5 MB. The site only shows resized copies from
// the Netlify image CDN, at most 2400px wide (the cap in Lightbox.astro), but
// the CDN will render any size or format it is asked for.
//
// The image CDN fetches its source files through edge functions, so refusing
// every request for an original also answers every resized photo with a 403
// (seen on a deploy preview). Its reads are therefore marked and let through.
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

const refuse = () =>
  new Response('Forbidden\n', {
    status: 403,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });

/** Marks the image CDN's own reads of a source file. Not a secret, just never published. */
const CDN_READ = 'image-cdn-read';

export default function limitPhotoRenders(request, context) {
  const url = new URL(request.url);
  // Trial: originals are only closed on deploy previews until proven there.
  const closeOriginals = context?.deploy?.context === 'deploy-preview';

  if (url.pathname.startsWith('/images/')) {
    const closed = closeOriginals && isGalleryPhoto(url.pathname) && !url.searchParams.has(CDN_READ);
    return closed ? refuse() : undefined;
  }

  if (isOversizedRender(url)) return refuse();
  if (!closeOriginals) return;

  const source = new URL(url.searchParams.get('url') ?? '', url);
  if (!isGalleryPhoto(source.pathname) || source.searchParams.has(CDN_READ)) return;
  url.searchParams.set('url', `${source.pathname}?${CDN_READ}=1`);
  return url; // rewrite to the same render, with the source read marked
}

export const config = {
  path: ['/images/*', '/.netlify/images'],
  // A crash here must never take the photos down; skip the check instead.
  onError: 'bypass',
};
