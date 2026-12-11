import * as THREE from 'three';
import { PHYSICS } from '../../game/config';
import { MaterialLibrary } from '../materials';

const L = PHYSICS.CHUNK_LENGTH; // 24 units

/**
 * Creates a gently draped linen noren curtain mesh with natural fabric wave folds.
 */
function createDrapedNorenGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(3.2, 1.08, 18, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Top edge pinned flat to pole; lower fabric billows softly in breeze
    const drop = Math.max(0, 0.54 - y);
    const wave = Math.sin(x * 3.4) * 0.032 * drop + Math.cos(x * 1.8) * 0.018 * drop;
    pos.setZ(i, wave + drop * 0.04);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted ribbed chōchin paper lantern lathe profile.
 */
function createLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = (t - 0.5) * 0.68;
    const belly = Math.sin(t * Math.PI);
    const r = 0.14 + Math.pow(belly, 0.55) * 0.135;
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 18);
}

/**
 * Builds one 24-unit sunlit Japanese neighborhood street chunk matching
 * assets/final/05-side-view-gameplay.png and assets/final/02-japanese-street.png.
 */
export function buildStreetChunk(
  mats: MaterialLibrary,
  variant: number,
  geos: THREE.BufferGeometry[]
): THREE.Group {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const chunk = new THREE.Group();
  chunk.name = `StreetChunk_${variant}`;

  // =========================================================
  // 1. ROAD, MOSSY CUT-STONE RETAINING CURB & FOREGROUND FRAMING
  // =========================================================
  const road = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 3.0)), mats.streetAsphalt);
  road.position.set(0, -0.12, 0);
  road.receiveShadow = true;
  chunk.add(road);

  // Weathered mossy Japanese ashlar granite curb (ishigaki) along road edge
  const frontCurb = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.42, 0.62)), mats.streetCurb);
  frontCurb.position.set(0, -0.13, 1.78);
  frontCurb.receiveShadow = true;
  chunk.add(frontCurb);

  // Shadowed mossy stone retaining ground extending downward toward camera (no stretched blocks!)
  const frontApron = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.72, 3.2)), mats.streetApron);
  frontApron.position.set(0, -0.58, 3.45);
  chunk.add(frontApron);

  // Lush low dark-green foreground botanical leaves framing the bottom mossy stone edge (strictly outside playfield!)
  const fgLeafGeo = track(new THREE.DodecahedronGeometry(0.28, 1));
  const fgLeafPositions: [number, number, number, number][] = [
    [-10.4, -0.14, 2.42, 1.25],
    [-9.6, -0.2, 2.52, 1.0],
    [-8.9, -0.24, 2.48, 0.92],
    [-3.2, -0.22, 2.55, 1.05],
    [1.6, -0.16, 2.44, 1.2],
    [2.35, -0.22, 2.54, 0.95],
    [3.1, -0.26, 2.58, 0.85],
    [9.4, -0.18, 2.45, 1.18],
    [10.3, -0.24, 2.52, 0.98],
  ];
  fgLeafPositions.forEach(([fx, fy, fz, sc]) => {
    const shrub = new THREE.Mesh(fgLeafGeo, mats.foliageGreen);
    shrub.position.set(fx, fy, fz);
    shrub.scale.set(sc * 1.45, sc * 0.78, sc * 0.85);
    chunk.add(shrub);
  });

  // Rear stone curb + neighborhood sidewalk
  const rearCurb = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.36, 0.38)), mats.streetCurb);
  rearCurb.position.set(0, -0.06, -1.66);
  rearCurb.receiveShadow = true;
  chunk.add(rearCurb);

  const rearWalk = new THREE.Mesh(track(new THREE.BoxGeometry(L, 0.24, 6.4)), mats.streetConcrete);
  rearWalk.position.set(0, -0.08, -4.9);
  rearWalk.receiveShadow = true;
  chunk.add(rearWalk);

  // Extended lush green valley floor behind neighborhood so outdoor perimeter never hits void
  const farGround = new THREE.Mesh(track(new THREE.PlaneGeometry(L + 2, 28)), mats.distantHill);
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.set(0, -0.18, -18);
  chunk.add(farGround);

  // =========================================================
  // 2. MIDGROUND ARCHITECTURE (Z = -3.1 to -5.5)
  // =========================================================
  const buildMachiya = (xPos: number, withNoren: boolean) => {
    const g = new THREE.Group();
    g.position.set(xPos, 0.04, -3.85);

    // Stone plinth foundation base
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 0.28, 3.0)), mats.streetCurb);
    plinth.position.y = 0.14;
    g.add(plinth);

    // Aged dark-cedar timber main structure
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(7.4, 4.15, 2.85)), mats.streetWoodWall);
    body.position.y = 2.22;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Exposed structural cedar corner & bay columns (hashira)
    const pillarGeo = track(new THREE.BoxGeometry(0.18, 4.2, 0.22));
    for (const px of [-3.65, -0.1, 3.65]) {
      const col = new THREE.Mesh(pillarGeo, mats.trunkBrown);
      col.position.set(px, 2.22, 1.44);
      g.add(col);
    }

    // Glowing cozy interior shoji lattice windows recessed in cedar frames
    const winGeo = track(new THREE.PlaneGeometry(2.85, 1.8));
    for (const wx of [-1.85, 1.8]) {
      const win = new THREE.Mesh(winGeo, mats.streetWarmWindow);
      win.position.set(wx, 1.24, 1.44);
      g.add(win);
    }

    // Upper floor warm shoji window
    const upWin = new THREE.Mesh(track(new THREE.PlaneGeometry(2.1, 1.05)), mats.streetWarmWindow);
    upWin.position.set(1.2, 3.4, 1.44);
    g.add(upWin);

    // Corrugated kawara clay tiled lower eave roof + ridge beam + rafter tails
    const lowerEave = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.1, 0.2, 1.65)),
      mats.streetRoofTile
    );
    lowerEave.position.set(0, 2.48, 1.72);
    lowerEave.rotation.x = 0.28;
    lowerEave.castShadow = true;
    g.add(lowerEave);

    const eaveEdge = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.15, 0.1, 0.12)),
      mats.trunkBrown
    );
    eaveEdge.position.set(0, 2.22, 2.46);
    g.add(eaveEdge);

    // Upper pitched kawara tiled roof + ridge cap
    const upperRoof = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.2, 0.3, 3.85)),
      mats.streetRoofTile
    );
    upperRoof.position.set(0, 4.42, 0.15);
    upperRoof.rotation.x = 0.3;
    g.add(upperRoof);

    const ridgeCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.14, 8.25, 10)),
      mats.streetRoofTile
    );
    ridgeCap.rotation.z = Math.PI / 2;
    ridgeCap.position.set(0, 4.98, -0.45);
    g.add(ridgeCap);

    if (withNoren) {
      // Wooden hanging rod + gently billowing white linen GMI Cloud // noren curtain
      const rod = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.032, 3.5, 8)),
        mats.trunkBrown
      );
      rod.rotation.z = Math.PI / 2;
      rod.position.set(-1.55, 2.32, 1.98);
      g.add(rod);

      const noren = new THREE.Mesh(track(createDrapedNorenGeometry()), mats.streetNoren);
      noren.position.set(-1.55, 1.82, 1.98);
      g.add(noren);

      // Sculpted glowing ribbed chōchin paper lantern + warm halo sprite
      const lantern = new THREE.Mesh(track(createLanternGeometry()), mats.streetLantern);
      lantern.position.set(-3.45, 1.88, 2.04);
      g.add(lantern);

      const capGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12));
      const capT = new THREE.Mesh(capGeo, mats.chassisDark);
      capT.position.set(-3.45, 2.24, 2.04);
      g.add(capT);
      const capB = new THREE.Mesh(capGeo, mats.chassisDark);
      capB.position.set(-3.45, 1.52, 2.04);
      g.add(capB);

      const lanternGlow = new THREE.Sprite(mats.warmGlowSprite);
      lanternGlow.position.set(-3.45, 1.88, 2.15);
      lanternGlow.scale.setScalar(1.35);
      g.add(lanternGlow);
    }

    // Wooden sidewalk GMI A-frame menu/info board beside storefront
    const aFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.05, 0.08)), mats.streetSidewalkSign);
    aFrame.position.set(3.4, 0.56, 1.75);
    aFrame.rotation.y = -0.24;
    aFrame.rotation.x = -0.14;
    g.add(aFrame);

    // Potted doorway shrub with lush multi-lobe foliage
    const pot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 12)),
      mats.streetCurb
    );
    pot.position.set(-3.4, 0.17, 1.72);
    g.add(pot);
    const bushGeo = track(new THREE.DodecahedronGeometry(0.26, 1));
    for (const [bx, by, bz] of [
      [-3.4, 0.5, 1.72],
      [-3.22, 0.44, 1.78],
      [-3.56, 0.45, 1.66],
      [-3.38, 0.66, 1.72],
    ]) {
      const leaf = new THREE.Mesh(bushGeo, mats.foliageGreen);
      leaf.position.set(bx, by, bz);
      g.add(leaf);
    }

    chunk.add(g);
  };

  const buildGmiUtilityWall = (xPos: number) => {
    const g = new THREE.Group();
    g.position.set(xPos, 0.04, -3.15);

    // Weathered architectural concrete wall with embedded GMI Cloud // GPU Infrastructure relief
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 2.15, 0.48)), mats.streetConcrete);
    wall.position.y = 1.075;
    wall.receiveShadow = true;
    g.add(wall);

    // Stone coping cap along top of concrete wall
    const coping = new THREE.Mesh(track(new THREE.BoxGeometry(7.7, 0.14, 0.56)), mats.streetCurb);
    coping.position.y = 2.2;
    g.add(coping);

    const signBoard = new THREE.Mesh(track(new THREE.PlaneGeometry(4.5, 1.85)), mats.streetGmiSign);
    signBoard.position.set(0.35, 1.12, 0.25);
    g.add(signBoard);

    // Wrought-iron perimeter security fence atop wall
    for (const ry of [2.52, 3.02]) {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 0.055, 0.055)), mats.chassisDark);
      rail.position.set(0, ry, 0);
      g.add(rail);
    }
    const postGeo = track(new THREE.BoxGeometry(0.048, 0.92, 0.048));
    for (let px = -3.6; px <= 3.6; px += 0.52) {
      const post = new THREE.Mesh(postGeo, mats.chassisDark);
      post.position.set(px, 2.68, 0);
      g.add(post);
    }

    // Detailed industrial white outdoor GPU chiller units visible behind fence (matching 05-side-view-gameplay.png!)
    for (const ux of [-1.75, 1.25]) {
      const chiller = new THREE.Mesh(track(new THREE.BoxGeometry(2.25, 1.85, 1.25)), mats.failoverArmor);
      chiller.position.set(ux, 2.2, -1.4);
      g.add(chiller);

      const grille = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.88, 0.08)), mats.serverDark);
      grille.position.set(ux, 2.38, -0.76);
      g.add(grille);

      // Horizontal louver slats across chiller intake
      const slatGeo = track(new THREE.BoxGeometry(1.72, 0.04, 0.1));
      for (let s = 0; s < 5; s++) {
        const slat = new THREE.Mesh(slatGeo, mats.steelSilver);
        slat.position.set(ux, 2.08 + s * 0.15, -0.74);
        g.add(slat);
      }

      // Twin lime // graphic slashes on chiller housing
      for (const sx of [0.46, 0.64]) {
        const slash = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.11, 0.44, 0.08)),
          mats.acidLimeAccent
        );
        slash.position.set(ux + sx, 2.38, -0.73);
        slash.rotation.z = -0.26;
        g.add(slash);
      }
    }

    chunk.add(g);
  };

  const buildTownhouseAndVending = (xPos: number) => {
    const g = new THREE.Group();
    g.position.set(xPos, 0.04, -4.1);

    const lower = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 2.45, 2.6)), mats.streetConcrete);
    lower.position.y = 1.225;
    g.add(lower);

    const upper = new THREE.Mesh(track(new THREE.BoxGeometry(6.95, 2.55, 2.7)), mats.streetPlaster);
    upper.position.y = 3.72;
    g.add(upper);

    // Upper window + balcony + dark metal railing
    const upWin = new THREE.Mesh(track(new THREE.PlaneGeometry(2.2, 1.35)), mats.streetWarmWindow);
    upWin.position.set(-1.1, 3.6, 1.37);
    g.add(upWin);

    const balcony = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.16, 0.72)), mats.streetConcrete);
    balcony.position.set(-1.1, 2.6, 1.56);
    g.add(balcony);
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.06, 0.06)), mats.chassisDark);
    rail.position.set(-1.1, 3.3, 1.88);
    g.add(rail);

    // Wall-mounted AC condenser unit with fan grille
    const ac = new THREE.Mesh(track(new THREE.BoxGeometry(0.78, 0.54, 0.36)), mats.failoverArmor);
    ac.position.set(2.1, 2.88, 1.48);
    g.add(ac);
    const acFan = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14)), mats.serverDark);
    acFan.rotation.x = Math.PI / 2;
    acFan.position.set(1.98, 2.88, 1.66);
    g.add(acFan);

    // Signature lime Japanese beverage vending machine beside storefront
    const vend = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 1.88, 0.7)), mats.acidLimeAccent);
    vend.position.set(2.45, 0.94, 1.66);
    g.add(vend);
    const vendGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 1.12, 0.06)), mats.streetWarmWindow);
    vendGlass.position.set(2.45, 1.18, 2.0);
    g.add(vendGlass);

    chunk.add(g);
  };

  // =========================================================
  // 3. LUSH BRANCHING SAKURA TREES (InstancedMesh dappled blossoms!)
  // =========================================================
  const blossomMatrices: { pos: THREE.Vector3; scale: THREE.Vector3; color: THREE.Color }[] = [];
  const sakuraPalette = [
    new THREE.Color('#fff0f5'),
    new THREE.Color('#f9c6d8'),
    new THREE.Color('#f0a2be'),
    new THREE.Color('#fddde8'),
  ];

  const addSakuraTree = (xPos: number, zPos: number, scale = 1.0, seedOffset = 0) => {
    const t = new THREE.Group();
    t.position.set(xPos, 0.04, zPos);
    t.scale.setScalar(scale);

    // Gnarled textured dark cherry trunk + reaching main & secondary boughs
    const trunk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.15, 0.25, 3.1, 10)),
      mats.trunkBrown
    );
    trunk.position.y = 1.52;
    trunk.rotation.z = -0.12;
    t.add(trunk);

    const bough1 = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.075, 0.135, 2.8, 8)),
      mats.trunkBrown
    );
    bough1.position.set(0.95, 3.15, 0.52);
    bough1.rotation.z = -0.82;
    bough1.rotation.x = 0.25;
    t.add(bough1);

    const bough2 = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.06, 0.11, 2.1, 8)),
      mats.trunkBrown
    );
    bough2.position.set(-0.75, 3.1, 0.18);
    bough2.rotation.z = 0.72;
    bough2.rotation.x = 0.12;
    t.add(bough2);

    chunk.add(t);

    // Airy fine textured blossom clusters (90 small floral puffs per tree — delicate Japanese cherry blossom canopy!)
    const centers: [number, number, number, number][] = [
      [0.0, 3.65, 0.15, 1.38],
      [1.25, 3.92, 0.65, 1.28],
      [2.15, 3.7, 1.05, 1.1],
      [-1.05, 3.58, 0.2, 1.15],
      [0.45, 4.35, -0.15, 1.15],
    ];
    let idx = seedOffset;
    centers.forEach(([cx, cy, cz, spread]) => {
      for (let k = 0; k < 18; k++) {
        idx++;
        const a1 = ((idx * 137.508) % 360) * (Math.PI / 180);
        const a2 = ((idx * 53.3) % 180) * (Math.PI / 180) - Math.PI / 2;
        const rad = (0.24 + ((idx * 29) % 100) / 118) * spread;
        const bx = xPos + (cx + Math.cos(a1) * Math.cos(a2) * rad) * scale;
        const by = 0.04 + (cy + Math.sin(a2) * rad * 0.56) * scale;
        const bz = zPos + (cz + Math.sin(a1) * Math.cos(a2) * rad * 0.82) * scale;
        const bs = (0.36 + ((idx * 17) % 10) * 0.032) * scale;
        blossomMatrices.push({
          pos: new THREE.Vector3(bx, by, bz),
          scale: new THREE.Vector3(bs * 1.22, bs * 0.82, bs * 0.96),
          color: sakuraPalette[idx % sakuraPalette.length],
        });
      }
    });
  };

  if (variant % 2 === 0) {
    buildMachiya(-7.4, true);
    buildGmiUtilityWall(0.8);
    buildTownhouseAndVending(8.5);
    addSakuraTree(-3.2, -2.55, 1.06, 11);
    addSakuraTree(5.2, -3.3, 0.94, 71);
  } else {
    buildTownhouseAndVending(-8.0);
    buildMachiya(0.2, true);
    buildGmiUtilityWall(8.4);
    addSakuraTree(-4.2, -2.95, 0.96, 131);
    addSakuraTree(4.4, -2.55, 1.1, 191);
  }

  // Build single batched InstancedMesh for all dappled sakura blossoms in this chunk
  const blossomGeo = track(new THREE.IcosahedronGeometry(0.46, 1));
  const blossomInst = new THREE.InstancedMesh(blossomGeo, mats.sakuraBlossom, blossomMatrices.length);
  const dummy = new THREE.Object3D();
  blossomMatrices.forEach((b, i) => {
    dummy.position.copy(b.pos);
    dummy.scale.copy(b.scale);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    dummy.updateMatrix();
    blossomInst.setMatrixAt(i, dummy.matrix);
    blossomInst.setColorAt(i, b.color);
  });
  blossomInst.instanceMatrix.needsUpdate = true;
  if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
  chunk.add(blossomInst);

  // =========================================================
  // 4. UTILITY POLES + CATENARY POWER LINES
  // =========================================================
  const poleXPositions = [-10.5, 1.5];
  const poleGeo = track(new THREE.CylinderGeometry(0.085, 0.12, 6.4, 10));
  const armGeo = track(new THREE.BoxGeometry(0.08, 0.08, 1.3));
  poleXPositions.forEach((px) => {
    const pole = new THREE.Mesh(poleGeo, mats.streetConcrete);
    pole.position.set(px, 3.2, -2.05);
    chunk.add(pole);

    const arm = new THREE.Mesh(armGeo, mats.crateMetal);
    arm.position.set(px, 5.55, -2.05);
    chunk.add(arm);

    const lampHood = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.14, 12)), mats.chassisDark);
    lampHood.position.set(px, 4.78, -1.62);
    chunk.add(lampHood);

    const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 10, 8)), mats.streetLantern);
    lamp.position.set(px, 4.66, -1.62);
    chunk.add(lamp);
  });

  for (const cz of [-2.45, -1.65]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-L / 2, 5.52, cz),
      new THREE.Vector3(-L / 4, 5.08, cz),
      new THREE.Vector3(0, 5.52, cz),
      new THREE.Vector3(L / 4, 5.08, cz),
      new THREE.Vector3(L / 2, 5.52, cz),
    ]);
    const wire = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 18, 0.017, 5, false)),
      mats.cableBlack
    );
    chunk.add(wire);
  }

  // =========================================================
  // 5. DISTANT SCENIC LAYER: FORESTED HILLS + VERMILION 5-STORY PAGODA
  // =========================================================
  const hillGeo = track(new THREE.SphereGeometry(7.2, 16, 10));
  const hill1 = new THREE.Mesh(hillGeo, mats.distantHill);
  hill1.position.set(-5.8, -1.4, -18.5);
  hill1.scale.set(1.85, 0.85, 0.65);
  chunk.add(hill1);

  const hill2 = new THREE.Mesh(hillGeo, mats.distantHill);
  hill2.position.set(6.5, -0.8, -20.5);
  hill2.scale.set(2.1, 0.98, 0.65);
  chunk.add(hill2);

  if (variant % 2 === 0) {
    // Iconic distant 5-story Japanese vermilion & slate pagoda rising over trees
    const pagoda = new THREE.Group();
    pagoda.position.set(4.8, 3.1, -16.5);
    for (let tier = 0; tier < 5; tier++) {
      const w = 1.55 - tier * 0.17;
      const tierRoof = new THREE.Mesh(
        track(new THREE.ConeGeometry(w, 0.36, 4)),
        mats.streetRoofTile
      );
      tierRoof.rotation.y = Math.PI / 4;
      tierRoof.position.y = tier * 0.58;
      pagoda.add(tierRoof);

      const tierBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(w * 0.72, 0.32, w * 0.72)),
        mats.pagodaVermilion
      );
      tierBody.position.y = tier * 0.58 - 0.2;
      pagoda.add(tierBody);
    }
    const spire = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.03, 0.055, 0.95, 8)),
      mats.goldPin
    );
    spire.position.y = 3.12;
    pagoda.add(spire);
    chunk.add(pagoda);
  }

  return chunk;
}
