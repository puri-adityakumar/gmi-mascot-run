import * as THREE from 'three';
import { MaterialLibrary } from './materials';

export interface DinoRig {
  root: THREE.Group;
  facingGroup: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  cap: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  tailBase: THREE.Group;
  tailMid: THREE.Group;
  tailTip: THREE.Group;
  shieldAura: THREE.Group;
  agentBot: THREE.Group;
  contactShadow: THREE.Mesh;
  ledMeshes: THREE.Mesh[];
  dispose: () => void;
}

/**
 * High-resolution sculpted collectible vinyl T-rex skull matching
 * assets/final/01-character-turnaround.png and assets/original/01-mascot-street.webp.
 * Features a plump rounded-square snout, sculpted brow ridges, carved eye socket
 * pockets, soft cheek fullness, and a friendly smiling upper lip arch.
 */
function createSculptedSkullGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.325, 48, 36);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / 0.325;
    const ny = v.y / 0.325;
    const nz = v.z / 0.325;

    let x = v.x * 1.04;
    let y = v.y * 0.94;
    let z = v.z * 1.02;

    // Broad, plump, friendly T-rex snout projecting smoothly along +Z
    if (nz > 0.02) {
      const snoutMask =
        Math.pow(Math.max(0, nz), 1.25) * Math.exp(-Math.pow((ny + 0.14) * 1.38, 2));
      z += snoutMask * 0.285;
      // Gentle squared-round snout fullness rather than pointy cone
      const taper = 1.0 - Math.max(0, nz - 0.16) * 0.18;
      x *= taper;
      // Subtle nasal bridge fullness along top of snout
      if (ny > -0.05 && ny < 0.32) {
        y += snoutMask * 0.024 * Math.exp(-Math.pow(nx * 2.1, 2));
      }
    }

    // Soft rounded cheek fullness along lower sides
    const cheekMask =
      Math.exp(-Math.pow((ny + 0.32) * 2.2, 2)) * Math.exp(-Math.pow((nz - 0.18) * 1.8, 2));
    x *= 1.0 + cheekMask * 0.14;

    // Subtle brow arch ridge directly above eye sockets
    const absX = Math.abs(nx);
    const browRidge =
      Math.exp(-Math.pow((absX - 0.72) / 0.22, 2)) *
      Math.exp(-Math.pow((ny - 0.22) / 0.14, 2)) *
      Math.exp(-Math.pow((nz - 0.56) / 0.28, 2));
    x += Math.sign(x) * browRidge * 0.022;
    z += browRidge * 0.022;

    // Flatten crown & upper forehead slightly underneath the baseball cap so cap seats flush with zero clip
    if (ny > 0.28) {
      y -= (ny - 0.28) * 0.068;
      if (nz > 0.1) {
        z -= (ny - 0.28) * 0.044;
      }
    }

    // Smooth upper smiling gum arch beneath snout
    if (ny < -0.3 && nz > -0.06) {
      const mouthMask = Math.min(1, (-0.3 - ny) * 2.4) * Math.min(1, (nz + 0.06) * 1.6);
      y += mouthMask * 0.078;
    }

    // Gently carved concave eye sockets on front-sides of brow
    const eyeDx = (absX - 0.75) / 0.22;
    const eyeDy = (ny - 0.03) / 0.26;
    const eyeDz = (nz - 0.64) / 0.26;
    const eyeDistSq = eyeDx * eyeDx + eyeDy * eyeDy + eyeDz * eyeDz;
    if (eyeDistSq < 1.0) {
      const indent = Math.pow(1.0 - eyeDistSq, 1.5) * 0.052;
      x -= Math.sign(x) * indent * 0.7;
      z -= indent * 0.7;
    }

    // Subtle recessed nostril dimples on front-sides of snout
    const nosDx = (absX - 0.32) / 0.12;
    const nosDy = (ny - 0.0) / 0.16;
    const nosDz = (nz - 0.94) / 0.18;
    const nosDistSq = nosDx * nosDx + nosDy * nosDy + nosDz * nosDz;
    if (nosDistSq < 1.0) {
      const nIndent = Math.pow(1.0 - nosDistSq, 1.4) * 0.022;
      z -= nIndent;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted teardrop dark eye cavity contoured to nestle cleanly inside the carved brow pocket.
 */
function createEyeCavityGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.105);
  shape.bezierCurveTo(0.065, 0.1, 0.084, 0.032, 0.07, -0.042);
  shape.bezierCurveTo(0.054, -0.098, 0.012, -0.11, -0.022, -0.096);
  shape.bezierCurveTo(-0.07, -0.074, -0.078, 0.015, -0.058, 0.072);
  shape.bezierCurveTo(-0.044, 0.1, -0.018, 0.108, 0, 0.105);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.center();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    pos.setZ(i, pz - (px * px * 1.65 + py * py * 0.85));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved, contoured baseball cap visor with realistic bill arch and thickness.
 */
function createCapBrimGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.295, 0);
  shape.bezierCurveTo(-0.305, 0.24, -0.165, 0.385, 0, 0.395);
  shape.bezierCurveTo(0.165, 0.385, 0.305, 0.24, 0.295, 0);
  shape.bezierCurveTo(0.175, 0.055, -0.175, 0.055, -0.295, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 20,
  });

  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const archY = -x * x * 0.72 - z * 0.12;
    pos.setXYZ(i, x, y + archY, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a single seamless, smooth curved & tapered translucent dinosaur tail mesh
 * along a natural upward-sweeping CatmullRom spline (zero stepped cylinder seams!).
 */
function createSeamlessTaperedTailGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 24,
  radialSegments = 18
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, pt);
    // Smooth organic taper ending in a rounded collectible tip
    const tipRound = u > 0.88 ? Math.sqrt(Math.max(0.01, 1 - Math.pow((u - 0.88) / 0.12, 2))) : 1;
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.85)) * tipRound;

    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      // Slightly wider side-to-side near base, sleek rounded profile toward tip
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      );

      vertices.push(pt.x + r * normal.x, pt.y + r * normal.y, pt.z + r * normal.z);
      uvs.push(u, j / radialSegments);
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the collectible-grade hero robotic dinosaur mascot matching
 * assets/final/01-character-turnaround.png and assets/original/01-mascot-street.webp.
 * Local space: sneaker soles sit flush at y = 0, standing visual height ~1.48 units.
 */
