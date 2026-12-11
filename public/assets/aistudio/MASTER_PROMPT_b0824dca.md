# DINO.RUN // Master implementation prompt

**Role:** You are the autonomous lead game developer, technical artist, gameplay engineer, QA engineer and UI designer. Build the complete playable game in the provided workspace. This is a build instruction, not a request for another proposal, a moodboard, a static landing page, or a video. Work through the phases below, run the project, test it, inspect actual browser screenshots, and improve the result until the acceptance criteria are met. Use the attached assets locally. Do not stop after scaffolding. Do not ask for routine approvals; make sensible technical decisions within this specification and record any unavoidable deviations. Never claim a test or visual inspection was performed if it was not.

## 1. The game, in one sentence

DINO.RUN is a polished browser-based 3D endless runner starring a toy-sized robotic dinosaur with an ivory skull, black GMI cap, translucent lavender electronics-filled body and subtle lime LEDs, running left to right through grounded Japanese streets, GPU infrastructure and a miniature electronics lab. Jump and duck to keep the simulated AI workload running. Collect fictional compute credits and use infrastructure-themed power-ups. The play loop is the simplicity of Chrome Dino, not the lane-switching of Subway Surfers. The visual treatment is stylized realism with anime-inspired animation and atmospheric, contemporary environments. All gameplay geometry, lighting, characters and props must exist in a real interactive Three.js scene.

Working title is DINO.RUN; this is a GMI Cloud-inspired concept, not a representation of an officially commissioned or endorsed product. Do not imply company approval, real credit redemption, real benchmarking, or that the game connects to a live cloud account.

## 2. Read these references before writing code

- Gameplay inspiration: https://github.com/Priler/dino3d
- Live reference: https://priler.github.io/dino3d/ (high-quality demo); https://priler.github.io/dino3d/low.html (low-quality demo).
- Brand and business reference: https://www.gmicloud.ai/en and https://www.gmicloud.ai/en/company/about
- Three.js documentation: https://threejs.org/docs/ and https://threejs.org/examples/
- Vite: https://vite.dev/guide/ ; Playwright: https://playwright.dev/docs/intro ; Vitest: https://vitest.dev/guide/

Priler/dino3d is a Three.js/WebGL experiment with voxel artwork and unpolished legacy code. Its repository is GPL-3.0. Study its gameplay and presentation, but implement independently using modern Three.js and TypeScript; do not copy or import its source, voxel art, sounds, textures or models. If you deliberately change to a derivative/fork approach, stop and flag licensing implications rather than silently combining code. No upstream source is bundled. The GMI official site describes GPU compute, inference, orchestration and agent runtime; use these themes rather than insurance. Do not copy corporate performance claims into gameplay.

### Reference priority (mandatory)

1. This specification controls all behavior, camera, dimensions and scope.
2. `assets/final/05-side-view-gameplay.png` controls game composition and HUD placement; it is concept art, not a screen to implement literally.
3. `assets/final/01-character-turnaround.png` controls character appearance, proportions and animation poses. `assets/original/01-mascot-street.webp`, `02-mascot-lab.webp`, and `03-mascot-side.webp` preserve the original mascot identity and clarify its anatomy.
4. `assets/original/04-brand-emblem.webp` is the authoritative emblem. `assets/derived/emblem-white.png` and `emblem-black.png` are ready-to-use transparent crops from it. Do not redraw the mark from AI-generated lettering or substitute a generic C.
5. `assets/final/02-japanese-street.png`, `03-gpu-facility.png`, and `04-electronics-lab.png` define materials, objects, ambience and environmental design, **not camera or track layout**. They depict a more frontal perspective and sometimes multiple lanes; do not implement those features. Convert all three environments into one continuous side-view running corridor.
6. `assets/final/06-props-and-pickups.png` defines the look of the hardware obstacles and power-ups. Dimensions, behavior and collision rules in this prompt override captions in the sheet.
7. `assets/archive/` preserves the previous rejected neon iteration for completeness. Do not use these files to guide the final world, palette, shaders, gameplay or signage. The earlier cloud/insurance concepts are specifically rejected.

Inspect the actual images using your image-capable tools. If your coding environment cannot see images, read the descriptions here and use local references as available; report this limitation. Concept sheets contain generated text, approximated logos and imagined facilities. They are NOT official GMI brand guidelines, texture atlases, 3D models or true screenshots. Do not put entire concept art images on a plane, use them as a background, or treat the render as playable. The only supplied production-ready image-like asset is the extracted emblem; you must create the 3D scene and materials yourself.

## 3. Non-negotiable scope and priorities

