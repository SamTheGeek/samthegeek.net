import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import protectOriginals, { MAX_WIDTH, config } from '../../netlify/edge-functions/protect-originals.js';

const get = (path) => protectOriginals(new Request(new URL(path, 'https://samthegeek.net')));
const cdn = (source, rest = '') => `/.netlify/images?url=${encodeURIComponent(source)}${rest}`;
const photo = '/images/japan/DSCF1.webp';

describe('protectOriginals edge function', () => {
  const refused = [
    photo,
    '/images/a-future-gallery/DSCF1.webp',
    '/images//japan/DSCF1.webp',
    '/images/%6Aapan/DSCF1.webp',
    cdn(photo),
    cdn(photo, '&w=6000&h=4000'),
    cdn(photo, '&h=4000'),
    cdn(photo, '&w=0'),
    cdn(photo, '&w=abc'),
    cdn(`https://samthegeek.net${photo}`, '&w=6000'),
    cdn('images/japan/../japan/DSCF1.webp', '&w=6000').replace('url=images', 'url=%2Fimages'),
  ];
  for (const path of refused) {
    test(`refuses ${path}`, async () => {
      const response = get(path);
      assert.equal(response?.status, 403);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.ok((await response.text()).length < 100);
    });
  }

  const allowed = [
    cdn(photo, '&w=400&h=600&dpl=abc'),
    cdn(photo, '&w=1200&h=1800&dpl=abc'),
    cdn(photo, '&w=1200&fm=webp'),
    cdn(photo, `&w=${MAX_WIDTH}`),
    cdn('/images/about/profile-720.webp', '&fm=webp'),
    '/images/about/profile-720.webp',
    '/images/blog/2022/what-even-is-a-car/generic-ioniq.webp',
    '/images/%E0%A4%A',
  ];
  for (const path of allowed) {
    test(`allows ${path}`, () => assert.equal(get(path), undefined));
  }

  test('covers originals and the image CDN, and never fails the request', () => {
    assert.deepEqual(config.path, ['/images/*', '/.netlify/images']);
    assert.equal(config.onError, 'bypass');
  });

  test('allows as much width as the lightbox asks for', async () => {
    const lightbox = await readFile(new URL('../../src/components/Lightbox.astro', import.meta.url), 'utf8');
    const cap = lightbox.match(/devicePixelRatio \|\| 1\)\),\s*(\d+)/);
    assert.equal(Number(cap?.[1]), MAX_WIDTH);
  });
});