export function createDinoCharacter(mats: MaterialLibrary): DinoRig {
  const disposables: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const ledMeshes: THREE.Mesh[] = [];

  const root = new THREE.Group();
  root.name = 'DinoRoot';

  const facingGroup = new THREE.Group();
  facingGroup.rotation.y = Math.PI / 2; // Local +Z faces world +X (running left to right)
  root.add(facingGroup);

  // Ground contact shadow disc
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.48, 24)),
    mats.contactShadow
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.016;
  contactShadow.renderOrder = 0;
  root.add(contactShadow);

  // =========================================================
  // PELVIS & DETAILED INTERNAL GPU TORSO CORE INSIDE CLEAR SHELL
  // =========================================================
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.42, 0);
  facingGroup.add(pelvis);

  const torso = new THREE.Group();
  torso.position.set(0, 0.04, 0);
  pelvis.add(torso);

  // Inner machined mechanical core frame
  const innerChassisGeo = trackGeo(new THREE.CapsuleGeometry(0.148, 0.12, 10, 20));
  innerChassisGeo.scale(1.06, 1.0, 0.9);
  const innerChassis = new THREE.Mesh(innerChassisGeo, mats.chassisDark);
  innerChassis.position.set(0, 0.18, 0);
  innerChassis.castShadow = true;
  torso.add(innerChassis);

  // Layered chest GPU module: machined bezel + PCB display + gold pins + glowing lime base LED
  const pcbFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.228, 0.26, 0.036)),
    mats.chassisDark
  );
  pcbFrame.position.set(0, 0.185, 0.114);
  torso.add(pcbFrame);

  const pcbRim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.236, 0.268, 0.014)),
    mats.jointSteel
  );
  pcbRim.position.set(0, 0.185, 0.104);
  torso.add(pcbRim);

  const chestPcb = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.214, 0.244)),
    mats.chestPcb
  );
  chestPcb.position.set(0, 0.185, 0.134);
  torso.add(chestPcb);

  // Back finned GPU heatsink assembly visible through rear translucent shell
  const backHeatBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.04)),
    mats.jointSteel
  );
  backHeatBlock.position.set(0, 0.19, -0.118);
  torso.add(backHeatBlock);

  const finGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.19, 0.02));
  for (let f = -3; f <= 3; f++) {
    const fin = new THREE.Mesh(finGeo, mats.steelSilver);
    fin.position.set(f * 0.024, 0.19, -0.142);
    torso.add(fin);
  }

  // Crisp glowing lime status LEDs (chest & back)
  const chestLedBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.125, 0.022, 0.02)),
    mats.limeLed
  );
  chestLedBar.position.set(0, 0.072, 0.134);
  torso.add(chestLedBar);
  ledMeshes.push(chestLedBar);

  const backLedBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.095, 0.022, 0.02)),
    mats.limeLed
  );
  backLedBar.position.set(0, 0.09, -0.146);
  torso.add(backLedBar);
  ledMeshes.push(backLedBar);

  // Internal braided wire loops + gold side capacitors visible through clear lavender shell
  const sidePinGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 10));
  for (const sx of [-0.148, 0.148]) {
    const cap1 = new THREE.Mesh(sidePinGeo, mats.goldPin);
    cap1.position.set(sx, 0.13, 0.045);
    torso.add(cap1);
    const cap2 = new THREE.Mesh(sidePinGeo, mats.goldPin);
    cap2.position.set(sx, 0.22, -0.025);
    torso.add(cap2);

    // Internal curved braided cable harness running from core to shoulder
    const harnessCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.72, 0.1, 0.02),
      new THREE.Vector3(sx * 1.05, 0.19, 0.04),
      new THREE.Vector3(sx * 1.4, 0.26, 0.01),
    ]);
    const harness = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(harnessCurve, 10, 0.013, 6, false)),
      mats.labCopper
    );
    torso.add(harness);
  }

  // Fresnel clear-lavender polycarbonate outer torso shell
  const torsoShellGeo = trackGeo(new THREE.CapsuleGeometry(0.215, 0.13, 14, 28));
  torsoShellGeo.scale(1.06, 1.0, 0.98);
  const torsoShell = new THREE.Mesh(torsoShellGeo, mats.shellGlass);
  torsoShell.position.set(0, 0.18, 0);
  torsoShell.renderOrder = 3;
  torso.add(torsoShell);

  // Machined neck column + hydraulic collar ring
  const neckCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.082, 0.098, 0.115, 16)),
    mats.jointSteel
  );
  neckCore.position.set(0, 0.37, 0.01);
  torso.add(neckCore);

  const neckCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.105, 0.016, 8, 20)),
    mats.chassisDark
  );
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, 0.34, 0.01);
  torso.add(neckCollar);

  // =========================================================
  // HEAD: SCULPTED MATTE-IVORY T-REX SKULL + CARVED EYES + STITCHED CAP
  // =========================================================
  const head = new THREE.Group();
  head.position.set(0, 0.41, 0.02);
  torso.add(head);

  const skullMesh = new THREE.Mesh(trackGeo(createSculptedSkullGeometry()), mats.ivoryBone);
  skullMesh.position.set(0, 0.27, 0.03);
  skullMesh.castShadow = true;
  skullMesh.receiveShadow = true;
  head.add(skullMesh);

  // Deep matte-black teardrop eye cavities nestled cleanly inside carved brow pockets
  const eyeCavityGeo = trackGeo(createEyeCavityGeometry());
  for (const sx of [-1, 1]) {
    const socket = new THREE.Mesh(eyeCavityGeo, mats.socketDark);
    socket.position.set(sx * 0.228, 0.272, 0.348);
    socket.rotation.y = sx * 0.68;
    socket.rotation.z = sx * -0.12;
    socket.rotation.x = -0.05;
    socket.scale.set(0.92, 0.9, 0.92);
    head.add(socket);
  }

  // Crisp dark teardrop nostrils clearly visible on front-sides of the plump snout
  const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.028, 14, 12));
  nostrilGeo.scale(0.62, 1.52, 0.78);
  for (const sx of [-1, 1]) {
    const nostril = new THREE.Mesh(nostrilGeo, mats.socketDark);
    nostril.position.set(sx * 0.098, 0.278, 0.594);
    nostril.rotation.y = sx * 0.32;
    nostril.rotation.x = -0.14;
    head.add(nostril);
  }

  // Deep recessed smiling mouth interior
  const mouthInterior = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.206, 18, 14)),
    mats.socketDark
  );
  mouthInterior.scale.set(1.0, 0.5, 1.28);
  mouthInterior.position.set(0, 0.1, 0.185);
  head.add(mouthInterior);

  // Rounded, collectible-sculpted friendly ivory upper teeth (8 smooth rounded cones)
  const toothGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.028, 0.052, 10));
  toothGeo.rotateX(Math.PI);
  const upperToothAngles = [-1.02, -0.72, -0.43, -0.15, 0.15, 0.43, 0.72, 1.02];
  upperToothAngles.forEach((ang, idx) => {
    const t = new THREE.Mesh(toothGeo, mats.ivoryBone);
    t.position.set(
      Math.sin(ang) * 0.218,
      0.132 - Math.abs(ang) * 0.006,
      0.198 + Math.cos(ang) * 0.272
    );
    const s = idx === 0 || idx === upperToothAngles.length - 1 ? 0.8 : 1.0;
    t.scale.set(s, s, s);
    head.add(t);
  });

  // Compact tucked hinged lower jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.118, 0.06);
  head.add(jaw);

  const lowerJawGeo = trackGeo(
    new THREE.SphereGeometry(0.205, 22, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52)
  );
  lowerJawGeo.scale(0.98, 0.64, 1.38);
  const lowerJawMesh = new THREE.Mesh(lowerJawGeo, mats.ivoryBone);
  lowerJawMesh.position.set(0, -0.005, 0.148);
  lowerJawMesh.castShadow = true;
  jaw.add(lowerJawMesh);

  const lowerToothGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.02, 0.036, 8));
  [-0.72, -0.42, -0.14, 0.14, 0.42, 0.72].forEach((ang) => {
    const t = new THREE.Mesh(lowerToothGeo, mats.ivoryBone);
    t.position.set(Math.sin(ang) * 0.172, 0.004, 0.148 + Math.cos(ang) * 0.236);
    jaw.add(t);
  });

  // =========================================================
  // 6-PANEL STITCHED COTTON TWILL GMI BASEBALL CAP
  // =========================================================
  const cap = new THREE.Group();
  cap.position.set(0, 0.376, 0.026);
  cap.rotation.x = -0.13;
  head.add(cap);

  const crownGeo = trackGeo(
    new THREE.SphereGeometry(0.352, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.58)
  );
  crownGeo.scale(1.03, 0.96, 1.13);
  const crown = new THREE.Mesh(crownGeo, mats.capTwill);
  crown.castShadow = true;
  cap.add(crown);

  // 6 subtle stitched cotton panel seams radiating from the top button
  const seamCurvePts = [
    new THREE.Vector3(0, 0.326, 0),
    new THREE.Vector3(0, 0.255, 0.22),
    new THREE.Vector3(0, 0.11, 0.35),
    new THREE.Vector3(0, -0.04, 0.38),
  ];
  const seamGeo = trackGeo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamCurvePts), 12, 0.0045, 5, false)
  );
  for (let p = 0; p < 6; p++) {
    const seam = new THREE.Mesh(seamGeo, mats.chassisDark);
    seam.rotation.y = (p / 6) * Math.PI * 2 + Math.PI / 6;
    cap.add(seam);
  }

  // Cap top fabric button
  const capButton = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.028, 0.03, 0.018, 14)),
    mats.capTwill
  );
  capButton.position.set(0, 0.328, 0);
  cap.add(capButton);

  // Curved baseball cap visor brim
  const brim = new THREE.Mesh(trackGeo(createCapBrimGeometry()), mats.capTwill);
  brim.position.set(0, 0.014, 0.302);
  brim.castShadow = true;
  cap.add(brim);

  // Rear adjustable strap + signature lime buckle accent
  const rearStrap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.044, 0.03)),
    mats.capTwill
  );
  rearStrap.position.set(0, -0.024, -0.37);
  cap.add(rearStrap);

  const rearBuckle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.048, 0.05, 0.036)),
    mats.limeLed
  );
  rearBuckle.position.set(0.03, -0.024, -0.373);
  cap.add(rearBuckle);

  // Authoritative white embroidered GMI emblem curved flush onto front crown
  const emblemPlaneGeo = trackGeo(new THREE.PlaneGeometry(0.2, 0.145, 10, 4));
  const epPos = emblemPlaneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < epPos.count; i++) {
    const px = epPos.getX(i);
    const py = epPos.getY(i);
    const pz = -px * px * 1.08 - py * py * 0.48;
    epPos.setXYZ(i, px, py, pz);
  }
  emblemPlaneGeo.computeVertexNormals();
  const capEmblem = new THREE.Mesh(emblemPlaneGeo, mats.capEmblemDecal);
  capEmblem.position.set(0, 0.168, 0.354);
  capEmblem.rotation.x = -0.35;
  cap.add(capEmblem);

  // =========================================================
  // ARMS (clear-lavender polycarbonate sleeves over servo joints & sculpted fists)
  // =========================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.27, 0.01);
    torso.add(shoulder);

    const shoulderBall = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.056, 16, 12)),
      mats.jointSteel
    );
    shoulder.add(shoulderBall);

    const shoulderRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.052, 0.009, 8, 16)),
      mats.chassisDark
    );
    shoulderRing.rotation.y = Math.PI / 2;
    shoulder.add(shoulderRing);

    const upperCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.034, 0.03, 0.16, 12)),
      mats.chassisDark
    );
    upperCore.position.set(side * 0.03, -0.08, 0);
    upperCore.rotation.z = side * 0.22;
    shoulder.add(upperCore);

    const upperShell = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.072, 0.11, 10, 18)),
      mats.shellGlass
    );
    upperShell.position.set(side * 0.03, -0.08, 0);
    upperShell.rotation.z = side * 0.22;
    upperShell.renderOrder = 3;
    shoulder.add(upperShell);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.06, -0.17, 0.01);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.045, 14, 12)),
      mats.jointSteel
    );
    elbow.add(elbowJoint);

    const forearmCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.029, 0.026, 0.13, 12)),
      mats.chassisDark
    );
    forearmCore.position.set(0, -0.07, 0.03);
    forearmCore.rotation.x = -0.35;
    elbow.add(forearmCore);

    const forearmShell = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.09, 10, 18)),
      mats.shellGlass
    );
    forearmShell.position.set(0, -0.07, 0.03);
    forearmShell.rotation.x = -0.35;
    forearmShell.renderOrder = 3;
    elbow.add(forearmShell);

    const wristAccent = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.048, 0.05, 0.022, 14)),
      mats.limeLed
    );
    wristAccent.position.set(0, -0.13, 0.058);
    wristAccent.rotation.x = -0.35;
    elbow.add(wristAccent);
    ledMeshes.push(wristAccent);

    const fist = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.066, 16, 14)),
      mats.chassisDark
    );
    fist.scale.set(0.95, 0.9, 1.08);
    fist.position.set(0, -0.17, 0.08);
    fist.castShadow = true;
    elbow.add(fist);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================
  // LEGS & STREETWEAR-TECH COLLECTIBLE SNEAKERS (matching 01-character-turnaround.png)
  // =========================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.135, 0.0, 0.0);
    pelvis.add(hip);

    const hipJoint = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.064, 16, 12)),
      mats.jointSteel
    );
    hip.add(hipJoint);

    const thighCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.038, 0.18, 12)),
      mats.chassisDark
    );
    thighCore.position.set(0, -0.1, 0);
    hip.add(thighCore);

    const thighShell = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.092, 0.11, 10, 18)),
      mats.shellGlass
    );
    thighShell.position.set(0, -0.1, 0);
    thighShell.renderOrder = 3;
    hip.add(thighShell);

    const knee = new THREE.Group();
    knee.position.set(0, -0.2, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.052, 14, 12)),
      mats.jointSteel
    );
    knee.add(kneeJoint);

    const shinCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.038, 0.034, 0.14, 12)),
      mats.chassisDark
    );
    shinCore.position.set(0, -0.08, 0);
    knee.add(shinCore);

    const shinShell = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.082, 0.08, 10, 18)),
      mats.shellGlass
    );
    shinShell.position.set(0, -0.08, 0);
    shinShell.renderOrder = 3;
    knee.add(shinShell);

    const foot = new THREE.Group();
    foot.position.set(0, -0.15, 0.02);
    knee.add(foot);

    // 1. Thick sculpted dark rubber sneaker outsole (bottom flush at y = 0)
    const soleGeo = trackGeo(new THREE.CapsuleGeometry(0.078, 0.145, 8, 16));
    soleGeo.rotateX(Math.PI / 2);
    soleGeo.scale(1.2, 0.44, 1.12);
    const sole = new THREE.Mesh(soleGeo, mats.shoeRubber);
    sole.position.set(0, -0.042, 0.056);
    sole.castShadow = true;
    foot.add(sole);

    // 2. Crisp curved off-white sneaker midsole wrap (matching turnaround shoe close-up!)
    const midsoleGeo = trackGeo(new THREE.CapsuleGeometry(0.075, 0.14, 8, 16));
    midsoleGeo.rotateX(Math.PI / 2);
    midsoleGeo.scale(1.16, 0.34, 1.09);
    const midsole = new THREE.Mesh(midsoleGeo, mats.shoeMidsole);
    midsole.position.set(0, -0.024, 0.054);
    foot.add(midsole);

    // 3. Vibrant lime side heel accent tab on sneaker midsole
    const limeStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.184, 0.026, 0.075)),
      mats.limeLed
    );
    limeStrip.position.set(0, -0.018, -0.022);
    foot.add(limeStrip);
    ledMeshes.push(limeStrip);

    // 4. Sculpted dark ballistic sneaker upper housing
    const shoeUpperGeo = trackGeo(new THREE.SphereGeometry(0.098, 18, 14));
    shoeUpperGeo.scale(0.96, 0.72, 1.38);
    const shoeUpper = new THREE.Mesh(shoeUpperGeo, mats.chassisDark);
    shoeUpper.position.set(0, 0.014, 0.042);
    foot.add(shoeUpper);

    // 5. Smooth sculpted ivory sneaker toe cap + subtle toe bumper groove
    const toeCapGeo = trackGeo(new THREE.SphereGeometry(0.084, 16, 12));
    toeCapGeo.scale(1.06, 0.68, 0.92);
    const toeCap = new THREE.Mesh(toeCapGeo, mats.ivoryBone);
    toeCap.position.set(0, -0.002, 0.14);
    toeCap.castShadow = true;
    foot.add(toeCap);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================
  // SINGLE SEAMLESS SCULPTED CURVED TAIL WITH ARTICULATED SPINE & LIME LEDS
  // =========================================================
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.06, -0.13);
  pelvis.add(tailBase);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.04),
    new THREE.Vector3(0, 0.025, -0.18),
    new THREE.Vector3(0, 0.095, -0.38),
    new THREE.Vector3(0, 0.215, -0.54),
    new THREE.Vector3(0, 0.345, -0.64),
  ]);

  // Continuous smooth clear-lavender polycarbonate outer tail
  const outerTailGeo = trackGeo(createSeamlessTaperedTailGeometry(tailCurve, 0.148, 0.026, 26, 20));
  const outerTailShell = new THREE.Mesh(outerTailGeo, mats.shellGlass);
  outerTailShell.renderOrder = 3;
  tailBase.add(outerTailShell);

  // Articulated inner mechanical vertebra spine inside the translucent tail
  const innerSpineGeo = trackGeo(createSeamlessTaperedTailGeometry(tailCurve, 0.068, 0.012, 18, 12));
  const innerSpine = new THREE.Mesh(innerSpineGeo, mats.chassisDark);
  tailBase.add(innerSpine);

  // Metallic servo rings along tail spine
  const ringPts = [0.22, 0.44, 0.66];
  ringPts.forEach((t, idx) => {
    const p = tailCurve.getPointAt(t);
    const tangent = tailCurve.getTangentAt(t);
    const r = THREE.MathUtils.lerp(0.072, 0.036, t);
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(r, 0.01, 8, 16)),
      idx === 1 ? mats.goldPin : mats.jointSteel
    );
    ring.position.copy(p);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    tailBase.add(ring);
  });

  // Glowing dual side lime LED telemetry strips curving cleanly along the mid-tail
  const ledCurvePts = [0.28, 0.48, 0.68].map((t) => tailCurve.getPointAt(t));
  for (const sx of [-1, 1]) {
    const offsetPts = ledCurvePts.map((p) => new THREE.Vector3(p.x + sx * 0.046, p.y - 0.008, p.z));
    const tailLed = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(offsetPts), 10, 0.012, 6, false)),
      mats.limeLed
    );
    tailBase.add(tailLed);
    ledMeshes.push(tailLed);
  }

  // Keep animator-compatible dummy child groups so DinoAnimator runs smoothly with zero changes
  const tailMid = new THREE.Group();
  tailMid.position.set(0, 0.06, -0.26);
  tailBase.add(tailMid);
  const tailTip = new THREE.Group();
  tailTip.position.set(0, 0.095, -0.21);
  tailMid.add(tailTip);

  // =========================================================
  // REDUNDANCY SHIELD AURA (hidden unless active)
  // =========================================================
  const shieldAura = new THREE.Group();
  shieldAura.visible = false;
  const shieldRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.76, 0.022, 10, 32)),
    mats.limeLed
  );
  shieldRing.position.set(0, 0.72, 0);
  shieldAura.add(shieldRing);

  const shieldDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.82, 20, 14)),
    mats.shieldAura
  );
  shieldDome.position.set(0, 0.72, 0);
  shieldDome.scale.set(0.95, 1.05, 0.85);
  shieldDome.renderOrder = 4;
  shieldAura.add(shieldDome);
  root.add(shieldAura);

  // =========================================================
  // P2 COMPANION AGENT NODE BOT (hidden unless active)
  // =========================================================
  const agentBot = new THREE.Group();
  agentBot.visible = false;
  const botBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.24)),
    mats.chassisDark
  );
  agentBot.add(botBody);
  const botShell = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.33, 0.29, 0.29)),
    mats.shellGlass
  );
  botShell.renderOrder = 3;
  agentBot.add(botShell);
  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.078, 0.026));
  const botEyeL = new THREE.Mesh(eyeGeo, mats.limeLed);
  botEyeL.position.set(0.148, 0.01, -0.046);
  agentBot.add(botEyeL);
  const botEyeR = new THREE.Mesh(eyeGeo, mats.limeLed);
  botEyeR.position.set(0.148, 0.01, 0.046);
  agentBot.add(botEyeR);
  agentBot.position.set(0.75, 1.55, 0.22);
  root.add(agentBot);

  return {
    root,
    facingGroup,
    pelvis,
    torso,
    head,
    jaw,
    cap,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    tailBase,
    tailMid,
    tailTip,
    shieldAura,
    agentBot,
    contactShadow,
    ledMeshes,
    dispose() {
      disposables.forEach((g) => g.dispose());
    },
  };
}