- P0: independently playable single-path runner, excellent recognizable mascot, one complete Japanese street biome, responsive jump/crouch, fair collision/spawn logic, functional HUD/restart/pause, deterministic tests, local high score and mobile controls.
- P1: two additional complete biomes, seamless transitions, four power-ups and compute tokens, subtle sound, animation, performance controls, accessibility, screenshot-based visual QA. Finish P0 before expanding; all P1 features are required for the full deliverable.
- P2: optional agent companion pickup, daily seeded local challenge, additional background props, more animation variants. Do not sacrifice P0/P1 to add these. No real AI agent or cloud API is needed.
- Do not add multiplayer, accounts, payments, backend, loot boxes, a real token economy, open-world exploration, lane changing, combat, or mandatory external AI services.
- Do not deliver placeholder primitive mascot geometry, a flat sprite, a broken 3D demo, procedural box city without detail, or a screenshot disguised as a game.
- No mandatory Blender dependency. Build assets with custom Three.js BufferGeometry, LatheGeometry, ExtrudeGeometry, TubeGeometry, bevels, mesh groups, procedural textures and locally generated GLB as appropriate. If a 3D tool is already available, use it only if it improves quality and the resulting assets are local, properly attributed and reproducible. No paid service or key should be necessary.

## 4. Engineering stack and project structure

Use Vite, TypeScript (strict), Three.js, standard HTML/CSS for responsive overlays, Vitest for pure game logic, Playwright for browser tests. Prefer the installed package manager; use npm if starting from scratch. Pin compatible versions via a committed lockfile. Consult documentation for the installed Three.js version and use current APIs; no obsolete examples copied from the legacy repo. Use WebGLRenderer, not an experimental WebGPU-only path. Web Audio API or local generated audio for effects. No server, no runtime CDN dependency, no external font requirement. If a framework is already set up, preserve it where sensible, but isolate rendering and simulation from UI re-renders.

Suggested layout (adapt paths to existing workspace, preserve responsibilities):

```text
src/
  main.ts
  game/
    Game.ts              # lifecycle and orchestration
    config.ts            # typed tunables, shared dimensions
    simulation.ts        # fixed-step state and updates, no Three.js
    input.ts             # keyboard/pointer/touch intents
    collision.ts         # pure swept collision logic
    spawn.ts             # seeded encounter planner and validation
    score.ts             # deterministic score and modifiers
    powerups.ts          # pickup effects and timers
    rng.ts               # seeded PRNG
    storage.ts           # versioned safe local persistence
  render/
    renderer.ts         # quality, lights, camera, resizing
    character.ts        # mesh factory and rig
    animator.ts         # state blending, procedural animation
    materials.ts        # shared PBR, textures and color tokens
    props.ts            # obstacle and pickup mesh factories
    world.ts            # chunk pool and lifecycle
    biomes/street.ts
    biomes/facility.ts
    biomes/lab.ts
    effects.ts          # bounded particle pools, fog, motion cues
  audio/
  ui/
  styles/
public/assets/           # only actual runtime assets, not all concept boards
 tests/                  # unit and browser tests
```

Do not expose heavy concept images as runtime downloads. Keep the reference folder outside the shipped public directory where possible. Provide `npm run dev`, `npm run build`, `npm run preview`, `npm run typecheck`, `npm run test` and `npm run test:e2e`. Commit no keys, credentials or generated dependency folders. Do not overwrite unrelated files if the workspace already contains a project.

## 5. Art direction: grounded, tactile, cinematic

The character should look like a real collectible toy filmed in a thoughtfully art-directed real-world location. Anime influence comes from the clean silhouettes, expressive motion, careful color design, environmental composition and atmospheric depth, not thick black outlines on everything. Use moderate stylization and simplified mesh detail where it matters for rendering. Materials must have meaningful roughness, edges, contact shadows, and proportions. Contemporary Japan and industrial equipment, no holographic skyscrapers, sci-fi skyways, RGB streets, glowing roads, or oversaturated magenta/cyan.

### Palette (project design tokens, not verified brand standards)

- Brand/UI black #0A0A0A, off-white #F5F5F5, charcoal #201F1D, acid lime #DDEA4D, muted olive #99A22F.
- Character material colors from the revised concept: charcoal #212326, warm bone ivory #F0ECE5, gray #A1A4A9, subtle shell lavender #C8C1D8, small lime LED #A6E22E.
- Natural wood, concrete, asphalt, foliage, blossom pink, blue-gray distant hills, silver metal. Use natural hues across the environment, not a monochrome branded universe. Lime is an accent, not the main light source. Use practical white lights, restrained emissive signage, no full-screen bloom wash.
- Typography: clean technical sans-serif and mono numerals; use local licensed Geist/Geist Mono only if available, otherwise system sans and monospace. No need to download proprietary brand fonts.
- Place branding selectively: cap, chest screen, one or two infrastructure signs per chunk, compute credit and equipment labels. Prefer the exact supplied emblem. No logo repetition on every building, pavement tile and prop.

