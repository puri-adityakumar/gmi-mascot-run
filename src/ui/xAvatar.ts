const unavailable = 'Could not fetch that X profile photo. You can still use the GMI image.';
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

export function parseXHandle(input: string): string | null {
  const handle = input.trim().replace(/^@/, '');
  return /^[A-Za-z0-9_]{1,15}$/.test(handle) ? handle : null;
}

export async function fetchXAvatar(handle: string, signal: AbortSignal): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`https://unavatar.io/x/${handle.toLowerCase()}?fallback=false`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch {
    throw new Error(unavailable);
  }
  if (response.status === 404) throw new Error('No public X profile photo found for that handle.');
  if (response.status === 429) throw new Error('X photo lookup limit reached. Try again later or use the GMI image.');
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!response.ok || !type || !imageTypes.has(type)) throw new Error(unavailable);
  try {
    const photo = await response.blob();
    if (photo.size > 0 && photo.size <= 2 * 1024 * 1024) return photo;
  } catch {
    throw new Error(unavailable);
  }
  throw new Error(unavailable);
}
