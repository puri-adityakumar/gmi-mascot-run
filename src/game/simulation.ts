import {
  BIOME_ORDER,
  BiomeId,
  GamePhase,
  OBSTACLE_SPECS,
  ObstacleKind,
  PHYSICS,
  PickupKind,
} from './config';
import { hasHeadClearance, testSweptAabbHit } from './collision';
import {
  PowerupState,
  applyPickup,
  createInitialPowerupState,
  getBoostScoreMultiplier,
  stepPowerups,
} from './powerups';
import {
  ScoreState,
  addComputeCredit,
  computeDisplayScore,
  createInitialScoreState,
  stepScore,
} from './score';
import { EncounterPlanner } from './spawn';

export type SimEventType =
  | 'jump'
  | 'land'
  | 'crouch_start'
  | 'pickup_credit'
  | 'pickup_shield'
  | 'pickup_boost'
  | 'pickup_failover'
  | 'pickup_agent'
  | 'shield_absorb'
  | 'failover_trigger'
  | 'agent_clear'
  | 'checkpoint_pass'
  | 'biome_change'
  | 'crash'
  | 'reboot';

export interface SimEvent {
  type: SimEventType;
  x: number;
  y: number;
  biome?: BiomeId;
  obstacleId?: number;
}

export interface ObstacleEntity {
  id: number;
  active: boolean;
  disabled: boolean;
  hit: boolean;
  passed: boolean;
  kind: ObstacleKind;
  biome: BiomeId;
  action: 'jump' | 'crouch' | 'pass';
  x: number;
  prevX: number;
  width: number;
  height: number;
  bottomY: number;
  topY: number;
  extraClosingSpeed: number;
  spinAngle: number;
}

export interface PickupEntity {
  id: number;
  active: boolean;
  collected: boolean;
  kind: PickupKind;
  x: number;
  prevX: number;
  y: number;
  phase: number;
}

export interface PlayerSimState {
  y: number;
  prevY: number;
  vy: number;
  grounded: boolean;
  crouching: boolean;
  crouchBlend: number; // 0 standing -> 1 crouched
  height: number;
  prevHeight: number;
  jumpBufferTimer: number;
  coyoteTimer: number;
  crashed: boolean;
  crashTimer: number;
  runCyclePhase: number;
  hasPerformedJump: boolean;
  hasPerformedCrouch: boolean;
}

export interface InputSnapshot {
  jumpPressedEdge: boolean;
  jumpHeld: boolean;
  crouchHeld: boolean;
}

export interface RunSummary {
  score: number;
  bestScore: number;
  isNewPeak: boolean;
  credits: number;
  tokens: number;
  peakTokenRate: number;
  distance: number;
  elapsedSec: number;
  biome: BiomeId;
}

export type ScenarioMode = 'standard' | 'jump_crouch' | 'collision_demo' | 'powerups_demo';

export interface SimulationOptions {
  seed?: number;
  initialBiome?: BiomeId;
  scenario?: ScenarioMode;
  bestScore?: number;
}

const OBSTACLE_POOL_CAP = 24;
const PICKUP_POOL_CAP = 40;

export class GameSimulation {
  phase: GamePhase = 'READY';
  seed: number;
  scenario: ScenarioMode;
  initialBiome: BiomeId;

  player: PlayerSimState;
  score: ScoreState;
  powerups: PowerupState;
  obstacles: ObstacleEntity[] = [];
  pickups: PickupEntity[] = [];

  speed: number = PHYSICS.START_SPEED;
  viewportSpeedCap: number = PHYSICS.MAX_SPEED;
  visibleRightX: number = 18.0;
  bestScore: number = 0;

  currentBiomeIndex = 0;
  currentBiome: BiomeId = 'street';
  nextBiomeDistance: number = PHYSICS.FIRST_BIOME_DISTANCE;
  biomeSafeTimer = 0;
  biomeBannerTimer = 0;

  hitstopTimer = 0;
  shakeTrauma = 0;