### Camera and composition (strict)

World coordinate convention: X = forward (right), Y = up, Z = depth. The player remains around world X=0 while world objects move toward negative X, or implement equivalent camera-relative scrolling. The playable lane is centered at Z=0; no lateral movement. Camera is near `(5, 3.4, 12)` looking toward `(4, 1.35, 0)` as a starting point; adjust toward a near-perpendicular side view. Orthographic camera preferred, with vertical span around 5.5–6.5 units on desktop, enough to see the entire jump; alternatively a long focal length perspective camera with restrained parallax. Anchor the mascot roughly 23–28% from screen left, feet around 68–78% screen height; obstacles enter from the right. At least 1.3 seconds of actionable preview at maximum speed on every supported viewport. Widen horizontal visible range on small screens or cap speed using the actual visible distance to satisfy reaction time. Do not allow UI or foreground objects to obscure the player or the running lane. Small camera damping, no free orbit in normal play. Render 3D perspective/depth through foreground, middle-ground and background layers; all move at appropriate speeds. Actual world mesh motion should create parallax. No camera cuts while an obstacle is approaching. Optional shake is minimal and reduced-motion settings disable it.

## 6. Build the character properly

Use the final turnaround sheet and original close-up. Target standing height 1.45 game units (art mesh may be slightly taller due to cap, collider described below). Establish a fixed reference pose and compare front, side, back and three-quarter browser debug views before building other systems. Make the skull roughly 45–50% of total visual height, compact torso 25–30%, short legs and chunky feet; preserve the snout, tail and chibi silhouette. Character should read at 130–230 pixels tall in the normal desktop camera.

- Skull: large rounded ivory cranium merging into a projecting rounded T-rex snout; two genuine irregular dark eye cavities (use sculpted inset surfaces or custom cutout-like geometry, never floating eyeball spheres), paired small nostrils, dark mouth cavity, separate curved hinged jaw, 6–10 small rounded triangular teeth on upper/lower edges as appropriate. Friendly not horror. Sculpt with custom profiles, lathe/extruded curves, merged surfaces and beveled details. Avoid snowman-like stacked spheres and overly angular block mesh. Bone matte roughness ~0.6, mild subtle texture. The snout must project and remain readable in profile.
- Cap: charcoal fabric crown, 5–6 subtle panel seams, brim curving over the snout, rear strap and buckle. Use a curved crown surface and extruded/curved brim with real thickness. Apply the white emblem as a tightly placed texture/decal facing outward, no black rectangular background, and avoid z-fighting.
- Body: compact rounded transparent molded shell tinted faint lavender. Visible dark chassis, chest PCB, central rectangular chip panel with original white emblem, rows of fine gold pins, a few capacitors, board traces, cables and small lime status LEDs. Layer clear outer shell over actual inner geometry. A darker internal mechanical spine and shoulder/hip pivots should support limbs. Small rounded hands with finger indications, chunky feet with two or three ivory toe pads, mechanical joints and curved tapered tail with visible wire or spine. Maintain consistent design on back and sides.
- Material recipe: MeshStandardMaterial for skull, fabric, steel and board; MeshPhysicalMaterial for selected shell pieces (roughness 0.16–0.3, transmission ~0.7–0.9, thickness 0.08–0.15, IOR ~1.45, low saturation). Ensure environment reflections via locally generated environment map or RoomEnvironment/PMREM. Manage transparency sorting by limiting nested transparent surfaces; use low-cost tinted transparent/opaque shell alternative if transmission is too expensive. Do not let transparency erase the silhouette. Shared materials and geometry; no per-frame allocations. Target fewer than ~90 renderable mesh parts for the mascot, merge static details where practical.
- Rig hierarchy: root -> pelvis/torso -> neck/head -> jaw/cap; shoulder -> elbow -> hand; hip -> knee -> foot; tail base -> middle -> tip. Keep local pivots correctly located; left/right limbs can move independently. Root visual bob does not modify collision bounds. Use animation curves, interpolated pose targets or AnimationMixer if using a rigged GLB.

### Animation states

