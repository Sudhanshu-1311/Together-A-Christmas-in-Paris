import * as THREE from 'three';
import type { GraphicsQuality, TimeOfDay, WeatherType } from '../types/game';
import { createGlowHaloTexture, createSnowflakeTexture } from '../world/proceduralTextures';

interface TimePalette {
  zenithHex: string;
  midSkyHex: string;
  horizonHex: string;
  cloudHex: string;
  cloudOpacity: number;
  fogHex: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  starOpacity: number;
  nightGlowFactor: number;
}

const TIME_PALETTES: Record<TimeOfDay, TimePalette> = {
  morning: {
    zenithHex: '#4b8fe8',
    midSkyHex: '#8bc4f7',
    horizonHex: '#ffe5df',
    cloudHex: '#fff9f5',
    cloudOpacity: 0.72,
    fogHex: '#dcd9ef',
    fogDensity: 0.0072,
    hemiSky: '#ffeef6',
    hemiGround: '#82779b',
    hemiIntensity: 1.18,
    keyColor: '#ffe7cc',
    keyIntensity: 2.05,
    keyPos: [38, 24, 18],
    rimColor: '#ffb8d8',
    rimIntensity: 0.55,
    exposure: 1.08,
    starOpacity: 0.0,
    nightGlowFactor: 0.35,
  },
  afternoon: {
    zenithHex: '#3c84e2',
    midSkyHex: '#80beff',
    horizonHex: '#e6f0ff',
    cloudHex: '#ffffff',
    cloudOpacity: 0.78,
    fogHex: '#c8d9f5',
    fogDensity: 0.0064,
    hemiSky: '#e8f3ff',
    hemiGround: '#7a7c9c',
    hemiIntensity: 1.24,
    keyColor: '#fff6e8',
    keyIntensity: 2.2,
    keyPos: [18, 42, 24],
    rimColor: '#b3d4ff',
    rimIntensity: 0.48,
    exposure: 1.04,
    starOpacity: 0.0,
    nightGlowFactor: 0.2,
  },
  sunset: {
    zenithHex: '#352669',
    midSkyHex: '#924b8d',
    horizonHex: '#ffb08e',
    cloudHex: '#ffcca8',
    cloudOpacity: 0.56,
    fogHex: '#a36888',
    fogDensity: 0.0086,
    hemiSky: '#ffb89e',
    hemiGround: '#4a355c',
    hemiIntensity: 1.04,
    keyColor: '#ffa16c',
    keyIntensity: 1.95,
    keyPos: [-42, 14, -18],
    rimColor: '#c788e6',
    rimIntensity: 0.68,
    exposure: 1.12,
    starOpacity: 0.45,
    nightGlowFactor: 0.88,
  },
  // Romantic Makoto Shinkai Anime Paris Twilight-Night (exact match to reference board!)
  night: {
    zenithHex: '#0e1747',
    midSkyHex: '#2c3d82',
    horizonHex: '#8d6aa8',
    cloudHex: '#b494cf',
    cloudOpacity: 0.34,
    fogHex: '#2a3366',
    fogDensity: 0.0078,
    hemiSky: '#a8a6ee',
    hemiGround: '#4a3d66',
    hemiIntensity: 0.88,
    keyColor: '#ffdfb8',
    keyIntensity: 1.28,
    keyPos: [20, 28, 18],
    rimColor: '#e496cc',
    rimIntensity: 0.68,
    exposure: 1.08,
    starOpacity: 0.98,
    nightGlowFactor: 1.0,
  },
};

const _zenith = new THREE.Color(TIME_PALETTES.night.zenithHex);
const _midSky = new THREE.Color(TIME_PALETTES.night.midSkyHex);
const _horizon = new THREE.Color(TIME_PALETTES.night.horizonHex);
const _cloud = new THREE.Color(TIME_PALETTES.night.cloudHex);
const _fogColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _keyColor = new THREE.Color();
const _rimColor = new THREE.Color();
const _targetColor = new THREE.Color();

export interface WeatherAndTimeSystem {
  group: THREE.Group;
  setTimeOfDay: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherType) => void;
  setQuality: (quality: GraphicsQuality) => void;
  setIndoors: (indoors: boolean) => void;
  setIndoorLightLevel: (level: number) => void;
  getTimeOfDay: () => TimeOfDay;
  getWeather: () => WeatherType;
  getNightGlowFactor: () => number;
  getWetnessFactor: () => number;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  dispose: () => void;
}

