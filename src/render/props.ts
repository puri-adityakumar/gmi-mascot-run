import * as THREE from 'three';
import { OBSTACLE_SPECS, ObstacleKind, PickupKind } from '../game/config';
import { MaterialLibrary } from './materials';

export interface PropVisual {
  group: THREE.Group;
  spinTarget?: THREE.Object3D;
  contactShadow?: THREE.Mesh;
}

/**
 * Factory creating high-detail industrial hardware obstacles & glowing collectibles
 * matching assets/final/06-props-and-pickups.png and assets/final/05-side-view-gameplay.png.
 */
export class PropFactory {
  private mats: MaterialLibrary;
  private resources: { dispose: () => void }[] = [];

  constructor(mats: MaterialLibrary) {
    this.mats = mats;
  }

  private track<T extends { dispose: () => void }>(resource: T): T {
    this.resources.push(resource);
    return resource;
  }

  createObstacleMesh(kind: ObstacleKind): PropVisual {
    const spec = OBSTACLE_SPECS[kind];
    const group = new THREE.Group();
    let spinTarget: THREE.Object3D | undefined;

    // Grounded contact shadow for ground hazards
    let contactShadow: THREE.Mesh | undefined;
    if (spec.action === 'jump') {
      contactShadow = new THREE.Mesh(
        this.track(new THREE.CircleGeometry(spec.width * 0.66, 20)),
        this.mats.contactShadow
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.015;
      group.add(contactShadow);
    }

    if (kind === 'crate') {
      // Heavy timber/composite GMI shipping crate with forged iron corner plates & rivets
      const w = spec.width;
      const h = spec.height;
      const d = 0.8;
      const body = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, h, d)), this.mats.woodCrate);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // 4 forged vertical iron corner rails + corner caps + hex bolt heads
      const railGeo = this.track(new THREE.BoxGeometry(0.088, h + 0.02, 0.088));
      const boltGeo = this.track(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 6));
      boltGeo.rotateX(Math.PI / 2);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const rail = new THREE.Mesh(railGeo, this.mats.crateMetal);
          rail.position.set(sx * (w * 0.5 - 0.018), h * 0.5, sz * (d * 0.5 - 0.018));
          group.add(rail);

          if (sz > 0) {
            for (const by of [0.12, h - 0.12]) {
              const bolt = new THREE.Mesh(boltGeo, this.mats.steelSilver);
              bolt.position.set(sx * (w * 0.5 - 0.03), by, d * 0.5 + 0.022);
              group.add(bolt);
            }
          }
        }
      }

      // Top & bottom metal bumper trim frames
      const trimGeo = this.track(new THREE.BoxGeometry(w + 0.048, 0.055, d + 0.048));
      const topTrim = new THREE.Mesh(trimGeo, this.mats.crateMetal);
      topTrim.position.y = h - 0.024;
      group.add(topTrim);
      const botTrim = new THREE.Mesh(trimGeo, this.mats.crateMetal);
      botTrim.position.y = 0.028;
      group.add(botTrim);
    } else if (kind === 'fan') {
      // Twin-fan industrial GPU cooling unit matching 06-props-and-pickups.png!
      const w = spec.width;
      const h = spec.height;
      const d = 0.66;

      // Industrial ivory-metallic upper chassis
      const housing = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w, h - 0.1, d)),
        this.mats.failoverArmor
      );
      housing.position.y = 0.1 + (h - 0.1) * 0.5;
      housing.castShadow = true;
      group.add(housing);

      // Dark metallic corner bumpers + hazard plinth
      const plinth = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w + 0.06, 0.11, d + 0.05)),
        this.mats.hazardStripe
      );
      plinth.position.y = 0.055;
      group.add(plinth);

      // Twin recessed fan shrouds & dual rotors
      const rotorRoot = new THREE.Group();
      const fanR = Math.min(w * 0.21, h * 0.34);
      const shroudGeo = this.track(new THREE.CylinderGeometry(fanR, fanR, 0.09, 20));
      shroudGeo.rotateX(Math.PI / 2);
      const guardGeo = this.track(new THREE.TorusGeometry(fanR * 1.02, 0.022, 8, 22));
      const bladeGeo = this.track(new THREE.BoxGeometry(0.042, fanR * 0.84, 0.014));
      const hubGeo = this.track(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12));
      hubGeo.rotateX(Math.PI / 2);

      for (const fx of [-w * 0.23, w * 0.23]) {
        const shroud = new THREE.Mesh(shroudGeo, this.mats.serverDark);
        shroud.position.set(fx, h * 0.56, d * 0.5 - 0.02);
        group.add(shroud);

        const guard = new THREE.Mesh(guardGeo, this.mats.crateMetal);
        guard.position.set(fx, h * 0.56, d * 0.5 + 0.032);
        group.add(guard);

        const subRotor = new THREE.Group();
        subRotor.position.set(fx, h * 0.56, d * 0.5 + 0.015);
        const hub = new THREE.Mesh(hubGeo, this.mats.limeLed);
        subRotor.add(hub);
        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2;
          const blade = new THREE.Mesh(bladeGeo, this.mats.chassisDark);
          blade.position.set(Math.cos(ang) * fanR * 0.45, Math.sin(ang) * fanR * 0.45, 0);
          blade.rotation.z = ang + Math.PI / 2;
          blade.rotation.y = 0.32;
          subRotor.add(blade);
        }
        rotorRoot.add(subRotor);
      }
      group.add(rotorRoot);
      spinTarget = rotorRoot;

      // Brushed silver side coolant pipe elbow + lime status bars
      const pipe = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.055, 0.055, h * 0.6, 12)),
        this.mats.steelSilver
      );
      pipe.position.set(w * 0.5 + 0.05, h * 0.45, 0);
      group.add(pipe);

      const led = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w * 0.32, 0.035, 0.03)),
        this.mats.limeLed
      );
      led.position.set(0, 0.16, d * 0.5 + 0.012);
      group.add(led);
    } else if (kind === 'battery') {
      // High-capacity 3-bay ivory & charcoal battery bank matching 06-props-and-pickups.png
      const w = spec.width;
      const h = spec.height;
      const d = 0.66;

      const base = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04)),
        this.mats.crateMetal
      );
      base.position.y = 0.06;
      group.add(base);

      // Ivory armor end-shields framing 3 dark power bays
      const endPlateGeo = this.track(new THREE.BoxGeometry(0.12, h - 0.14, d));
      for (const sx of [-1, 1]) {
        const plate = new THREE.Mesh(endPlateGeo, this.mats.failoverArmor);
        plate.position.set(sx * (w * 0.5 - 0.05), 0.1 + (h - 0.14) * 0.5, 0);
        plate.castShadow = true;
        group.add(plate);
      }

      const cellW = (w - 0.26) / 3;
      const cellGeo = this.track(new THREE.BoxGeometry(cellW - 0.02, h - 0.18, d - 0.06));
      const ledGeo = this.track(new THREE.BoxGeometry(cellW * 0.54, 0.038, 0.025));

      for (let i = -1; i <= 1; i++) {
        const cx = i * cellW;
        const cell = new THREE.Mesh(cellGeo, this.mats.serverDark);
        cell.position.set(cx, 0.12 + (h - 0.18) * 0.5, 0);
        cell.castShadow = true;
        group.add(cell);

        for (let row = 0; row < 4; row++) {
          const led = new THREE.Mesh(ledGeo, this.mats.limeLed);
          led.position.set(cx, 0.22 + row * 0.11, d * 0.5 - 0.02);
          group.add(led);
        }
      }

      // Twin arched brushed-steel grab handles on top
      const handleGeo = this.track(new THREE.TorusGeometry(0.11, 0.024, 8, 14, Math.PI));
      for (const hx of [-w * 0.24, w * 0.24]) {
        const handle = new THREE.Mesh(handleGeo, this.mats.steelSilver);
        handle.position.set(hx, h - 0.04, 0);
        group.add(handle);
      }
    } else if (kind === 'cable_tray') {
      // OVERHEAD LOW-CLEARANCE CABLE TRAY (bottom clearance y = 0.92; Dino crouch fits cleanly!)
      const w = spec.width;
      const clearanceY = spec.bottomY;

      const postGeo = this.track(new THREE.BoxGeometry(0.2, 2.38, 0.2));
      const capGeo = this.track(new THREE.BoxGeometry(0.22, 0.08, 0.22));
      const footGeo = this.track(new THREE.BoxGeometry(0.32, 0.14, 0.32));

      for (const sz of [-1.2, 1.2]) {
        const post = new THREE.Mesh(postGeo, this.mats.failoverArmor);
        post.position.set(0, 1.19, sz);
        post.castShadow = true;
        group.add(post);

        const foot = new THREE.Mesh(footGeo, this.mats.hazardStripe);
        foot.position.set(0, 0.07, sz);
        group.add(foot);

        const beacon = new THREE.Mesh(capGeo, this.mats.limeLed);
        beacon.position.set(0, 2.41, sz);
        group.add(beacon);
      }

      // Beveled overhead low-clearance hazard beam
      const hazBar = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w * 0.72, 0.22, 2.56)),
        this.mats.hazardStripe
      );
      hazBar.position.set(0, clearanceY + 0.13, 0);
      hazBar.castShadow = true;
      group.add(hazBar);

      // Curved braided sagging black+lime power cables wrapped in translucent lavender sleeves
      const cableOffsets = [-0.17, 0, 0.17];
      cableOffsets.forEach((ox, idx) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ox, clearanceY + 0.36, -1.2),
          new THREE.Vector3(ox, clearanceY + 0.26, 0),
          new THREE.Vector3(ox, clearanceY + 0.36, 1.2),
        ]);
        const cable = new THREE.Mesh(
          this.track(new THREE.TubeGeometry(curve, 14, 0.056, 10, false)),
          idx === 1 ? this.mats.cableLime : this.mats.cableBlack
        );
        group.add(cable);

        // Translucent lavender insulation sleeve around center of cable
        const sleeve = new THREE.Mesh(
          this.track(new THREE.TubeGeometry(curve, 12, 0.074, 10, false)),
          this.mats.shellGlass
        );
        sleeve.renderOrder = 3;
        group.add(sleeve);
      });

      // Upper steel gantry beam visually closing the jump path (matching topY = 3.3)
      const upperFrame = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w * 0.58, 0.28, 2.56)),
        this.mats.serverDark
      );
      upperFrame.position.set(0, 2.25, 0);
      group.add(upperFrame);

      const strip = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w * 0.76, 0.045, 0.04)),
        this.mats.limeLed
      );
      strip.position.set(0, clearanceY + 0.26, 1.29);
      group.add(strip);
    } else if (kind === 'trolley') {
      // Industrial GPU maintenance cart matching 06-props-and-pickups.png
      const w = spec.width;
      const h = spec.height;
      const d = 0.7;

      const deck = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w * 0.9, h * 0.56, d)),
        this.mats.failoverArmor
      );
      deck.position.y = 0.2 + h * 0.28;
      deck.castShadow = true;
      group.add(deck);

      // Dark steel drawer faces with brushed silver pulls
      const drawer = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w * 0.74, h * 0.36, d + 0.03)),
        this.mats.serverDark
      );
      drawer.position.y = 0.2 + h * 0.28;
      group.add(drawer);

      for (const dy of [-0.08, 0.08]) {
        const pull = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(w * 0.38, 0.024, 0.03)),
          this.mats.steelSilver
        );
        pull.position.set(0, 0.2 + h * 0.28 + dy, d * 0.5 + 0.025);
        group.add(pull);
      }

      // Coiled lime maintenance cable hanging on cart side
      const coil = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.14, 0.03, 8, 16)),
        this.mats.cableLime
      );
      coil.position.set(-w * 0.46, 0.42, 0);
      coil.rotation.y = Math.PI / 2;
      group.add(coil);

      // Top diagnostic laptop + lime toolbox
      const laptop = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.28, 0.2, 0.04)),
        this.mats.serverDark
      );
      laptop.position.set(-0.1, h - 0.06, -0.08);
      laptop.rotation.x = -0.22;
      group.add(laptop);

      const screenBadge = new THREE.Mesh(
        this.track(new THREE.PlaneGeometry(0.18, 0.13)),
        this.mats.capEmblemDecal
      );
      screenBadge.position.set(-0.1, h - 0.06, -0.055);
      screenBadge.rotation.x = -0.22;
      group.add(screenBadge);

      const toolbox = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.28, 0.15, 0.32)),
        this.mats.acidLimeAccent
      );
      toolbox.position.set(0.18, h - 0.11, 0.04);
      group.add(toolbox);

      // Push bar handle on right side
      const bar = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 10)),
        this.mats.crateMetal
      );
      bar.position.set(w * 0.48, h * 0.72, 0);
      bar.rotation.z = -0.25;
      group.add(bar);

      // Detailed swivel caster wheels
      const wheelsGroup = new THREE.Group();
      const wheelGeo = this.track(new THREE.CylinderGeometry(0.095, 0.095, 0.065, 14));
      wheelGeo.rotateX(Math.PI / 2);
      const hubGeo = this.track(new THREE.CylinderGeometry(0.042, 0.042, 0.074, 10));
      hubGeo.rotateX(Math.PI / 2);
      for (const sx of [-w * 0.35, w * 0.35]) {
        for (const sz of [-d * 0.4, d * 0.4]) {
          const wheel = new THREE.Mesh(wheelGeo, this.mats.shoeRubber);
          wheel.position.set(sx, 0.095, sz);
          wheelsGroup.add(wheel);
          const hub = new THREE.Mesh(hubGeo, this.mats.steelSilver);
          hub.position.set(sx, 0.095, sz);
          wheelsGroup.add(hub);
        }
      }
      group.add(wheelsGroup);
      spinTarget = wheelsGroup;
    } else if (kind === 'canister') {
      // Rolling compute canister with translucent lavender outer drum & glowing lime core
      const r = spec.height * 0.5;
      const body = new THREE.Group();
      body.position.y = r;

      const core = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.62, 20)),
        this.mats.serverDark
      );
      core.rotation.x = Math.PI / 2;
      core.castShadow = true;
      body.add(core);

      const glassDrum = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.54, 22)),
        this.mats.shellGlass
      );
      glassDrum.rotation.x = Math.PI / 2;
      glassDrum.renderOrder = 3;
      body.add(glassDrum);

      const rimGeo = this.track(new THREE.TorusGeometry(r * 0.9, 0.046, 10, 24));
      for (const sz of [-0.28, 0.28]) {
        const rim = new THREE.Mesh(rimGeo, this.mats.steelSilver);
        rim.position.z = sz;
        body.add(rim);
      }

      const limeRing = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(r * 0.84, 0.026, 8, 22)),
        this.mats.limeLed
      );
      body.add(limeRing);

      const emblemCap = new THREE.Mesh(
        this.track(new THREE.CircleGeometry(r * 0.66, 20)),
        this.mats.coinFace
      );
      emblemCap.position.z = 0.34;
      body.add(emblemCap);

      group.add(body);
      spinTarget = body;
    } else if (kind === 'arch') {
      // Pass-through industrial checkpoint scanner arch strictly outside playable lane (Z = ±1.44)
      const pillarGeo = this.track(new THREE.BoxGeometry(0.36, 2.75, 0.34));
      for (const sz of [-1.44, 1.44]) {
        const pillar = new THREE.Mesh(pillarGeo, this.mats.failoverArmor);
        pillar.position.set(0, 1.375, sz);
        group.add(pillar);

        const base = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.46, 0.22, 0.44)),
          this.mats.crateMetal
        );
        base.position.set(0, 0.11, sz);
        group.add(base);

        const ledStrip = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(0.38, 1.2, 0.05)),
          this.mats.limeLed
        );
        ledStrip.position.set(0, 1.35, sz + (sz > 0 ? -0.16 : 0.16));
        group.add(ledStrip);
      }

      const header = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.46, 0.42, 3.3)),
        this.mats.serverDark
      );
      header.position.set(0, 2.86, 0);
      group.add(header);

      const headerAccent = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.5, 0.07, 2.95)),
        this.mats.limeLed
      );
      headerAccent.position.set(0, 2.66, 0);
      group.add(headerAccent);
    }

    return { group, spinTarget, contactShadow };
  }

  createPickupMesh(kind: PickupKind): THREE.Group {
    const group = new THREE.Group();

    // Soft radiant lime glow aura sprite behind every collectible (matching 05-side-view-gameplay.png!)
    const aura = new THREE.Sprite(this.mats.pickupGlowSprite);
    aura.scale.setScalar(kind === 'credit' ? 0.92 : 1.35);
    aura.renderOrder = 2;
    group.add(aura);

    if (kind === 'credit') {
      // Compute Credit Coin with dark specular face, crisp white GMI emblem, and glowing lime outer rim
      const coin = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.25, 0.25, 0.062, 24)),
        [this.mats.acidLimeAccent, this.mats.coinFace, this.mats.coinFace]
      );
      coin.rotation.x = Math.PI / 2;
      group.add(coin);

      const rim = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.255, 0.018, 8, 24)),
        this.mats.steelSilver
      );
      group.add(rim);
    } else if (kind === 'shield') {
      // Redundancy Shield crest with beveled lavender crystal body, glowing lime aura & emblem
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.36);
      shape.lineTo(0.28, 0.26);
      shape.lineTo(0.24, -0.08);
      shape.quadraticCurveTo(0.15, -0.28, 0, -0.36);
      shape.quadraticCurveTo(-0.15, -0.28, -0.24, -0.08);
      shape.lineTo(-0.28, 0.26);
      shape.closePath();

      const shieldGeo = this.track(
        new THREE.ExtrudeGeometry(shape, {
          depth: 0.075,
          bevelEnabled: true,
          bevelThickness: 0.028,
          bevelSize: 0.022,
          bevelSegments: 3,
        })
      );
      shieldGeo.center();
      const mesh = new THREE.Mesh(shieldGeo, this.mats.shieldPickupShell);
      group.add(mesh);

      const badge = new THREE.Mesh(
        this.track(new THREE.PlaneGeometry(0.28, 0.21)),
        this.mats.capEmblemDecal
      );
      badge.position.z = 0.075;
      group.add(badge);

      const ring = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.38, 0.018, 8, 28)),
        this.mats.limeLed
      );
      group.add(ring);

      // Horizontal floating ground halo ring (matching 05-side-view-gameplay.png!)
      const floorRing = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.42, 0.014, 8, 28)),
        this.mats.limeLed
      );
      floorRing.rotation.x = Math.PI / 2;
      floorRing.position.y = -0.34;
      group.add(floorRing);
    } else if (kind === 'boost') {
      const chip = new THREE.Group();
      chip.rotation.z = Math.PI / 12;
      group.add(chip);

      const boardShape = new THREE.Shape([
        new THREE.Vector2(-0.18, 0.23), new THREE.Vector2(0.18, 0.23),
        new THREE.Vector2(0.23, 0.18), new THREE.Vector2(0.23, -0.18),
        new THREE.Vector2(0.18, -0.23), new THREE.Vector2(-0.18, -0.23),
        new THREE.Vector2(-0.23, -0.18), new THREE.Vector2(-0.23, 0.18),
      ]);
      const boardGeometry = this.track(new THREE.ExtrudeGeometry(boardShape, { depth: 0.06, bevelEnabled: false }));
      boardGeometry.translate(0, 0, -0.03);
      chip.add(new THREE.Mesh(boardGeometry, this.mats.steelSilver));

      const die = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.36, 0.36, 0.12)),
        [
          this.mats.goldPin,
          this.mats.goldPin,
          this.mats.goldPin,
          this.mats.goldPin,
          this.mats.boostChipFace,
          this.mats.boostChipFace,
        ]
      );
      chip.add(die);

      const contacts = this.track(new THREE.InstancedMesh(
        this.track(new THREE.BoxGeometry(0.052, 0.038, 0.074)),
        this.mats.goldPin,
        8
      ));
      const transform = new THREE.Matrix4();
      for (let i = 0; i < 8; i++) {
        contacts.setMatrixAt(i, transform.makeTranslation(i < 4 ? -0.225 : 0.225, (i % 4 - 1.5) * 0.084, 0));
      }
      chip.add(contacts);
    } else if (kind === 'failover') {
      // Failover Core: segmented ivory armor plates around a glowing lime core
      const core = new THREE.Mesh(
        this.track(new THREE.OctahedronGeometry(0.22, 1)),
        this.mats.limeLed
      );
      group.add(core);

      const armorRing1 = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.27, 0.052, 10, 22)),
        this.mats.failoverArmor
      );
      group.add(armorRing1);

      const armorRing2 = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.27, 0.052, 10, 22)),
        this.mats.failoverArmor
      );
      armorRing2.rotation.y = Math.PI / 2;
      group.add(armorRing2);
    } else if (kind === 'agent') {
      // Chamfered Agent Node cube pickup
      const body = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.32, 0.28, 0.28)),
        this.mats.chassisDark
      );
      group.add(body);

      const shell = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.39, 0.35, 0.35)),
        this.mats.shellGlass
      );
      shell.renderOrder = 3;
      group.add(shell);

      const eyeGeo = this.track(new THREE.BoxGeometry(0.048, 0.095, 0.028));
      for (const ex of [-0.065, 0.065]) {
        const eye = new THREE.Mesh(eyeGeo, this.mats.limeLed);
        eye.position.set(ex, 0.01, 0.16);
        group.add(eye);
      }
    }

    return group;
  }

  dispose(): void {
    this.resources.forEach((resource) => resource.dispose());
    this.resources = [];
  }
}
