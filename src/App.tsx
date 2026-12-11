import { useEffect, useMemo, useRef, useState } from 'react';
import { BIOME_LABELS, BiomeId, DEFAULT_SETTINGS } from './game/config';
import { DinoGame, HudSnapshot } from './game/Game';
import { ScenarioMode } from './game/simulation';
import { HudOverlay } from './ui/HudOverlay';
import { CharacterPreviewOverlay } from './ui/CharacterPreviewOverlay';

function parseUrlParams() {
  if (typeof window === 'undefined') {
    return {
      autostart: false,
      biome: 'street' as BiomeId,
      scenario: 'standard' as ScenarioMode,
      seed: 133742,
      previewCharacter: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawBiome = params.get('biome');
  const biome: BiomeId =
    rawBiome === 'facility' || rawBiome === 'lab' || rawBiome === 'street'
      ? rawBiome
      : 'street';

  const rawScenario = params.get('scenario');
  const scenario: ScenarioMode =
    rawScenario === 'jump_crouch' ||
    rawScenario === 'collision_demo' ||
    rawScenario === 'powerups_demo'
      ? rawScenario
      : 'standard';

  const parsedSeed = Number(params.get('seed'));
  const seed = Number.isFinite(parsedSeed) && parsedSeed > 0 ? Math.floor(parsedSeed) : 133742;

  return {
    autostart: params.get('autostart') === '1',
    biome,
    scenario,
    seed,
    previewCharacter: params.get('preview') === 'character',
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<DinoGame | null>(null);
  const urlOptions = useMemo(() => parseUrlParams(), []);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: urlOptions.autostart ? 'RUNNING' : 'READY',
    score: 0,
    bestScore: 0,
    tokenRate: 0,
    credits: 0,
    distance: 0,
    biome: urlOptions.biome,
    biomeBannerVisible: false,
    biomeLabel: BIOME_LABELS[urlOptions.biome],
    shieldRemaining: 0,
    boostRemaining: 0,
    failoverBanked: false,
    agentRemaining: 0,
    showControlHints: true,
    summary: null,
    settings: DEFAULT_SETTINGS,
    webglError: null,
    announcement: '',
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const game = new DinoGame(
      el,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
      },
      urlOptions
    );
    gameRef.current = game;

    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, [urlOptions]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0a0a0a]">
      {/* Isolated WebGL canvas mount — sibling to React HUD so HUD updates never remount WebGL */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="w-full h-full touch-none"
      />

      {urlOptions.previewCharacter ? (
        <CharacterPreviewOverlay
          onChange={(patch) => gameRef.current?.setPreviewState(patch)}
        />
      ) : (
        <HudOverlay
          hud={hud}
          onStart={() => gameRef.current?.startRun(false)}
          onPause={() => gameRef.current?.pause()}
          onResume={() => gameRef.current?.resume()}
          onReboot={() => gameRef.current?.reboot(true)}
          onExitToReady={() => gameRef.current?.exitToReady()}
          onUpdateSettings={(patch) => gameRef.current?.updateSettings(patch)}
          onTouchJump={(down) => gameRef.current?.setTouchJump(down)}
          onTouchCrouch={(down) => gameRef.current?.setTouchCrouch(down)}
        />
      )}
    </main>
  );
}
