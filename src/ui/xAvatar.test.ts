import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchXAvatar, parseXHandle } from './xAvatar';

test('normalizes X handles and rejects path or URL input', () => {
  assert.equal(parseXHandle('  @GMI_Cloud '), 'GMI_Cloud');
  for (const input of ['', '@', '@@gmi', 'https://x.com/gmi', 'gmi/photo', 'gmi?fallback=true', 'SixteenCharsHere']) {
    assert.equal(parseXHandle(input), null);
  }
});

test('fetches profile image bytes without credentials and disables fallback images', async (t) => {
  const bytes = Uint8Array.from([137, 80, 78, 71]);
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, 'https://unavatar.io/x/gmi_cloud?fallback=false');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers, undefined);
    return new Response(bytes, { headers: { 'content-type': 'image/png' } });
  });
  const photo = await fetchXAvatar('GMI_Cloud', new AbortController().signal);
  assert.deepEqual(new Uint8Array(await photo.arrayBuffer()), bytes);
});

test('distinguishes missing photos and provider rate limits', async (t) => {
  let status = 404;
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status }));
  const signal = new AbortController().signal;
  await assert.rejects(fetchXAvatar('missing', signal), /No public X profile photo/);
  status = 429;
  await assert.rejects(fetchXAvatar('gmi', signal), /lookup limit reached/);
});

test('rejects non-image and empty responses', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('not a photo', { headers: { 'content-type': 'text/html' } }));
  const signal = new AbortController().signal;
  await assert.rejects(fetchXAvatar('gmi', signal), /Could not fetch/);
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { headers: { 'content-type': 'image/png' } }));
  await assert.rejects(fetchXAvatar('gmi', signal), /Could not fetch/);
});
