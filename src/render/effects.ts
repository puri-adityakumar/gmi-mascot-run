import * as THREE from 'three';
import { BiomeId } from '../game/config';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  rotSpeed: number;
  rot: number;
  gravity: number;
  color: THREE.Color;
}

const BURST_POOL_CAP = 96;
const PETAL_POOL_CAP = 42;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Zero-GC bounded InstancedMesh particle manager for foot dust, pickup flashes,
 * impact sparks, and gentle biome-specific ambient cherry blossom petals / airflow dust.
 */
export class EffectsManager {
  readonly group = new THREE.Group();
  private burstMesh: THREE.InstancedMesh;
  private burstSlots: ParticleSlot[] = [];
  private burstCursor = 0;

  private petalMesh: THREE.InstancedMesh;
  private petalData: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    phase: number;
    scale: number;
  }[] = [];

  private burstGeo: THREE.BufferGeometry;
  private burstMat: THREE.MeshStandardMaterial;
  private petalGeo: THREE.BufferGeometry;
  private petalMat: THREE.MeshStandardMaterial;

  constructor() {
    this.burstGeo = new THREE.OctahedronGeometry(0.08, 0);
    this.burstMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.1,
    });
    this.burstMesh = new THREE.InstancedMesh(this.burstGeo, this.burstMat, BURST_POOL_CAP);
    this.burstMesh.frustumCulled = false;
    this.group.add(this.burstMesh);

    for (let i = 0; i < BURST_POOL_CAP; i++) {
      this.burstSlots.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        rotSpeed: 0,
        rot: 0,
        gravity: 9,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, _dummy.matrix);
      this.burstMesh.setColorAt(i, _color.setHex(0xffffff));
    }

    // Ambient sakura petals / cool airflow motes (bounded InstancedMesh)
    this.petalGeo = new THREE.PlaneGeometry(0.11, 0.065);
    this.petalMat = new THREE.MeshStandardMaterial({
      color: 0xf7c5d6,
      roughness: 0.7,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    this.petalMesh = new THREE.InstancedMesh(this.petalGeo, this.petalMat, PETAL_POOL_CAP);
    this.petalMesh.frustumCulled = false;
    this.group.add(this.petalMesh);

    for (let i = 0; i < PETAL_POOL_CAP; i++) {
      this.petalData.push({
        x: -6 + (i / PETAL_POOL_CAP) * 28,
        y: 0.4 + ((i * 1.37) % 5.2),
        z: -2.8 + ((i * 0.93) % 4.6),
        vx: -1.1 - (i % 5) * 0.25,
        vy: -0.35 - (i % 4) * 0.08,
        phase: i * 0.9,
        scale: 0.65 + (i % 4) * 0.16,
      });
    }
  }

  spawnDust(x: number, y: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.emit({
        x: x - 0.1 + (Math.random() - 0.5) * 0.2,
        y: y + 0.06,
        z: (Math.random() - 0.5) * 0.25,
        vx: -2.2 - Math.random() * 1.6,
        vy: 0.6 + Math.random() * 1.1,
        vz: (Math.random() - 0.5) * 0.7,
        maxLife: 0.34 + Math.random() * 0.16,
        scale: 0.75 + Math.random() * 0.5,
        gravity: 2.2,
        hex: 0xd8d3c8,
      });
    }
  }

  spawnPickupBurst(x: number, y: number, hex = 0xddea4d, count = 10): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.2;
      this.emit({
        x,
        y,
        z: (Math.random() - 0.5) * 0.2,
        vx: Math.cos(ang) * spd - 0.6,
        vy: Math.sin(ang) * spd + 0.6,
        vz: (Math.random() - 0.5) * 1.4,
        maxLife: 0.38 + Math.random() * 0.16,
        scale: 0.8 + Math.random() * 0.45,
        gravity: 5.0,
        hex,
      });
    }
  }

  spawnImpactSparks(x: number, y: number, count = 18): void {
    for (let i = 0; i < count; i++) {
      this.emit({
        x,
        y,
        z: (Math.random() - 0.5) * 0.3,
        vx: -1.8 + (Math.random() - 0.5) * 5.2,
        vy: 2.2 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 2.8,
        maxLife: 0.48 + Math.random() * 0.24,
        scale: 0.7 + Math.random() * 0.6,
        gravity: 12.0,
        hex: i % 3 === 0 ? 0xddea4d : i % 3 === 1 ? 0xc8c1d8 : 0xf0ece5,
      });
    }
  }

  private emit(params: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    maxLife: number;
    scale: number;
    gravity: number;
    hex: number;
  }): void {
    const slot = this.burstSlots[this.burstCursor]!;
    this.burstCursor = (this.burstCursor + 1) % BURST_POOL_CAP;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = params.maxLife;
    slot.x = params.x;
    slot.y = params.y;
    slot.z = params.z;
    slot.vx = params.vx;
    slot.vy = params.vy;
    slot.vz = params.vz;
    slot.scale = params.scale;
    slot.rotSpeed = 4 + Math.random() * 6;
    slot.rot = Math.random() * Math.PI * 2;
    slot.gravity = params.gravity;
    slot.color.setHex(params.hex);
  }

  clear(): void {
    for (let i = 0; i < BURST_POOL_CAP; i++) {
      this.burstSlots[i]!.active = false;
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, worldSpeed: number, biome: BiomeId, reducedMotion: boolean): void {
    // Update burst pool
    let dirtyBurst = false;
    for (let i = 0; i < BURST_POOL_CAP; i++) {
      const s = this.burstSlots[i]!;
      if (!s.active) continue;
      dirtyBurst = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.burstMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const prog = s.life / s.maxLife;
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.03, s.y + s.vy * dt);
      s.z += s.vz * dt;
      s.rot += s.rotSpeed * dt;

      const curScale = Math.max(0.001, s.scale * (1 - prog));
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rot, s.rot * 0.7, 0);
      _dummy.scale.setScalar(curScale);
      _dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, _dummy.matrix);
      this.burstMesh.setColorAt(i, s.color);
    }
    if (dirtyBurst) {
      this.burstMesh.instanceMatrix.needsUpdate = true;
      if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
    }

    // Update ambient petals (street) or subtle industrial air motes (facility/lab)
    const activeCount = reducedMotion ? 8 : biome === 'street' ? PETAL_POOL_CAP : 16;
    if (biome === 'street') {
      this.petalMat.color.setHex(0xf7c5d6);
    } else if (biome === 'facility') {
      this.petalMat.color.setHex(0xd2dde6);
    } else {
      this.petalMat.color.setHex(0xe8dec5);
    }

    for (let i = 0; i < PETAL_POOL_CAP; i++) {
      if (i >= activeCount) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const p = this.petalData[i]!;
      p.phase += dt * 2.2;
      p.x += (p.vx - worldSpeed * 0.35) * dt;
      p.y += (p.vy + Math.sin(p.phase) * 0.14) * dt;

      if (p.x < -8 || p.y < 0.08) {
        p.x = 18 + (i % 7) * 1.4;
        p.y = 3.2 + (i % 5) * 0.65;
      }

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(
        Math.sin(p.phase) * 0.8,
        p.phase * 0.7,
        Math.cos(p.phase * 0.9) * 0.6
      );
      const sz = biome === 'street' ? p.scale : p.scale * 0.42;
      _dummy.scale.setScalar(sz);
      _dummy.updateMatrix();
      this.petalMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.petalMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.burstGeo.dispose();
    this.burstMat.dispose();
    this.petalGeo.dispose();
    this.petalMat.dispose();
  }
}
