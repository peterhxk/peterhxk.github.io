// The scene behind Peter: rows of waves roll in and break on the rocks behind his island.
// 长江后浪推前浪 (Chángjiāng hòu làng tuī qián làng): on the Yangtze, the waves behind
// drive on the waves ahead.
// Everything is a function of time, so any moment can be drawn on its own.
import * as THREE from "../lib/three/three.module.min.js";

const SEA_LEVEL = -0.3;
export const PERIOD = 3.6; // seconds between waves
export const STILL_AT = 10; // a good moment, with spray in the air, for when nothing may move

// Shared by the water and the spray, so the spray flies up just as a crest arrives
const WAVES = /* glsl */ `
  uniform float uTime;
  const float LENGTH = 4.4, PERIOD = ${PERIOD.toFixed(2)}, ROCKS = -2.35;
  float bend(float x) { return 0.55 * sin(x * 0.55 + 0.6) + 0.2 * sin(x * 1.5); }
  // Distance from the nearest crest in wavelengths: positive ahead of it, negative behind
  float fromCrest(vec2 p) { float f = fract((p.y + bend(p.x)) / LENGTH - uTime / PERIOD); return f < 0.5 ? f : f - 1.0; }
  float crest(vec2 p) { float d = fromCrest(p); d /= d > 0.0 ? 0.085 : 0.21; return exp(-d * d); }
  // Waves grow as they near the rocks, then the water behind the rocks is calm
  float growth(float z) { return mix(0.35, 1.15, smoothstep(-20.0, -3.6, z)) * (1.0 - smoothstep(-2.7, -1.7, z)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
`;

export function buildSea() {
  const root = new THREE.Group();
  const uTime = { value: 0 }, uScale = { value: 1 };
  root.add(water(uTime), spray(uTime, uScale), island(), ...rocks());
  return {
    root,
    // seconds, and the height of the drawing in pixels
    update(seconds, height) { uTime.value = seconds % (PERIOD * 500); uScale.value = height; },
  };
}

function water(uTime) {
  // A grid that fans out with distance: fine near the rocks, coarse at the horizon
  const ROWS = 230, COLUMNS = 90, positions = [], index = [];
  for (let r = 0; r <= ROWS; r++) {
    const z = 7 - 11 * (r / ROWS) - 34 * (r / ROWS) ** 3;
    for (let c = 0; c <= COLUMNS; c++) positions.push((c / COLUMNS - 0.5) * (16 - z) * 1.3, 0, z);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) {
    const a = r * (COLUMNS + 1) + c, b = a + COLUMNS + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: { uTime },
    vertexShader: `${WAVES}
      varying vec2 vSpot; varying vec3 vNormal2;
      float height(vec2 p) {
        return growth(p.y) * crest(p) * (0.86 + 0.14 * sin(p.x * 1.3 + uTime * 0.5))
          + 0.018 * sin(p.x * 3.1 + uTime * 1.3) + 0.018 * sin(p.y * 4.3 - uTime * 1.7 + p.x);
      }
      void main() {
        vec2 p = position.xz; float h = height(p), e = 0.06;
        vSpot = p;
        vNormal2 = normalize(vec3(h - height(p + vec2(e, 0)), e, h - height(p + vec2(0, e))));
        float c = crest(p);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, ${SEA_LEVEL.toFixed(2)} + h, p.y + c * c * growth(p.y) * 0.45, 1.0);
      }`,
    fragmentShader: `${WAVES}
      varying vec2 vSpot; varying vec3 vNormal2;
      void main() {
        float c = crest(vSpot), d = fromCrest(vSpot), g = growth(vSpot.y) / 1.15;
        float light = clamp(dot(normalize(vNormal2), normalize(vec3(-3, 6, 5))), 0.0, 1.0);
        vec3 deep = vec3(0.012, 0.13, 0.145), body = vec3(0.03, 0.30, 0.30), lip = vec3(0.16, 0.60, 0.53);
        vec3 color = mix(deep, body, 0.25 + 0.75 * light);
        color = mix(color, lip, smoothstep(0.25, 0.95, c) * 0.75 * g);
        float streak = noise(vec2(vSpot.x * 7.0, d * 9.0));
        color = mix(color, lip * 1.25, smoothstep(0.55, 0.8, streak) * smoothstep(0.0, 0.02, d) * smoothstep(0.15, 0.6, c) * 0.5 * g);
        // Foam: a broken white cap, streaks trailing behind it, and wash around the rocks
        vec2 drift = vec2(vSpot.x, vSpot.y - uTime * LENGTH / PERIOD);
        float n = noise(drift * vec2(3.0, 5.0)) * 0.6 + noise(drift * vec2(8.0, 12.0)) * 0.4;
        float cap = smoothstep(0.84, 0.92, c + (n - 0.5) * 0.34);
        float lace = smoothstep(0.60, 0.68, n) * smoothstep(-0.34, -0.03, d) * step(d, 0.0) * 0.5;
        float near = smoothstep(-3.0, -2.3, vSpot.y) * (1.0 - smoothstep(-1.6, 0.4, vSpot.y));
        float age = fract(uTime / PERIOD - (ROCKS + bend(vSpot.x)) / LENGTH);
        float wash = near * smoothstep(0.30 + age * 0.35, 0.42 + age * 0.35, noise(vSpot * 5.0 + uTime * 0.25) * 0.6 + noise(vSpot * 12.0) * 0.4);
        color = mix(color, vec3(0.90, 0.97, 0.94), clamp(max(cap * smoothstep(0.1, 0.5, g), max(lace * g, wash * 0.85)), 0.0, 1.0));
        // Fade into the mist at the horizon
        gl_FragColor = vec4(color, 1.0 - smoothstep(-13.0, -34.0, vSpot.y));
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry, material);
}

function spray(uTime, uScale) {
  const COUNT = 1700, MIST = 220, random = seeded(7), start = [], launch = [], alpha = [];
  for (let i = 0; i < COUNT; i++) {
    const mist = i < MIST; // a few big soft puffs behind many fine drops
    const x = (random() - 0.5) * 7, power = 0.4 + 0.6 * Math.abs(Math.sin(x * 1.45 + 0.75));
    start.push(x, SEA_LEVEL + 0.35, -2.3 + random() * 0.2);
    // sideways speed, upward speed, size, delay
    launch.push((random() - 0.5) * (mist ? 0.6 : 1.4), (mist ? 1.4 + 1.2 * random() : 1.2 + 3.7 * random() ** 1.3) * power,
      mist ? 0.35 + 0.35 * random() : 0.014 + 0.036 * random() ** 3, random() * 0.3);
    alpha.push(mist ? 0.5 : 0.95);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(start, 3));
  geometry.setAttribute("launch", new THREE.Float32BufferAttribute(launch, 4));
  geometry.setAttribute("alpha", new THREE.Float32BufferAttribute(alpha, 1));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime, uScale },
    vertexShader: `${WAVES}
      uniform float uScale; attribute vec4 launch; attribute float alpha; varying float vFade, vSoft;
      void main() {
        float age = mod(uTime - PERIOD * (ROCKS + bend(position.x)) / LENGTH, PERIOD) - launch.w;
        float life = launch.y / 2.1 + 0.15; // up and back down
        vec3 p = position + vec3(launch.x * age, launch.y * age - 2.1 * age * age, 0.12 * age);
        vSoft = step(alpha, 0.5);
        vFade = alpha * step(0.0, age) * (1.0 - smoothstep(life * mix(0.75, 0.2, vSoft), life, age));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = launch.z * (0.7 + 0.6 * age) * projectionMatrix[1][1] * uScale / gl_Position.w;
      }`,
    fragmentShader: `
      varying float vFade, vSoft;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
        if (r > 1.0 || vFade < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.93, 0.98, 0.96), vec3(0.62, 0.85, 0.82), smoothstep(0.0, 1.0, q.y) * (1.0 - vSoft)), vFade * mix(1.0, (1.0 - r) * (1.0 - r), vSoft));
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  return points;
}

