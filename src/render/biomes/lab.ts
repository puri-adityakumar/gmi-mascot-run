import * as THREE from 'three';
import { PHYSICS } from '../../game/config';
import { MaterialLibrary } from '../materials';

const L = PHYSICS.CHUNK_LENGTH;

/**
 * Builds one 24-unit Miniature Electronics Lab workbench chunk matching
 * assets/final/04-electronics-lab.png translated cleanly to side-view.
 */
export function buildLabChunk(
  mats: MaterialLibrary,
  variant: number,
  geos: THREE.BufferGeometry[]
): THREE.Group {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const chunk = new THREE.Group();
  chunk.name = `LabChunk_${variant}`;

  // =========================================================
  // 1. MICRO-PEBBLED ESD RUNNER MAT + OILED OAK WORKBENCH + ALUMINUM RAIL
  // =========================================================
  const mat = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 3.0)), mats.labMat);
  mat.position.set(0, -0.12, 0);
  mat.receiveShadow = true;
  chunk.add(mat);

  // Brushed metallic bench edge strips flanking the ESD mat
  const trimGeo = track(new THREE.BoxGeometry(L, 0.07, 0.12));
  for (const tz of [-1.54, 1.54]) {
    const trim = new THREE.Mesh(trimGeo, mats.steelSilver);
    trim.position.set(0, 0.005, tz);
    chunk.add(trim);
  }

  // Oiled warm oak solid butcher-block tabletop
  const deskRear = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.42, 13.5)), mats.labDeskWood);
  deskRear.position.set(0, -0.25, -8.2);
  deskRear.receiveShadow = true;
  chunk.add(deskRear);

  const deskFront = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.42, 3.8)), mats.labDeskWood);
  deskFront.position.set(0, -0.25, 3.45);
  chunk.add(deskFront);

  // Dark workshop pegboard/concrete backdrop far behind desk
  const labBackWall = new THREE.Mesh(track(new THREE.BoxGeometry(L, 10.5, 0.5)), mats.serverDark);
  labBackWall.position.set(0, 4.6, -13.5);
  chunk.add(labBackWall);

  // =========================================================
  // 2. OVERSIZED REAL-WORLD LAB HARDWARE PROPS (Z = -2.8..-9.0)
  // =========================================================
  if (variant % 2 === 1) {
    // 1. Glossy White Porcelain GMI Cloud Coffee Mug (matching 04-electronics-lab.png!)
    const mug = new THREE.Group();
    mug.position.set(-7.4, 0.0, -3.4);

    const cup = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.16, 1.08, 2.38, 28, 1, false)),
      [mats.labMugCeramic, mats.labMugPlain, mats.labMugPlain]
    );
    cup.position.y = 1.19;
    cup.rotation.y = -Math.PI / 2; // Align GMI Cloud front graphic cleanly toward camera (+Z)
    cup.castShadow = true;
    mug.add(cup);

    // Dark recessed coffee interior disc at rim
    const coffee = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.02, 24)),
      mats.trunkBrown
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 2.39;
    mug.add(coffee);

    const handle = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.62, 0.145, 12, 22, Math.PI)),
      mats.labMugPlain
    );
    handle.position.set(-1.12, 1.24, 0);
    handle.rotation.z = Math.PI / 2;
    mug.add(handle);
    chunk.add(mug);

    // 2. Oversized Metallic Solder Wire Spool with lime flanges & ribbed wire wrap
    const spool = new THREE.Group();
    spool.position.set(-4.6, 0.0, -3.15);
    const flangeGeo = track(new THREE.CylinderGeometry(0.88, 0.88, 0.14, 24));
    const botFlange = new THREE.Mesh(flangeGeo, mats.acidLimeAccent);
    botFlange.position.y = 0.07;
    spool.add(botFlange);
    const topFlange = new THREE.Mesh(flangeGeo, mats.acidLimeAccent);
    topFlange.position.y = 1.5;
    spool.add(topFlange);
    const wireRoll = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.73, 0.73, 1.34, 24)),
      mats.steelSilver
    );
    wireRoll.position.y = 0.79;
    spool.add(wireRoll);
    // Ribbed solder coil rings
    const coilRingGeo = track(new THREE.TorusGeometry(0.735, 0.025, 6, 24));
    coilRingGeo.rotateX(Math.PI / 2);
    for (let r = 0; r < 8; r++) {
      const ring = new THREE.Mesh(coilRingGeo, mats.crateMetal);
      ring.position.y = 0.24 + r * 0.155;
      spool.add(ring);
    }
    chunk.add(spool);

    // 3. Soldering Iron Station (cradle + brass sponge + angled lime-grip iron!)
    const ironStation = new THREE.Group();
    ironStation.position.set(-1.7, 0.0, -3.6);
    const stationBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.45, 0.65, 1.15)),
      mats.serverDark
    );
    stationBase.position.y = 0.325;
    ironStation.add(stationBase);
    const brassSponge = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.36, 12, 10)),
      mats.goldPin
    );
    brassSponge.scale.set(1.1, 0.55, 1.0);
    brassSponge.position.set(0.18, 0.68, 0.1);
    ironStation.add(brassSponge);
    const ironGrip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.12, 1.35, 14)),
      mats.acidLimeAccent
    );
    ironGrip.position.set(-0.32, 1.48, 0);
    ironGrip.rotation.z = 0.48;
    ironStation.add(ironGrip);
    const ironTip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.06, 0.03, 0.85, 10)),
      mats.steelSilver
    );
    ironTip.position.set(0.08, 0.88, 0);
    ironTip.rotation.z = 0.48;
    ironStation.add(ironTip);
    chunk.add(ironStation);

    // 4. Towering Angled Flagship Triple-Fan GPU Card (matching 04-electronics-lab.png!)
    const gpu = new THREE.Group();
    gpu.position.set(3.4, 0.0, -4.4);
    gpu.rotation.y = -0.16;
    const shroud = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 2.25, 0.96)), mats.serverDark);
    shroud.position.y = 1.42;
    shroud.castShadow = true;
    gpu.add(shroud);

    // Brushed top metal plate + signature lime trim bar
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(5.55, 0.14, 1.0)), mats.acidLimeAccent);
    trim.position.y = 2.52;
    gpu.add(trim);

    // 3 detailed recessed metallic fans with center hubs & angled blades
    const fanRimGeo = track(new THREE.TorusGeometry(0.72, 0.09, 10, 24));
    const fanDiscGeo = track(new THREE.CylinderGeometry(0.66, 0.66, 0.08, 20));
    fanDiscGeo.rotateX(Math.PI / 2);
    const hubGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 14));
    hubGeo.rotateX(Math.PI / 2);
    const bladeGeo = track(new THREE.BoxGeometry(0.1, 0.56, 0.03));

    for (const fx of [-1.72, 0, 1.72]) {
      const rim = new THREE.Mesh(fanRimGeo, mats.steelSilver);
      rim.position.set(fx, 1.42, 0.5);
      gpu.add(rim);
      const disc = new THREE.Mesh(fanDiscGeo, mats.chassisDark);
      disc.position.set(fx, 1.42, 0.46);
      gpu.add(disc);
      const hub = new THREE.Mesh(hubGeo, mats.steelSilver);
      hub.position.set(fx, 1.42, 0.5);
      gpu.add(hub);
      for (let b = 0; b < 7; b++) {
        const ang = (b / 7) * Math.PI * 2;
        const blade = new THREE.Mesh(bladeGeo, mats.crateMetal);
        blade.position.set(fx + Math.cos(ang) * 0.36, 1.42 + Math.sin(ang) * 0.36, 0.5);
        blade.rotation.z = ang + Math.PI / 2;
        gpu.add(blade);
      }
    }

    // Copper heatpipes emerging at GPU side + gold PCIe edge connector
    for (const hy of [0.95, 1.45, 1.95]) {
      const pipe = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.24, 0.055, 8, 14, Math.PI)),
        mats.labCopper
      );
      pipe.position.set(2.9, hy, 0);
      pipe.rotation.z = -Math.PI / 2;
      gpu.add(pipe);
    }
    const pcie = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.28, 0.12)), mats.goldPin);
    pcie.position.set(-0.4, 0.14, 0);
    gpu.add(pcie);
    chunk.add(gpu);

    // 5. Machined Aluminum Heatsink Fin Block
    const heatsink = new THREE.Group();
    heatsink.position.set(9.4, 0.0, -3.4);
    const hsBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 0.3, 1.85)), mats.steelSilver);
    hsBase.position.y = 0.15;
    heatsink.add(hsBase);
    const finGeo = track(new THREE.BoxGeometry(0.085, 1.65, 1.75));
    for (let f = -5; f <= 5; f++) {
      const fin = new THREE.Mesh(finGeo, mats.steelSilver);
      fin.position.set(f * 0.23, 1.08, 0);
      heatsink.add(fin);
    }
    chunk.add(heatsink);
  } else {
    // 1. Towering Detailed Vertical Motherboard PCB with glowing GMI BGA socket
    const pcbWall = new THREE.Group();
    pcbWall.position.set(-5.8, 0.0, -4.3);
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(5.4, 4.0, 0.28)), mats.labPcbGreen);
    board.position.y = 2.0;
    pcbWall.add(board);

    const cpu = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 1.58, 0.34)), mats.serverDark);
    cpu.position.set(0, 2.08, 0.2);
    pcbWall.add(cpu);
    const cpuTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 1.72, 0.12)), mats.limeLed);
    cpuTrim.position.set(0, 2.08, 0.14);
    pcbWall.add(cpuTrim);
    const cpuEmblem = new THREE.Mesh(track(new THREE.PlaneGeometry(0.92, 0.68)), mats.capEmblemDecal);
    cpuEmblem.position.set(0, 2.08, 0.39);
    pcbWall.add(cpuEmblem);

    // Electrolytic capacitors + copper toroid choke coils
    const capGeo = track(new THREE.CylinderGeometry(0.25, 0.25, 0.76, 16));
    capGeo.rotateX(Math.PI / 2);
    for (let cy = 0; cy < 3; cy++) {
      const cap = new THREE.Mesh(capGeo, mats.steelSilver);
      cap.position.set(-1.82, 0.82 + cy * 0.98, 0.44);
      pcbWall.add(cap);
    }
    const coilGeo = track(new THREE.TorusGeometry(0.34, 0.12, 10, 18));
    for (let cx = 0; cx < 2; cx++) {
      const coil = new THREE.Mesh(coilGeo, mats.labCopper);
      coil.position.set(1.58 + cx * 0.72, 1.18, 0.38);
      pcbWall.add(coil);
    }
    chunk.add(pcbWall);

    // 2. Oversized Mechanical Keyboard edge with sculpted ivory keycaps & lime ESC accent
    const kb = new THREE.Group();
    kb.position.set(3.2, 0.0, -3.55);
    kb.rotation.y = 0.08;
    const kbDeck = new THREE.Mesh(track(new THREE.BoxGeometry(6.3, 0.46, 2.25)), mats.serverDark);
    kbDeck.position.y = 0.23;
    kb.add(kbDeck);
    const keyGeo = track(new THREE.BoxGeometry(0.46, 0.28, 0.46));
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 10; col++) {
        const key = new THREE.Mesh(
          keyGeo,
          row === 0 && col === 9 ? mats.acidLimeAccent : mats.ivoryBone
        );
        key.position.set(-2.62 + col * 0.58, 0.56, -0.58 + row * 0.58);
        kb.add(key);
      }
    }
    chunk.add(kb);
  }

  // =========================================================
  // 3. GIANT STUDIO MONITOR (stand strictly behind bezel!)
  // =========================================================
  const monitor = new THREE.Group();
  monitor.position.set(variant % 2 === 0 ? 0.5 : 4.2, 0, -8.5);
  const standFoot = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.14, 1.2)), mats.crateMetal);
  standFoot.position.set(0, 0.07, -0.35);
  monitor.add(standFoot);
  const standPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.28, 3.3, 14)), mats.crateMetal);
  standPost.position.set(0, 1.65, -0.4);
  monitor.add(standPost);
  const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(7.3, 4.15, 0.32)), mats.serverDark);
  bezel.position.y = 3.88;
  monitor.add(bezel);
  const screen = new THREE.Mesh(track(new THREE.PlaneGeometry(6.8, 3.68)), mats.labMonitorScreen);
  screen.position.set(0, 3.88, 0.18);
  monitor.add(screen);
  chunk.add(monitor);

  // =========================================================
  // 4. ARTICULATED WARM ARCHITECT'S TASK LAMP + VOLUMETRIC GLOW
  // =========================================================
  const lamp = new THREE.Group();
  lamp.position.set(variant % 2 === 0 ? 7.8 : -1.5, 0, -6.4);
  const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.65, 0.22, 16)), mats.chassisDark);
  lampBase.position.y = 0.11;
  lamp.add(lampBase);
  const arm1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.095, 4.2, 10)), mats.chassisDark);
  arm1.position.set(0, 2.05, 0);
  arm1.rotation.z = 0.16;
  lamp.add(arm1);
  const arm2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.085, 2.85, 10)), mats.chassisDark);
  arm2.position.set(-0.92, 4.42, 0.8);
  arm2.rotation.z = 1.1;
  lamp.add(arm2);
  const shade = new THREE.Mesh(track(new THREE.ConeGeometry(0.82, 0.9, 18, 1, true)), mats.chassisDark);
  shade.position.set(-1.98, 4.46, 1.35);
  shade.rotation.z = -0.35;
  lamp.add(shade);
  const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 14, 10)), mats.labLampWarm);
  bulb.position.set(-1.98, 4.22, 1.35);
  lamp.add(bulb);
  const bulbGlow = new THREE.Sprite(mats.warmGlowSprite);
  bulbGlow.position.set(-1.98, 4.08, 1.45);
  bulbGlow.scale.setScalar(2.6);
  lamp.add(bulbGlow);
  chunk.add(lamp);

  return chunk;
}
