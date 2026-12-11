import * as THREE from 'three';
import {
  configureTexture,
  createAsphaltMaps,
  createBoostChipTex,
  createCedarWoodMaps,
  createChestPcbTex,
  createCoinFaceTex,
  createConcreteWallMaps,
  createContactShadowTex,
  createCottonTwillMaps,
  createFacilityFloorMaps,
  createFacilitySignTex,
  createGlowSpriteTex,
  createHazardStripeTex,
  createIvoryBoneMaps,
  createKawaraRoofMaps,
  createLabMatMaps,
  createLabMugTex,
  createLanternTex,
  createMonitorScreenTex,
  createMossyStoneMaps,
  createMotherboardTex,
  createNorenTex,
  createOakWorkbenchMaps,
  createProceduralEmblemTex,
  createRackEndcapTex,
  createSakuraBlossomTex,
  createServerRackFaceMaps,
  createShojiWindowTex,
  createSidewalkSignTex,
  createWoodCrateMaps,
} from './textures';

export interface MaterialLibrary {
  // Character materials
  ivoryBone: THREE.MeshPhysicalMaterial;
  socketDark: THREE.MeshStandardMaterial;
  capTwill: THREE.MeshPhysicalMaterial;
  capEmblemDecal: THREE.MeshStandardMaterial;
  capEmblemWhite: THREE.MeshStandardMaterial;
  shellGlass: THREE.MeshPhysicalMaterial;
  chassisDark: THREE.MeshStandardMaterial;
  jointSteel: THREE.MeshPhysicalMaterial;
  chestPcb: THREE.MeshStandardMaterial;
  limeLed: THREE.MeshStandardMaterial;
  goldPin: THREE.MeshPhysicalMaterial;
  shoeRubber: THREE.MeshStandardMaterial;
  shoeMidsole: THREE.MeshStandardMaterial;
  shieldAura: THREE.MeshBasicMaterial;
  pickupGlowSprite: THREE.SpriteMaterial;
  warmGlowSprite: THREE.SpriteMaterial;
  facilityLightGlowSprite: THREE.SpriteMaterial;

  // Prop & obstacle materials
  woodCrate: THREE.MeshStandardMaterial;
  crateMetal: THREE.MeshStandardMaterial;
  serverDark: THREE.MeshStandardMaterial;
  serverRackFace: THREE.MeshStandardMaterial;
  rackEndcapA1: THREE.MeshStandardMaterial;
  rackEndcapA2: THREE.MeshStandardMaterial;
  steelSilver: THREE.MeshPhysicalMaterial;
  hazardStripe: THREE.MeshStandardMaterial;
  cableBlack: THREE.MeshStandardMaterial;
  cableLime: THREE.MeshStandardMaterial;
  acidLimeAccent: THREE.MeshStandardMaterial;
  coinFace: THREE.MeshStandardMaterial;
  boostChipFace: THREE.MeshStandardMaterial;
  shieldPickupShell: THREE.MeshPhysicalMaterial;
  failoverArmor: THREE.MeshStandardMaterial;
  agentShell: THREE.MeshPhysicalMaterial;

  // World surface materials
  streetAsphalt: THREE.MeshStandardMaterial;
  streetCurb: THREE.MeshStandardMaterial;
  streetApron: THREE.MeshStandardMaterial;
  streetWoodWall: THREE.MeshStandardMaterial;
  streetPlaster: THREE.MeshStandardMaterial;
  streetConcrete: THREE.MeshStandardMaterial;
  streetRoofTile: THREE.MeshStandardMaterial;
  streetWarmWindow: THREE.MeshStandardMaterial;
  streetNoren: THREE.MeshStandardMaterial;
  streetGmiSign: THREE.MeshStandardMaterial;
  streetSidewalkSign: THREE.MeshStandardMaterial;
  streetLantern: THREE.MeshStandardMaterial;
  sakuraBlossom: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  trunkBrown: THREE.MeshStandardMaterial;
  distantHill: THREE.MeshStandardMaterial;
  pagodaVermilion: THREE.MeshStandardMaterial;