function island() {
  const land = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.56, 0.1, 64), new THREE.MeshStandardMaterial({ color: 0x55ab7c, roughness: 1 }));
  grass.position.y = -0.05;
  grass.receiveShadow = true;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.54, 1.72, 0.5, 40), new THREE.MeshStandardMaterial({ color: 0x8a7a63, roughness: 1, flatShading: true }));
  soil.position.y = -0.34;
  land.add(grass, soil);
  return land;
}

function rocks() {
  const random = seeded(21);
  const material = new THREE.MeshStandardMaterial({ color: 0x77827f, roughness: 0.95, flatShading: true });
  // x, z, width, height
  return [
    [-2.75, -1.75, 0.62, 0.62], [-2.05, -1.6, 0.55, 1.0], [-1.45, -1.75, 0.6, 1.4], [-0.85, -1.85, 0.5, 0.85], [-0.2, -1.95, 0.6, 0.7],
    [0.5, -1.9, 0.5, 0.95], [1.15, -1.8, 0.6, 1.2], [1.75, -1.65, 0.5, 0.75], [2.35, -1.7, 0.6, 1.05], [3.0, -1.85, 0.5, 0.6],
    [-1.75, -1.1, 0.3, 0.32], [1.7, -1.05, 0.34, 0.36],
  ].map(([x, z, width, height]) => {
    const geometry = new THREE.IcosahedronGeometry(1, 1), at = geometry.attributes.position, moved = {};
    for (let i = 0; i < at.count; i++) {
      // Corners shared by several faces must move together
      const id = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join();
      const push = (moved[id] ??= 0.78 + random() * 0.4);
      at.setXYZ(i, at.getX(i) * push, at.getY(i) * push, at.getZ(i) * push);
    }
    const rock = new THREE.Mesh(geometry, material);
    rock.scale.set(width, height, width * 0.75);
    rock.position.set(x, SEA_LEVEL, z);
    rock.rotation.set(0, random() * 6, (random() - 0.5) * 0.3);
    rock.receiveShadow = true;
    return rock;
  });
}

// Repeatable random numbers, so the scene looks the same on every visit
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
