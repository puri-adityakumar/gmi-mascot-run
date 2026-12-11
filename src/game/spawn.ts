import {
  BiomeId,
  OBSTACLE_SPECS,
  ObstacleKind,
  PHYSICS,
  PickupKind,
} from './config';
import { SeededRng } from './rng';

export interface PlannedObstacle {
  kind: ObstacleKind;
  offsetX: number; // Offset relative to encounter anchor X
}

export interface PlannedPickup {
  kind: PickupKind;
  offsetX: number;
  y: number;
}

export interface PlannedEncounter {
  id: string;
  obstacles: PlannedObstacle[];
  pickups: PlannedPickup[];
  totalSpanX: number;
}

export interface ValidationResult {
  solvable: boolean;
  minMarginSec: number;
}

/**
 * Pure physics check verifying that a planned obstacle sequence is solvable
 * at the given running speed with at least `PHYSICS.MIN_INPUT_WINDOW_SEC` onset margin
 * and `PHYSICS.RECOVERY_WINDOW_SEC` grounded recovery between conflicting actions.
 */
export function validateEncounterFairness(
  obstacles: readonly PlannedObstacle[],
  speed: number,
  previousExitAction: 'jump' | 'crouch' | 'none' = 'none',
  gapBeforeFirstSec = 2.0
): ValidationResult {
  const lethal = obstacles.filter((o) => OBSTACLE_SPECS[o.kind].action !== 'pass');
  if (lethal.length === 0) {
    return { solvable: true, minMarginSec: 1.0 };
  }

  const effectiveSpeed = Math.max(PHYSICS.START_SPEED, speed);
  const fullAirTime = (2 * PHYSICS.JUMP_VELOCITY) / PHYSICS.GRAVITY; // ~0.76s
  const maxJumpApex = (PHYSICS.JUMP_VELOCITY * PHYSICS.JUMP_VELOCITY) / (2 * PHYSICS.GRAVITY); // ~1.444

  let minMargin = 99;
  let prevAction: 'jump' | 'crouch' | 'none' = previousExitAction;
  let prevEndTime = -gapBeforeFirstSec;

  for (let i = 0; i < lethal.length; i++) {
    const item = lethal[i]!;
    const spec = OBSTACLE_SPECS[item.kind];
    const closingSpeed = effectiveSpeed + spec.extraClosingSpeed;
    const centerTime = item.offsetX / closingSpeed;
    const halfCrossTime = (spec.width + PHYSICS.PLAYER_WIDTH) * 0.5 / closingSpeed;
    const startTime = centerTime - halfCrossTime;
    const endTime = centerTime + halfCrossTime;

    if (spec.action === 'jump') {
      // Must be jumpable vertically with safety margin
      if (spec.topY > maxJumpApex - 0.16) {
        return { solvable: false, minMarginSec: 0 };
      }
      // Compute time window while player feet are above spec.topY during a full jump
      // y(t) = v0*t - 0.5*g*t^2 >= h  =>  disc = v0^2 - 2*g*h
      const requiredY = spec.topY + 0.04;
      const disc = PHYSICS.JUMP_VELOCITY * PHYSICS.JUMP_VELOCITY - 2 * PHYSICS.GRAVITY * requiredY;
      if (disc <= 0) {
        return { solvable: false, minMarginSec: 0 };
      }
      const clearanceDuration = (2 * Math.sqrt(disc)) / PHYSICS.GRAVITY;
      const neededCrossDuration = (spec.width + PHYSICS.PLAYER_WIDTH - 2 * PHYSICS.COLLISION_FORGIVENESS) / closingSpeed;
      const onsetWindow = clearanceDuration - neededCrossDuration;
      if (onsetWindow < PHYSICS.MIN_INPUT_WINDOW_SEC) {
        return { solvable: false, minMarginSec: onsetWindow };
      }
      minMargin = Math.min(minMargin, onsetWindow);

      // Check recovery gap from previous action
      const neededGap =
        prevAction === 'jump'
          ? fullAirTime * 0.5 + PHYSICS.RECOVERY_WINDOW_SEC
          : prevAction === 'crouch'
          ? PHYSICS.CROUCH_BLEND_SEC + PHYSICS.RECOVERY_WINDOW_SEC
          : 0;
      const availableGap = startTime - prevEndTime;
      if (prevAction !== 'none' && availableGap < neededGap) {
        return { solvable: false, minMarginSec: availableGap - neededGap };
      }
    } else if (spec.action === 'crouch') {
      // Must be crouchable underneath with clearance
      if (spec.bottomY < PHYSICS.PLAYER_CROUCH_HEIGHT + 0.18) {
        return { solvable: false, minMarginSec: 0 };
      }
      // Ensure full jump from previous hazard can land + crouch blend + recovery
      const neededGap =
        prevAction === 'jump'
          ? fullAirTime * 0.55 + PHYSICS.CROUCH_BLEND_SEC + PHYSICS.RECOVERY_WINDOW_SEC
          : prevAction === 'crouch'
          ? PHYSICS.RECOVERY_WINDOW_SEC
          : 0;
      const availableGap = startTime - prevEndTime;
      if (prevAction !== 'none' && availableGap < neededGap) {
        return { solvable: false, minMarginSec: availableGap - neededGap };
      }
      minMargin = Math.min(minMargin, Math.max(0.25, availableGap - neededGap + 0.25));
    }

    prevAction = spec.action === 'pass' ? 'none' : spec.action;
    prevEndTime = endTime;
  }

  return { solvable: true, minMarginSec: minMargin };
}