Idle: breathing, slight head tilt, tail wave, occasional LED pulse. Run: alternating legs with grounded contact, opposing arm swing, pelvis bounce 0.035–0.07 units, slight forward lean, head counter-rotation, delayed tail follow-through. Cadence scales with running velocity; avoid foot skating. Jump: quick anticipation (visual only; never delay input response), push-off, airborne tuck, apex, landing compression and recovery. Crouch/slide: lower pelvis and head to fit low-clearance collider, tuck arms, extend tail, add short dust skid; blend quickly (~0.08 s) and stand only when clear. Air crouch can fast-fall, then continue crouching if held. Impact: brief squash, harmless sparks, stumble, LED flicker, power-down; no gore. Reboot: short power-up, restore neutral pose. Blend between animations, use secondary motion and subtle anime exaggeration, and keep collision timing separate from visual timing. Idle, run, jump, slide and crash must be visibly distinct. Provide a dev-only character preview with orbit/pose switches; not part of normal gameplay.

## 7. Simulation and inputs

Use a pure deterministic simulation with fixed timestep 1/120 s (1/60 acceptable only if swept collision and tests are robust). Render interpolation between previous/current transforms. Drive by requestAnimationFrame; clamp wall-clock delta to 0.1 s and limit catch-up steps to avoid spiral; reset accumulator on visibility resume. Pause when document hidden or window loses focus. All gameplay timers count simulation time only. No frame-rate-dependent scoring, spawning, movement or animation logic. Keep simulation and rendering decoupled. Seed RNG for encounter planning; use a separate RNG stream for visual decoration so quality settings do not alter gameplay.

### State machine

`LOADING -> READY -> RUNNING <-> PAUSED -> GAME_OVER -> READY/RUNNING`. Optional `RECOVERING` for failover. `READY` shows idle mascot and concise controls. First jump input or Start begins run and jumps (or a Start button begins without a jump). `RUNNING` updates movement, score and pickups. `PAUSED` freezes all sim timers and audio. `GAME_OVER` freezes score, displays final statistics and Reboot, plays short visual crash; restart clears all old run state, chunks, collisions, timers, power-ups, input holds and particles, while preserving settings and best score. Avoid double starts and multiple animation loops. Handle WebGL context loss with a clear recovery UI.

### Input contract

Desktop: Space / ArrowUp / W = jump; ArrowDown / S = hold crouch; Escape / P = pause/resume; R = reboot on game over (during play require pause confirmation or disable). M = mute. Touch: large separate Jump and Slide controls or tap playfield to jump, downward swipe or hold dedicated slide button to crouch. Release on pointerup/pointercancel, blur and visibility change; no sticky controls. Use pointer capture as needed. Prevent browser scroll only on actual playfield/active game keys, not across entire document. Ignore key repeat for jump; input edge plus held flag. Never double-jump. Buffer jump 0.10 s, allow up to 0.06 s ground contact grace if needed. Jump while crouched only when head clearance permits. If standing under a bar would collide, keep crouched until clear. Keep pause/restart keyboard-accessible and use actual buttons with ARIA labels.

### Initial physics tunables (all world units)

| Parameter | Initial value |
|---|---:|
| Player standing collider height | 1.40 |
| Player crouch height | 0.66 |
| Collider X width | 0.62 |
| Collider Z depth | 0.60 |
| Starting speed | 7.0 units/s |
| Normal max speed | 15.0 units/s |
| Speed growth | 0.045 units/s per running second |
| Gravity | 20 units/s² |
| Jump launch velocity | 7.6 units/s |
| Max jump rise | about 1.44 units |
| Full airborne duration | about 0.76 s |
| Jump release | cap positive vy at 3.5 units/s |
| Fast fall when crouch held airborne | gravity x1.5 after apex |
| Minimum action preview | 1.30 s |
| Initial grace period | 3 s (no hazards) |

Integrate vertical velocity with semi-implicit Euler; clamp foot position to floor and reset vy on landing. Root collision origin is at the feet. World movement = speed*dt; distance accumulates that amount. No uncontrolled fall below ground. Initial obstacle heights/widths below must remain reachable at all speeds, including variable jump height. Derive final tuning from tests and playtesting, not aesthetic guesses. Record changed values in config and README. The player can fail a short jump when a full jump is required; all patterns must be beatable with intentional controls.

### Collision

Maintain dedicated collision proxies, not visual mesh bounding boxes (tail, teeth and cap are decorative). Use X/Y intervals and optional Z overlap. Sweep relative X movement from previous to current positions at fixed step; test Y at interval crossing (or conservative substeps) so fast narrow obstacles cannot tunnel. Use small forgiveness margin (~0.03 units) for edge contacts and consistent inclusive/exclusive overlap policy. Ground obstacles start at y=0 and must be cleared by feet; overhead barriers have a solid Y interval from lower clearance to upper height. Standing must hit them, crouch must fit. Do not let jump over an overhead-only obstacle unless explicitly intended; its upper collision extent should exceed the maximum possible top of the player. Gate frames are decorative outside lane. Rolling obstacles move toward player faster and have swept bounds. Pickup collision is generous and non-lethal; each pickup and obstacle can trigger at most once. Handle simultaneous events deterministically by time of impact, then pickup before hazard on exact ties. Shield consumption removes or disables only the collided obstacle and grants 0.75 s protection to avoid repeated same-frame hits. Failover clears the immediate unsafe area, resets vertical pose on ground, grants 2 s invulnerability, and preserves run score. Test all these cases.

