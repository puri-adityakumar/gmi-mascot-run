import * as THREE from 'three';
import { BiomeId, ObstacleKind, PHYSICS, PickupKind } from '../game/config';
import { ObstacleEntity, PickupEntity } from '../game/simulation';
import { MaterialLibrary } from './materials';
import { PropFactory, PropVisual } from './props';
import { buildStreetChunk } from './biomes/street';
import { buildFacilityChunk } from './biomes/facility';
import { buildLabChunk } from './biomes/lab';

interface ChunkSlot {
  x: number;
  biome: BiomeId;
  variant: number;
  root: THREE.Group;
  views: Partial<Record<BiomeId, THREE.Group>>;
}

const ACTIVE_CHUNK_COUNT = 4; // 4 x 24 = 96 world units (-24 .. +72)

/**
 * Manages a bounded scrolling pool of modular 24-unit biome chunks (lazy-built per biome
 * for instant startup) plus pooled meshes for active simulation obstacles and pickups.
 */
export class WorldManager {
  readonly group = new THREE.Group();
  private mats: MaterialLibrary;
  private chunks: ChunkSlot[] = [];
  private sharedGeos: THREE.BufferGeometry[] = [];
  private propFactory: PropFactory;
  private activeBiome: BiomeId = 'street';
  private nextVariant = 0;

  private obstacleVisuals = new Map<number, { kind: ObstacleKind; visual: PropVisual }>();
  private obstaclePools: Record<ObstacleKind, PropVisual[]> = {
    crate: [],
    fan: [],
    battery: [],
    cable_tray: [],
    trolley: [],
    canister: [],
    arch: [],
  };

  private pickupVisuals = new Map<number, { kind: PickupKind; mesh: THREE.Group }>();
  private pickupPools: Record<PickupKind, THREE.Group[]> = {
    credit: [],
    shield: [],
    boost: [],
    failover: [],
    agent: [],
  };

  constructor(mats: MaterialLibrary, initialBiome: BiomeId = 'street') {
    this.mats = mats;
    this.propFactory = new PropFactory(mats);
    this.activeBiome = initialBiome;

    for (let i = 0; i < ACTIVE_CHUNK_COUNT; i++) {
      const variant = i % 2;
      const root = new THREE.Group();
      const startX = (i - 1) * PHYSICS.CHUNK_LENGTH;
      root.position.x = startX;

      const slot: ChunkSlot = {
        x: startX,
        biome: initialBiome,
        variant,
        root,
        views: {},
      };
      this.applySlotBiome(slot, initialBiome);
      this.chunks.push(slot);
      this.group.add(root);
    }
  }

  private getOrBuildBiomeView(slot: ChunkSlot, biome: BiomeId): THREE.Group {
    const existing = slot.views[biome];
    if (existing) return existing;

    let built: THREE.Group;
    if (biome === 'street') {
      built = buildStreetChunk(this.mats, slot.variant, this.sharedGeos);
    } else if (biome === 'facility') {
      built = buildFacilityChunk(this.mats, slot.variant, this.sharedGeos);
    } else {
      built = buildLabChunk(this.mats, slot.variant, this.sharedGeos);
    }
    slot.views[biome] = built;
    slot.root.add(built);
    return built;
  }

  private applySlotBiome(slot: ChunkSlot, biome: BiomeId): void {
    slot.biome = biome;
    const target = this.getOrBuildBiomeView(slot, biome);
    (['street', 'facility', 'lab'] as BiomeId[]).forEach((b) => {
      const v = slot.views[b];
      if (v) v.visible = v === target;
    });
  }

  setTargetBiome(biome: BiomeId, immediateAll = false): void {
    this.activeBiome = biome;
    if (immediateAll) {
      for (let i = 0; i < this.chunks.length; i++) {
        this.applySlotBiome(this.chunks[i]!, biome);
      }
    }
  }

