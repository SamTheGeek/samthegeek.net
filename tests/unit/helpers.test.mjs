import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTags } from '../helpers.mjs';

test('findTags decodes attribute entities exactly once', () => {
  const [img] = findTags('<img alt="&lt;b&gt; &amp;lt; &amp;amp; &quot;x&quot;" src=\'/a?b=1&amp;c=2\'>', 'img');
  assert.deepEqual(img, { alt: '<b> &lt; &amp; "x"', src: '/a?b=1&c=2' });
});