## 8. Obstacles, collectibles and fairness

Every hazard must be recognizable from its silhouette and contrast before the player reaches it. Color is a secondary cue; use shape and hazard stripes for low clearance. Never spawn a mandatory shield gate or unavoidable wall. Never spawn an obstruction in the background that looks like a lane hazard unless clearly separated.

| Obstacle | Action | Initial collision dimensions / behavior |
|---|---|---|
| Street wooden crate / GPU shipping case | Jump | width 0.65–0.95, height 0.50–0.78 |
| Low fan / heat sink | Jump | width 0.55–0.85, height 0.45–0.70; guarded fan rotates |
| Battery module / toolbox | Jump | width 0.65–1.0, height 0.65–0.85 |
| Cable tray / low scanner bar | Crouch | width 0.7–1.0, bottom y=0.92, collision top >=3.1 |
| Maintenance trolley | Jump | width 0.85–1.10, height <=0.85; wheels spin |
| Rolling compute canister | Jump | width 0.65, height 0.60, extra closing speed <=1.2; telegraphed |
| Scanner/checkpoint arch | Pass through | visual frame outside lane, no collision; checkpoint feedback |

Do not make the cable barrier a ground-level wall; render overhead cables raised above the crouch route, with supports outside the collision lane. Avoid the concept sheet's misleading low obstacle wording. Props shown in the concept boards must be rebuilt with bevels, corner guards, vents, bolts, handles, rails, grilles, labels, rubber and metal details. Use believable industrial design, small lime stripes, not glowing magic objects.

### Spawner algorithm

Plan encounters by **time-to-contact**, not a constant world-space gap. Start with single hazards at intervals 2.1–2.7 s; gradually reduce to 1.35–1.9 s at max difficulty, never below a validated action recovery window. In the first 20 seconds, prefer ground hazards and introduce the first crouch in isolation with a clear cue. After 30 seconds allow alternation; later add rolling props. Generate from a seeded catalogue of encounter patterns, not arbitrary independent random positions. For each candidate use expected velocity (including growth/boost/rolling speed), collision width, jump trajectory, crouch transition, input buffer, previous encounter's exit and next one's entry. Validate reachable paths using the same physics at fixed step, trying plausible jump onset/release and crouch action windows with a safety margin. Require at least one solution and preferably >=0.15 s usable input onset window for every mandatory action. Ensure a full jump can land before a mandatory duck when needed; enforce at least 0.18 s grounded recovery between conflicting actions. Validate at minimum/maximum speeds, narrow viewport speed cap, boost and biome transitions. If rejected, retry a bounded number of times then place a safe gap. Ensure obstacle preview >=1.3 s from visible right edge for the fastest closing speed. Spawn offscreen far enough ahead. No collision before player can see a hazard. During the first 2 seconds after a biome boundary keep a safe region or simple isolated encounter. Object pool obstacles and pickups, recycle only after completely offscreen. Add debug seed, hitboxes and encounter trace in dev only. Never require power-ups to solve a pattern.

### Pickups and scoring

- Compute credit: physical coin/chip with a dark face, exact emblem and subtle lime rim. Rotate slowly, hover 0.08 units. Place at running height or along a reachable jump arc; not inside hazard collision. +25 simulated score, +1 credit count. These are fictional and cannot be redeemed. Place small groups between encounters, with occasional jump reward arcs.
- Redundancy shield: one hit absorbed, expires after 12 seconds, one active shield max; pickup refreshes duration. Show discrete shield indicator and restrained outline around character, not huge glow.
- Inference boost chip: +50% token processing score multiplier for 6 seconds. Optional speed increase capped at +10% only after spawn planner handles it; default no physical speed change, despite the concept sheet's speed label. Do not unexpectedly shorten hazard reaction time. Show timer and subtle motion cue.
- Failover core: bank one recovery (max one), persists until used or run ends. On fatal collision, recover with short invulnerability and clear near hazards, no duplicate score. Rarer than shield.
- Optional agent node (P2): companion clears one upcoming eligible ground obstacle within 8 seconds; never call a real API. Keep it visually separate from shield.