  reset(initialBiome: BiomeId): void {
    this.activeBiome = initialBiome;
    this.nextVariant = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      const slot = this.chunks[i]!;
      slot.x = (i - 1) * PHYSICS.CHUNK_LENGTH;
      slot.root.position.x = slot.x;
      this.applySlotBiome(slot, initialBiome);
    }
    this.releaseAllEntities();
  }

  private releaseAllEntities(): void {
    this.obstacleVisuals.forEach(({ kind, visual }) => {
      visual.group.visible = false;
      this.obstaclePools[kind].push(visual);
    });
    this.obstacleVisuals.clear();

    this.pickupVisuals.forEach(({ kind, mesh }) => {
      mesh.visible = false;
      this.pickupPools[kind].push(mesh);
    });
    this.pickupVisuals.clear();
  }

  update(
    scrollDx: number,
    obstacles: readonly ObstacleEntity[],
    pickups: readonly PickupEntity[],
    alpha: number,
    elapsedTime: number
  ): void {
    const recycleLeft = -PHYSICS.CHUNK_LENGTH * 1.5;
    let maxRight = -9999;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i]!;
      c.x -= scrollDx;
      if (c.x > maxRight) maxRight = c.x;
    }

    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i]!;
      if (c.x < recycleLeft) {
        maxRight += PHYSICS.CHUNK_LENGTH;
        c.x = maxRight;
        this.nextVariant = (this.nextVariant + 1) % 2;
        this.applySlotBiome(c, this.activeBiome);
      }
      c.root.position.x = c.x;
    }

    const seenObs = new Set<number>();
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i]!;
      if (!o.active || o.disabled) continue;
      seenObs.add(o.id);

      let entry = this.obstacleVisuals.get(o.id);
      if (!entry) {
        let visual = this.obstaclePools[o.kind].pop();
        if (!visual) {
          visual = this.propFactory.createObstacleMesh(o.kind);
          this.group.add(visual.group);
        }
        visual.group.visible = true;
        entry = { kind: o.kind, visual };
        this.obstacleVisuals.set(o.id, entry);
      }

      const ix = o.prevX + (o.x - o.prevX) * alpha;
      entry.visual.group.position.set(ix, 0, 0);

      if (entry.visual.spinTarget) {
        if (o.kind === 'canister') {
          entry.visual.spinTarget.rotation.z = o.spinAngle;
        } else if (o.kind === 'fan') {
          entry.visual.spinTarget.rotation.z = -o.spinAngle;
        } else if (o.kind === 'trolley') {
          entry.visual.spinTarget.children.forEach((wheel) => {
            wheel.rotation.z = o.spinAngle;
          });
        }
      }
    }

    for (const [id, entry] of this.obstacleVisuals) {
      if (!seenObs.has(id)) {
        entry.visual.group.visible = false;
        this.obstaclePools[entry.kind].push(entry.visual);
        this.obstacleVisuals.delete(id);
      }
    }

    const seenPickups = new Set<number>();
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i]!;
      if (!pk.active || pk.collected) continue;
      seenPickups.add(pk.id);

      let entry = this.pickupVisuals.get(pk.id);
      if (!entry) {
        let mesh = this.pickupPools[pk.kind].pop();
        if (!mesh) {
          mesh = this.propFactory.createPickupMesh(pk.kind);
          this.group.add(mesh);
        }
        mesh.visible = true;
        entry = { kind: pk.kind, mesh };
        this.pickupVisuals.set(pk.id, entry);
      }

      const ix = pk.prevX + (pk.x - pk.prevX) * alpha;
      const hoverY = pk.y + Math.sin(elapsedTime * 3.4 + pk.phase) * 0.08;
      entry.mesh.position.set(ix, hoverY, 0);
      entry.mesh.rotation.y = pk.kind === 'boost'
        ? Math.sin(elapsedTime * 2.7 + pk.phase) * 0.55
        : elapsedTime * 2.1 + pk.phase;
    }

    for (const [id, entry] of this.pickupVisuals) {
      if (!seenPickups.has(id)) {
        entry.mesh.visible = false;
        this.pickupPools[entry.kind].push(entry.mesh);
        this.pickupVisuals.delete(id);
      }
    }
  }

  dispose(): void {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedGeos = [];
    this.propFactory.dispose();
  }
}
