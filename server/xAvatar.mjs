import express from 'express';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_TTL = 60 * 60 * 1000;
const DAY = 24 * PHOTO_TTL;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

class LookupError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readPhoto(response) {
  const type = response.headers.get('content-type')?.split(';')[0].trim();
  if (!response.ok || !IMAGE_TYPES.has(type) || !response.body || Number(response.headers.get('content-length')) > MAX_PHOTO_BYTES) {
    await response.body?.cancel();
    throw new LookupError(502, 'Could not load that profile photo.');
  }

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_PHOTO_BYTES) {
      await reader.cancel();
      throw new LookupError(502, 'That profile photo is too large.');
    }
    chunks.push(value);
  }
  return { type, bytes: Buffer.concat(chunks, size) };
}

async function lookUpPhoto(handle, token, get) {
  const signal = AbortSignal.timeout(8000);
  const response = await get(`https://api.x.com/2/users/by/username/${handle}?user.fields=profile_image_url`, {
    headers: { authorization: `Bearer ${token}` },
    redirect: 'error',
    signal,
  });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404) throw new LookupError(404, 'No X profile found for that handle.');
    if (response.status === 429) throw new LookupError(429, 'X lookup is busy. Try again later.');
    throw new LookupError(502, 'X profile lookup is unavailable right now.');
  }
  const profile = (await response.json())?.data;
  if (!profile?.profile_image_url) throw new LookupError(404, 'No profile photo found for that handle.');

  const original = new URL(profile.profile_image_url);
  if (original.origin !== 'https://pbs.twimg.com' || original.username || original.password) {
    throw new LookupError(502, 'Could not load that profile photo.');
  }
  const large = new URL(original);
  large.pathname = large.pathname.replace(/_normal(\.[a-z]+)$/i, '_400x400$1');
  let photo = await get(large, { redirect: 'error', signal });
  if (!photo.ok && large.href !== original.href) {
    await photo.body?.cancel();
    photo = await get(original, { redirect: 'error', signal });
  }
  return readPhoto(photo);
}

export function createXAvatarApp({ token = '', dailyLimit = 100, get = fetch, now = Date.now } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const cache = new Map();
  const pending = new Map();
  const limit = Number.isSafeInteger(dailyLimit) && dailyLimit > 0 ? dailyLimit : 100;
  let windowEnd = 0;
  let requests = 0;

  app.post('/api/x-avatar', express.json({ limit: '1kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const handle = typeof req.body?.handle === 'string' ? req.body.handle.trim().replace(/^@/, '').toLowerCase() : '';
    if (!/^[a-z0-9_]{1,15}$/.test(handle)) return res.status(400).json({ error: 'Enter a valid X handle.' });
    if (!token) return res.status(503).json({ error: 'X lookup is not configured. You can still use the GMI image.' });

    try {
      const time = now();
      let photo = cache.get(handle);
      if (!photo || photo.expires <= time) {
        let request = pending.get(handle);
        if (!request) {
          if (time >= windowEnd) {
            requests = 0;
            windowEnd = time + DAY;
          }
          if (requests >= limit || pending.size >= 4) {
            throw new LookupError(429, 'X lookup limit reached. Try again later.');
          }
          requests++;
          request = lookUpPhoto(handle, token, get).then((result) => {
            const data = { ...result, expires: now() + PHOTO_TTL };
            cache.delete(handle);
            if (cache.size >= 50) cache.delete(cache.keys().next().value);
            cache.set(handle, data);
            return data;
          }).finally(() => pending.delete(handle));
          pending.set(handle, request);
        }
        photo = await request;
      }
      res.type(photo.type).send(photo.bytes);
    } catch (error) {
      const failure = error instanceof LookupError ? error : new LookupError(502, 'X profile lookup is unavailable right now.');
      res.status(failure.status).json({ error: failure.message });
    }
  });
  return app;
}