Pickup planning: first credit within 4–8 s; first shield after 15 s; cooldown for major power-ups 18–30 s; failover after 45 s and rarely; deterministic randomness and no payment. No overlapping pickups or forcing a power-up to progress. Score is `floor(simulatedTokens) + 25 * collectedCredits`, with token accrual `10 * speed` per simulated second, multiplied by boost. Keep fractional token accumulator; UI displays integer score. Peak throughput = max simulated token rate, shown as fictional `TOK/s` rather than real measured TFLOPS. Distance in game units or fictional metres, elapsed run time, collected credits and personal best. Avoid representing simulated stats as GMI benchmarks. Store best score and settings locally with versioned JSON, validation and try/catch; no network. Persist best at game over or when exceeded (throttled), not per frame. No external leaderboard.

## 9. World and biomes

Create modular chunks roughly 24 units long, with floor seam-free and playable path at y=0. Pool a bounded set of chunks: at least one behind camera and sufficient ahead to exceed preview distance plus spawn margin; practical starting pool 5–7. Recycle by translating relative X, avoid visible pop-in. Use seeded variations for buildings and props, independent of obstacle seed. The street, data center and workbench are stylized locations in the same fictional mascot world. Keep Dino's gameplay unit scale and collider unchanged; adjust background object scale (lab objects intentionally oversized) and use a thematic transition so this does not look like accidental resizing. Visual layers: ground lane width ~2.5 units, midground architecture beyond Z=-1.5, distant scenic layers behind, foreground details outside playfield only. Give each biome distinct lighting, architecture, audio and silhouette; do not merely recolor the same boxes.

### A. Japanese street (first priority)

References: final 02 and 05. Late morning/afternoon, quiet neighborhood in spring. Use at least 4 distinctive facades with actual window frames, recessed doors, tiled roof forms, wooden slats, concrete walls, small noren fabric signs, balconies, air conditioner units, utility poles, cables with catenary curves, vending machine, bicycle silhouette, plants and curb/drain geometry. Build material textures procedurally via CanvasTexture or generated local images; asphalt mottling, road markings, stone curb seams and weathered wood. One or two subtle GMI signs, a maintenance van or utility cabinet in background. Stylized cherry blossom branches and bounded instanced petal particles (not constant snowstorm), gentle foliage and banner wind, distant hills and sky gradient from physically plausible lighting. No bright neon towers, no oversized logos everywhere. The lane is a continuous horizontal sidewalk/service road. Street obstacles are crates, service cables and low carts. Provide both broad facade rhythm and close detail; include variation in roofs, doors and window lights.

### B. GPU infrastructure facility

Reference final 03, translated to side view. Transition from street through a service entrance/loading area. Tall black rack cabinets with modular server trays, mesh/grille textures, rails, subtle status lights and row labels. Industrial concrete/epoxy floor, cable trays, overhead pipes, cooling ducts, structural columns, fluorescent strips and service signage. Create rack mesh factory with instanced vent rows, LEDs and repeated handles; vary blank bays and active equipment. A few real-looking cooling fans with guards, spinning blades, shipping cases, battery racks and maintenance trolley. Back rows give depth; use pale industrial lighting with cool shadow tint, no space-station beams. Floor markings and overhead hazard clearance signs should be legible. Safety yellow can appear naturally alongside restrained GMI lime. Airflow dust/faint mist near cooling equipment only, not across the entire lane.

### C. Miniature electronics lab

Reference final 04, translated to side view. Dino appears toy-sized on an ESD workbench mat; surrounding real-world objects appear oversized: keyboard rows, motherboard with etched traces, PCBs, heatsink fins, GPU card with fan housings, USB ports, solder spool and iron stand (decorative), screwdrivers, mugs, cables and monitor stands. Use layered real 3D components, not flat image boards. Background monitors show fictional simple charts and labels `COMPUTE`, `INFERENCE`, `AGENTS`, no live data. Warm task lamps with soft shadows, muted wood and gray rubber mat, restrained lime accents. Obstacles: small toolkit box, fan, heatsink, cable arch; maintain established collision dimensions. Transition from facility through a repair/workbench-themed chunk, then loop to street through a stylized diorama doorway or workshop loading exit; fade/match cut lighting only in safe zones without interrupting the run.

### Progression

Cycle street -> facility -> lab -> street; trigger first change around distance 250 units, subsequent changes every ~300 units (tunable). Use 1–2 transitional chunks plus gradual light/fog/audio crossfade over 3–5 seconds, never teleport current obstacles. Keep score, speed, power-up timers and RNG running. New cycle increases variety within validated limits, not endless unbounded speed. Add subtle area title (`01 / STREET`, `02 / COMPUTE HALL`, `03 / WORKBENCH`) during safe transition. On first release, implement all three complete distinct environments before claiming complete.

## 10. Rendering, effects and audio

