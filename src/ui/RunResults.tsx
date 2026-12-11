import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { RunSummary } from '../game/simulation';
import { formatRunTime, renderScoreCard, type ScoreCardArtwork } from './scoreCard';

interface RunResultsProps {
  summary: RunSummary;
  panelSurface: string;
  onReboot: () => void;
  onExitToReady: () => void;
}

const secondaryAction = 'flex min-h-[44px] items-center justify-center gap-2 border border-white/20 px-2 py-2 text-sm font-semibold text-[#f5f5f5] hover:border-[#ddea4d] transition-colors';

export function RunResults({ summary, panelSurface, onReboot, onExitToReady }: RunResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [artwork, setArtwork] = useState<ScoreCardArtwork>('mascot');
  const [card, setCard] = useState<{ summary: RunSummary; artwork: ScoreCardArtwork; url: string | null }>();
  const [photoError, setPhotoError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const cardUrl = card?.summary === summary && card.artwork === artwork ? card.url : undefined;
  const artworkName = typeof artwork === 'string' ? artwork : 'photo';

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    renderScoreCard(summary, artwork).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setCard({ summary, artwork, url });
    }).catch(() => {
      if (active) setCard({ summary, artwork, url: null });
    });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [summary, artwork]);

  function chooseArtwork(next: ScoreCardArtwork) {
    setPhotoError('');
    if (next === artwork) return;
    setCard(undefined);
    setArtwork(next);
  }

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setPhotoError('Choose a PNG, JPEG, or WebP up to 8 MB.');
      return;
    }
    chooseArtwork(file);
  }

  function styleButton(selected: boolean) {
    return `min-h-[44px] border px-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
      selected ? 'border-[#ddea4d] text-[#ddea4d] bg-[#ddea4d]/8' : 'border-white/15 text-[#f5f5f5] hover:border-white/50'
    }`;
  }

  const score = summary.score.toLocaleString();
  const shareText = `I scored ${score} in DINO.RUN. Can you beat it?`;
  const shareUrl = new URL('https://twitter.com/intent/tweet');
  shareUrl.searchParams.set('text', shareText);
  shareUrl.searchParams.set('url', `${window.location.origin}${window.location.pathname}`);

  async function copyStats() {
    try {
      await navigator.clipboard.writeText(`DINO.RUN — Score ${score} | Peak ${summary.peakTokenRate} TOK/s | ${summary.credits} Credits | ${summary.distance}m`);
      setCopyStatus('Stats copied.');
    } catch {
      setCopyStatus('Could not copy stats.');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
      className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-[#0a0a0a]/70 p-3 sm:p-5 pointer-events-auto"
    >
      <div className={`w-full max-w-[560px] border p-4 sm:p-6 ${panelSurface}`}>
        <h2 ref={headingRef} tabIndex={-1} id="gameover-heading" className="mb-3 text-2xl font-extrabold tracking-tight outline-none">
          Run complete
        </h2>
        <div className="relative aspect-[1200/630] overflow-hidden border border-white/12 bg-[#111319]">
          {cardUrl && <img src={cardUrl} alt="" width={1200} height={630} className="block w-full" />}
          <div className={cardUrl ? 'sr-only' : 'absolute inset-0 flex flex-col justify-center gap-2 p-5'}>
            <p className="text-xs font-bold tracking-widest text-[#abb0ba]">FINAL SCORE</p>
            <p data-testid="gameover-score" className="font-mono-num text-4xl font-bold text-[#ddea4d]">{score}</p>
            <p className="text-sm text-[#f5f5f5]">
              {summary.isNewPeak ? 'New best' : 'Personal best'} <span data-testid="gameover-best">{summary.bestScore.toLocaleString()}</span>
              {' · '}{summary.distance} m · {summary.credits} credits · {formatRunTime(summary.elapsedSec)}
            </p>
          </div>
        </div>
        <div role="group" aria-label="Card artwork" className="mt-3 grid grid-cols-3 gap-2">
          {(['mascot', 'arcade'] as const).map((style) => (
            <button
              key={style}
              type="button"
              aria-pressed={artwork === style}
              className={styleButton(artwork === style)}
              onClick={() => chooseArtwork(style)}
            >
              {style === 'mascot' ? 'Mascot' : 'Arcade graphic'}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={artworkName === 'photo'}
            className={styleButton(artworkName === 'photo')}
            onClick={() => photoInputRef.current?.click()}
          >
            Use a photo
          </button>
          <input
            ref={photoInputRef}
            type="file"
            aria-label="Choose a card photo"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={selectPhoto}
          />
        </div>
        {(photoError || (artworkName === 'photo' && cardUrl === null)) && (
          <p role="status" className="mt-2 text-xs text-[#f3bead]">{photoError || 'Could not open this photo. Try another image.'}</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {cardUrl ? (
            <a href={cardUrl} download={`dino-run-${summary.score}${artworkName === 'mascot' ? '' : `-${artworkName}`}.png`} className={secondaryAction}>Download PNG</a>
          ) : (
            <span className={`${secondaryAction} border-white/10 text-[#abb0ba]`} role="status">
              {cardUrl === null ? 'PNG unavailable' : 'Preparing PNG…'}
            </span>
          )}
          <a href={shareUrl.href} target="_blank" rel="noopener noreferrer" className={secondaryAction}>Share on X</a>
        </div>
        <p className="mt-2 text-xs text-[#abb0ba]">To include the image on X, attach the downloaded PNG.</p>
        <button
          type="button"
          data-start="true"
          onClick={onReboot}
          className="mt-4 min-h-[46px] w-full bg-[#ddea4d] px-4 py-2 text-sm font-extrabold tracking-wide text-[#0a0a0a] hover:bg-[#e8f46d] transition-colors cursor-pointer"
        >
          Play again
        </button>
        <div className="mt-1 flex items-center justify-between gap-2">
          <button type="button" onClick={copyStats} className="min-h-[44px] px-1 text-xs font-semibold text-[#cfd2d8] hover:text-white cursor-pointer">Copy stats</button>
          <span role="status" className="text-xs text-[#abb0ba]">{copyStatus}</span>
          <button type="button" onClick={onExitToReady} className="min-h-[44px] px-1 text-xs font-semibold text-[#cfd2d8] hover:text-white cursor-pointer">Main menu</button>
        </div>
      </div>
    </div>
  );
}