/**
 * Makoto Shinkai-Inspired Anime Sky Dome, Twilight Lighting, Starfield & Pooled Weather System.
 * Renders a smooth multi-stop anime twilight/day sky shader with procedural wispy clouds,
 * twinkling stars, soft moon/sun glow halo, and pooled snowfall/rain particles.
 */
export function createWeatherAndTimeSystem(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  hemiLight: THREE.HemisphereLight,
  keyLight: THREE.DirectionalLight,
  rimLight: THREE.DirectionalLight,
): WeatherAndTimeSystem {
  const group = new THREE.Group();
  group.name = 'WeatherAndTimeSystem';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Anime Gradient Sky Dome with painted procedural cumulus/twilight cloud bands
  const skyUniforms = {
    uZenith: { value: _zenith.clone() },
    uMid: { value: _midSky.clone() },
    uHorizon: { value: _horizon.clone() },
    uCloudColor: { value: _cloud.clone() },
    uCloudOpacity: { value: TIME_PALETTES.night.cloudOpacity },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uCloudColor;
      uniform float uCloudOpacity;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.56;
        for (int i = 0; i < 2; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Smooth 3-stop Makoto Shinkai sky gradient
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.88, h));

        // Soft warm romantic horizon glow toward the Eiffel Tower (-Z)
        float eiffelGlow = pow(max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z)), vec3(0.0, 0.0, -1.0))), 3.0);
        col += uHorizon * eiffelGlow * (1.0 - smoothstep(0.0, 0.42, h)) * 0.24;

        // Soft anime painted cumulus / twilight cloud wisps
        if (h > 0.03) {
          vec2 cloudUv = dir.xz / (h + 0.28) * 1.45 + vec2(uTime * 0.008, -uTime * 0.004);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.48, 0.78, c) * smoothstep(0.04, 0.22, h) * (1.0 - smoothstep(0.65, 0.95, h));
          col = mix(col, uCloudColor, cloudMask * uCloudOpacity);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  materials.push(skyMat);

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(155, 28, 20), skyMat);
  geometries.push(skyDome.geometry);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // 2. Sparkling Anime Starfield Dome (twinkling crisp stars across twilight sky)
  const starCount = 460;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.14 + Math.random() * 0.86);
    const r = 138;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  geometries.push(starGeo);

  const starTex = createGlowHaloTexture(
    'rgba(255, 252, 238, 1)',
    'rgba(218, 224, 255, 0.55)',
    'rgba(180, 195, 255, 0)',
  );
  textures.push(starTex);

  const starMat = new THREE.PointsMaterial({
    map: starTex,
    color: '#fff8e8',
    size: 2.3,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  materials.push(starMat);
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  group.add(starPoints);

  // Glowing Anime Moon / Sun + Soft Atmospheric Halo Sprite
  const orbMat = new THREE.MeshBasicMaterial({ color: '#fff6de', fog: false });
  materials.push(orbMat);
  const celestialOrb = new THREE.Mesh(new THREE.SphereGeometry(4.4, 18, 18), orbMat);
  geometries.push(celestialOrb.geometry);
  celestialOrb.position.set(42, 62, -78);
  group.add(celestialOrb);

  const moonHaloTex = createGlowHaloTexture(
    'rgba(255, 245, 225, 0.85)',
    'rgba(235, 198, 255, 0.34)',
    'rgba(195, 155, 240, 0)',
  );
  textures.push(moonHaloTex);
  const moonHaloMat = new THREE.SpriteMaterial({
    map: moonHaloTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  materials.push(moonHaloMat);
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(28, 28, 1);
  celestialOrb.add(moonHalo);

  // 3. Pooled Snowfall Particle System
  const MAX_SNOW = 1400;
  const snowPos = new Float32Array(MAX_SNOW * 3);
  const snowVelY = new Float32Array(MAX_SNOW);
  const snowPhase = new Float32Array(MAX_SNOW);
  for (let i = 0; i < MAX_SNOW; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 68;
    snowPos[i * 3 + 1] = Math.random() * 26;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 68;
    snowVelY[i] = 1.15 + Math.random() * 1.45;
    snowPhase[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  geometries.push(snowGeo);

  const flakeTex = createSnowflakeTexture();
  textures.push(flakeTex);
  const snowMat = new THREE.PointsMaterial({
    map: flakeTex,
    color: '#fffaff',
    size: 0.28,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  materials.push(snowMat);
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // 4. Pooled Rain Streak System
  const MAX_RAIN = 700;
  const rainPos = new Float32Array(MAX_RAIN * 6);
  const rainVel = new Float32Array(MAX_RAIN);
  for (let i = 0; i < MAX_RAIN; i++) {
    const rx = (Math.random() - 0.5) * 58;
    const ry = Math.random() * 26;
    const rz = (Math.random() - 0.5) * 58;
    rainPos[i * 6] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.08;
    rainPos[i * 6 + 4] = ry - 0.65;
    rainPos[i * 6 + 5] = rz;
    rainVel[i] = 14 + Math.random() * 7;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  geometries.push(rainGeo);

  const rainMat = new THREE.LineBasicMaterial({
    color: '#cde2ff',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  materials.push(rainMat);
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  group.add(rainLines);

  let currentTime: TimeOfDay = 'night';
  let currentWeather: WeatherType = 'snowfall';
  let quality: GraphicsQuality = 'medium';
  let isIndoors = false;
  let indoorLightLevel = 1.0;

  const sceneBg = new THREE.Color(TIME_PALETTES.night.midSkyHex);
  const sceneFog = new THREE.FogExp2(TIME_PALETTES.night.fogHex, TIME_PALETTES.night.fogDensity);
  scene.background = sceneBg;
  scene.fog = sceneFog;

  let activeSnowCount = 650;
  let activeRainCount = 0;
  let nightGlowFactor = 1.0;
  let wetnessFactor = 0.0;

  const syncParticleBudgets = () => {
    const qMul = quality === 'low' ? 0.26 : quality === 'medium' ? 0.58 : 0.9;

    if (currentWeather === 'snowfall') {
      activeSnowCount = Math.floor(850 * qMul);
      activeRainCount = 0;
      snowPoints.visible = !isIndoors;
      snowMat.size = 0.26;
      snowMat.opacity = 0.86;
      rainLines.visible = false;
    } else if (currentWeather === 'heavy_snowfall') {
      activeSnowCount = Math.floor(MAX_SNOW * qMul);
      activeRainCount = 0;
      snowPoints.visible = !isIndoors;
      snowMat.size = 0.34;
      snowMat.opacity = 0.95;
      rainLines.visible = false;
    } else if (currentWeather === 'rain') {
      activeSnowCount = 0;
      activeRainCount = Math.floor(MAX_RAIN * qMul);
      snowPoints.visible = false;
      rainLines.visible = !isIndoors;
    } else {
      activeSnowCount = 0;
      activeRainCount = 0;
      snowPoints.visible = false;
      rainLines.visible = false;
    }

    snowGeo.setDrawRange(0, activeSnowCount);
    rainGeo.setDrawRange(0, activeRainCount * 2);
  };

  syncParticleBudgets();

  return {
    group,
    setTimeOfDay(time: TimeOfDay) {
      currentTime = time;
    },
    setWeather(weather: WeatherType) {
      currentWeather = weather;
      syncParticleBudgets();
    },
    setQuality(q: GraphicsQuality) {
      quality = q;
      syncParticleBudgets();
    },
    setIndoors(indoors: boolean) {
      if (isIndoors === indoors) return;
      isIndoors = indoors;
      syncParticleBudgets();
      if (isIndoors) {
        _hemiSky.set('#14192e').lerp(_targetColor.set('#fff3dc'), indoorLightLevel);
        _hemiGround.set('#070912').lerp(_targetColor.set('#96715e'), indoorLightLevel);
        hemiLight.color.copy(_hemiSky);
        hemiLight.groundColor.copy(_hemiGround);
        hemiLight.intensity = 0.06 + indoorLightLevel * 1.08;
        keyLight.intensity = 0.02 + indoorLightLevel * 0.66;
        rimLight.intensity = 0.01 + indoorLightLevel * 0.39;
        scene.environmentIntensity = 0.04 + indoorLightLevel * 0.94;
        renderer.toneMappingExposure = 0.44 + indoorLightLevel * 0.72;
      }
    },
    setIndoorLightLevel(level: number) {
      const next = Math.max(0, Math.min(1, level));
      const jumped = Math.abs(next - indoorLightLevel) > 0.1;
      indoorLightLevel = next;
      if (isIndoors && jumped) {
        _hemiSky.set('#14192e').lerp(_targetColor.set('#fff3dc'), indoorLightLevel);
        _hemiGround.set('#070912').lerp(_targetColor.set('#96715e'), indoorLightLevel);
        hemiLight.color.copy(_hemiSky);
        hemiLight.groundColor.copy(_hemiGround);
        hemiLight.intensity = 0.06 + indoorLightLevel * 1.08;
        keyLight.intensity = 0.02 + indoorLightLevel * 0.66;
        rimLight.intensity = 0.01 + indoorLightLevel * 0.39;
        scene.environmentIntensity = 0.04 + indoorLightLevel * 0.94;
        renderer.toneMappingExposure = 0.44 + indoorLightLevel * 0.72;
      }
    },
    getTimeOfDay: () => currentTime,
    getWeather: () => currentWeather,
    getNightGlowFactor: () => nightGlowFactor,
    getWetnessFactor: () => wetnessFactor,
    update(dt: number, elapsed: number, playerX: number, playerZ: number) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
      const pal = TIME_PALETTES[currentTime];
      const blend = 1 - Math.exp(-3.2 * safeDt);

      skyUniforms.uTime.value = elapsed;

      // Center sky dome horizontally on player so horizon stays endless
      skyDome.position.set(playerX, 0, playerZ);
      starPoints.position.set(playerX, 0, playerZ);

      const weatherFogMul =
        currentWeather === 'heavy_snowfall'
          ? 1.55
          : currentWeather === 'rain'
            ? 1.38
            : currentWeather === 'snowfall'
              ? 1.08
              : 0.78;
      const indoorFogMul = isIndoors ? 0.25 : 1.0;

      // Smoothly blend sky shader stops
      _targetColor.set(pal.zenithHex);
      _zenith.lerp(_targetColor, blend);
      _targetColor.set(pal.midSkyHex);
      _midSky.lerp(_targetColor, blend);
      _targetColor.set(pal.horizonHex);
      _horizon.lerp(_targetColor, blend);
      _targetColor.set(pal.cloudHex);
      _cloud.lerp(_targetColor, blend);

      skyUniforms.uZenith.value.copy(_zenith);
      skyUniforms.uMid.value.copy(_midSky);
      skyUniforms.uHorizon.value.copy(_horizon);
      skyUniforms.uCloudColor.value.copy(_cloud);
      skyUniforms.uCloudOpacity.value = THREE.MathUtils.damp(
        skyUniforms.uCloudOpacity.value,
        pal.cloudOpacity,
        2.5,
        safeDt,
      );

      sceneBg.copy(_midSky);

      _fogColor.set(pal.fogHex);
      if (currentWeather === 'heavy_snowfall') {
        _targetColor.set(currentTime === 'night' ? '#524b82' : '#e4e2f5');
        _fogColor.lerp(_targetColor, 0.35);
      } else if (currentWeather === 'rain') {
        _targetColor.set(currentTime === 'night' ? '#242950' : '#8590b0');
        _fogColor.lerp(_targetColor, 0.38);
      }
      sceneFog.color.lerp(_fogColor, blend);
      sceneFog.density = THREE.MathUtils.damp(
        sceneFog.density,
        pal.fogDensity * weatherFogMul * indoorFogMul,
        3.2,
        safeDt,
      );

      // Bright warm cozy anime indoor lighting when lights are ON vs moody dark room ONLY when lights are OFF!
      const indoorLit = indoorLightLevel;
      if (isIndoors) {
        _hemiSky.set('#14192e').lerp(_targetColor.set('#fff3dc'), indoorLit);
        _hemiGround.set('#070912').lerp(_targetColor.set('#96715e'), indoorLit);
      } else {
        _hemiSky.set(pal.hemiSky);
        _hemiGround.set(pal.hemiGround);
      }
      hemiLight.color.lerp(_hemiSky, blend);
      hemiLight.groundColor.lerp(_hemiGround, blend);
      const targetHemi = isIndoors
        ? 0.06 + indoorLit * 1.08
        : pal.hemiIntensity * (currentWeather === 'rain' ? 0.82 : 1.0);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetHemi, 5.2, safeDt);

      _keyColor.set(pal.keyColor);
      keyLight.color.lerp(_keyColor, blend);
      const targetKey = isIndoors
        ? 0.02 + indoorLit * 0.66
        : pal.keyIntensity * (currentWeather === 'clear' ? 1.08 : currentWeather === 'rain' ? 0.72 : 0.92);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, targetKey, 5.2, safeDt);
      keyLight.position.x = THREE.MathUtils.damp(keyLight.position.x, pal.keyPos[0], 2.5, safeDt);
      keyLight.position.y = THREE.MathUtils.damp(keyLight.position.y, pal.keyPos[1], 2.5, safeDt);
      keyLight.position.z = THREE.MathUtils.damp(keyLight.position.z, pal.keyPos[2], 2.5, safeDt);

      _rimColor.set(pal.rimColor);
      rimLight.color.lerp(_rimColor, blend);
      const targetRim = isIndoors ? 0.01 + indoorLit * 0.39 : pal.rimIntensity;
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, targetRim, 5.2, safeDt);

      // Scale IBL environment map indoors so lights-ON stays vibrant and lights-OFF turns truly cozy dark
      const targetEnvIntensity = isIndoors ? 0.04 + indoorLit * 0.94 : 1.0;
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity ?? 1.0,
        targetEnvIntensity,
        5.2,
        safeDt,
      );

      const targetExposure = isIndoors ? 0.44 + indoorLit * 0.72 : pal.exposure;
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetExposure,
        4.8,
        safeDt,
      );

      nightGlowFactor = THREE.MathUtils.damp(nightGlowFactor, pal.nightGlowFactor, 3.0, safeDt);
      wetnessFactor = THREE.MathUtils.damp(
        wetnessFactor,
        currentWeather === 'rain' ? 1.0 : 0.0,
        2.5,
        safeDt,
      );

      // Gentle twinkling anime stars
      const twinkle = 0.86 + Math.sin(elapsed * 2.4) * 0.14;
      const targetStarAlpha =
        (currentWeather === 'heavy_snowfall' || currentWeather === 'rain'
          ? pal.starOpacity * 0.25
          : pal.starOpacity) * twinkle;
      starMat.opacity = THREE.MathUtils.damp(starMat.opacity, targetStarAlpha, 2.5, safeDt);
      starPoints.visible = starMat.opacity > 0.03;

      celestialOrb.position.set(
        playerX + pal.keyPos[0] * 1.9,
        Math.max(24, pal.keyPos[1] * 2.0),
        playerZ + pal.keyPos[2] * 1.9 - 45,
      );
      orbMat.color.set(currentTime === 'sunset' ? '#ffae70' : currentTime === 'night' ? '#fff4e0' : '#fff8de');

      // Advance Snow Particles
      if (snowPoints.visible && activeSnowCount > 0) {
        const heavyMul = currentWeather === 'heavy_snowfall' ? 1.75 : 1.0;
        const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const span = 68;
        const half = span * 0.5;

        for (let i = 0; i < activeSnowCount; i++) {
          const idx = i * 3;
          arr[idx] += Math.sin(elapsed * 0.8 + snowPhase[i]) * 0.45 * heavyMul * safeDt;
          arr[idx + 1] -= snowVelY[i] * heavyMul * safeDt;

          if (arr[idx] < playerX - half) arr[idx] += span;
          if (arr[idx] > playerX + half) arr[idx] -= span;
          if (arr[idx + 2] < playerZ - half) arr[idx + 2] += span;
          if (arr[idx + 2] > playerZ + half) arr[idx + 2] -= span;

          if (arr[idx + 1] < 0.05) {
            arr[idx + 1] = 24 + (i % 4);
            arr[idx] = playerX + ((i * 37.3) % span) - half;
            arr[idx + 2] = playerZ + ((i * 53.7) % span) - half;
          }
        }
        posAttr.needsUpdate = true;
      }

      // Advance Rain Streaks
      if (rainLines.visible && activeRainCount > 0) {
        const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const span = 58;
        const half = span * 0.5;

        for (let i = 0; i < activeRainCount; i++) {
          const idx = i * 6;
          const dy = rainVel[i] * safeDt;
          arr[idx + 1] -= dy;
          arr[idx + 4] -= dy;
          arr[idx] -= 1.2 * safeDt;
          arr[idx + 3] -= 1.2 * safeDt;

          if (arr[idx + 1] < 0.1) {
            const nx = playerX + ((i * 41.7) % span) - half;
            const ny = 22 + (i % 6);
            const nz = playerZ + ((i * 29.3) % span) - half;
            arr[idx] = nx;
            arr[idx + 1] = ny;
            arr[idx + 2] = nz;
            arr[idx + 3] = nx - 0.12;
            arr[idx + 4] = ny - 0.72;
            arr[idx + 5] = nz;
          }
        }
        posAttr.needsUpdate = true;
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
