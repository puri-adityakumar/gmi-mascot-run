import { PHYSICS, PickupKind } from './config';

export interface PowerupState {
  shieldRemaining: number;
  boostRemaining: number;
  failoverBanked: boolean;
  agentRemaining: number;
  invulnRemaining: number;
  lastShieldHitTime: number;
}

export function createInitialPowerupState(): PowerupState {
  return {
    shieldRemaining: 0,
    boostRemaining: 0,
    failoverBanked: false,
    agentRemaining: 0,
    invulnRemaining: 0,
    lastShieldHitTime: -10,
  };
}

export function stepPowerups(state: PowerupState, dt: number): void {
  if (state.shieldRemaining > 0) {
    state.shieldRemaining = Math.max(0, state.shieldRemaining - dt);
  }
  if (state.boostRemaining > 0) {
    state.boostRemaining = Math.max(0, state.boostRemaining - dt);
  }
  if (state.agentRemaining > 0) {
    state.agentRemaining = Math.max(0, state.agentRemaining - dt);
  }
  if (state.invulnRemaining > 0) {
    state.invulnRemaining = Math.max(0, state.invulnRemaining - dt);
  }
}

export function applyPickup(state: PowerupState, kind: PickupKind): void {
  switch (kind) {
    case 'shield':
      state.shieldRemaining = PHYSICS.SHIELD_DURATION_SEC;
      break;
    case 'boost':
      state.boostRemaining = PHYSICS.BOOST_DURATION_SEC;
      break;
    case 'failover':
      state.failoverBanked = true;
      break;
    case 'agent':
      state.agentRemaining = PHYSICS.AGENT_DURATION_SEC;
      break;
    case 'credit':
      break;
  }
}

export function getBoostScoreMultiplier(state: PowerupState): number {
  return state.boostRemaining > 0 ? PHYSICS.BOOST_SCORE_MULTIPLIER : 1.0;
}
