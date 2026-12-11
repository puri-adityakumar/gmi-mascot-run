import React, { useState } from 'react';
import { GameSettings, QualityTier } from '../game/config';
import { HudSnapshot } from '../game/Game';

interface HudOverlayProps {
  hud: HudSnapshot;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReboot: () => void;
  onExitToReady: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onTouchJump: (down: boolean) => void;
  onTouchCrouch: (down: boolean) => void;
}

function EmblemMark({ className = 'w-6 h-4' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/emblem-white_9a00784a.png"
      alt=""
      aria-hidden="true"
      className={`${className} object-contain select-none pointer-events-none`}
    />
  );
}

function VolumeIcon({ muted }: { muted: boolean }) {
  return muted ? (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4" width="4.5" height="16" rx="1" />
      <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function ShieldBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#ddea4d]" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.6-2.9 8.5-7 10-4.1-1.5-7-5.4-7-10V6l7-3z" fill="rgba(200,193,216,0.28)" />
    </svg>
  );
}

function BoostBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#ddea4d]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 17 11 12 6 7" />
      <polyline points="13 17 18 12 13 7" />
    </svg>
  );
}

function FailoverBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#f0ece5]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.5" fill="#ddea4d" stroke="none" />
    </svg>
  );
}

function AgentBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#c8c1d8]" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="3" fill="rgba(200,193,216,0.2)" />
      <line x1="9.5" y1="10" x2="9.5" y2="14" stroke="#ddea4d" strokeWidth="2.5" />
      <line x1="14.5" y1="10" x2="14.5" y2="14" stroke="#ddea4d" strokeWidth="2.5" />
    </svg>
  );
}

