import * as THREE from 'three';
import { PHYSICS } from '../../game/config';
import { MaterialLibrary } from '../materials';

const L = PHYSICS.CHUNK_LENGTH;

/**
 * Builds one 24-unit industrial GPU Infrastructure Facility chunk matching
 * assets/final/03-gpu-facility.png translated cleanly to side-view.
 */
export function buildFacilityChunk(
  mats: MaterialLibrary,
  variant: number,
  geos: THREE.BufferGeometry[]
): THREE.Group {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const chunk = new THREE.Group();
  chunk.name = `FacilityChunk_${variant}`;

  // =========================================================
  // 1. GLOSSY EPOXY INDUSTRIAL FLOOR + SAFETY BORDERS
  // =========================================================
  const floor = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 3.2)), mats.facilityFloor);
  floor.position.set(0, -0.12, 0);
  floor.receiveShadow = true;
  chunk.add(floor);

  const rearFloor = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 15.0)), mats.facilityPillar);
  rearFloor.position.set(0, -0.15, -9.0);
  rearFloor.receiveShadow = true;
  chunk.add(rearFloor);

  const frontFloor = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 4.2)), mats.serverDark);
  frontFloor.position.set(0, -0.15, 3.6);
  chunk.add(frontFloor);

  // Subtle metallic floor cable-trench trim along foreground edge
  const frontTrim = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.06, 0.16)), mats.steelSilver);
  frontTrim.position.set(0, 0.01, 1.68);
  chunk.add(frontTrim);

  // =========================================================
  // 2. HIGH-DENSITY GPU SERVER RACK AISLES + BRANDED A1/A2 MONOLITHS
  // =========================================================
  const rackCabinetGeo = track(new THREE.BoxGeometry(1.7, 3.9, 1.3));
  const rackFaceGeo = track(new THREE.PlaneGeometry(1.5, 3.6));
  const rackCapGeo = track(new THREE.BoxGeometry(1.76, 0.16, 1.38));

  for (let i = 0; i < 8; i++) {
    const rx = -L / 2 + 1.8 + i * 2.85;
    // Leave clean cross-corridor aisles revealing deep background racks
    if (i === 3 || (variant % 2 === 1 && i === 6)) continue;

    const cab = new THREE.Mesh(rackCabinetGeo, mats.serverDark);
    cab.position.set(rx, 1.95, -2.8);
    cab.castShadow = true;
    cab.receiveShadow = true;
    chunk.add(cab);

    const isEndcap = i === 0 || i === 4;
    const faceMat = isEndcap
      ? i === 0
        ? mats.rackEndcapA1
        : mats.rackEndcapA2
      : mats.serverRackFace;
    const face = new THREE.Mesh(rackFaceGeo, faceMat);
    face.position.set(rx, 1.95, -2.14);
    chunk.add(face);

    const cap = new THREE.Mesh(rackCapGeo, mats.crateMetal);
    cap.position.set(rx, 3.96, -2.8);
    chunk.add(cap);

    // Subtle lime vertical status strip on rack shoulder
    if (!isEndcap) {
      const sideLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.75, 0.05)), mats.limeLed);
      sideLed.position.set(rx + 0.76, 3.2, -2.12);
      chunk.add(sideLed);
    }
  }

  // Secondary background server aisle (Z = -7.6) for authentic compute hall depth
  for (let i = 0; i < 6; i++) {
    const rx = -L / 2 + 2.4 + i * 3.8;
    const farCab = new THREE.Mesh(rackCabinetGeo, mats.serverDark);
    farCab.position.set(rx, 1.95, -7.6);
    chunk.add(farCab);

    const farFace = new THREE.Mesh(rackFaceGeo, mats.serverRackFace);
    farFace.position.set(rx, 1.95, -6.94);
    chunk.add(farFace);
  }

  // Far back architectural concrete wall + upper mezzanine railing + lime identity stripe
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(L, 9.4, 0.5)), mats.facilityWall);
  backWall.position.set(0, 4.7, -13.0);
  chunk.add(backWall);

  const wallBand = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 0.12)), mats.acidLimeAccent);
  wallBand.position.set(0, 3.55, -12.7);
  chunk.add(wallBand);

  // =========================================================
  // 3. ARCHITECTURAL PILLARS + OVERHEAD BRAIDED CABLE TRUSSES + HVAC DUCTS
  // =========================================================
  const colGeo = track(new THREE.BoxGeometry(0.8, 7.4, 0.8));
  for (const cx of [-8.0, 4.0]) {
    const col = new THREE.Mesh(colGeo, mats.facilityPillar);
    col.position.set(cx, 3.7, -4.7);
    chunk.add(col);

    const collar = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.28, 0.86)), mats.acidLimeAccent);
    collar.position.set(cx, 2.45, -4.7);
    chunk.add(collar);

    // Sweeping vertical fiber bundle dropping from overhead tray into aisle
    const dropCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + 0.5, 4.72, -2.7),
      new THREE.Vector3(cx + 0.55, 4.15, -2.75),
      new THREE.Vector3(cx + 0.55, 3.6, -2.8),
    ]);
    const dropCable = new THREE.Mesh(
      track(new THREE.TubeGeometry(dropCurve, 8, 0.06, 8, false)),
      mats.cableLime
    );
    chunk.add(dropCable);
  }

  // Overhead steel lattice cable tray beam
  const trayBeam = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.22, 0.96)), mats.crateMetal);
  trayBeam.position.set(0, 4.6, -2.75);
  chunk.add(trayBeam);

  // Multiple parallel bundled black + lime fiber trunks along overhead tray
  const fiberGeo = track(new THREE.CylinderGeometry(0.068, 0.068, L, 10));
  fiberGeo.rotateZ(Math.PI / 2);
  const fiberSpecs: [number, number, THREE.Material][] = [
    [4.77, -2.45, mats.cableBlack],
    [4.77, -2.62, mats.cableLime],
    [4.77, -2.8, mats.cableBlack],
    [4.77, -2.97, mats.cableLime],
  ];
  fiberSpecs.forEach(([fy, fz, mat]) => {
    const cable = new THREE.Mesh(fiberGeo, mat);
    cable.position.set(0, fy, fz);
    chunk.add(cable);
  });

  // Large brushed stainless HVAC cooling duct with bolted flange rings overhead
  const duct = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 0.46, L, 16)),
    mats.steelSilver
  );
  duct.rotation.z = Math.PI / 2;
  duct.position.set(0, 5.85, -4.9);
  chunk.add(duct);

  const flangeGeo = track(new THREE.TorusGeometry(0.49, 0.045, 8, 18));
  flangeGeo.rotateY(Math.PI / 2);
  for (const fx of [-8.0, 0.0, 8.0]) {
    const flange = new THREE.Mesh(flangeGeo, mats.crateMetal);
    flange.position.set(fx, 5.85, -4.9);
    chunk.add(flange);
  }

  // =========================================================
  // 4. RECESSED AISLE SIGNAGE (ZERO TOP-HUD OVERLAP) + COOL CEILING FIXTURES
  // =========================================================
  const sign = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 0.82)), mats.facilitySign);
  sign.position.set(variant % 2 === 0 ? -4.2 : 4.2, 4.18, -5.05);
  chunk.add(sign);

  const lightFixtureGeo = track(new THREE.BoxGeometry(3.6, 0.14, 0.42));
  for (const lx of [-8.0, 0.0, 8.0]) {
    const fixture = new THREE.Mesh(lightFixtureGeo, mats.facilityCeilingLight);
    fixture.position.set(lx, 6.25, -3.2);
    chunk.add(fixture);

    const glow = new THREE.Sprite(mats.facilityLightGlowSprite);
    glow.position.set(lx, 6.08, -3.2);
    glow.scale.set(2.8, 0.65, 1);
    chunk.add(glow);
  }

  return chunk;
}