export class EncounterPlanner {
  private rng: SeededRng;
  private introducedCrouch = false;
  private lastAction: 'jump' | 'crouch' | 'none' = 'none';
  private lastMajorPowerupTime = -30;
  private lastCreditTime = -10;
  private encounterCount = 0;

  constructor(seed: number) {
    this.rng = new SeededRng(seed);
  }

  reset(seed: number): void {
    this.rng = new SeededRng(seed);
    this.introducedCrouch = false;
    this.lastAction = 'none';
    this.lastMajorPowerupTime = -30;
    this.lastCreditTime = -10;
    this.encounterCount = 0;
  }

  /**
   * Computes time-to-next-encounter in seconds based on difficulty progression.
   * Starts gentle (2.1 - 2.7s), compresses smoothly down to (1.35 - 1.9s).
   */
  getNextIntervalSec(elapsedSec: number, speed: number): number {
    const progress = Math.min(1, elapsedSec / 95);
    const minSec = 2.1 - progress * 0.72; // 2.1 -> 1.38
    const maxSec = 2.7 - progress * 0.8; // 2.7 -> 1.90
    const raw = this.rng.range(minSec, maxSec);
    // Ensure interval always exceeds minimum safe recovery + action time
    const minSafe = Math.max(1.28, (2 * PHYSICS.JUMP_VELOCITY) / PHYSICS.GRAVITY + 0.48);
    const speedFactor = speed > 13.5 ? 1.04 : 1.0;
    return Math.max(minSafe, raw * speedFactor);
  }

  private pickGroundObstacle(biome: BiomeId, allowCanister: boolean): ObstacleKind {
    const candidates: ObstacleKind[] = [];
    if (biome === 'street') {
      candidates.push('crate', 'crate', 'battery', 'trolley');
    } else if (biome === 'facility') {
      candidates.push('crate', 'fan', 'battery', 'trolley');
    } else {
      candidates.push('fan', 'fan', 'battery', 'crate');
    }
    if (allowCanister) {
      candidates.push('canister');
    }
    return this.rng.pick(candidates);
  }

