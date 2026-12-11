import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BiomeId, QualityTier } from '../game/config';

export interface BiomeAtmosphere {
  bg: THREE.Color;
  skyTop: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  cloudAlpha: number;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
}

const BIOME_ATMOSPHERES: Record<BiomeId, BiomeAtmosphere> = {
  street: {
    bg: new THREE.Color('#9fc4e6'),
    skyTop: new THREE.Color('#4f88c8'),
    skyMid: new THREE.Color('#9ec4e8'),
    skyHorizon: new THREE.Color('#f7e4c4'),
    cloudAlpha: 0.72,
    fog: new THREE.Color('#d6dfea'),
    fogNear: 20,
    fogFar: 52,
    keyColor: new THREE.Color('#ffebc4'),
    keyIntensity: 2.75,
    keyPos: new THREE.Vector3(8, 11, 10),
    hemiSky: new THREE.Color('#b6d8f8'),
    hemiGround: new THREE.Color('#8c7458'),
    hemiIntensity: 1.05,
    rimColor: new THREE.Color('#fff4d8'),
    rimIntensity: 0.75,
    fillColor: new THREE.Color('#c8dff5'),
    fillIntensity: 0.45,
  },
  facility: {
    bg: new THREE.Color('#2c333d'),
    skyTop: new THREE.Color('#1c222a'),
    skyMid: new THREE.Color('#2e3642'),
    skyHorizon: new THREE.Color('#4a5462'),
    cloudAlpha: 0.0,
    fog: new THREE.Color('#3a424e'),
    fogNear: 15,
    fogFar: 40,
    keyColor: new THREE.Color('#e6f1ff'),
    keyIntensity: 2.35,
    keyPos: new THREE.Vector3(4, 13, 8),
    hemiSky: new THREE.Color('#c8daf0'),
    hemiGround: new THREE.Color('#48505c'),
    hemiIntensity: 1.0,
    rimColor: new THREE.Color('#d6ebff'),
    rimIntensity: 0.85,
    fillColor: new THREE.Color('#e4f0d0'),
    fillIntensity: 0.35,
  },
  lab: {
    bg: new THREE.Color('#242730'),
    skyTop: new THREE.Color('#16181f'),
    skyMid: new THREE.Color('#242832'),
    skyHorizon: new THREE.Color('#3e3936'),
    cloudAlpha: 0.0,
    fog: new THREE.Color('#2c2f38'),
    fogNear: 15,
    fogFar: 38,
    keyColor: new THREE.Color('#ffe2b4'),
    keyIntensity: 2.65,
    keyPos: new THREE.Vector3(5, 10, 9),
    hemiSky: new THREE.Color('#dbd4ca'),
    hemiGround: new THREE.Color('#6b523b'),
    hemiIntensity: 0.92,
    rimColor: new THREE.Color('#ffe5ba'),
    rimIntensity: 0.78,
    fillColor: new THREE.Color('#c6d6ee'),
    fillIntensity: 0.38,
  },
};

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa/i.test(gpu);
  } catch {
    return true;
  }
}

function createSkyDome(initial: BiomeAtmosphere): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uCloudAlpha: { value: number };
    uSunDir: { value: THREE.Vector3 };
  };
  dispose: () => void;
} {
  const uniforms = {
    uTopColor: { value: initial.skyTop.clone() },
    uMidColor: { value: initial.skyMid.clone() },
    uHorizonColor: { value: initial.skyHorizon.clone() },
    uCloudAlpha: { value: initial.cloudAlpha },
    uSunDir: { value: new THREE.Vector3(0.45, 0.38, -0.8).normalize() },
  };

  const geo = new THREE.SphereGeometry(78, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform float uCloudAlpha;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        col = mix(col, uTopColor, smoothstep(0.20, 0.72, h));

        // Soft warm afternoon sun halo
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.93, 0.78) * pow(sunDot, 14.0) * 0.28 * uCloudAlpha;
        col += vec3(1.0, 0.96, 0.86) * pow(sunDot, 90.0) * 0.35 * uCloudAlpha;

        // Soft sunlit painterly cumulus cloud bands in outdoor street sky
        if (uCloudAlpha > 0.01 && d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.24) * 1.15;
          float c1 = fbm(uv + vec2(1.4, 0.8));
          float c2 = fbm(uv * 2.1 + vec2(4.2, -1.9));
          float cloud = smoothstep(0.46, 0.74, c1 * 0.72 + c2 * 0.28);
          float horizonFade = smoothstep(0.02, 0.14, d.y) * smoothstep(0.75, 0.32, d.y);
          vec3 cloudLit = mix(vec3(0.95, 0.93, 0.92), vec3(1.0, 0.98, 0.92), smoothstep(0.45, 0.85, c1));
          col = mix(col, cloudLit, cloud * horizonFade * uCloudAlpha);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    uniforms,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export interface RendererBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture;
  applyAtmosphereImmediate: (biome: BiomeId) => void;
  blendAtmosphere: (targetBiome: BiomeId, dt: number) => void;
  updateCameraRig: (
    width: number,
    height: number,
    speed: number,
    shakeTrauma: number,
    reducedMotion: boolean,
    dt: number,
    previewMode: boolean,
    previewOrbit?: { yaw: number; pitch: number; dist: number }
  ) => number;
  setQuality: (tier: QualityTier) => boolean;
  dispose: () => void;
}