  facilityFloor: THREE.MeshStandardMaterial;
  facilityWall: THREE.MeshStandardMaterial;
  facilityPillar: THREE.MeshStandardMaterial;
  facilityCeilingLight: THREE.MeshStandardMaterial;
  facilitySign: THREE.MeshStandardMaterial;

  labMat: THREE.MeshStandardMaterial;
  labDeskWood: THREE.MeshStandardMaterial;
  labPcbGreen: THREE.MeshStandardMaterial;
  labMugCeramic: THREE.MeshPhysicalMaterial;
  labMugPlain: THREE.MeshPhysicalMaterial;
  labCopper: THREE.MeshPhysicalMaterial;
  labMonitorScreen: THREE.MeshStandardMaterial;
  labLampWarm: THREE.MeshStandardMaterial;

  contactShadow: THREE.MeshBasicMaterial;

  emblemWhiteTex: THREE.Texture;
  emblemBlackTex: THREE.Texture;

  setQualityMode(low: boolean, isSoftwareGl: boolean): void;
  dispose(): void;
}

/**
 * Adds crisp physical Fresnel rim highlights to the translucent smoky-lavender
 * polycarbonate resin shell so it reads like real clear collectible vinyl/glass
 * on BOTH hardware GPUs and software WebGL!
 */
