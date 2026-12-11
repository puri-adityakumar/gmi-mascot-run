import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createXAvatarApp } from './xAvatar.mjs';

const avatarUrl = 'https://pbs.twimg.com/profile_images/1/avatar_normal.png';
const photo = Uint8Array.from([137, 80, 78, 71]);

async function start(t, options) {
  const server = createXAvatarApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  return (handle) => fetch(`http://127.0.0.1:${server.address().port}/api/x-avatar`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ handle }),
  });
}

test('requires a valid handle and server credentials before making a request', async (t) => {
  let calls = 0;
  const lookup = await start(t, { get: async () => { calls++; } });
  const invalid = await lookup('name/extra');
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /valid X handle/);
  const disabled = await lookup('@Dino');
  assert.equal(disabled.status, 503);
  assert.match((await disabled.json()).error, /not configured/);
  assert.equal(calls, 0);
});

test('proxies the avatar without forwarding the API token to the CDN; caches and limits paid lookups', async (t) => {
  let profileCalls = 0;
  let cdnCalls = 0;
  const lookup = await start(t, {
    token: 'mock-token',
    dailyLimit: 1,
    get: async (url, options) => {
      if (new URL(url).hostname === 'api.x.com') {
        profileCalls++;
        assert.equal(new URL(url).pathname, '/2/users/by/username/dino');
        assert.equal(new URL(url).searchParams.get('user.fields'), 'profile_image_url');
        assert.equal(options.headers.authorization, 'Bearer mock-token');
        return Response.json({ data: { profile_image_url: avatarUrl } });
      }
      cdnCalls++;
      assert.equal(options.headers, undefined);
      assert.equal(options.redirect, 'error');
      assert.equal(url.href, avatarUrl.replace('_normal', '_400x400'));
      return new Response(photo, { headers: { 'content-type': 'image/png' } });
    },
  });

  for (const handle of ['@Dino', 'dino']) {
    const response = await lookup(handle);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), photo);
  }
  const limited = await lookup('other');
  assert.equal(limited.status, 429);
  await limited.json();
  assert.equal(profileCalls, 1);
  assert.equal(cdnCalls, 1);
});

test('rejects unexpected image hosts without requesting them', async (t) => {
  let calls = 0;
  const lookup = await start(t, {
    token: 'mock-token',
    get: async () => {
      calls++;
      return Response.json({ data: { profile_image_url: 'https://example.com/photo.png' } });
    },
  });
  const response = await lookup('dino');
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /Could not load/);
  assert.equal(calls, 1);
});

test('preserves the missing profile response', async (t) => {
  const lookup = await start(t, { token: 'mock-token', get: async () => new Response(null, { status: 404 }) });
  const response = await lookup('missing');
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /No X profile found/);
});