Use physically based light/materials, sRGB output and appropriate tone mapping (ACESFilmic or AgX if supported by installed version). Directional sun/area-like fixtures plus ambient/hemisphere and environment reflections. One main shadow caster with tightly fitted shadow camera around playable foreground; soft shadows, contact grounding (blob shadow fallback), avoid expensive lights per server. Fog for depth, not gameplay obstruction. Indoor lighting and outdoor sky differ. Optional restrained SSAO or bloom only if performance permits; no strong depth-of-field on player/hazards, no motion blur that hides them. Favor good meshes, textures and composition over postprocessing tricks.

Animate fans, small LEDs, cables/flags, petals and distant machinery via shared time uniforms or pooled updates. Wind affects environment and tail subtly, not jump physics. Use bounded particles for foot dust, pickup flash, impact sparks and petals; avoid allocating each frame. Keep effects low saturation. No screen flash above safe levels; reduce-motion setting reduces particles, camera shake, parallax flourishes and optional effects without altering collision speed.

Audio: optional ambient street breeze, facility hum and lab room tone, plus short footstep/landing, jump, pickup, shield, impact and reboot sounds. Use Web Audio synthesized or locally licensed assets; no copyrighted commercial music. Audio unlock on user gesture, mute/volume persisted, suspend on pause/hidden, crossfade biome ambience. No automatic loud music. Provide useful feedback even with sound off.

## 11. UI and flow

Keep game fullscreen in browser (not necessarily OS fullscreen), canvas behind DOM overlay. Clean editorial black/off-white technical UI with lime accents, crisp numerals, simple geometry and minimal chrome. No giant website header or hero CTA covering the playfield. Match `05-side-view-gameplay.png` composition but remove concept-board captions, always-visible reboot button and faux TFLOPS statistic. No gradient-heavy glassmorphism. Use small top-left emblem + DINO.RUN, top-right score and personal best, optional smaller fictional token rate and credits, pause/mute controls. During gameplay hide start instructions after first successful jump/crouch. A small status bar shows active shield/boost timer and banked failover only when active. HUD values update at 10–15 Hz, not on every sim step. Keep screen reader announcements for state changes only, not every score tick.

Ready screen: character visible idling, title, brief `Keep the workload running`, Start, controls and best score. Do not put a static illustration over the canvas. On pause: Resume, Restart (confirm loss of run if necessary), Settings, Exit to Ready. On game over: `SYSTEM OFFLINE`, score, best, tokens, credits, time, distance, Reboot button, optional copy/share text via local clipboard; no external sharing integration needed. On record: small `NEW PEAK` indicator. Settings: sound, quality Auto/Low/High, reduced motion, accessible contrast. Mobile portrait: keep playfield unobstructed and visible; adjust camera and speed cap; place large touch controls below or in lower safe area. Landscape desktop/mobile: maintain side-view frame. Use safe area insets and responsive typography. If viewport is extremely narrow, offer rotation suggestion without blocking play if safe reaction-time cap works. Buttons minimum 44px touch area, focus rings, keyboard navigation, clear labels. On WebGL failure display a helpful message rather than blank screen.

## 12. Performance budgets and reliability

Target stable 60 FPS at 1080p on mainstream desktop, playable 30 FPS on modest mobile; targets must be measured when tooling permits, not guaranteed. Cap DPR at 1.5–2 on high, 1 on low; auto quality based on sustained frame time with hysteresis, never change gameplay physics. Start with desktop draw calls <=200–250, triangles <=300k–450k visible, mobile <=120 draw calls and <=150k triangles; adjust after profiling. Instance repeated rack trays, lights, foliage, bolts, roof tiles and background props; share geometry/materials, merge static groups, use texture atlases and bounded pools. Frustum cull, limit shadow casters and disable expensive transmission/post FX in low tier; use simple fallback shell. Limit particle pool, recycle chunks and objects, avoid traversing all meshes per frame. Use reusable vectors and arrays. No unbounded texture cache, event listeners, timers or audio nodes. Properly dispose on teardown/context recovery. Test multiple reboots and a 10-minute simulated or accelerated run for stable pool counts; record actual profiling environment and results. Target modest production bundle and initial loading; do not ship concept images, unused dependencies or massive GLBs. If custom assets become large, compress appropriately; never require external requests after load to play.

## 13. Implementation order (execute, not merely describe)

### Phase 0: inspect and plan
- [ ] Read the prompt, asset manifest and all final/original images. Inspect upstream gameplay if network available; record observed mechanics and GPL restriction in README. If no network, use the specification.
- [ ] Inspect existing workspace and tooling. Set up Vite/TypeScript/Three.js and test scripts if not already present. Make a concise local TODO/implementation plan, then execute it.
- [ ] Establish config, coordinate conventions, seeded RNG, state machine, and game/debug entry points. Create a minimal render scene and verify actual WebGL in browser.

