import * as THREE from 'three';
import {
  BIOME_LABELS,
  BiomeId,
  GamePhase,
  GameSettings,
  PHYSICS,
} from './config';
import { InputController } from './input';
import { GameSimulation, RunSummary, ScenarioMode } from './simulation';
import { loadPersistedData, PersistedData, savePersistedData } from './storage';
import { SoundEngine } from '../audio/soundEngine';
import { createMaterialLibrary, MaterialLibrary } from '../render/materials';
import { createDinoCharacter, DinoRig } from '../render/character';
import { DinoAnimator, PreviewPose } from '../render/animator';
import { WorldManager } from '../render/world';
import { EffectsManager } from '../render/effects';
import { createSceneRenderer, RendererBundle } from '../render/renderer';

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  tokenRate: number;
  credits: number;
  distance: number;
  biome: BiomeId;
  biomeBannerVisible: boolean;
  biomeLabel: { index: string; title: string; subtitle: string };
  shieldRemaining: number;
  boostRemaining: number;
  failoverBanked: boolean;
  agentRemaining: number;
  showControlHints: boolean;
  summary: RunSummary | null;
  settings: GameSettings;
  webglError: string | null;
  announcement: string;
}

export interface PreviewConfig {
  active: boolean;
  pose: PreviewPose;
  yaw: number;
  pitch: number;
  dist: number;
}

export interface GameCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
}

export class DinoGame {
  private container: HTMLElement;
  private callbacks: GameCallbacks;
  private persisted: PersistedData;
  private sim: GameSimulation;
  private input: InputController;
  private sound: SoundEngine;

  private rendererBundle: RendererBundle | null = null;
  private mats: MaterialLibrary | null = null;
  private dino: DinoRig | null = null;
  private animator = new DinoAnimator();
  private world: WorldManager | null = null;
  private effects: EffectsManager | null = null;

  private runningLoop = false;
  private frameId = 0;
  private lastWallMs = 0;
  private accumulator = 0;
  private visualClock = 0;
  private hudEmitAccum = 0;
  private lastPersistedBest = 0;
  private lastPhase: GamePhase = 'LOADING';
  private lastAnnouncement = '';
  private webglError: string | null = null;
  private autoQualitySlowFrames = 0;
  private autoQualityFastFrames = 0;
  private effectiveLowQuality = false;

  private preview: PreviewConfig = {
    active: false,
    pose: 'idle',
    yaw: 0.6,
    pitch: 0.14,
    dist: 3.4,
  };

  private resizeObserver: ResizeObserver | null = null;
  private boundContextLost: ((e: Event) => void) | null = null;
  private boundContextRestored: (() => void) | null = null;
  private boundVisibility: (() => void) | null = null;

  constructor(
    container: HTMLElement,
    callbacks: GameCallbacks,
    urlOptions: {
      autostart?: boolean;
      biome?: BiomeId;
      scenario?: ScenarioMode;
      seed?: number;
      previewCharacter?: boolean;
    } = {}
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.persisted = loadPersistedData();
    this.lastPersistedBest = this.persisted.bestScore;

    this.sim = new GameSimulation({
      seed: urlOptions.seed ?? 133742,
      initialBiome: urlOptions.biome ?? 'street',
      scenario: urlOptions.scenario ?? 'standard',
      bestScore: this.persisted.bestScore,
    });

    this.sound = new SoundEngine();
    this.sound.setMuted(this.persisted.settings.muted);
    this.sound.setVolume(this.persisted.settings.volume);
    this.sound.setBiome(this.sim.currentBiome);

    this.input = new InputController({
      onStartOrJump: () => {
        if (this.preview.active) return;
        if (this.sim.phase === 'READY') {
          this.startRun(true);
        }
      },
      onPauseToggle: () => {
        if (this.preview.active) return;
        if (this.sim.phase === 'RUNNING') {
          this.pause();
        } else if (this.sim.phase === 'PAUSED') {
          this.resume();
        }
      },
      onReboot: () => {
        if (this.preview.active) return;
        if (this.sim.phase === 'GAME_OVER') {
          this.reboot(true);
        }
      },
      onMuteToggle: () => {
        this.updateSettings({ muted: !this.persisted.settings.muted });
      },
      onUserGesture: () => {
        this.sound.unlock();
      },
    });

    this.preview.active = Boolean(urlOptions.previewCharacter);

    this.initThree(urlOptions.biome ?? 'street');
    this.input.attach(this.container);
    this.setupLifecycleListeners();

    if (urlOptions.autostart && !this.preview.active) {
      this.startRun(false, false);
    } else {
      this.syncBodyDataset();
      this.emitHud(true);
    }

    this.startLoop();
  }

