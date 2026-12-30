// Points <Image> at Netlify's image CDN. This is the only part of
// @astrojs/netlify a fully static site needs; the adapter itself also deployed
// an SSR function nothing called, and brought in 500 packages.
import { baseService, verifyOptions } from 'astro/assets';

export default {
  validateOptions(options) {
    verifyOptions(options);
    return options;
  },
  getHTMLAttributes: baseService.getHTMLAttributes,
  getSrcSet: baseService.getSrcSet,
  getURL({ src, format, width, height, quality, fit }) {
    const query = new URLSearchParams({ url: typeof src === 'string' ? src : src.src });
    if (format) query.set('fm', format);
    if (width) query.set('w', `${width}`);
    if (height) query.set('h', `${height}`);
    if (quality) query.set('q', `${quality}`);
    if (fit) query.set('fit', fit);
    return `/.netlify/images?${query}`;
  },
};
