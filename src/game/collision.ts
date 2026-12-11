import { PHYSICS } from './config';

export interface Aabb2D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface SweepHitResult {
  hit: boolean;
  toi: number; // Normalized time of impact in [0, 1]
}

export function getPlayerBounds(footY: number, height: number, forgiveness = 0): Aabb2D {
  const halfW = Math.max(0.05, PHYSICS.PLAYER_WIDTH * 0.5 - forgiveness);
  const minY = footY + forgiveness;
  const maxY = footY + Math.max(0.1, height - forgiveness);
  return {
    minX: -halfW,
    maxX: halfW,
    minY,
    maxY,
  };
}

/**
 * Deterministic swept 2D interval overlap test for an entity moving from
 * (prevX, prevY) -> (currX, currY) against a player moving vertically from
 * prevFootY -> currFootY over a single fixed timestep.
 *
 * Uses exact X-overlap interval [tEnterX, tExitX] and evaluates the linear Y
 * overlap within that window so narrow fast hazards can never tunnel.
 */
export function testSweptAabbHit(
  prevFootY: number,
  currFootY: number,
  prevHeight: number,
  currHeight: number,
  prevTargetX: number,
  currTargetX: number,
  targetHalfW: number,
  targetMinY: number,
  targetMaxY: number,
  forgiveness: number
): SweepHitResult {
  const playerHalfW = Math.max(0.05, PHYSICS.PLAYER_WIDTH * 0.5 - forgiveness);
  const combinedHalfW = playerHalfW + Math.max(0.02, targetHalfW - forgiveness);

  const dx = currTargetX - prevTargetX;
  let tEnterX = 0;
  let tExitX = 1;

  if (Math.abs(dx) < 1e-9) {
    if (Math.abs(prevTargetX) >= combinedHalfW) {
      return { hit: false, toi: 1 };
    }
  } else {
    const t1 = (-combinedHalfW - prevTargetX) / dx;
    const t2 = (combinedHalfW - prevTargetX) / dx;
    tEnterX = Math.max(0, Math.min(t1, t2));
    tExitX = Math.min(1, Math.max(t1, t2));
    if (tEnterX > tExitX) {
      return { hit: false, toi: 1 };
    }
  }

  // Test Y interval overlap across [tEnterX, tExitX] using linear interpolation
  const pMin0 = prevFootY + forgiveness;
  const pMin1 = currFootY + forgiveness;
  const pMax0 = prevFootY + prevHeight - forgiveness;
  const pMax1 = currFootY + currHeight - forgiveness;

  const tMinY = targetMinY + forgiveness;
  const tMaxY = targetMaxY - forgiveness;

  // Check overlap at tEnterX, midpoint, and tExitX (exact for monotonic linear Y within 1/120s step)
  const samples = [tEnterX, (tEnterX + tExitX) * 0.5, tExitX];
  for (let i = 0; i < samples.length; i++) {
    const t = samples[i]!;
    const pyMin = pMin0 + (pMin1 - pMin0) * t;
    const pyMax = pMax0 + (pMax1 - pMax0) * t;
    if (pyMax > tMinY && pyMin < tMaxY) {
      return { hit: true, toi: t };
    }
  }

  // Exact crossing check in case vertical motion crosses narrow band between endpoints
  const dMin = pMin1 - pMin0;
  const dMax = pMax1 - pMax0;
  const candidates: number[] = [];
  if (Math.abs(dMax) > 1e-9) {
    const tc = (tMinY - pMax0) / dMax;
    if (tc >= tEnterX && tc <= tExitX) candidates.push(tc);
  }
  if (Math.abs(dMin) > 1e-9) {
    const tc = (tMaxY - pMin0) / dMin;
    if (tc >= tEnterX && tc <= tExitX) candidates.push(tc);
  }
  for (let i = 0; i < candidates.length; i++) {
    const t = candidates[i]!;
    const pyMin = pMin0 + dMin * t;
    const pyMax = pMax0 + dMax * t;
    if (pyMax >= tMinY - 1e-6 && pyMin <= tMaxY + 1e-6) {
      return { hit: true, toi: t };
    }
  }

  return { hit: false, toi: 1 };
}

/**
 * Checks whether standing up right now would collide with any overhead obstacle.
 */
export function hasHeadClearance(
  footY: number,
  obstacles: readonly {
    active: boolean;
    disabled: boolean;
    action: 'jump' | 'crouch' | 'pass';
    x: number;
    width: number;
    bottomY: number;
    topY: number;
  }[]
): boolean {
  const standTop = footY + PHYSICS.PLAYER_STAND_HEIGHT;
  const playerHalfW = PHYSICS.PLAYER_WIDTH * 0.5;

  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i]!;
    if (!o.active || o.disabled || o.action !== 'crouch') continue;
    const combinedHalfW = playerHalfW + o.width * 0.5 + 0.08;
    if (Math.abs(o.x) < combinedHalfW && standTop > o.bottomY && footY < o.topY) {
      return false;
    }
  }
  return true;
}
