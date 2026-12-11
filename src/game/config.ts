export type BiomeId = 'street' | 'facility' | 'lab';

export type GamePhase = 'LOADING' | 'READY' | 'RUNNING' | 'PAUSED' | 'GAME_OVER';

export type QualityTier = 'auto' | 'low' | 'high';

export type ObstacleKind =
  | 'crate'
  | 'fan'
  | 'battery'
  | 'cable_tray'
  | 'trolley'
  | 'canister'
  | 'arch';

export type PickupKind = 'credit' | 'shield' | 'boost' | 'failover' | 'agent';

export interface GameSettings {
  muted: boolean;
  volume: number;
  quality: QualityTier;
  reducedMotion: boolean;
  highContrast: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  volume: 0.65,
  quality: 'auto',
  reducedMotion: false,
  highContrast: false,
};

/**
 * Shared gameplay and physics constants (all lengths in world units, times in seconds).
 * Tuned for fair, crisp Chrome-Dino-inspired arcade responsiveness.
 */
export const PHYSICS = {
  FIXED_DT: 1 / 120,
  MAX_WALL_DT: 0.1,
  MAX_CATCHUP_STEPS: 8,

  // Player collision proxy (feet at y = 0, centered at x = 0, z = 0)
  PLAYER_STAND_HEIGHT: 1.4,
  PLAYER_CROUCH_HEIGHT: 0.66,
  PLAYER_WIDTH: 0.62,
  PLAYER_DEPTH: 0.6,
  COLLISION_FORGIVENESS: 0.03,

  // Horizontal speed progression
  START_SPEED: 7.0,
  MAX_SPEED: 15.0,
  SPEED_GROWTH_PER_SEC: 0.045,

  // Vertical jump physics
  GRAVITY: 20.0,
  JUMP_VELOCITY: 7.6, // Peak rise = 7.6^2 / (2 * 20) = 1.444 units, air time = 0.76s
  JUMP_RELEASE_MAX_VY: 3.5,
  FAST_FALL_GRAVITY_MULT: 1.5,

  // Input feel helpers
  JUMP_BUFFER_SEC: 0.1,
  COYOTE_GRACE_SEC: 0.06,
  CROUCH_BLEND_SEC: 0.08,

  // Fairness & visibility
  MIN_PREVIEW_TIME_SEC: 1.3,
  INITIAL_GRACE_SEC: 3.0,
  BIOME_SAFE_SEC: 2.0,
  RECOVERY_WINDOW_SEC: 0.18,
  MIN_INPUT_WINDOW_SEC: 0.15,

  // Biome cycling distances (world units)
  FIRST_BIOME_DISTANCE: 250,
  NEXT_BIOME_DISTANCE: 300,
  CHUNK_LENGTH: 24,
  CHUNK_POOL_SIZE: 6,

  // Power-ups & protection
  SHIELD_DURATION_SEC: 12.0,
  SHIELD_POST_HIT_INVULN_SEC: 0.75,
  BOOST_DURATION_SEC: 6.0,
  BOOST_SCORE_MULTIPLIER: 1.5,
  BOOST_SPEED_MULT: 1.0, // Default no physical speed spike for steady reaction fairness
  FAILOVER_INVULN_SEC: 2.0,
  FAILOVER_CLEAR_RADIUS: 7.5,
  AGENT_DURATION_SEC: 8.0,
  AGENT_CLEAR_RANGE_MIN: 1.2,
  AGENT_CLEAR_RANGE_MAX: 6.0,

  // Scoring
  TOKENS_PER_UNIT_SPEED: 10,
  CREDIT_BONUS_SCORE: 25,
} as const;

export interface ObstacleSpec {
  kind: ObstacleKind;
  action: 'jump' | 'crouch' | 'pass';
  width: number;
  height: number;
  bottomY: number;
  topY: number;
  extraClosingSpeed: number;
  biomes: BiomeId[];
  agentEligible: boolean;
}

export const OBSTACLE_SPECS: Record<ObstacleKind, ObstacleSpec> = {
  crate: {
    kind: 'crate',
    action: 'jump',
    width: 0.8,
    height: 0.68,
    bottomY: 0,
    topY: 0.68,
    extraClosingSpeed: 0,
    biomes: ['street', 'facility', 'lab'],
    agentEligible: true,
  },
  fan: {
    kind: 'fan',
    action: 'jump',
    width: 0.72,
    height: 0.62,
    bottomY: 0,
    topY: 0.62,
    extraClosingSpeed: 0,
    biomes: ['facility', 'lab'],
    agentEligible: true,
  },
  battery: {
    kind: 'battery',
    action: 'jump',
    width: 0.84,
    height: 0.76,
    bottomY: 0,
    topY: 0.76,
    extraClosingSpeed: 0,
    biomes: ['street', 'facility', 'lab'],
    agentEligible: true,
  },
  cable_tray: {
    kind: 'cable_tray',
    action: 'crouch',
    width: 0.88,
    height: 2.38,
    bottomY: 0.92,
    topY: 3.3,
    extraClosingSpeed: 0,
    biomes: ['street', 'facility', 'lab'],
    agentEligible: false,
  },
  trolley: {
    kind: 'trolley',
    action: 'jump',
    width: 0.98,
    height: 0.78,
    bottomY: 0,
    topY: 0.78,
    extraClosingSpeed: 0,
    biomes: ['street', 'facility'],
    agentEligible: true,
  },
  canister: {
    kind: 'canister',
    action: 'jump',
    width: 0.65,
    height: 0.6,
    bottomY: 0,
    topY: 0.6,
    extraClosingSpeed: 1.1,
    biomes: ['street', 'facility', 'lab'],
    agentEligible: true,
  },
  arch: {
    kind: 'arch',
    action: 'pass',
    width: 0.6,
    height: 2.8,
    bottomY: 0,
    topY: 2.8,
    extraClosingSpeed: 0,
    biomes: ['street', 'facility', 'lab'],
    agentEligible: false,
  },
};

export const BIOME_ORDER: BiomeId[] = ['street', 'facility', 'lab'];

export const BIOME_LABELS: Record<BiomeId, { index: string; title: string; subtitle: string }> = {
  street: { index: '01', title: 'STREET', subtitle: 'Sakura Service Road' },
  facility: { index: '02', title: 'COMPUTE HALL', subtitle: 'GPU Infrastructure' },
  lab: { index: '03', title: 'WORKBENCH', subtitle: 'Miniature Electronics Lab' },
};

export const PALETTE = {
  uiBlack: '#0A0A0A',
  uiWhite: '#F5F5F5',
  uiCharcoal: '#201F1D',
  acidLime: '#DDEA4D',
  mutedOlive: '#99A22F',
  charcoal: '#212326',
  ivory: '#F0ECE5',
  gray: '#A1A4A9',
  lavender: '#C8C1D8',
  limeLed: '#A6E22E',
} as const;
