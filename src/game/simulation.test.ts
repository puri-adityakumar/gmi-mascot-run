import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYSICS } from './config';
import { GameSimulation, InputSnapshot } from './simulation';
import { EncounterPlanner, validateEncounterFairness } from './spawn';
import { loadPersistedData, savePersistedData, STORAGE_KEY } from './storage';

const IDLE_INPUT: InputSnapshot = {
  jumpPressedEdge: false,
  jumpHeld: false,
  crouchHeld: false,
};

function stepSeconds(sim: GameSimulation, seconds: number, input: InputSnapshot = IDLE_INPUT) {
  const steps = Math.round(seconds / PHYSICS.FIXED_DT);
  for (let i = 0; i < steps; i++) {
    sim.step(i === 0 ? input : { ...input, jumpPressedEdge: false }, PHYSICS.FIXED_DT);
  }
}

test('determinism: same seed and input sequence produce identical score and entities', () => {
  const simA = new GameSimulation({ seed: 98765 });
  const simB = new GameSimulation({ seed: 98765 });
  simA.startRun(false);
  simB.startRun(false);

  for (let step = 0; step < 120 * 12; step++) {
    const inp: InputSnapshot = {
      jumpPressedEdge: step === 400 || step === 800,
      jumpHeld: (step >= 400 && step < 440) || (step >= 800 && step < 845),
      crouchHeld: step >= 600 && step < 660,
    };
    simA.step(inp, PHYSICS.FIXED_DT);
    simB.step(inp, PHYSICS.FIXED_DT);
  }

  assert.equal(simA.getDisplayScore(), simB.getDisplayScore());
  assert.equal(simA.score.distance, simB.score.distance);
  assert.equal(simA.player.y, simB.player.y);
  assert.equal(simA.phase, simB.phase);
});

