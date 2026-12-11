import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { RunSummary } from '../game/simulation';
import { formatRunTime, renderScoreCard, type ProfileArtwork } from './scoreCard';

interface RunResultsProps {
  summary: RunSummary;
  panelSurface: string;
  onReboot: () => void;
  onExitToReady: () => void;
}

const secondaryAction = 'flex min-h-[44px] items-center justify-center gap-2 border border-white/20 px-2 py-2 text-sm font-semibold text-[#f5f5f5] hover:border-[#ddea4d] transition-colors';

function styleButton(selected: boolean) {
  return `min-h-[44px] border px-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
    selected ? 'border-[#ddea4d] text-[#ddea4d] bg-[#ddea4d]/8' : 'border-white/15 text-[#f5f5f5] hover:border-white/50'
  }`;
}

export function RunResults({ summary, panelSurface, onReboot, onExitToReady }: RunResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lookupRef = useRef<AbortController | null>(null);
  const [useProfile, setUseProfile] = useState(false);
  const [handle, setHandle] = useState('');
  const [profile, setProfile] = useState<ProfileArtwork | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [card, setCard] = useState<{ summary: RunSummary; artwork: ProfileArtwork | null; url: string | null }>();
  const [copyStatus, setCopyStatus] = useState('');
  const artwork = useProfile ? profile : null;
  const cardUrl = card?.summary === summary && card.artwork === artwork ? card.url : undefined;

  useEffect(() => {
    headingRef.current?.focus();
    return () => lookupRef.current?.abort();
  }, []);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    renderScoreCard(summary, artwork).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setCard({ summary, artwork, url });
    }).catch(() => {
      if (!active) return;
      if (artwork) {
        setLookupError('Could not use that profile photo. The GMI image is still available.');
        setCard(undefined);
        setProfile(null);
      } else {
        setCard({ summary, artwork, url: null });
      }
    });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [summary, artwork]);

  function chooseSource(next: boolean) {
    if (useProfile === next) return;
    if (!next) {
      lookupRef.current?.abort();
      setLookingUp(false);
      setLookupError('');
    }
    if (profile) setCard(undefined);
    setUseProfile(next);
  }

  async function fetchProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookingUp) return;
    const username = handle.trim().replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{1,15}$/.test(username)) {
      setLookupError('Enter a valid X handle.');
      return;
    }

    const lookup = new AbortController();
    lookupRef.current = lookup;
    setLookupError('');
    setLookingUp(true);
    const unavailable = 'X profile lookup is unavailable. You can still use the GMI image.';
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/x-avatar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: username }),
        signal: lookup.signal,
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        throw new Error(typeof failure?.error === 'string' ? failure.error : unavailable);
      }
      if (!response.headers.get('content-type')?.startsWith('image/')) throw new Error(unavailable);
      const photo = await response.blob();
      if (lookup.signal.aborted) return;
      setCard(undefined);
      setProfile({ handle: username, photo });
    } catch (error) {
      if (!lookup.signal.aborted) setLookupError(error instanceof TypeError ? unavailable : (error as Error).message);
    } finally {
      if (!lookup.signal.aborted) setLookingUp(false);
    }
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
        <div role="group" aria-label="Card artwork" className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={!useProfile} className={styleButton(!useProfile)} onClick={() => chooseSource(false)}>GMI image</button>
          <button type="button" aria-pressed={useProfile} className={styleButton(useProfile)} onClick={() => chooseSource(true)}>X profile photo</button>
        </div>
        {useProfile && (
          <form onSubmit={fetchProfile} className="mt-2">
            <label htmlFor="score-card-x-handle" className="sr-only">X handle</label>
            <div className="flex gap-2">
              <input
                id="score-card-x-handle"
                value={handle}
                onChange={(event) => setHandle(event.target.value)}
                placeholder="@handle"
                maxLength={16}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="min-w-0 flex-1 border border-white/20 bg-[#111319] px-3 text-sm text-[#f5f5f5]"
              />
              <button type="submit" disabled={lookingUp} className={`${secondaryAction} px-3 cursor-pointer disabled:opacity-60`}>
                {lookingUp ? 'Fetching…' : 'Fetch photo'}
              </button>
            </div>
            {lookupError && <p role="status" className="mt-2 text-xs text-[#f3bead]">{lookupError}</p>}
          </form>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {cardUrl ? (
            <a href={cardUrl} download={`dino-run-${summary.score}${artwork ? `-${artwork.handle}` : ''}.png`} className={secondaryAction}>Download PNG</a>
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