  planNextEncounter(params: {
    elapsedSec: number;
    speed: number;
    biome: BiomeId;
    inBiomeSafeWindow: boolean;
    failoverBanked: boolean;
    hasShield: boolean;
    hasBoost: boolean;
    hasAgent: boolean;
  }): PlannedEncounter {
    const { elapsedSec, speed, biome, inBiomeSafeWindow } = params;
    this.encounterCount += 1;

    // Every 8th encounter (or right after a biome transition) include a decorative checkpoint arch!
    if (inBiomeSafeWindow) {
      const groundKind = this.pickGroundObstacle(biome, false);
      const pickups: PlannedPickup[] = [
        { kind: 'credit', offsetX: 0.4, y: 0.55 },
        { kind: 'credit', offsetX: 1.5, y: 0.55 },
      ];
      return {
        id: `safe_arch_${this.encounterCount}`,
        obstacles: [
          { kind: 'arch', offsetX: 0 },
          { kind: groundKind, offsetX: Math.max(6.5, speed * 0.85) },
        ],
        pickups,
        totalSpanX: Math.max(8.5, speed * 1.0),
      };
    }

    const allowAlternation = elapsedSec >= 30;
    const allowCanister = elapsedSec >= 38;

    // Introduce first crouch cleanly in isolation around 14-20s
    if (!this.introducedCrouch && elapsedSec >= 13.5) {
      this.introducedCrouch = true;
      this.lastAction = 'crouch';
      const pickups: PlannedPickup[] = [
        { kind: 'credit', offsetX: -1.4, y: 0.42 },
        { kind: 'credit', offsetX: 0, y: 0.42 },
        { kind: 'credit', offsetX: 1.4, y: 0.42 },
      ];
      return {
        id: `intro_crouch_${this.encounterCount}`,
        obstacles: [{ kind: 'cable_tray', offsetX: 0 }],
        pickups,
        totalSpanX: 2.8,
      };
    }

    // Try up to 6 candidates and validate fairness with the exact physics check
    for (let attempt = 0; attempt < 6; attempt++) {
      const roll = this.rng.next();
      let obstacles: PlannedObstacle[] = [];
      let id = `enc_${this.encounterCount}`;

      if (elapsedSec < 20 || roll < 0.42) {
        // Single jump hazard
        const k = this.pickGroundObstacle(biome, allowCanister);
        obstacles = [{ kind: k, offsetX: 0 }];
        id = `single_jump_${k}`;
      } else if (roll < 0.64) {
        // Single crouch hazard
        obstacles = [{ kind: 'cable_tray', offsetX: 0 }];
        id = 'single_crouch';
      } else if (allowAlternation && roll < 0.80) {
        // Jump -> Crouch alternation with validated time gap
        const k = this.pickGroundObstacle(biome, false);
        const gapSec = this.rng.range(1.12, 1.38);
        obstacles = [
          { kind: k, offsetX: 0 },
          { kind: 'cable_tray', offsetX: gapSec * speed },
        ];
        id = `alt_jump_crouch_${k}`;
      } else if (allowAlternation && roll < 0.93) {
        // Crouch -> Jump alternation
        const k = this.pickGroundObstacle(biome, false);
        const gapSec = this.rng.range(0.95, 1.25);
        obstacles = [
          { kind: 'cable_tray', offsetX: 0 },
          { kind: k, offsetX: gapSec * speed },
        ];
        id = `alt_crouch_jump_${k}`;
      } else {
        // Double jump rhythm or checkpoint arch + hazard
        const k1 = this.pickGroundObstacle(biome, false);
        const k2 = this.pickGroundObstacle(biome, allowCanister);
        const gapSec = this.rng.range(1.22, 1.48);
        obstacles = [
          { kind: k1, offsetX: 0 },
          { kind: k2, offsetX: gapSec * speed },
        ];
        id = `double_jump_${k1}_${k2}`;
      }

      // Optionally prepend a decorative scanner arch every ~7 encounters
      if (this.encounterCount % 7 === 0) {
        obstacles = [{ kind: 'arch', offsetX: -3.2 }, ...obstacles];
      }

      const check = validateEncounterFairness(obstacles, speed, this.lastAction, 1.35);
      if (check.solvable) {
        const lastLethal = [...obstacles]
          .reverse()
          .find((o) => OBSTACLE_SPECS[o.kind].action !== 'pass');
        this.lastAction = lastLethal ? (OBSTACLE_SPECS[lastLethal.kind].action as 'jump' | 'crouch') : 'none';

        const pickups = this.planPickupsForEncounter(obstacles, params);
        const maxOff = obstacles.reduce((acc, o) => Math.max(acc, o.offsetX), 0);
        return {
          id,
          obstacles,
          pickups,
          totalSpanX: maxOff + 2.0,
        };
      }
    }

    // Fallback safe isolated ground obstacle
    const fallbackKind = this.pickGroundObstacle(biome, false);
    this.lastAction = 'jump';
    return {
      id: `fallback_${fallbackKind}`,
      obstacles: [{ kind: fallbackKind, offsetX: 0 }],
      pickups: [{ kind: 'credit', offsetX: 0, y: 1.55 }],
      totalSpanX: 2.0,
    };
  }