export function createSceneRenderer(
  container: HTMLElement,
  initialBiome: BiomeId
): RendererBundle {
  const isSoftwareGl = detectSoftwareWebGL();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
    preserveDrawingBuffer: isSoftwareGl,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Studio PBR IBL reflections via RoomEnvironment on every device
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.88;
  pmrem.dispose();

  const startAtm = BIOME_ATMOSPHERES[initialBiome];
  scene.background = startAtm.bg.clone();
  const fog = new THREE.Fog(startAtm.fog.clone(), startAtm.fogNear, startAtm.fogFar);
  scene.fog = fog;

  // Gradient atmospheric sky dome (sunlit afternoon clouds outdoors, deep studio vault indoors)
  const skyDome = createSkyDome(startAtm);
  scene.add(skyDome.mesh);

  // Cinematic telephoto side-view camera
  const camera = new THREE.PerspectiveCamera(28, width / height, 0.2, 130);
  camera.position.set(2.9, 2.2, 13.6);
  camera.lookAt(2.8, 1.86, 0);

  // Balanced cinematic 3-point + bounce lighting rig (1 tight high-res shadow caster)
  const keyLight = new THREE.DirectionalLight(startAtm.keyColor.clone(), startAtm.keyIntensity);
  keyLight.position.copy(startAtm.keyPos);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 38;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 9;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(
    startAtm.hemiSky.clone(),
    startAtm.hemiGround.clone(),
    startAtm.hemiIntensity
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(startAtm.rimColor.clone(), startAtm.rimIntensity);
  rimLight.position.set(-7, 6, -6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(startAtm.fillColor.clone(), startAtm.fillIntensity);
  fillLight.position.set(-5, 3, 9);
  scene.add(fillLight);

  // Camera damping state
  let curCamZ = 13.6;
  let curLookX = 2.85;
  let shakeClock = 0;

  const applyAtmosphereImmediate = (biome: BiomeId) => {
    const a = BIOME_ATMOSPHERES[biome];
    (scene.background as THREE.Color).copy(a.bg);
    skyDome.uniforms.uTopColor.value.copy(a.skyTop);
    skyDome.uniforms.uMidColor.value.copy(a.skyMid);
    skyDome.uniforms.uHorizonColor.value.copy(a.skyHorizon);
    skyDome.uniforms.uCloudAlpha.value = a.cloudAlpha;
    fog.color.copy(a.fog);
    fog.near = a.fogNear;
    fog.far = a.fogFar;
    keyLight.color.copy(a.keyColor);
    keyLight.intensity = a.keyIntensity;
    keyLight.position.copy(a.keyPos);
    hemiLight.color.copy(a.hemiSky);
    hemiLight.groundColor.copy(a.hemiGround);
    hemiLight.intensity = a.hemiIntensity;
    rimLight.color.copy(a.rimColor);
    rimLight.intensity = a.rimIntensity;
    fillLight.color.copy(a.fillColor);
    fillLight.intensity = a.fillIntensity;
  };

  const blendAtmosphere = (targetBiome: BiomeId, dt: number) => {
    const a = BIOME_ATMOSPHERES[targetBiome];
    const t = 1 - Math.exp(-0.9 * dt);
    (scene.background as THREE.Color).lerp(a.bg, t);
    skyDome.uniforms.uTopColor.value.lerp(a.skyTop, t);
    skyDome.uniforms.uMidColor.value.lerp(a.skyMid, t);
    skyDome.uniforms.uHorizonColor.value.lerp(a.skyHorizon, t);
    skyDome.uniforms.uCloudAlpha.value = THREE.MathUtils.lerp(
      skyDome.uniforms.uCloudAlpha.value,
      a.cloudAlpha,
      t
    );
    fog.color.lerp(a.fog, t);
    fog.near = THREE.MathUtils.lerp(fog.near, a.fogNear, t);
    fog.far = THREE.MathUtils.lerp(fog.far, a.fogFar, t);
    keyLight.color.lerp(a.keyColor, t);
    keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, a.keyIntensity, t);
    keyLight.position.lerp(a.keyPos, t);
    hemiLight.color.lerp(a.hemiSky, t);
    hemiLight.groundColor.lerp(a.hemiGround, t);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, a.hemiIntensity, t);
    rimLight.color.lerp(a.rimColor, t);
    rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, a.rimIntensity, t);
    fillLight.color.lerp(a.fillColor, t);
    fillLight.intensity = THREE.MathUtils.lerp(fillLight.intensity, a.fillIntensity, t);
  };

  const updateCameraRig = (
    w: number,
    h: number,
    speed: number,
    shakeTrauma: number,
    reducedMotion: boolean,
    dt: number,
    previewMode: boolean,
    previewOrbit?: { yaw: number; pitch: number; dist: number }
  ): number => {
    const aspect = Math.max(0.45, w / Math.max(1, h));
    if (Math.abs(camera.aspect - aspect) > 0.001) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }

    skyDome.mesh.visible = !previewMode;

    if (previewMode) {
      const yaw = previewOrbit?.yaw ?? 0.55;
      const pitch = previewOrbit?.pitch ?? 0.14;
      const dist = previewOrbit?.dist ?? 3.5;
      const cy = 0.78 + Math.sin(pitch) * dist;
      const horiz = Math.cos(pitch) * dist;
      camera.position.set(Math.cos(yaw) * horiz, cy, Math.sin(yaw) * horiz);
      camera.lookAt(0, 0.76, 0);
      return 12;
    }

    const speedRatio = THREE.MathUtils.clamp((speed - 7.0) / 8.0, 0, 1);
    const baseZ = aspect < 1.0 ? 15.8 / Math.max(0.55, aspect) : 13.4;
    const targetZ = Math.min(26, baseZ + speedRatio * 3.4);

    const halfVertAtZ = targetZ * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const halfHorizAtZ = halfVertAtZ * aspect;

    const targetLookX = halfHorizAtZ * (aspect < 1.0 ? 0.38 : 0.52);

    const damp = 1 - Math.exp(-4.5 * dt);
    curCamZ = THREE.MathUtils.lerp(curCamZ, targetZ, damp);
    curLookX = THREE.MathUtils.lerp(curLookX, targetLookX, damp);

    let sx = 0;
    let sy = 0;
    if (!reducedMotion && shakeTrauma > 0.005) {
      shakeClock += dt * 42;
      const mag = shakeTrauma * shakeTrauma * 0.16;
      sx = Math.sin(shakeClock * 1.1) * mag;
      sy = Math.cos(shakeClock * 1.45) * mag;
    }

    const baseLookY = aspect < 1.0 ? 2.1 : 1.84;
    camera.position.set(curLookX + 0.18 + sx, baseLookY + 0.34 + sy, curCamZ);
    camera.lookAt(curLookX + sx * 0.5, baseLookY + sy * 0.5, 0);
    skyDome.mesh.position.copy(camera.position);

    const curHalfVert = curCamZ * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const curHalfHoriz = curHalfVert * aspect;
    return curLookX + curHalfHoriz;
  };

  const setQuality = (tier: QualityTier): boolean => {
    const isLow = tier === 'low' || isSoftwareGl;
    renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isLow;
    keyLight.castShadow = !isLow;
    return isLow;
  };

  const dispose = () => {
    skyDome.dispose();
    envTexture.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    renderer,
    scene,
    camera,
    keyLight,
    hemiLight,
    rimLight,
    isSoftwareGl,
    envTexture,
    applyAtmosphereImmediate,
    blendAtmosphere,
    updateCameraRig,
    setQuality,
    dispose,
  };
}