function formatScore(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onStart,
  onPause,
  onResume,
  onReboot,
  onExitToReady,
  onUpdateSettings,
  onTouchJump,
  onTouchCrouch,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const highContrast = hud.settings.highContrast;
  const panelSurface = highContrast
    ? 'bg-[#0a0a0a] border-[#f5f5f5]/50 text-[#ffffff]'
    : 'bg-[#101216]/90 border-white/14 text-[#f5f5f5]';

  const hasActivePowerup =
    hud.shieldRemaining > 0 ||
    hud.boostRemaining > 0 ||
    hud.failoverBanked ||
    hud.agentRemaining > 0;

  const handleCopySummary = () => {
    if (!hud.summary) return;
    const text = `DINO.RUN — Score ${hud.summary.score.toLocaleString()} | Peak ${hud.summary.peakTokenRate} TOK/s | ${hud.summary.credits} Credits | ${hud.summary.distance}m`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    }).catch(() => {});
  };

  if (hud.webglError) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0a0a] p-6 text-[#f5f5f5]">
        <div className="max-w-md w-full border border-white/15 bg-[#15171b] p-6">
          <div className="flex items-center gap-3 mb-4">
            <EmblemMark className="w-7 h-5" />
            <h1 className="text-lg font-bold tracking-tight">DINO.RUN</h1>
          </div>
          <p className="text-sm text-[#d4d6da] leading-relaxed mb-5">{hud.webglError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 py-2.5 bg-[#ddea4d] text-[#0a0a0a] text-sm font-bold tracking-wide hover:bg-[#e7f26b] transition-colors cursor-pointer"
          >
            Reload View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Screen reader state announcements (state changes only, never per score tick) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {hud.announcement}
      </div>

      {/* TOP HUD BAR (visible during RUNNING, PAUSED, GAME_OVER — hidden on READY for unobstructed hero view) */}
      {hud.phase !== 'READY' && (
        <header className="w-full safe-top safe-x flex items-start justify-between gap-3">
          {/* Top-left compact emblem + title & brief biome transition indicator */}
          <div className="flex flex-col gap-2">
            <div className={`inline-flex items-center gap-2.5 px-3.5 py-2 border ${panelSurface}`}>
              <EmblemMark className="w-6 h-4" />
              <span className="text-sm font-bold tracking-tight text-[#f5f5f5] whitespace-nowrap">
                DINO.RUN
              </span>
            </div>

            {/* Active power-up status strip (shown strictly when active) */}
            {hud.phase === 'RUNNING' && hasActivePowerup && (
              <div className="flex flex-wrap items-center gap-2">
                {hud.shieldRemaining > 0 && (
                  <div className={`inline-flex items-center gap-2 px-2.5 py-1.5 border ${panelSurface}`}>
                    <ShieldBadgeIcon />
                    <span className="text-xs font-semibold tracking-wide">SHIELD</span>
                    <span className="font-mono-num text-xs text-[#ddea4d]">
                      {hud.shieldRemaining.toFixed(1)}s
                    </span>
                  </div>
                )}
                {hud.boostRemaining > 0 && (
                  <div className={`inline-flex items-center gap-2 px-2.5 py-1.5 border ${panelSurface}`}>
                    <BoostBadgeIcon />
                    <span className="text-xs font-semibold tracking-wide">1.5x TOK</span>
                    <span className="font-mono-num text-xs text-[#ddea4d]">
                      {hud.boostRemaining.toFixed(1)}s
                    </span>
                  </div>
                )}
                {hud.failoverBanked && (
                  <div className={`inline-flex items-center gap-2 px-2.5 py-1.5 border ${panelSurface}`}>
                    <FailoverBadgeIcon />
                    <span className="text-xs font-semibold tracking-wide">FAILOVER READY</span>
                  </div>
                )}
                {hud.agentRemaining > 0 && (
                  <div className={`inline-flex items-center gap-2 px-2.5 py-1.5 border ${panelSurface}`}>
                    <AgentBadgeIcon />
                    <span className="text-xs font-semibold tracking-wide">AGENT</span>
                    <span className="font-mono-num text-xs text-[#ddea4d]">
                      {hud.agentRemaining.toFixed(1)}s
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Top-right compact telemetry readout + Mute / Pause utility buttons */}
          <div className="flex items-start gap-2">
            <div className={`flex items-center gap-4 px-4 py-2 border ${panelSurface}`}>
              <div className="flex flex-col">
                <span className="text-[10px] font-semibold tracking-widest text-[#a1a4a9]">
                  SCORE
                </span>
                <span
                  data-testid="hud-score"
                  className="font-mono-num text-xl sm:text-2xl font-bold leading-tight text-[#f5f5f5]"
                >
                  {formatScore(hud.score)}
                </span>
              </div>

              <div className="h-7 w-px bg-white/15" aria-hidden="true" />

              <div className="hidden sm:flex flex-col">
                <span className="text-[10px] font-semibold tracking-widest text-[#a1a4a9]">
                  BEST
                </span>
                <span
                  data-testid="hud-best"
                  className="font-mono-num text-sm font-semibold text-[#d8dce2]"
                >
                  {formatScore(hud.bestScore)}
                </span>
              </div>

              <div className="hidden md:flex flex-col">
                <span className="text-[10px] font-semibold tracking-widest text-[#a1a4a9]">
                  WORKLOAD
                </span>
                <span className="font-mono-num text-sm font-semibold text-[#ddea4d]">
                  {hud.tokenRate} TOK/s
                </span>
              </div>

              <div className="flex flex-col">
                <span className="text-[10px] font-semibold tracking-widest text-[#a1a4a9]">
                  CREDITS
                </span>
                <span className="font-mono-num text-sm font-semibold text-[#f5f5f5]">
                  {hud.credits}
                </span>
              </div>
            </div>

            {/* Utility buttons: Mute [M] and Pause [P] */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.settings.muted ? 'Unmute audio' : 'Mute audio'}
                title="Mute (M)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onUpdateSettings({ muted: !hud.settings.muted });
                }}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center border transition-colors cursor-pointer hover:border-[#ddea4d] ${panelSurface}`}
              >
                <VolumeIcon muted={hud.settings.muted} />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                title="Pause (P)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (hud.phase === 'PAUSED') onResume();
                  else onPause();
                }}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center border transition-colors cursor-pointer hover:border-[#ddea4d] ${panelSurface}`}
              >
                <PauseIcon />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* SUBTLE BIOME AREA BANNER (only during safe transition windows) */}
      {hud.biomeBannerVisible && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className={`px-4 py-1.5 border text-center ${panelSurface}`}>
            <span className="font-mono-num text-xs font-bold tracking-widest text-[#ddea4d]">
              {hud.biomeLabel.index} / {hud.biomeLabel.title}
            </span>
          </div>
        </div>
      )}

      {/* READY / TITLE SCREEN OVERLAY — Diegetic In-World Awakening */}
      {hud.phase === 'READY' && !settingsOpen && (
        <div className="fixed inset-0 flex flex-col justify-between safe-top safe-bottom safe-x pointer-events-none">
          {/* Top-right utility strip (Mute + Settings) */}
          <div className="w-full flex items-center justify-between">
            <div className={`inline-flex items-center gap-2.5 px-3.5 py-2 border ${panelSurface}`}>
              <EmblemMark className="w-6 h-4" />
              <span className="text-sm font-bold tracking-tight whitespace-nowrap">DINO.RUN</span>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                aria-label={hud.settings.muted ? 'Unmute audio' : 'Mute audio'}
                onClick={() => onUpdateSettings({ muted: !hud.settings.muted })}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center border transition-colors cursor-pointer hover:border-[#ddea4d] ${panelSurface}`}
              >
                <VolumeIcon muted={hud.settings.muted} />
              </button>
              <button
                type="button"
                aria-label="Open settings"
                onClick={() => setSettingsOpen(true)}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center border transition-colors cursor-pointer hover:border-[#ddea4d] ${panelSurface}`}
              >
                <SettingsIcon />
              </button>
            </div>
          </div>

          {/* Right-side negative space title lockup so idling Dino on screen-left stays 100% clear */}
          <div className="w-full flex justify-end items-center my-auto pr-0 sm:pr-6 lg:pr-14">
            <div className={`w-full max-w-[360px] p-6 sm:p-7 border pointer-events-auto ${panelSurface}`}>
              <div className="flex items-center gap-3 mb-2">
                <EmblemMark className="w-9 h-6" />
                <div className="h-5 w-px bg-white/20" aria-hidden="true" />
                <span className="font-mono-num text-xs font-semibold tracking-widest text-[#ddea4d]">
                  ARCADE RUNNER
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#f5f5f5] leading-none mb-3">
                DINO.RUN
              </h1>
              <p className="text-sm text-[#cfd2d8] leading-relaxed mb-6">
                Keep the workload running. Jump crates, slide under cable trays, and collect compute credits across three environments.
              </p>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={onStart}
                  className="w-full min-h-[48px] px-5 py-3 bg-[#ddea4d] text-[#0a0a0a] text-sm font-extrabold tracking-wider uppercase hover:bg-[#e8f46d] active:scale-[0.99] transition-all cursor-pointer"
                >
                  Start Run
                </button>

                {hud.bestScore > 0 && (
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs text-[#b8bcc4]">
                    <span>Personal Best</span>
                    <span className="font-mono-num font-bold text-[#f5f5f5]">
                      {formatScore(hud.bestScore)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Crisp framed bottom control hint line */}
          <div className="w-full flex items-center justify-center sm:justify-between gap-3">
            <p className={`px-3.5 py-2 border text-xs font-medium tracking-wide ${panelSurface}`}>
              SPACE / W Jump &nbsp;·&nbsp; ↓ / S Slide &nbsp;·&nbsp; P Pause &nbsp;·&nbsp; M Mute
            </p>
            <span className={`hidden sm:inline px-3 py-2 border text-xs text-[#cfd2d8] ${panelSurface}`}>
              Concept showcase · Local simulation only
            </span>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && !settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-heading"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0a0a]/60 p-4 pointer-events-auto"
        >
          <div className={`w-full max-w-sm border p-6 ${panelSurface}`}>
            <h2 id="pause-heading" className="text-2xl font-bold tracking-tight mb-1">
              Workload Paused
            </h2>
            <p className="text-xs text-[#a1a4a9] mb-6">
              Score {formatScore(hud.score)} · {hud.distance}m · {hud.biomeLabel.title}
            </p>

            {!confirmRestart ? (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onResume}
                  className="w-full min-h-[46px] px-4 py-2.5 bg-[#ddea4d] text-[#0a0a0a] text-sm font-bold tracking-wide hover:bg-[#e8f46d] transition-colors cursor-pointer"
                >
                  Resume Run
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestart(true)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-white/10 text-[#f5f5f5] text-sm font-semibold hover:bg-white/16 transition-colors cursor-pointer"
                >
                  Restart Run
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-white/10 text-[#f5f5f5] text-sm font-semibold hover:bg-white/16 transition-colors cursor-pointer"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={onExitToReady}
                  className="w-full min-h-[44px] px-4 py-2.5 border border-white/15 text-[#cfd2d8] text-sm font-medium hover:text-white hover:border-white/35 transition-colors cursor-pointer"
                >
                  Exit to Ready
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-[#e0e2e6]">
                  Restarting will clear your current run progress. Continue?
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRestart(false);
                      onReboot();
                    }}
                    className="flex-1 min-h-[44px] px-4 py-2 bg-[#ddea4d] text-[#0a0a0a] text-sm font-bold cursor-pointer"
                  >
                    Confirm Restart
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestart(false)}
                    className="flex-1 min-h-[44px] px-4 py-2 bg-white/10 text-[#f5f5f5] text-sm font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GAME OVER MODAL (SYSTEM OFFLINE) */}
      {hud.phase === 'GAME_OVER' && hud.summary && !settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-heading"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0a0a]/65 p-4 pointer-events-auto"
        >
          <div className={`w-full max-w-md border p-6 sm:p-7 ${panelSurface}`}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-mono-num text-xs font-bold tracking-widest text-[#a1a4a9]">
                RUN COMPLETE
              </span>
              {hud.summary.isNewPeak && (
                <span className="font-mono-num text-xs font-extrabold tracking-widest text-[#ddea4d]">
                  NEW PEAK
                </span>
              )}
            </div>

            <h2 id="gameover-heading" className="text-3xl font-extrabold tracking-tight mb-5">
              SYSTEM OFFLINE
            </h2>

            {/* Structured tabular metrics grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 py-4 border-y border-white/12 mb-6">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#a1a4a9]">SCORE</div>
                <div
                  data-testid="gameover-score"
                  className="font-mono-num text-2xl font-bold text-[#f5f5f5]"
                >
                  {formatScore(hud.summary.score)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#a1a4a9]">
                  PERSONAL BEST
                </div>
                <div
                  data-testid="gameover-best"
                  className="font-mono-num text-2xl font-bold text-[#ddea4d]"
                >
                  {formatScore(hud.summary.bestScore)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#a1a4a9]">
                  PEAK WORKLOAD
                </div>
                <div className="font-mono-num text-base font-semibold text-[#f5f5f5]">
                  {hud.summary.peakTokenRate} TOK/s
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#a1a4a9]">
                  COMPUTE CREDITS
                </div>
                <div className="font-mono-num text-base font-semibold text-[#f5f5f5]">
                  {hud.summary.credits}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#a1a4a9]">
                  DISTANCE
                </div>
                <div className="font-mono-num text-base font-semibold text-[#f5f5f5]">
                  {hud.summary.distance} m
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#a1a4a9]">
                  UPTIME
                </div>
                <div className="font-mono-num text-base font-semibold text-[#f5f5f5]">
                  {formatTime(hud.summary.elapsedSec)}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onReboot}
                className="w-full min-h-[48px] px-5 py-3 bg-[#ddea4d] text-[#0a0a0a] text-sm font-extrabold tracking-wider uppercase hover:bg-[#e8f46d] transition-colors cursor-pointer"
              >
                Reboot (R)
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex-1 min-h-[44px] px-4 py-2 bg-white/10 text-[#f5f5f5] text-xs font-semibold hover:bg-white/16 transition-colors cursor-pointer"
                >
                  {copiedSummary ? 'Copied Summary' : 'Copy Run Stats'}
                </button>
                <button
                  type="button"
                  onClick={onExitToReady}
                  className="flex-1 min-h-[44px] px-4 py-2 border border-white/15 text-[#cfd2d8] text-xs font-semibold hover:text-white transition-colors cursor-pointer"
                >
                  Exit to Ready
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-heading"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0a0a0a]/70 p-4 pointer-events-auto"
        >
          <div className={`w-full max-w-sm border p-6 ${panelSurface}`}>
            <div className="flex items-center justify-between mb-5">
              <h2 id="settings-heading" className="text-xl font-bold tracking-tight">
                Settings
              </h2>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-sm font-bold text-[#a1a4a9] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-4 mb-6">
              {/* Sound Mute + Volume */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Sound Effects</span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ muted: !hud.settings.muted })}
                  className={`min-h-[38px] px-3.5 text-xs font-bold tracking-wide cursor-pointer ${
                    hud.settings.muted
                      ? 'bg-white/10 text-[#a1a4a9]'
                      : 'bg-[#ddea4d] text-[#0a0a0a]'
                  }`}
                >
                  {hud.settings.muted ? 'Muted' : 'Enabled'}
                </button>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs text-[#b8bcc4]">
                  <span>Audio Volume</span>
                  <span className="font-mono-num">{Math.round(hud.settings.volume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hud.settings.volume}
                  onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                  className="accent-[#ddea4d] cursor-pointer"
                />
              </label>

              {/* Graphics Quality */}
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Render Quality</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['auto', 'low', 'high'] as QualityTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => onUpdateSettings({ quality: tier })}
                      className={`min-h-[40px] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                        hud.settings.quality === tier
                          ? 'bg-[#ddea4d] text-[#0a0a0a]'
                          : 'bg-white/10 text-[#cfd2d8] hover:bg-white/16'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reduced Motion */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Reduced Motion</div>
                  <div className="text-[11px] text-[#a1a4a9]">
                    Disables shake and reduces particles
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ reducedMotion: !hud.settings.reducedMotion })
                  }
                  className={`min-h-[38px] px-3.5 text-xs font-bold cursor-pointer ${
                    hud.settings.reducedMotion
                      ? 'bg-[#ddea4d] text-[#0a0a0a]'
                      : 'bg-white/10 text-[#cfd2d8]'
                  }`}
                >
                  {hud.settings.reducedMotion ? 'On' : 'Off'}
                </button>
              </div>

              {/* High Contrast HUD */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">High Contrast HUD</div>
                  <div className="text-[11px] text-[#a1a4a9]">
                    Solid dark framing for legibility
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ highContrast: !hud.settings.highContrast })
                  }
                  className={`min-h-[38px] px-3.5 text-xs font-bold cursor-pointer ${
                    hud.settings.highContrast
                      ? 'bg-[#ddea4d] text-[#0a0a0a]'
                      : 'bg-white/10 text-[#cfd2d8]'
                  }`}
                >
                  {hud.settings.highContrast ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="w-full min-h-[44px] bg-[#ddea4d] text-[#0a0a0a] text-sm font-bold tracking-wide cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM BAR DURING GAMEPLAY: Subtle desktop hints (hide once player jumps & slides) + Touch controls */}
      {hud.phase === 'RUNNING' && (
        <div className="w-full safe-bottom safe-x flex items-end justify-between gap-4">
          {/* Desktop concise control hint matching 05-side-view-gameplay.png bottom-left */}
          {hud.showControlHints ? (
            <div className={`hidden md:inline-flex items-center gap-3 px-3.5 py-2 border text-xs ${panelSurface}`}>
              <span className="font-mono-num px-1.5 py-0.5 border border-white/25 text-[11px] font-semibold">
                SPACE
              </span>
              <span className="font-semibold tracking-wide text-[#e8eaed]">JUMP</span>
              <span className="text-white/25" aria-hidden="true">|</span>
              <span className="font-mono-num px-1.5 py-0.5 border border-white/25 text-[11px] font-semibold">
                ↓
              </span>
              <span className="font-semibold tracking-wide text-[#e8eaed]">SLIDE</span>
            </div>
          ) : (
            <div />
          )}

          {/* Dedicated mobile/touch large ergonomic Slide & Jump buttons (pointer-captured, zero sticky holds) */}
          <div className="w-full md:hidden flex items-center justify-between gap-4 pointer-events-auto">
            <button
              type="button"
              aria-label="Hold to slide"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onTouchCrouch(true);
              }}
              onPointerUp={() => onTouchCrouch(false)}
              onPointerCancel={() => onTouchCrouch(false)}
              onLostPointerCapture={() => onTouchCrouch(false)}
              className={`flex-1 min-h-[56px] border text-sm font-extrabold tracking-widest uppercase active:bg-[#ddea4d] active:text-[#0a0a0a] ${panelSurface}`}
            >
              Slide
            </button>
            <button
              type="button"
              aria-label="Tap to jump"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onTouchJump(true);
              }}
              onPointerUp={() => onTouchJump(false)}
              onPointerCancel={() => onTouchJump(false)}
              onLostPointerCapture={() => onTouchJump(false)}
              className="flex-1 min-h-[56px] bg-[#ddea4d] text-[#0a0a0a] text-sm font-extrabold tracking-widest uppercase active:bg-[#c6d63c]"
            >
              Jump
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