  private initThree(initialBiome: BiomeId): void {
    try {
      const bundle = createSceneRenderer(this.container, initialBiome);
      this.rendererBundle = bundle;

      const mats = createMaterialLibrary(bundle.renderer, bundle.isSoftwareGl);
      this.mats = mats;

      const dino = createDinoCharacter(mats);
      this.dino = dino;
      bundle.scene.add(dino.root);

      const world = new WorldManager(mats, initialBiome);
      this.world = world;
      if (!this.preview.active) {
        bundle.scene.add(world.group);
      } else {
        // Clean grounded turntable pedestal for dev character turnaround inspection
        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.25, 0.12, 32),
          mats.streetConcrete
        );
        pedestal.position.y = -0.06;
        pedestal.receiveShadow = true;
        bundle.scene.add(pedestal);
        bundle.scene.background = new THREE.Color('#dfe4ea');
        bundle.scene.fog = null;
      }

      const effects = new EffectsManager();
      this.effects = effects;
      if (!this.preview.active) {
        bundle.scene.add(effects.group);
      }

      this.applyQualitySetting(this.persisted.settings.quality);

      // Pre-warm shaders once on real GPU (skip on software WebGL for instant first paint)
      if (!bundle.isSoftwareGl) {
        bundle.renderer.compile(bundle.scene, bundle.camera);
      }