test('jump physics: apex, landing time, short jump, and no double jump', () => {
  const sim = new GameSimulation({ seed: 1001 });
  sim.startRun(false);

  // Trigger full jump
  sim.step({ jumpPressedEdge: true, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);
  let maxY = 0;
  let airSteps = 0;
  while (!sim.player.grounded && airSteps < 200) {
    // Attempt mid-air double jump at step 25 — must be ignored
    const tryDouble = airSteps === 25;
    sim.step({ jumpPressedEdge: tryDouble, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);
    if (sim.player.y > maxY) maxY = sim.player.y;
    airSteps++;
  }

  const airSec = airSteps * PHYSICS.FIXED_DT;
  assert.ok(maxY > 1.38 && maxY < 1.52, `Expected full jump apex ~1.44, got ${maxY}`);
  assert.ok(airSec > 0.7 && airSec < 0.84, `Expected full air time ~0.76s, got ${airSec}`);
  assert.equal(sim.player.y, 0);

  // Short jump (release immediately after 2 steps)
  sim.step({ jumpPressedEdge: true, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);
  let shortMaxY = 0;
  let shortSteps = 0;
  while (!sim.player.grounded && shortSteps < 200) {
    sim.step({ jumpPressedEdge: false, jumpHeld: false, crouchHeld: false }, PHYSICS.FIXED_DT);
    if (sim.player.y > shortMaxY) shortMaxY = sim.player.y;
    shortSteps++;
  }
  assert.ok(shortMaxY < maxY * 0.65, `Expected short jump apex < 65% of full, got ${shortMaxY}`);
});

test('jump input buffer fires immediately on landing', () => {
  const sim = new GameSimulation({ seed: 1002 });
  sim.startRun(false);
  sim.step({ jumpPressedEdge: true, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);

  // Advance until 0.05s before landing
  while (!sim.player.grounded && (sim.player.vy > 0 || sim.player.y > 0.3)) {
    sim.step({ jumpPressedEdge: false, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);
  }
  // Press jump slightly before touching down
  sim.step({ jumpPressedEdge: true, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);
  let relaunched = false;
  for (let i = 0; i < 30; i++) {
    sim.step({ jumpPressedEdge: false, jumpHeld: true, crouchHeld: false }, PHYSICS.FIXED_DT);
    if (sim.player.vy > 5.0) {
      relaunched = true;
      break;
    }
  }
  assert.equal(relaunched, true, 'Buffered jump should fire immediately upon landing');
});

test('crouch collider clears overhead cable tray and blocks standing under bar', () => {
  const sim = new GameSimulation({ seed: 2001, scenario: 'jump_crouch' });
  sim.startRun(false);

  // Spawn an overhead cable tray right in front of the player
  sim.resetRunState(2001);
  sim.phase = 'RUNNING';
  sim.spawnObstacle('cable_tray', 1.2);

  // Hold crouch as it passes overhead
  for (let i = 0; i < 40; i++) {
    const underBar = sim.obstacles[0]!.x > -0.4 && sim.obstacles[0]!.x < 0.4;
    // Release crouch while directly underneath — player must stay crouched until clear
    sim.step(
      { jumpPressedEdge: false, jumpHeld: false, crouchHeld: !underBar },
      PHYSICS.FIXED_DT
    );
    if (underBar) {
      assert.equal(sim.player.crouching, true, 'Player must stay crouched beneath cable tray');
    }
  }
  assert.equal(sim.phase, 'RUNNING', 'Crouching cleanly under cable tray must not crash');

  // Standing into overhead cable tray must crash
  sim.resetRunState(2002);
  sim.phase = 'RUNNING';
  sim.spawnObstacle('cable_tray', 1.0);
  stepSeconds(sim, 0.4, IDLE_INPUT);
  assert.equal(sim.phase, 'GAME_OVER', 'Standing into overhead cable tray must collide');
});

test('swept collision catches narrow fast canister without tunneling', () => {
  const sim = new GameSimulation({ seed: 3001 });
  sim.startRun(false);
  sim.speed = PHYSICS.MAX_SPEED;
  sim.spawnObstacle('canister', 0.45);
  stepSeconds(sim, 0.25, IDLE_INPUT);
  assert.equal(sim.phase, 'GAME_OVER');
});

test('initial 3-second grace period has zero hazards', () => {
  const sim = new GameSimulation({ seed: 4001 });
  sim.startRun(false);
  stepSeconds(sim, 2.95, IDLE_INPUT);
  const activeHazards = sim.obstacles.filter((o) => o.active && o.action !== 'pass');
  assert.equal(activeHazards.length, 0);
  assert.equal(sim.phase, 'RUNNING');
});

test('power-ups: credit once, shield absorption + expiry, boost multiplier, failover recovery', () => {
  const sim = new GameSimulation({ seed: 5001 });
  sim.startRun(false);

  // Credit collected exactly once
  sim.spawnPickup('credit', 0.6, 0.5);
  stepSeconds(sim, 0.2, IDLE_INPUT);
  assert.equal(sim.score.collectedCredits, 1);

  // Boost multiplies token accrual by 1.5x
  sim.spawnPickup('boost', 0.5, 0.6);
  stepSeconds(sim, 0.2, IDLE_INPUT);
  assert.ok(sim.powerups.boostRemaining > 5.0);
  assert.ok(sim.score.currentTokenRate >= PHYSICS.TOKENS_PER_UNIT_SPEED * sim.speed * 1.49);

  // Shield absorbs 1 obstacle hit and grants 0.75s invulnerability
  sim.spawnPickup('shield', 0.4, 0.6);
  stepSeconds(sim, 0.15, IDLE_INPUT);
  assert.ok(sim.powerups.shieldRemaining > 11.0);
  sim.spawnObstacle('crate', 0.5);
  stepSeconds(sim, 0.2, IDLE_INPUT);
  assert.equal(sim.phase, 'RUNNING');
  assert.equal(sim.powerups.shieldRemaining, 0);
  assert.ok(sim.powerups.invulnRemaining > 0.5);

  // Wait for invuln to expire, then test Failover Core recovery
  stepSeconds(sim, 0.8, IDLE_INPUT);
  sim.spawnPickup('failover', 0.4, 0.6);
  stepSeconds(sim, 0.15, IDLE_INPUT);
  assert.equal(sim.powerups.failoverBanked, true);
  const scoreBefore = sim.getDisplayScore();
  sim.spawnObstacle('battery', 0.45);
  stepSeconds(sim, 0.2, IDLE_INPUT);
  assert.equal(sim.phase, 'RUNNING');
  assert.equal(sim.powerups.failoverBanked, false);
  assert.ok(sim.powerups.invulnRemaining > 1.7);
  assert.ok(sim.getDisplayScore() >= scoreBefore);
});

test('pause freezes simulation and reboot resets all run state cleanly', () => {
  const sim = new GameSimulation({ seed: 6001 });
  sim.startRun(false);
  stepSeconds(sim, 1.5, IDLE_INPUT);
  const distBefore = sim.score.distance;

  sim.pause();
  assert.equal(sim.phase, 'PAUSED');
  stepSeconds(sim, 1.0, IDLE_INPUT);
  assert.equal(sim.score.distance, distBefore);

  sim.resume();
  stepSeconds(sim, 0.5, IDLE_INPUT);
  assert.ok(sim.score.distance > distBefore);

  sim.reboot(true);
  assert.equal(sim.phase, 'RUNNING');
  assert.equal(sim.score.distance, 0);
  assert.equal(sim.score.collectedCredits, 0);
  assert.equal(sim.powerups.shieldRemaining, 0);
});

test('all planned encounters are solvable over 120 seeds across speeds and biomes', () => {
  const speeds = [PHYSICS.START_SPEED, 10.5, PHYSICS.MAX_SPEED];
  const biomes = ['street', 'facility', 'lab'] as const;

  for (let seed = 1; seed <= 120; seed++) {
    const planner = new EncounterPlanner(seed * 7919);
    for (let sIdx = 0; sIdx < speeds.length; sIdx++) {
      const speed = speeds[sIdx]!;
      const biome = biomes[(seed + sIdx) % biomes.length]!;
      const enc = planner.planNextEncounter({
        elapsedSec: 45 + sIdx * 20,
        speed,
        biome,
        inBiomeSafeWindow: false,
        failoverBanked: false,
        hasShield: false,
        hasBoost: false,
        hasAgent: false,
      });
      const check = validateEncounterFairness(enc.obstacles, speed, 'none', 2.0);
      assert.equal(
        check.solvable,
        true,
        `Encounter ${enc.id} failed solvability on seed ${seed} speed ${speed}`
      );
    }
  }
});

test('pools remain strictly bounded over extended accelerated run', () => {
  const sim = new GameSimulation({ seed: 7070 });
  sim.startRun(false);
  // Grant persistent invuln to simulate an extended 180-second endurance run
  for (let sec = 0; sec < 180; sec++) {
    sim.powerups.invulnRemaining = 5.0;
    stepSeconds(sim, 1.0, IDLE_INPUT);
  }
  const stats = sim.getPoolStats();
  assert.ok(stats.activeObstacles <= stats.obstaclePoolCap);
  assert.ok(stats.activePickups <= stats.pickupPoolCap);
  assert.ok(stats.recycledObstacles > 30, 'Obstacles must recycle cleanly');
  assert.ok(sim.score.distance > 1500, 'Distance should accumulate across multiple biome cycles');
});

test('corrupted localStorage payload is handled safely without throwing', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  mem.set(STORAGE_KEY, '{not-valid-json');
  const recovered = loadPersistedData(mockStorage);
  assert.equal(recovered.bestScore, 0);

  recovered.bestScore = 12345;
  recovered.settings.muted = true;
  assert.equal(savePersistedData(recovered, mockStorage), true);

  const reloaded = loadPersistedData(mockStorage);
  assert.equal(reloaded.bestScore, 12345);
  assert.equal(reloaded.settings.muted, true);
});