  private planner: EncounterPlanner;
  private nextSpawnTimer: number = PHYSICS.INITIAL_GRACE_SEC;
  private nextEntityId = 1;
  private events: SimEvent[] = [];
  private lastSummary: RunSummary | null = null;
  private recycleObstacleCount = 0;
  private recyclePickupCount = 0;

  constructor(options: SimulationOptions = {}) {
    this.seed = options.seed ?? 133742;
    this.scenario = options.scenario ?? 'standard';
    this.initialBiome = options.initialBiome ?? 'street';
    this.bestScore = options.bestScore ?? 0;

    this.planner = new EncounterPlanner(this.seed);
    this.player = this.createInitialPlayer();
    this.score = createInitialScoreState();
    this.powerups = createInitialPowerupState();
    this.initPools();
    this.setBiomeImmediate(this.initialBiome);
  }

  private createInitialPlayer(): PlayerSimState {
    return {
      y: 0,
      prevY: 0,
      vy: 0,
      grounded: true,
      crouching: false,
      crouchBlend: 0,
      height: PHYSICS.PLAYER_STAND_HEIGHT,
      prevHeight: PHYSICS.PLAYER_STAND_HEIGHT,
      jumpBufferTimer: 0,
      coyoteTimer: 0,
      crashed: false,
      crashTimer: 0,
      runCyclePhase: 0,
      hasPerformedJump: false,
      hasPerformedCrouch: false,
    };
  }

  private initPools(): void {
    this.obstacles = [];
    for (let i = 0; i < OBSTACLE_POOL_CAP; i++) {
      this.obstacles.push({
        id: 0,
        active: false,
        disabled: false,
        hit: false,
        passed: false,
        kind: 'crate',
        biome: 'street',
        action: 'jump',
        x: -100,
        prevX: -100,
        width: 0.8,
        height: 0.68,
        bottomY: 0,
        topY: 0.68,
        extraClosingSpeed: 0,
        spinAngle: 0,
      });
    }

    this.pickups = [];
    for (let i = 0; i < PICKUP_POOL_CAP; i++) {
      this.pickups.push({
        id: 0,
        active: false,
        collected: false,
        kind: 'credit',
        x: -100,
        prevX: -100,
        y: 0.7,
        phase: i * 0.7,
      });
    }
  }

  private setBiomeImmediate(biome: BiomeId): void {
    const idx = BIOME_ORDER.indexOf(biome);
    this.currentBiomeIndex = idx >= 0 ? idx : 0;
    this.currentBiome = BIOME_ORDER[this.currentBiomeIndex]!;
  }

  /**
   * Updates viewport horizontal visibility so reaction preview is ALWAYS >= 1.30 s,
   * even on narrow portrait phones!
   */
  setVisibleAheadDistance(visibleAheadX: number): void {
    this.visibleRightX = Math.max(9.0, visibleAheadX);
    const maxClosingSpeed = this.visibleRightX / PHYSICS.MIN_PREVIEW_TIME_SEC;
    // Account for rolling canister extra closing speed (1.1 units/s)
    const safeSpeedCap = Math.max(PHYSICS.START_SPEED, maxClosingSpeed - 1.1);
    this.viewportSpeedCap = Math.min(PHYSICS.MAX_SPEED, safeSpeedCap);
  }

  startRun(withInitialJump = false): void {
    if (this.phase === 'RUNNING') return;
    this.resetRunState();
    this.phase = 'RUNNING';
    this.biomeBannerTimer = 2.6;
    if (withInitialJump) {
      this.player.jumpBufferTimer = PHYSICS.JUMP_BUFFER_SEC;
    }
    this.seedScenarioIfNeeded();
  }

  reboot(startImmediately = true): void {
    this.resetRunState();
    this.events.push({ type: 'reboot', x: 0, y: 0 });
    if (startImmediately) {
      this.phase = 'RUNNING';
      this.biomeBannerTimer = 2.6;
      this.seedScenarioIfNeeded();
    } else {
      this.phase = 'READY';
    }
  }

