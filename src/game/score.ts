import { PHYSICS } from './config';

export interface ScoreState {
  simulatedTokens: number;
  collectedCredits: number;
  peakTokenRate: number;
  currentTokenRate: number;
  distance: number;
  elapsedSec: number;
}

export function createInitialScoreState(): ScoreState {
  return {
    simulatedTokens: 0,
    collectedCredits: 0,
    peakTokenRate: 0,
    currentTokenRate: 0,
    distance: 0,
    elapsedSec: 0,
  };
}

export function stepScore(
  score: ScoreState,
  speed: number,
  dt: number,
  boostMultiplier: number
): void {
  const tokenRate = PHYSICS.TOKENS_PER_UNIT_SPEED * speed * boostMultiplier;
  score.currentTokenRate = tokenRate;
  if (tokenRate > score.peakTokenRate) {
    score.peakTokenRate = tokenRate;
  }
  score.simulatedTokens += tokenRate * dt;
  score.distance += speed * dt;
  score.elapsedSec += dt;
}

export function addComputeCredit(score: ScoreState): void {
  score.collectedCredits += 1;
}

export function computeDisplayScore(score: ScoreState): number {
  return Math.floor(score.simulatedTokens) + PHYSICS.CREDIT_BONUS_SCORE * score.collectedCredits;
}