  private planPickupsForEncounter(
    obstacles: readonly PlannedObstacle[],
    params: {
      elapsedSec: number;
      speed: number;
      failoverBanked: boolean;
      hasShield: boolean;
      hasBoost: boolean;
      hasAgent: boolean;
    }
  ): PlannedPickup[] {
    const pickups: PlannedPickup[] = [];
    const primary = obstacles.find((o) => OBSTACLE_SPECS[o.kind].action !== 'pass');
    if (!primary) return pickups;

    const spec = OBSTACLE_SPECS[primary.kind];
    const { elapsedSec, speed } = params;

    // Major power-up scheduling: shield after 15s, cooldown 18-28s, failover after 45s (rare)
    const cooldownReady = elapsedSec - this.lastMajorPowerupTime >= 19.0;
    let spawnedMajor = false;

    if (cooldownReady && elapsedSec >= 15.0 && this.rng.next() < 0.42) {
      const pool: PickupKind[] = [];
      if (!params.hasShield) pool.push('shield', 'shield');
      if (!params.hasBoost) pool.push('boost', 'boost');
      if (elapsedSec >= 28 && !params.hasAgent) pool.push('agent');
      if (elapsedSec >= 45 && !params.failoverBanked && this.rng.next() < 0.35) {
        pool.push('failover');
      }

      if (pool.length > 0) {
        const chosen = this.rng.pick(pool);
        const lastOff = obstacles[obstacles.length - 1]!.offsetX;
        const safeOffsetX = lastOff + Math.max(2.8, speed * 0.32);
        pickups.push({
          kind: chosen,
          offsetX: safeOffsetX,
          y: 0.72,
        });
        this.lastMajorPowerupTime = elapsedSec;
        spawnedMajor = true;
      }
    }

    // Compute credits: first credit within 4-8s, then frequent reward arcs over jumps or low lines under crouch
    const creditDue = elapsedSec - this.lastCreditTime >= 3.2;
    if (!spawnedMajor && (creditDue || this.rng.next() < 0.65)) {
      this.lastCreditTime = elapsedSec;
      if (spec.action === 'jump') {
        // Jump reward arc over the obstacle
        const arcSpread = Math.min(2.4, speed * 0.2);
        pickups.push(
          { kind: 'credit', offsetX: primary.offsetX - arcSpread, y: 1.15 },
          { kind: 'credit', offsetX: primary.offsetX, y: 1.58 },
          { kind: 'credit', offsetX: primary.offsetX + arcSpread, y: 1.15 }
        );
      } else if (spec.action === 'crouch') {
        // Low ground credit line rewarding clean slide
        pickups.push(
          { kind: 'credit', offsetX: primary.offsetX - 1.2, y: 0.42 },
          { kind: 'credit', offsetX: primary.offsetX, y: 0.42 },
          { kind: 'credit', offsetX: primary.offsetX + 1.2, y: 0.42 }
        );
      }
    }

    return pickups;
  }
}