      this.boundContextLost = (e: Event) => {
        e.preventDefault();
        this.webglError = 'WebGL graphics context was lost. Click Reload View to restore rendering.';
        this.pause();
        this.emitHud(true);
      };
      this.boundContextRestored = () => {
        this.webglError = null;
        this.emitHud(true);
      };
      bundle.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
      bundle.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);
    } catch {
      this.webglError =
        'WebGL could not initialize in this browser. Enable hardware acceleration or try a modern WebGL-capable browser.';
      this.emitHud(true);
    }
  }

  private setupLifecycleListeners(): void {
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.rendererBundle) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.rendererBundle.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(this.container);

    this.boundVisibility = () => {
      if (document.hidden) {
        this.input.clearAll();
        if (this.sim.phase === 'RUNNING') {
          this.pause();
        }
        this.sound.setPaused(true);
      } else {
        this.accumulator = 0;
        this.lastWallMs = performance.now();
        if (this.sim.phase === 'RUNNING') {
          this.sound.setPaused(false);
        }
      }
    };
    document.addEventListener('visibilitychange', this.boundVisibility);
  }

  private applyQualitySetting(quality: GameSettings['quality']): void {
    if (!this.rendererBundle || !this.mats) return;
    this.effectiveLowQuality = this.rendererBundle.setQuality(quality);
    this.mats.setQualityMode(this.effectiveLowQuality, this.rendererBundle.isSoftwareGl);
  }

  // Public UI actions
  startRun(withInitialJump = false, fromUserGesture = true): void {
    if (fromUserGesture) {
      this.sound.unlock();
      this.sound.setPaused(false);
    }
    this.blurActiveElement();
    this.input.clearAll();
    this.animator.reset();
    this.effects?.clear();
    this.world?.reset(this.sim.initialBiome);
    this.rendererBundle?.applyAtmosphereImmediate(this.sim.initialBiome);
    this.sim.startRun(withInitialJump);
    this.sound.setBiome(this.sim.currentBiome);
    this.lastAnnouncement = 'Run started.';
    this.syncBodyDataset();
    this.emitHud(true);
  }

  pause(): void {
    if (this.sim.phase !== 'RUNNING') return;
    this.sim.pause();
    this.input.clearAll();
    this.sound.setPaused(true);
    this.lastAnnouncement = 'Game paused.';
    this.syncBodyDataset();
    this.emitHud(true);
  }

  resume(): void {
    if (this.sim.phase !== 'PAUSED') return;
    this.blurActiveElement();
    this.input.clearAll();
    this.accumulator = 0;
    this.lastWallMs = performance.now();
    this.sim.resume();
    this.sound.setPaused(false);
    this.lastAnnouncement = 'Game resumed.';
    this.syncBodyDataset();
    this.emitHud(true);
  }

  reboot(startImmediately = true): void {
    this.sound.unlock();
    this.sound.setPaused(false);
    this.blurActiveElement();
    this.input.clearAll();
    this.animator.reset();
    this.effects?.clear();
    this.sim.reboot(startImmediately);
    this.world?.reset(this.sim.initialBiome);
    this.rendererBundle?.applyAtmosphereImmediate(this.sim.initialBiome);
    this.sound.setBiome(this.sim.currentBiome);
    this.sound.playReboot();
    this.lastAnnouncement = startImmediately ? 'System rebooted. Run started.' : 'Ready.';
    this.syncBodyDataset();
    this.emitHud(true);
  }

  exitToReady(): void {
    this.blurActiveElement();
    this.input.clearAll();
    this.animator.reset();
    this.effects?.clear();
    this.sim.exitToReady();
    this.world?.reset(this.sim.initialBiome);
    this.rendererBundle?.applyAtmosphereImmediate(this.sim.initialBiome);
    this.sound.setPaused(false);
    this.lastAnnouncement = 'Returned to ready screen.';
    this.syncBodyDataset();
    this.emitHud(true);
  }

  setTouchJump(down: boolean): void {
    this.input.setTouchJump(down);
  }

  setTouchCrouch(down: boolean): void {
    this.input.setTouchCrouch(down);
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.persisted.settings = { ...this.persisted.settings, ...patch };
    this.sound.setMuted(this.persisted.settings.muted);
    this.sound.setVolume(this.persisted.settings.volume);
    if (patch.quality !== undefined) {
      this.applyQualitySetting(patch.quality);
    }
    savePersistedData(this.persisted);
    this.emitHud(true);
  }

  setPreviewState(patch: Partial<PreviewConfig>): void {
    this.preview = { ...this.preview, ...patch };
  }

  private blurActiveElement(): void {
    const active = document.activeElement as HTMLElement | null;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
  }

  private syncBodyDataset(): void {
    const map: Record<GamePhase, string> = {
      LOADING: 'loading',
      READY: 'title',
      RUNNING: 'playing',
      PAUSED: 'paused',
      GAME_OVER: 'gameover',
    };
    document.body.dataset.state = this.preview.active ? 'preview' : map[this.sim.phase];
    document.body.dataset.biome = this.sim.currentBiome;
  }

  private startLoop(): void {
    if (this.runningLoop) return;
    this.runningLoop = true;
    this.lastWallMs = performance.now();
    // Render frame 0 immediately so the canvas is never blank on first paint
    this.tick();
  }

  private scheduleNextFrame(): void {
    if (!this.runningLoop) return;
    const bundle = this.rendererBundle;
    if (bundle && bundle.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  /**
   * Software-WebGL frame pacing: wait for CPU draw completion via WebGL2 fenceSync,
   * then yield 80ms so headless browser commands and input events never starve.
   */
  private afterDraw(cb: () => void): void {
    const bundle = this.rendererBundle;
    if (!bundle) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const gl = bundle.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.runningLoop) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (!this.runningLoop) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0, (nowMs - this.lastWallMs) / 1000);
    this.lastWallMs = nowMs;
    const clampedDt = Math.min(rawDt, PHYSICS.MAX_WALL_DT);
    this.visualClock += clampedDt;

    // Auto-quality frame-time monitor with hysteresis (real GPU only)
    if (
      this.rendererBundle &&
      !this.rendererBundle.isSoftwareGl &&
      this.persisted.settings.quality === 'auto'
    ) {
      if (rawDt > 0.036) {
        this.autoQualitySlowFrames++;
        this.autoQualityFastFrames = 0;
        if (this.autoQualitySlowFrames > 35 && !this.effectiveLowQuality) {
          this.effectiveLowQuality = this.rendererBundle.setQuality('low');
          this.mats?.setQualityMode(true, false);
        }
      } else if (rawDt < 0.022) {
        this.autoQualityFastFrames++;
        this.autoQualitySlowFrames = 0;
        if (this.autoQualityFastFrames > 90 && this.effectiveLowQuality) {
          this.effectiveLowQuality = this.rendererBundle.setQuality('high');
          this.mats?.setQualityMode(false, false);
        }
      }
    }

    // Step fixed-timestep deterministic simulation
    let totalScrollDx = 0;
    if (!this.preview.active) {
      if (this.sim.phase === 'RUNNING' || this.sim.phase === 'GAME_OVER') {
        this.accumulator += clampedDt;
        let steps = 0;
        while (this.accumulator >= PHYSICS.FIXED_DT && steps < PHYSICS.MAX_CATCHUP_STEPS) {
          const prevDist = this.sim.score.distance;
          const snap = this.input.consumeSnapshot();
          this.sim.step(snap, PHYSICS.FIXED_DT);
          totalScrollDx += Math.max(0, this.sim.score.distance - prevDist);
          this.accumulator -= PHYSICS.FIXED_DT;
          steps++;
        }
        if (steps >= PHYSICS.MAX_CATCHUP_STEPS) {
          this.accumulator = 0;
        }
      } else {
        this.input.consumeSnapshot();
      }
    }

    // Handle emitted simulation events (audio, particles, biome triggers, persistence)
    this.processSimEvents();

    // Render 3D scene
    if (this.rendererBundle && this.dino) {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);

      const visibleAhead = this.rendererBundle.updateCameraRig(
        w,
        h,
        this.sim.speed,
        this.sim.shakeTrauma,
        this.persisted.settings.reducedMotion,
        clampedDt,
        this.preview.active,
        this.preview
      );
      this.sim.setVisibleAheadDistance(visibleAhead);

      if (this.preview.active) {
        this.animator.applyPreviewPose(this.dino, this.preview.pose, this.visualClock);
      } else {
        const alpha = THREE.MathUtils.clamp(this.accumulator / PHYSICS.FIXED_DT, 0, 1);
        const interpY =
          this.sim.player.prevY + (this.sim.player.y - this.sim.player.prevY) * alpha;

        this.animator.update(
          this.dino,
          this.sim.phase,
          this.sim.player,
          this.sim.powerups,
          interpY,
          clampedDt,
          this.persisted.settings.reducedMotion
        );

        this.world?.update(
          totalScrollDx,
          this.sim.obstacles,
          this.sim.pickups,
          alpha,
          this.visualClock
        );

        const activeSpeed = this.sim.phase === 'RUNNING' ? this.sim.speed : 0;
        this.effects?.update(
          clampedDt,
          activeSpeed,
          this.sim.currentBiome,
          this.persisted.settings.reducedMotion
        );

        this.rendererBundle.blendAtmosphere(this.sim.currentBiome, clampedDt);
      }

      this.rendererBundle.renderer.render(this.rendererBundle.scene, this.rendererBundle.camera);
    }

    // Throttled HUD updates (~12 Hz) or immediate on phase transitions
    this.hudEmitAccum += clampedDt;
    const phaseChanged = this.sim.phase !== this.lastPhase;
    if (phaseChanged) {
      this.lastPhase = this.sim.phase;
      this.syncBodyDataset();
      this.emitHud(true);
      this.hudEmitAccum = 0;
    } else if (this.hudEmitAccum >= 1 / 12) {
      this.emitHud(false);
      this.hudEmitAccum = 0;
    }

    this.scheduleNextFrame();
  }

  private processSimEvents(): void {
    const events = this.sim.consumeEvents();
    const reduced = this.persisted.settings.reducedMotion;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i]!;
      switch (ev.type) {
        case 'jump':
          this.sound.playJump();
          if (!reduced) this.effects?.spawnDust(0, 0, 5);
          break;
        case 'land':
          this.sound.playLand();
          if (!reduced) this.effects?.spawnDust(0, 0, 6);
          break;
        case 'crouch_start':
          this.sound.playCrouch();
          if (!reduced) this.effects?.spawnDust(0, 0, 4);
          break;
        case 'pickup_credit':
          this.sound.playCredit();
          if (!reduced) this.effects?.spawnPickupBurst(ev.x, ev.y, 0xddea4d, 8);
          break;
        case 'pickup_shield':
          this.sound.playPowerup();
          if (!reduced) this.effects?.spawnPickupBurst(ev.x, ev.y, 0xc8c1d8, 12);
          break;
        case 'pickup_boost':
          this.sound.playPowerup();
          if (!reduced) this.effects?.spawnPickupBurst(ev.x, ev.y, 0xddea4d, 12);
          break;
        case 'pickup_failover':
          this.sound.playPowerup();
          if (!reduced) this.effects?.spawnPickupBurst(ev.x, ev.y, 0xf0ece5, 14);
          break;
        case 'pickup_agent':
          this.sound.playPowerup();
          if (!reduced) this.effects?.spawnPickupBurst(ev.x, ev.y, 0xa6e22e, 12);
          break;
        case 'shield_absorb':
          this.sound.playShieldAbsorb();
          if (!reduced) this.effects?.spawnImpactSparks(ev.x, ev.y, 14);
          break;
        case 'failover_trigger':
          this.sound.playPowerup();
          if (!reduced) this.effects?.spawnImpactSparks(0, 0.7, 18);
          this.lastAnnouncement = 'Failover core triggered. Workload recovered.';
          break;
        case 'agent_clear':
          this.sound.playShieldAbsorb();
          if (!reduced) this.effects?.spawnPickupBurst(ev.x, ev.y, 0xa6e22e, 14);
          break;
        case 'checkpoint_pass':
          this.sound.playCheckpoint();
          break;
        case 'biome_change':
          if (ev.biome) {
            this.world?.setTargetBiome(ev.biome, false);
            this.sound.setBiome(ev.biome);
            const lbl = BIOME_LABELS[ev.biome];
            this.lastAnnouncement = `Entering ${lbl.index} ${lbl.title}`;
            this.syncBodyDataset();
          }
          break;
        case 'crash':
          this.sound.playCrash();
          if (!reduced) this.effects?.spawnImpactSparks(ev.x, ev.y, 20);
          this.persistBestIfNeeded(true);
          this.lastAnnouncement = `System offline. Final score ${this.sim.getDisplayScore()}.`;
          break;
        case 'reboot':
          break;
      }
    }

    // Periodically persist best score if exceeded mid-run (throttled via delta check)
    this.persistBestIfNeeded(false);
  }

  private persistBestIfNeeded(forceOnGameOver: boolean): void {
    const score = this.sim.getDisplayScore();
    if (score > this.persisted.bestScore && (forceOnGameOver || score - this.lastPersistedBest >= 100)) {
      this.persisted.bestScore = score;
      this.persisted.bestTokensPerSec = Math.max(
        this.persisted.bestTokensPerSec,
        Math.round(this.sim.score.peakTokenRate)
      );
      this.persisted.bestDistance = Math.max(
        this.persisted.bestDistance,
        Math.round(this.sim.score.distance)
      );
      this.sim.bestScore = score;
      this.lastPersistedBest = score;
      savePersistedData(this.persisted);
    }
  }

  private emitHud(includeAnnouncement: boolean): void {
    const displayScore = this.sim.getDisplayScore();
    const bestScore = Math.max(this.persisted.bestScore, displayScore);

    this.callbacks.onHudUpdate({
      phase: this.sim.phase,
      score: displayScore,
      bestScore,
      tokenRate: Math.round(this.sim.score.currentTokenRate),
      credits: this.sim.score.collectedCredits,
      distance: Math.round(this.sim.score.distance),
      biome: this.sim.currentBiome,
      biomeBannerVisible: this.sim.phase === 'RUNNING' && this.sim.biomeBannerTimer > 0,
      biomeLabel: BIOME_LABELS[this.sim.currentBiome],
      shieldRemaining: this.sim.powerups.shieldRemaining,
      boostRemaining: this.sim.powerups.boostRemaining,
      failoverBanked: this.sim.powerups.failoverBanked,
      agentRemaining: this.sim.powerups.agentRemaining,
      showControlHints:
        this.sim.phase === 'RUNNING' &&
        !(this.sim.player.hasPerformedJump && this.sim.player.hasPerformedCrouch),
      summary: this.sim.getRunSummary(),
      settings: this.persisted.settings,
      webglError: this.webglError,
      announcement: includeAnnouncement ? this.lastAnnouncement : '',
    });
  }

  dispose(): void {
    this.runningLoop = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.input.detach();
    this.resizeObserver?.disconnect();
    if (this.boundVisibility) {
      document.removeEventListener('visibilitychange', this.boundVisibility);
    }
    if (this.rendererBundle) {
      if (this.boundContextLost) {
        this.rendererBundle.renderer.domElement.removeEventListener(
          'webglcontextlost',
          this.boundContextLost
        );
      }
      if (this.boundContextRestored) {
        this.rendererBundle.renderer.domElement.removeEventListener(
          'webglcontextrestored',
          this.boundContextRestored
        );
      }
    }
    this.sound.dispose();
    this.dino?.dispose();
    this.world?.dispose();
    this.effects?.dispose();
    this.mats?.dispose();
    this.rendererBundle?.dispose();
  }
}
