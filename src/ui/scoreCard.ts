import { BIOME_LABELS } from '../game/config';
import type { RunSummary } from '../game/simulation';

export type ScoreCardArtwork = 'mascot' | 'arcade' | File;

export function formatRunTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export async function renderScoreCard(summary: RunSummary, artwork: ScoreCardArtwork): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable');

  ctx.fillStyle = artwork === 'arcade' ? '#181624' : '#111319';
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = '#2c303a';
  ctx.strokeRect(24.5, 24.5, 1151, 581);

  const artX = 666;
  const artWidth = 510;
  const artHeight = 582;
  ctx.fillStyle = '#302b40';
  ctx.fillRect(artX, 24, artWidth, artHeight);
  const photoUrl = typeof artwork === 'string' ? null : URL.createObjectURL(artwork);
  const asset = artwork === 'arcade' ? 'score-card-arcade.svg' : 'aistudio/01-mascot-street_9f9252e8.webp';
  const art = new Image();
  art.src = photoUrl ?? `${import.meta.env.BASE_URL}assets/${asset}`;
  try {
    await art.decode();
    const scale = Math.max(artWidth / art.naturalWidth, artHeight / art.naturalHeight);
    const cropWidth = artWidth / scale;
    const cropHeight = artHeight / scale;
    ctx.drawImage(art, (art.naturalWidth - cropWidth) / 2, (art.naturalHeight - cropHeight) / 2,
      cropWidth, cropHeight, artX, 24, artWidth, artHeight);
  } catch (error) {
    if (photoUrl) throw error;
  } finally {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }
  const shade = ctx.createLinearGradient(0, 410, 0, 606);
  shade.addColorStop(0, '#10121600');
  shade.addColorStop(1, '#101216f7');
  ctx.fillStyle = shade;
  ctx.fillRect(artX, 410, artWidth, 196);

  const label = (value: string, x: number, y: number, color = '#abb0ba') => {
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };

  ctx.fillStyle = '#ddea4d';
  ctx.fillRect(62, 66, 32, 6);
  label('DINO.RUN', 107, 77, '#f5f5f5');
  label('FINAL SCORE', 62, 204);

  ctx.fillStyle = '#ddea4d';
  ctx.font = '900 126px system-ui, sans-serif';
  ctx.fillText(summary.score.toLocaleString(), 56, 338, 565);
  label(`${summary.isNewPeak ? 'NEW BEST' : 'PERSONAL BEST'}  ${summary.bestScore.toLocaleString()}`, 62, 390, '#f5f5f5');

  ctx.fillStyle = '#393d47';
  ctx.fillRect(62, 448, 550, 1);
  const metrics = [
    ['DISTANCE', `${summary.distance.toLocaleString()} m`],
    ['CREDITS', summary.credits.toLocaleString()],
    ['TIME', formatRunTime(summary.elapsedSec)],
  ];
  metrics.forEach(([title, value], index) => {
    const x = 62 + 190 * index;
    label(title, x, 493);
    ctx.fillStyle = '#f5f5f5';
    ctx.font = 'bold 38px system-ui, sans-serif';
    ctx.fillText(value, x, 550, 165);
  });

  const biome = BIOME_LABELS[summary.biome];
  label(biome.index, 700, 562, '#ddea4d');
  label(biome.title.toUpperCase(), 742, 562, '#f5f5f5');

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not encode score card')), 'image/png');
  });
}