  pause(): void {
    if (this.phase === 'RUNNING') {
      this.phase = 'PAUSED';
    }
  }

  resume(): void {
    if (this.phase === 'PAUSED') {
      this.phase = 'RUNNING';
    }
  }

  exitToReady(): void {
    this.resetRunState();
    this.phase = 'READY';
  }

  resetRunState(newSeed?: number): void {
    if (typeof newSeed === 'number') {
      this.seed = newSeed;
    }
    this.planner.reset(this.seed);
    this.player = this.createInitialPlayer();
    this.score = createInitialScoreState();
    this.powerups = createInitialPowerupState();
    this.speed = PHYSICS.START_SPEED;
    this.setBiomeImmediate(this.initialBiome);
    this.nextBiomeDistance = PHYSICS.FIRST_BIOME_DISTANCE;
    this.biomeSafeTimer = 0;
    this.biomeBannerTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.nextSpawnTimer = PHYSICS.INITIAL_GRACE_SEC;
    this.lastSummary = null;
    this.events = [];

    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacles[i]!.active = false;
    }
    for (let i = 0; i < this.pickups.length; i++) {
      this.pickups[i]!.active = false;
    }
  }

  private seedScenarioIfNeeded(): void {
    if (this.scenario === 'jump_crouch') {
      this.nextSpawnTimer = 8.0;
      this.spawnObstacle('crate', 11.5);
      this.spawnPickup('credit', 11.5, 1.55);
      this.spawnObstacle('cable_tray', 21.5);
      this.spawnPickup('credit', 21.5, 0.42);
    } else if (this.scenario === 'collision_demo') {
      this.nextSpawnTimer = 8.0;
      this.spawnObstacle('crate', 9.0);
    } else if (this.scenario === 'powerups_demo') {
      this.nextSpawnTimer = 6.0;
      this.spawnPickup('shield', 8.0, 0.72);
      this.spawnPickup('boost', 12.0, 0.72);
      this.spawnPickup('failover', 16.0, 0.72);
      this.spawnPickup('agent', 20.0, 0.72);
      this.spawnObstacle('crate', 24.5);
    }
  }

  consumeEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  getDisplayScore(): number {
    return computeDisplayScore(this.score);
  }

  getRunSummary(): RunSummary | null {
    return this.lastSummary;
  }

  getPoolStats(): {
    activeObstacles: number;
    activePickups: number;
    obstaclePoolCap: number;
    pickupPoolCap: number;
    recycledObstacles: number;
    recycledPickups: number;
  } {
    let activeObstacles = 0;
    for (let i = 0; i < this.obstacles.length; i++) {
      if (this.obstacles[i]!.active) activeObstacles++;
    }
    let activePickups = 0;
    for (let i = 0; i < this.pickups.length; i++) {
      if (this.pickups[i]!.active) activePickups++;
    }
    return {
      activeObstacles,
      activePickups,
      obstaclePoolCap: OBSTACLE_POOL_CAP,
      pickupPoolCap: PICKUP_POOL_CAP,
      recycledObstacles: this.recycleObstacleCount,
      recycledPickups: this.recyclePickupCount,
    };
  }

  /**
   * Advances simulation by a single fixed timestep (default 1/120 s).
   */
  step(input: InputSnapshot, dt: number = PHYSICS.FIXED_DT): void {
    // Decay visual camera shake trauma even during hitstop/game over
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    }

    if (this.phase === 'GAME_OVER') {
      this.player.crashTimer += dt;
      return;
    }

    if (this.phase !== 'RUNNING') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // 1. Update speed (capped by both normal max and viewport reaction-time cap)
    const targetMax = Math.min(PHYSICS.MAX_SPEED, this.viewportSpeedCap);
    const uncapped = PHYSICS.START_SPEED + this.score.elapsedSec * PHYSICS.SPEED_GROWTH_PER_SEC;
    this.speed = Math.min(targetMax, uncapped);

    // 2. Step power-ups & timers
    stepPowerups(this.powerups, dt);
    if (this.biomeSafeTimer > 0) {
      this.biomeSafeTimer = Math.max(0, this.biomeSafeTimer - dt);
    }
    if (this.biomeBannerTimer > 0) {
      this.biomeBannerTimer = Math.max(0, this.biomeBannerTimer - dt);
    }

    // 3. Step player kinematics
    this.stepPlayer(input, dt);

    // 4. Advance score & distance
    const boostMult = getBoostScoreMultiplier(this.powerups);
    stepScore(this.score, this.speed, dt, boostMult);

    // 5. Check biome progression
    if (this.score.distance >= this.nextBiomeDistance) {
      this.currentBiomeIndex = (this.currentBiomeIndex + 1) % BIOME_ORDER.length;
      this.currentBiome = BIOME_ORDER[this.currentBiomeIndex]!;
      this.nextBiomeDistance += PHYSICS.NEXT_BIOME_DISTANCE;
      this.biomeSafeTimer = PHYSICS.BIOME_SAFE_SEC;
      this.biomeBannerTimer = 3.2;
      this.events.push({
        type: 'biome_change',
        x: 0,
        y: 0,
        biome: this.currentBiome,
      });
    }

    // 6. Move obstacles & pickups
    const worldDx = this.speed * dt;
    this.stepEntities(worldDx, dt);

    // 7. Agent companion auto-clear check (P2 feature)
    this.stepAgentCompanion();

    // 8. Swept collision resolution (deterministic time-of-impact ordering, pickup before hazard on ties)
    this.resolveCollisions();

    // 9. Encounter spawning
    if (this.phase === 'RUNNING') {
      this.nextSpawnTimer -= dt;
      if (this.nextSpawnTimer <= 0) {
        this.spawnNextPlannedEncounter();
      }
    }
  }

  private stepPlayer(input: InputSnapshot, dt: number): void {
    const p = this.player;
    p.prevY = p.y;
    p.prevHeight = p.height;

    if (input.jumpPressedEdge) {
      p.jumpBufferTimer = PHYSICS.JUMP_BUFFER_SEC;
    } else if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (p.grounded) {
      p.coyoteTimer = PHYSICS.COYOTE_GRACE_SEC;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    const canStand = hasHeadClearance(p.y, this.obstacles);
    const wantsCrouch = input.crouchHeld || (p.crouching && !canStand);

    if (wantsCrouch && p.grounded) {
      if (!p.crouching) {
        p.crouching = true;
        p.hasPerformedCrouch = true;
        this.events.push({ type: 'crouch_start', x: 0, y: 0 });
      }
    } else if (!wantsCrouch && canStand) {
      p.crouching = false;
    }

    // Smooth visual/collision crouch height blend (~0.08s)
    const targetBlend = p.crouching && p.grounded ? 1 : 0;
    const blendStep = dt / PHYSICS.CROUCH_BLEND_SEC;
    if (p.crouchBlend < targetBlend) {
      p.crouchBlend = Math.min(targetBlend, p.crouchBlend + blendStep);
    } else if (p.crouchBlend > targetBlend) {
      p.crouchBlend = Math.max(targetBlend, p.crouchBlend - blendStep);
    }

    // Trigger jump if buffered, grounded (or within coyote grace), and head clearance permits
    if (p.jumpBufferTimer > 0 && (p.grounded || p.coyoteTimer > 0) && canStand) {
      p.vy = PHYSICS.JUMP_VELOCITY;
      p.grounded = false;
      p.crouching = false;
      p.crouchBlend = 0;
      p.jumpBufferTimer = 0;
      p.coyoteTimer = 0;
      p.hasPerformedJump = true;
      this.events.push({ type: 'jump', x: 0, y: p.y });
    }

    // Variable jump height on early release
    if (!p.grounded && !input.jumpHeld && p.vy > PHYSICS.JUMP_RELEASE_MAX_VY) {
      p.vy = PHYSICS.JUMP_RELEASE_MAX_VY;
    }

    // Semi-implicit Euler vertical integration
    if (!p.grounded) {
      const fastFall = input.crouchHeld && p.vy <= 0;
      const g = fastFall ? PHYSICS.GRAVITY * PHYSICS.FAST_FALL_GRAVITY_MULT : PHYSICS.GRAVITY;
      p.vy -= g * dt;
      p.y += p.vy * dt;

      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
        if (input.crouchHeld) {
          p.crouching = true;
          p.crouchBlend = 1;
          p.hasPerformedCrouch = true;
        }
        this.events.push({ type: 'land', x: 0, y: 0 });
      }
    } else {
      p.y = 0;
      p.vy = 0;
      // Advance run gait proportional to world distance so feet never skate
      p.runCyclePhase += this.speed * dt * 2.15;
    }

    // Active collider height: immediately low when crouching on ground, standing height otherwise
    p.height =
      p.crouching && p.grounded
        ? PHYSICS.PLAYER_CROUCH_HEIGHT
        : PHYSICS.PLAYER_STAND_HEIGHT;
  }

  private stepEntities(worldDx: number, dt: number): void {
    const recycleThresholdX = -14.0;

    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i]!;
      if (!o.active) continue;
      o.prevX = o.x;
      const stepX = worldDx + o.extraClosingSpeed * dt;
      o.x -= stepX;

      if (o.kind === 'canister') {
        o.spinAngle += stepX / 0.3;
      } else if (o.kind === 'fan') {
        o.spinAngle += dt * 11.0;
      } else if (o.kind === 'trolley') {
        o.spinAngle += stepX / 0.14;
      }

      if (o.action === 'pass' && !o.passed && o.x <= 0) {
        o.passed = true;
        this.events.push({ type: 'checkpoint_pass', x: 0, y: 1.2, obstacleId: o.id });
      }

      if (o.x < recycleThresholdX) {
        o.active = false;
        this.recycleObstacleCount++;
      }
    }

    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i]!;
      if (!pk.active) continue;
      pk.prevX = pk.x;
      pk.x -= worldDx;
      pk.phase += dt * 3.0;
      if (pk.x < recycleThresholdX) {
        pk.active = false;
        this.recyclePickupCount++;
      }
    }
  }

  private stepAgentCompanion(): void {
    if (this.powerups.agentRemaining <= 0) return;

    let nearest: ObstacleEntity | null = null;
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i]!;
      if (!o.active || o.disabled || o.hit) continue;
      if (!OBSTACLE_SPECS[o.kind].agentEligible) continue;
      if (o.x >= PHYSICS.AGENT_CLEAR_RANGE_MIN && o.x <= PHYSICS.AGENT_CLEAR_RANGE_MAX) {
        if (!nearest || o.x < nearest.x) {
          nearest = o;
        }
      }
    }

    if (nearest) {
      nearest.disabled = true;
      nearest.active = false;
      this.powerups.agentRemaining = 0;
      this.events.push({
        type: 'agent_clear',
        x: nearest.x,
        y: nearest.topY * 0.6,
        obstacleId: nearest.id,
      });
    }
  }

  private resolveCollisions(): void {
    interface CollisionCandidate {
      toi: number;
      priority: number; // 0 = pickup, 1 = hazard
      pickup?: PickupEntity;
      obstacle?: ObstacleEntity;
    }

    const hits: CollisionCandidate[] = [];
    const p = this.player;

    // Test generous pickup bounds
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i]!;
      if (!pk.active || pk.collected) continue;
      const res = testSweptAabbHit(
        p.prevY,
        p.y,
        p.prevHeight,
        p.height,
        pk.prevX,
        pk.x,
        0.42, // generous pickup horizontal half-width
        pk.y - 0.38,
        pk.y + 0.38,
        -0.06 // negative forgiveness expands pickup generosity
      );
      if (res.hit) {
        hits.push({ toi: res.toi, priority: 0, pickup: pk });
      }
    }

    // Test lethal obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i]!;
      if (!o.active || o.disabled || o.hit || o.action === 'pass') continue;
      const res = testSweptAabbHit(
        p.prevY,
        p.y,
        p.prevHeight,
        p.height,
        o.prevX,
        o.x,
        o.width * 0.5,
        o.bottomY,
        o.topY,
        PHYSICS.COLLISION_FORGIVENESS
      );
      if (res.hit) {
        hits.push({ toi: res.toi, priority: 1, obstacle: o });
      }
    }

    if (hits.length === 0) return;

    // Sort deterministically by time of impact, then pickup before hazard on ties
    hits.sort((a, b) => {
      if (Math.abs(a.toi - b.toi) > 1e-6) return a.toi - b.toi;
      return a.priority - b.priority;
    });

    for (let i = 0; i < hits.length; i++) {
      const h = hits[i]!;
      if (h.pickup && !h.pickup.collected && h.pickup.active) {
        h.pickup.collected = true;
        h.pickup.active = false;
        if (h.pickup.kind === 'credit') {
          addComputeCredit(this.score);
          this.events.push({ type: 'pickup_credit', x: h.pickup.x, y: h.pickup.y });
        } else {
          applyPickup(this.powerups, h.pickup.kind);
          const evMap: Record<Exclude<PickupKind, 'credit'>, SimEventType> = {
            shield: 'pickup_shield',
            boost: 'pickup_boost',
            failover: 'pickup_failover',
            agent: 'pickup_agent',
          };
          this.events.push({ type: evMap[h.pickup.kind], x: h.pickup.x, y: h.pickup.y });
        }
      } else if (h.obstacle && !h.obstacle.disabled && !h.obstacle.hit && h.obstacle.active) {
        if (this.powerups.invulnRemaining > 0) {
          continue;
        }
        h.obstacle.hit = true;

        if (this.powerups.shieldRemaining > 0) {
          // Shield absorbs this single obstacle hit & grants 0.75s post-hit protection
          this.powerups.shieldRemaining = 0;
          this.powerups.invulnRemaining = PHYSICS.SHIELD_POST_HIT_INVULN_SEC;
          this.powerups.lastShieldHitTime = this.score.elapsedSec;
          h.obstacle.disabled = true;
          h.obstacle.active = false;
          this.hitstopTimer = 0.04;
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
          this.events.push({
            type: 'shield_absorb',
            x: h.obstacle.x,
            y: h.obstacle.topY * 0.5,
            obstacleId: h.obstacle.id,
          });
        } else if (this.powerups.failoverBanked) {
          // Failover recovery: clear immediate unsafe area, ground player, 2s invuln, keep score
          this.powerups.failoverBanked = false;
          this.powerups.invulnRemaining = PHYSICS.FAILOVER_INVULN_SEC;
          this.clearHazardsInRadius(PHYSICS.FAILOVER_CLEAR_RADIUS);
          this.player.y = 0;
          this.player.prevY = 0;
          this.player.vy = 0;
          this.player.grounded = true;
          this.player.crouching = false;
          this.player.crouchBlend = 0;
          this.hitstopTimer = 0.06;
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.65);
          this.events.push({
            type: 'failover_trigger',
            x: 0,
            y: 0.7,
            obstacleId: h.obstacle.id,
          });
        } else {
          // Fatal collision -> GAME_OVER
          this.triggerGameOver(h.obstacle);
          return;
        }
      }
    }
  }

  private clearHazardsInRadius(radius: number): void {
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i]!;
      if (!o.active || o.action === 'pass') continue;
      if (o.x >= -2.0 && o.x <= radius) {
        o.disabled = true;
        o.active = false;
      }
    }
  }

  private triggerGameOver(hitObstacle: ObstacleEntity): void {
    this.phase = 'GAME_OVER';
    this.player.crashed = true;
    this.player.crashTimer = 0;
    this.hitstopTimer = 0.06;
    this.shakeTrauma = 0.85;

    const finalScore = this.getDisplayScore();
    const isNewPeak = finalScore > this.bestScore && finalScore > 0;
    if (isNewPeak) {
      this.bestScore = finalScore;
    }

    this.lastSummary = {
      score: finalScore,
      bestScore: this.bestScore,
      isNewPeak,
      credits: this.score.collectedCredits,
      tokens: Math.floor(this.score.simulatedTokens),
      peakTokenRate: Math.round(this.score.peakTokenRate),
      distance: Math.round(this.score.distance),
      elapsedSec: this.score.elapsedSec,
      biome: this.currentBiome,
    };

    this.events.push({
      type: 'crash',
      x: hitObstacle.x,
      y: Math.max(0.4, this.player.y + 0.4),
      obstacleId: hitObstacle.id,
    });
  }

  private spawnNextPlannedEncounter(): void {
    const plan = this.planner.planNextEncounter({
      elapsedSec: this.score.elapsedSec,
      speed: this.speed,
      biome: this.currentBiome,
      inBiomeSafeWindow: this.biomeSafeTimer > 0,
      failoverBanked: this.powerups.failoverBanked,
      hasShield: this.powerups.shieldRemaining > 0,
      hasBoost: this.powerups.boostRemaining > 0,
      hasAgent: this.powerups.agentRemaining > 0,
    });

    // Spawn safely offscreen to the right, guaranteeing >= 1.3s preview at fastest closing speed
    const previewDist = (this.speed + 1.1) * PHYSICS.MIN_PREVIEW_TIME_SEC;
    const baseSpawnX = Math.max(this.visibleRightX + 2.8, previewDist + 2.2);

    // Ensure no overlap with the furthest currently active obstacle
    let furthestActiveX = 0;
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i]!;
      if (o.active && o.x > furthestActiveX) {
        furthestActiveX = o.x;
      }
    }
    const minSepX = Math.max(5.5, this.speed * 0.95);
    const anchorX = Math.max(baseSpawnX, furthestActiveX + minSepX);

    for (let i = 0; i < plan.obstacles.length; i++) {
      const item = plan.obstacles[i]!;
      this.spawnObstacle(item.kind, anchorX + item.offsetX);
    }

    for (let i = 0; i < plan.pickups.length; i++) {
      const pk = plan.pickups[i]!;
      this.spawnPickup(pk.kind, anchorX + pk.offsetX, pk.y);
    }

    const spanTime = plan.totalSpanX / Math.max(PHYSICS.START_SPEED, this.speed);
    this.nextSpawnTimer = spanTime + this.planner.getNextIntervalSec(this.score.elapsedSec, this.speed);
  }

  spawnObstacle(kind: ObstacleKind, x: number): ObstacleEntity | null {
    const slot = this.obstacles.find((o) => !o.active);
    if (!slot) return null;
    const spec = OBSTACLE_SPECS[kind];
    slot.id = this.nextEntityId++;
    slot.active = true;
    slot.disabled = false;
    slot.hit = false;
    slot.passed = false;
    slot.kind = kind;
    slot.biome = this.currentBiome;
    slot.action = spec.action;
    slot.x = x;
    slot.prevX = x;
    slot.width = spec.width;
    slot.height = spec.height;
    slot.bottomY = spec.bottomY;
    slot.topY = spec.topY;
    slot.extraClosingSpeed = spec.extraClosingSpeed;
    slot.spinAngle = 0;
    return slot;
  }

  spawnPickup(kind: PickupKind, x: number, y: number): PickupEntity | null {
    const slot = this.pickups.find((p) => !p.active);
    if (!slot) return null;
    slot.id = this.nextEntityId++;
    slot.active = true;
    slot.collected = false;
    slot.kind = kind;
    slot.x = x;
    slot.prevX = x;
    slot.y = y;
    slot.phase = (slot.id * 0.75) % (Math.PI * 2);
    return slot;
  }
}