### Phase 1: character and camera vertical slice
- [ ] Build the character rig and materials from references, with exact emblem and detailed face/teeth/cap. Create debug front/side/back/three-quarter pose views.
- [ ] Implement idle, run, jump, crouch and hit/reboot animation. Render character turnarounds and compare to final sheet. Improve silhouette, anatomy, transparent shell and ground contact before proceeding. Do not accept a primitive placeholder.
- [ ] Set side-view camera, floor, lighting and baseline HUD. Capture a gameplay frame, confirm character position and sufficient lookahead.

### Phase 2: core mechanics
- [ ] Implement fixed-step pure sim, input, pause/focus handling, collision proxies, swept checks, jump/crouch and deterministic score. Unit test at multiple speeds and frame schedules.
- [ ] Build one crate and one overhead cable with correct visual/collider alignment. Implement encounter planner, pools and fairness validator. Test successful jump, successful crouch and intentional failure. Reboot must reset cleanly.
- [ ] Implement credit, shield, boost and failover with clear UI and deterministic interactions. Verify no unpassable encounters and no duplicate effects.

### Phase 3: environment production
- [ ] Build fully detailed street chunk variants with parallax, natural light, foliage and practical props; match side-view mockup. Capture actual running screenshot and improve sparse or repeated areas.
- [ ] Build GPU facility chunk variants and lab variants with independent architecture and actual 3D hardware meshes. Add seamless transitions and lighting/audio blending. Verify chunk recycling and progression.
- [ ] Build remaining obstacle variants, pickup meshes, environmental animations and subtle effects. Do not copy earlier neon concept styling.

### Phase 4: product polish
- [ ] Complete ready, playing, pause, game over, settings and mobile UI; keyboard and touch input. Add local save, mute, accessible controls, quality presets and reduced motion. Verify hidden-tab behavior and resize.
- [ ] Profile high/low modes, bound pools and optimize actual bottlenecks. Fix material sorting artifacts, clipped cap, invisible shell, foot sliding, aliasing and excessive bloom. Review at 1280x720 and 390x844 or equivalent and landscape mobile.
- [ ] Run unit tests, browser tests, typecheck, build and local preview. Inspect actual screenshots for each biome, pause/game over and mobile. Iterate until criteria pass or report concrete remaining issues. Do not mock gameplay in tests just to pass.

### Phase 5: handoff
- [ ] Provide working source, runtime assets, lockfile, README setup and controls, architecture notes, tuning guide, asset provenance/license notice, and test results. Add screenshots of actual running game if tooling permits (clearly distinguish from concept art). Include production `dist` only if useful; source and reproducibility are mandatory.
- [ ] Summarize exact completed features, commands executed and failures/limitations, performance test environment, and deviations from specification. Never say "production ready" if unfinished or untested. Do not deploy or publish to GitHub without explicit permission.

## 14. Acceptance tests (definition of done)

Unit tests should cover: same seed + input sequence produces same encounter/score outcomes; fixed step independent of render FPS; jump apex/landing within tolerance; short jump; no double jump; input buffer; crouch collider and stand clearance; swept collision at max closing speed; all spawn patterns solvable over at least 100 seeds at min/max/boost speeds and small-viewport cap; first grace period; collection once; shield absorption and expiration; boost timer/score; failover recovery; pause freezes sim; restart resets state; corrupted storage handled safely. Test pool and world recycle counters remain bounded.

Browser tests should cover: loading -> ready -> active run, actual canvas draws with no JS errors, keyboard jump/crouch, reachable obstacles in deterministic dev test mode, deliberate collision -> game over -> reboot, pause/resume, viewport resize, touch control release, best score persisted after reload, all three biome transitions, low quality setting, reduced motion and no required external requests. Use a deterministic dev-only scenario selector or clock advance where necessary; do not ship cheats in production. Do not claim browser tests if no browser available; provide commands and identify what remains unverified.

Visual acceptance: actual 3D character unmistakably matches the reference skull, cap, body and tail, logo not approximated; believable natural street and industrial equipment; no cyberpunk neon flood; three distinct environments; camera stays side-on with readable upcoming hazards; shadows and contact ground the toy; no static background art substitution; no clipping, giant HUD, low-contrast text, impossible obstacle, or transparent material disappearing. Inspect screenshot at normal play zoom, not only close-up. Compare with final reference images and iterate on the biggest differences. Image concept polish is aspirational, not an excuse to fake 3D geometry.

Final result: a fully playable, self-contained, grounded anime-inspired 3D arcade game that feels deliberately designed for the GMI Cloud mascot. Deliver the actual game, not a description of what could be built.
