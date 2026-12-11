# DINO.RUN

A browser-based 3D side-view endless runner built with **Three.js**, **TypeScript**, **React**, and **Vite**. Guide the GMI Cloud collectible robotic dinosaur mascot through three seamlessly cycling environments—a sunlit Japanese neighborhood street, an industrial GPU compute hall, and a miniature electronics workbench—while jumping crates, sliding under overhead cable trays, collecting Compute Credits, and sustaining simulated `TOK/s` inference workloads.

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `3000` |
| `npm run build` | Build the production bundle into `dist/` |
| `npm start` | Serve the production game and X avatar endpoint on `PORT` (default `3000`) |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run test` | Run simulation and X avatar endpoint tests (`node:test` via `tsx`) |

### X profile photos on score cards

The GMI artwork and PNG download work without configuration. To enable **X profile photo**, set `X_BEARER_TOKEN` using your host’s secret settings, then run `npm run build` and `npm start` on a Node host. The lookup also works in Vite dev and preview when the secret is configured locally. A static-only deployment does not run the lookup endpoint. Never prefix the token with `VITE_`.

The server only requests public profile photos through the X API. API use may be billed. Set `X_AVATAR_LOOKUPS_PER_DAY` to cap lookups per server process (default 100; resets on restart), and configure a spending limit in the X developer console for deployed apps. **Share on X** opens a draft; players attach the downloaded PNG themselves.

---

## Controls

| Action | Desktop | Touch / Mobile |
| --- | --- | --- |
| **Start / Jump** | `Space`, `ArrowUp`, `W` (hold briefly for higher jump) | Tap **Jump** button or tap / swipe up on playfield |
| **Slide / Fast-Fall** | Hold `ArrowDown` or `S` | Hold **Slide** button or swipe down on playfield |
| **Pause / Resume** | `P` or `Escape` | Top-right Pause button |
| **Reboot (Game Over)** | `R`, `Space`, or `Enter` | **Reboot** button |
| **Mute Audio** | `M` | Top-right Mute button |

---

## Gameplay Mechanics

- **Single-Lane Side-View Precision**: Responsive variable-height jump with 120 ms jump buffer, 90 ms coyote grace, fast-fall slam, and an automatic head-clearance guard when crouching beneath overhead cable trays or rolling trolleys.
- **Three Seamless Modular Biomes**: Cycles continuously from **01 / Neighborhood Street** → **02 / Compute Hall** → **03 / Electronics Lab** → **01 / Neighborhood Street** with smooth sky, fog, lighting, and ambience crossfades.
- **Power-Ups & Pickups**:
  - **Compute Credits**: Collectible coins worth `+25` bonus score each.
  - **Redundancy Shield (12 s)**: Absorbs one hazard impact with brief recovery invulnerability.
  - **Inference Boost (6 s)**: Grants `1.5×` score and simulated `TOK/s` throughput.
  - **Failover Core**: Banked single-use automatic recovery on fatal impact, clearing nearby hazards.
  - **Agent Node (8 s)**: Floating companion drone that automatically intercepts one upcoming ground obstacle.

---

## Architecture

```text
src/
├── game/          # Pure, deterministic 120 Hz simulation (decoupled from Three.js & React)
│   ├── config.ts        # Physics constants, obstacle specs, biome metadata, palette tokens
│   ├── rng.ts           # Seeded Mulberry32 PRNG
│   ├── collision.ts     # Swept 2D interval AABB collision & overhead clearance checks
│   ├── spawn.ts         # Time-to-contact encounter planner & physics solvability validator
│   ├── score.ts         # Deterministic TOK/s workload & score accrual
│   ├── powerups.ts      # Shield, Boost, Failover Core, and Agent Node rules
│   ├── storage.ts       # Versioned localStorage persistence (dino_run_save_v1)
│   ├── simulation.ts    # Fixed-timestep runner state machine & bounded object pools
│   ├── input.ts         # Keyboard & playfield touch gesture controller
│   ├── Game.ts          # Orchestrator binding simulation, renderer, audio, and HUD snapshots
│   └── simulation.test.ts
├── render/        # Three.js PBR scene, articulated mascot, props, biomes, particles
│   ├── materials.ts     # Procedural CanvasTextures, PBR materials, emblem texture loading
│   ├── character.ts     # Multi-part articulated robotic Dino mascot rig
│   ├── animator.ts      # Procedural idle, run, jump, slide, and crash animations
│   ├── props.ts         # Multi-part obstacle and power-up 3D meshes
│   ├── effects.ts       # Zero-GC pooled InstancedMesh particle system
│   ├── world.ts         # Modular chunk streamer & interpolated prop synchronization
│   ├── renderer.ts      # WebGLRenderer, RoomEnvironment IBL, camera rig, lighting crossfade
│   └── biomes/          # street.ts, facility.ts, lab.ts
├── audio/         # Procedural Web Audio synthesizer (SFX + subtle biome ambience)
└── ui/            # Thin React HUD, Ready/Pause/Game Over/Settings overlays & mobile buttons
```

### Inspection Query Parameters

- `?autostart=1` — Skip the Ready screen and launch directly into a run.
- `?biome=street|facility|lab` — Start in a specific environment.
- `?seed=<number>` — Deterministic PRNG seed for reproducible obstacle layouts.
- `?preview=character` — Open the character turnaround showcase with pose and view controls.

---

## Physics & Difficulty Tuning Guide

All core tunables live in `src/game/config.ts`:

- **Jump Arc**: Adjust `GRAVITY` (`35.0`), `JUMP_VELOCITY` (`13.2`), `JUMP_CUT_MULTIPLIER` (`0.52`), and `FAST_FALL_GRAVITY` (`68.0`).
- **Forgiveness Windows**: Adjust `JUMP_BUFFER_SEC` (`0.12`), `COYOTE_TIME_SEC` (`0.09`), and `GRACE_PERIOD_SEC` (`3.0`).
- **Speed Curve**: Adjust `BASE_SPEED` (`7.2`), `MAX_SPEED` (`14.8`), and `SPEED_RAMP_PER_SEC` (`0.085`).
- **Encounter Pacing**: Adjust `BIOME_DURATION_SEC` (`38.0`), obstacle hitboxes in `OBSTACLE_SPECS`, and time-to-contact spacing in `src/game/spawn.ts`. After changing physics or spacing, run `npm run test` to verify the 120-seed physics solvability suite still passes.

---

## Asset Provenance & Licensing Notice

- **Independent Implementation**: Inspired conceptually by the classic Chrome Dino runner and the side-view 3D spirit of [`Priler/dino3d`](https://github.com/Priler/dino3d) (GPL-3.0). **Zero code, models, shaders, or assets were copied from `Priler/dino3d`**; all simulation logic, procedural 3D geometry, materials, audio synthesis, and UI are implemented independently from scratch.
- **Brand Concept Showcase**: Uses the supplied GMI Cloud pixel emblem assets (`public/assets/aistudio/emblem-white_9a00784a.png`, `public/assets/aistudio/emblem-black_bba6d805.png`) and visual direction from the project brief. Simulated `TOK/s` readouts and Compute Credits are purely fictional arcade score counters with no real-world monetary value or official endorsement implied.