function enhancePolycarbonateFresnel(mat: THREE.MeshPhysicalMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 vNorm = normalize(vNormal);
      vec3 vView = normalize(vViewPosition);
      float ndotv = clamp(abs(dot(vNorm, vView)), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.35);
      // Crisp bright glass-edge specular rim + rich smoky-lavender internal cast
      vec3 rimTint = mix(vec3(0.70, 0.62, 0.96), vec3(0.98, 0.96, 1.0), fresnel);
      gl_FragColor.rgb += rimTint * fresnel * 0.56;
      gl_FragColor.a = clamp(gl_FragColor.a * (0.50 + fresnel * 0.92), 0.16, 0.92);
      #include <dithering_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => 'polycarbonate-fresnel-v1';
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): MaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackSet = (s: {
    map: THREE.CanvasTexture;
    normalMap?: THREE.CanvasTexture;
    roughnessMap?: THREE.CanvasTexture;
  }) => {
    trackTex(s.map);
    if (s.normalMap) trackTex(s.normalMap);
    if (s.roughnessMap) trackTex(s.roughnessMap);
    return s;
  };

  // Exact GMI emblems (immediate procedural + hot-swap authoritative transparent PNG crops)
  const emblemWhiteTex = trackTex(createProceduralEmblemTex('#ffffff', maxAniso));
  const emblemBlackTex = trackTex(createProceduralEmblemTex('#141414', maxAniso));

  const capEmblemDecal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: emblemWhiteTex,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.6,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const loader = new THREE.TextureLoader();
  loader.load(
    '/assets/aistudio/emblem-white_9a00784a.png',
    (loaded) => {
      configureTexture(loaded, maxAniso, true);
      trackTex(loaded);
      capEmblemDecal.map = loaded;
      capEmblemDecal.needsUpdate = true;
    },
    undefined,
    () => {}
  );
  loader.load(
    '/assets/aistudio/emblem-black_bba6d805.png',
    (loaded) => {
      configureTexture(loaded, maxAniso, true);
      trackTex(loaded);
    },
    undefined,
    () => {}
  );

  // Synthesize rich procedural PBR texture sets
  const boneMaps = trackSet(createIvoryBoneMaps(maxAniso));
  const twillMaps = trackSet(createCottonTwillMaps(maxAniso));
  const pcbTex = trackTex(createChestPcbTex(maxAniso));
  const asphaltMaps = trackSet(createAsphaltMaps(maxAniso));
  const stoneMaps = trackSet(createMossyStoneMaps(maxAniso));
  const cedarMaps = trackSet(createCedarWoodMaps(maxAniso));
  const roofMaps = trackSet(createKawaraRoofMaps(maxAniso));
  const shojiTex = trackTex(createShojiWindowTex(maxAniso));
  const concreteWallMaps = trackSet(createConcreteWallMaps(maxAniso));
  const norenTex = trackTex(createNorenTex(maxAniso));
  const lanternTex = trackTex(createLanternTex(maxAniso));
  const sidewalkSignTex = trackTex(createSidewalkSignTex(maxAniso));
  const woodCrateMaps = trackSet(createWoodCrateMaps(maxAniso));
  const hazardTex = trackTex(createHazardStripeTex(maxAniso));
  const rackFaceMaps = trackSet(createServerRackFaceMaps(maxAniso));
  const rackEndcapA1Tex = trackTex(createRackEndcapTex(maxAniso, 'A1'));
  const rackEndcapA2Tex = trackTex(createRackEndcapTex(maxAniso, 'A2'));
  const facFloorMaps = trackSet(createFacilityFloorMaps(maxAniso));
  const facSignTex = trackTex(createFacilitySignTex(maxAniso));
  const oakMaps = trackSet(createOakWorkbenchMaps(maxAniso));
  const labMatMaps = trackSet(createLabMatMaps(maxAniso));
  const motherboardTex = trackTex(createMotherboardTex(maxAniso));
  const mugTex = trackTex(createLabMugTex(maxAniso));
  const monitorTex = trackTex(createMonitorScreenTex(maxAniso));
  const coinTex = trackTex(createCoinFaceTex(maxAniso));
  const boostTex = trackTex(createBoostChipTex(maxAniso));
  const sakuraTex = trackTex(createSakuraBlossomTex(maxAniso));
  const shadowTex = trackTex(createContactShadowTex());
  const limeGlowTex = trackTex(
    createGlowSpriteTex('rgba(230,255,140,0.92)', 'rgba(182,226,46,0.42)')
  );
  const warmGlowTex = trackTex(
    createGlowSpriteTex('rgba(255,240,196,0.85)', 'rgba(255,196,105,0.28)')
  );
  const coolGlowTex = trackTex(
    createGlowSpriteTex('rgba(225,242,255,0.75)', 'rgba(170,208,245,0.2)')
  );

  // Translucent smoky-lavender polycarbonate shell with physical Fresnel rim gleam
  const shellGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc2b2f2,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      thickness: 0.24,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.58 : 0.8,
      depthWrite: false,
      emissive: 0x523f82,
      emissiveIntensity: 0.28,
      envMapIntensity: 1.6,
    })
  );
  enhancePolycarbonateFresnel(shellGlass);

  const lib: MaterialLibrary = {
    // Matte collectible ivory resin with soft velvet sheen & tactile micro-normal
    ivoryBone: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4eee4,
        map: boneMaps.map,
        normalMap: boneMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.56,
        metalness: 0.0,
        sheen: 0.25,
        sheenColor: new THREE.Color('#fff7eb'),
        sheenRoughness: 0.65,
        clearcoat: 0.08,
        clearcoatRoughness: 0.55,
      })
    ),
    socketDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0c0d10,
        roughness: 0.96,
        metalness: 0.0,
      })
    ),
    // Authentic textured black cotton twill fabric with subtle fabric sheen
    capTwill: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: twillMaps.map,
        normalMap: twillMaps.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.92,
        metalness: 0.0,
        sheen: 0.45,
        sheenColor: new THREE.Color('#4a4e58'),
        sheenRoughness: 0.85,
      })
    ),
    capEmblemDecal,
    capEmblemWhite: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8f9fa,
        roughness: 0.55,
        metalness: 0.0,
      })
    ),
    shellGlass,
    chassisDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2025,
        roughness: 0.42,
        metalness: 0.45,
        envMapIntensity: 1.25,
      })
    ),
    jointSteel: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x626874,
        roughness: 0.24,
        metalness: 0.86,
        clearcoat: 0.35,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.5,
      })
    ),
    chestPcb: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pcbTex,
        roughness: 0.32,
        metalness: 0.28,
        emissive: 0x354222,
        emissiveIntensity: 0.42,
      })
    ),
    limeLed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbf442,
        emissive: 0xaee628,
        emissiveIntensity: 1.35,
        roughness: 0.18,
        metalness: 0.08,
      })
    ),
    goldPin: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2bc58,
        roughness: 0.2,
        metalness: 0.94,
        envMapIntensity: 1.6,
      })
    ),
    shoeRubber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x25282e,
        roughness: 0.82,
        metalness: 0.04,
      })
    ),
    shoeMidsole: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6e1d7,
        roughness: 0.65,
        metalness: 0.02,
      })
    ),
    shieldAura: trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xddea4d,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    ),
    pickupGlowSprite: trackMat(
      new THREE.SpriteMaterial({
        map: limeGlowTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),
    warmGlowSprite: trackMat(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),
    facilityLightGlowSprite: trackMat(
      new THREE.SpriteMaterial({
        map: coolGlowTex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),

    // Industrial & gameplay props
    woodCrate: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: woodCrateMaps.map,
        normalMap: woodCrateMaps.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.78,
        metalness: 0.04,
      })
    ),
    crateMetal: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x454a52,
        roughness: 0.36,
        metalness: 0.72,
        envMapIntensity: 1.35,
      })
    ),
    serverDark: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x202329,
        roughness: 0.42,
        metalness: 0.48,
        envMapIntensity: 1.25,
      })
    ),
    serverRackFace: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rackFaceMaps.map,
        normalMap: rackFaceMaps.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.4,
        metalness: 0.45,
        emissive: 0x162210,
        emissiveIntensity: 0.45,
      })
    ),
    rackEndcapA1: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rackEndcapA1Tex,
        roughness: 0.42,
        metalness: 0.35,
      })
    ),
    rackEndcapA2: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rackEndcapA2Tex,
        roughness: 0.42,
        metalness: 0.35,
      })
    ),
    steelSilver: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xc2c8d0,
        roughness: 0.24,
        metalness: 0.84,
        clearcoat: 0.2,
        envMapIntensity: 1.5,
      })
    ),
    hazardStripe: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: hazardTex,
        roughness: 0.56,
        metalness: 0.14,
      })
    ),
    cableBlack: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a1c20,
        roughness: 0.62,
        metalness: 0.12,
      })
    ),
    cableLime: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc0dc38,
        roughness: 0.42,
        metalness: 0.1,
      })
    ),
    acidLimeAccent: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8ec42,
        emissive: 0x8ea022,
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.16,
      })
    ),
    coinFace: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: coinTex,
        roughness: 0.22,
        metalness: 0.65,
        emissive: 0x3b4810,
        emissiveIntensity: 0.45,
      })
    ),
    boostChipFace: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: boostTex,
        roughness: 0.32,
        metalness: 0.38,
        emissiveMap: boostTex,
        emissive: 0xbacc46,
        emissiveIntensity: 0.7,
      })
    ),
    shieldPickupShell: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd8cef0,
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        emissive: 0x6c7c22,
        emissiveIntensity: 0.48,
      })
    ),
    failoverArmor: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xece5da,
        map: boneMaps.map,
        roughness: 0.38,
        metalness: 0.22,
      })
    ),
    agentShell: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xcbc2e4,
        roughness: 0.14,
        metalness: 0.2,
        clearcoat: 1.0,
      })
    ),

    // Street Biome PBR surfaces
    streetAsphalt: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: asphaltMaps.map,
        normalMap: asphaltMaps.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: asphaltMaps.roughnessMap,
        roughness: 0.92,
        metalness: 0.05,
      })
    ),
    streetCurb: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: stoneMaps.map,
        normalMap: stoneMaps.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.88,
        metalness: 0.02,
      })
    ),
    streetApron: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x454742,
        normalMap: asphaltMaps.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.94,
        metalness: 0.02,
      })
    ),
    streetWoodWall: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cedarMaps.map,
        normalMap: cedarMaps.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.8,
        metalness: 0.02,
      })
    ),
    streetPlaster: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2dbd0,
        map: boneMaps.map,
        roughness: 0.88,
        metalness: 0.02,
      })
    ),
    streetConcrete: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2beb6,
        normalMap: asphaltMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.86,
        metalness: 0.03,
      })
    ),
    streetRoofTile: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roofMaps.map,
        normalMap: roofMaps.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.44,
        metalness: 0.18,
        envMapIntensity: 1.25,
      })
    ),
    streetWarmWindow: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: shojiTex,
        emissive: 0xe4a24a,
        emissiveMap: shojiTex,
        emissiveIntensity: 0.72,
        roughness: 0.32,
        metalness: 0.04,
      })
    ),
    streetNoren: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: norenTex,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    streetGmiSign: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: concreteWallMaps.map,
        normalMap: concreteWallMaps.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.82,
        metalness: 0.04,
      })
    ),
    streetSidewalkSign: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: sidewalkSignTex,
        roughness: 0.65,
        metalness: 0.06,
      })
    ),
    streetLantern: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lanternTex,
        emissive: 0xf4c472,
        emissiveMap: lanternTex,
        emissiveIntensity: 0.82,
        roughness: 0.72,
        metalness: 0.0,
      })
    ),
    sakuraBlossom: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff, // Tinted per-instance via InstancedMesh.setColorAt!
        map: sakuraTex,
        roughness: 0.74,
        metalness: 0.0,
        emissive: 0x3b1f29,
        emissiveIntensity: 0.1,
      })
    ),
    foliageGreen: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x436738,
        roughness: 0.78,
        metalness: 0.0,
      })
    ),
    trunkBrown: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x564033,
        map: cedarMaps.map,
        normalMap: cedarMaps.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    distantHill: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5d7a64,
        roughness: 0.94,
        metalness: 0.0,
      })
    ),
    pagodaVermilion: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9b3e2e,
        roughness: 0.76,
        metalness: 0.04,
      })
    ),

    // Facility Biome PBR surfaces
    facilityFloor: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: facFloorMaps.map,
        normalMap: facFloorMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: facFloorMaps.roughnessMap,
        roughness: 0.42,
        metalness: 0.22,
        envMapIntensity: 1.5,
      })
    ),
    facilityWall: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8c949f,
        normalMap: concreteWallMaps.normalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.68,
        metalness: 0.14,
      })
    ),
    facilityPillar: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6f7782,
        normalMap: concreteWallMaps.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.62,
        metalness: 0.18,
      })
    ),
    facilityCeilingLight: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf6faff,
        emissive: 0xe6f2ff,
        emissiveIntensity: 1.45,
        roughness: 0.18,
      })
    ),
    facilitySign: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: facSignTex,
        roughness: 0.36,
        metalness: 0.22,
      })
    ),

    // Lab Biome PBR surfaces
    labMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: labMatMaps.map,
        normalMap: labMatMaps.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.72,
        metalness: 0.08,
      })
    ),
    labDeskWood: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: oakMaps.map,
        normalMap: oakMaps.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughnessMap: oakMaps.roughnessMap,
        roughness: 0.58,
        metalness: 0.05,
        envMapIntensity: 1.15,
      })
    ),
    labPcbGreen: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: motherboardTex,
        roughness: 0.36,
        metalness: 0.26,
      })
    ),
    labMugCeramic: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: mugTex,
        roughness: 0.16,
        metalness: 0.02,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      })
    ),
    labMugPlain: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf2eee7,
        roughness: 0.16,
        metalness: 0.02,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      })
    ),
    labCopper: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xc9884a,
        roughness: 0.24,
        metalness: 0.9,
        clearcoat: 0.25,
        envMapIntensity: 1.5,
      })
    ),
    labMonitorScreen: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: monitorTex,
        emissive: 0x3b485c,
        emissiveMap: monitorTex,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.12,
      })
    ),
    labLampWarm: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff4d4,
        emissive: 0xffd57e,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      })
    ),

    contactShadow: trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    ),

    emblemWhiteTex,
    emblemBlackTex,

    setQualityMode(low: boolean, softGl: boolean) {
      const useTransmission = !low && !softGl;
      shellGlass.transmission = useTransmission ? 0.72 : 0;
      shellGlass.opacity = useTransmission ? 0.78 : 0.56;
      shellGlass.needsUpdate = true;
    },

    dispose() {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };

  return lib;
}
