// The scene behind Peter: rows of gentle waves roll in and lap over the rocks behind the land he stands on.
// 长江后浪推前浪 (Chángjiāng hòu làng tuī qián làng): on the Yangtze, the waves behind
// drive on the waves ahead.
// Everything is a function of time, so any moment can be drawn on its own.
// The rocks, plants, clouds, boat, cube and duck are sculpted by _blender/build_shore.py.
import * as THREE from "../lib/three/three.module.min.js";
import { GLTFLoader } from "../lib/three/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/three/meshopt_decoder.module.js";

const SEA_LEVEL = -0.3;
export const PERIOD = 6; // seconds between waves
export const STILL_AT = 10; // a good moment, with spray in the air, for when nothing may move

// Shared by the water and the spray, so the spray flies up just as a crest arrives
const WAVES = /* glsl */ `
  uniform float uTime;
  const float LENGTH = 4.0, PERIOD = ${PERIOD.toFixed(2)}, ROCKS = -2.35;
  float bend(float x) { return 0.55 * sin(x * 0.55 + 0.6) + 0.2 * sin(x * 1.5); }
  // Distance from the nearest crest in wavelengths: positive ahead of it, negative behind
  float fromCrest(vec2 p) { float f = fract((p.y + bend(p.x)) / LENGTH - uTime / PERIOD); return f < 0.5 ? f : f - 1.0; }
  float crest(vec2 p) { float d = fromCrest(p); d /= d > 0.0 ? 0.16 : 0.24; return exp(-d * d); }
  // Waves grow as they near the rocks, then the water behind the rocks is calm
  float growth(float z) { return mix(0.16, 0.5, smoothstep(-20.0, -3.6, z)) * (1.0 - smoothstep(-2.7, -1.7, z)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
`;

export async function buildSea(url) {
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const take = (name) => {
    const group = model.getObjectByName(name);
    group.position.set(0, 0, 0); // they are spread out in the file
    return group;
  };
  const root = new THREE.Group();
  const uTime = { value: 0 }, uScale = { value: 1 };
  const shore = new THREE.Group();
  shore.name = "shore";
  const rocks = take("rocks"), cube = take("cube"), boat = take("boat"), duck = take("duck");
  const plants = [
    // how many, the nearest and farthest from the middle, the nearest to the viewer, size
    scatter(take("tuft"), { count: 84, from: 0.75, to: 5.4, front: 0.95, size: 1.05, seed: 5 }),
    scatter(take("daisy"), { count: 30, from: 0.85, to: 4.8, front: 0.7, size: 1, seed: 11 }),
  ];
  const ground = land();
  shore.add(ground, rocks, cube, ...plants.map((plant) => plant.mesh));
  for (const group of [rocks, cube]) group.traverse((node) => { node.receiveShadow = true; node.castShadow = group === cube; });
  // Each clickable thing's own materials, for highlighting
  const glow = {};
  for (const [name, groups] of Object.entries({ shore: [ground, rocks, ...plants.map((plant) => plant.mesh)], cube: [cube], duck: [duck] })) {
    const materials = new Set();
    groups.forEach((group) => group.traverse((node) => node.material && materials.add(node.material)));
    glow[name] = [...materials];
    glow[name].forEach((material) => { material.emissive.set(0xfff1c9); material.emissiveIntensity = 0; });
  }

  cube.scale.setScalar(0.43);
  boat.scale.setScalar(1.15);
  duck.scale.setScalar(1.15);
  duck.rotation.order = "YXZ";
  const quacks = await buildQuacks();
  // x, y, z, size, speed
  const clouds = [[-7.6, 5.7, -24, 1.0, 0.075], [5.4, 6.5, -26, 1.15, 0.06], [12.5, 4.6, -28, 0.85, 0.05]]
    .map(([x, y, z, size, speed], i) => {
      const cloud = take(`cloud${i}`);
      cloud.position.set(x, y, z);
      cloud.scale.setScalar(size);
      return { cloud, x, y, speed };
    });
  root.add(sun(), ...clouds.map(({ cloud }) => cloud), boat, duck, quacks.root, water(uTime), spray(uTime, uScale), shore);
  return {
    root,
    shore, // the land, rocks, plants and cube, which can be clicked
    duck, // can be clicked too
    // Light up "shore", "cube" or "duck", or nothing
    highlight(name) {
      for (const [part, materials] of Object.entries(glow)) materials.forEach((material) => (material.emissiveIntensity = part === name ? 0.1 : 0));
    },
    // seconds, and the height of the drawing in pixels
    update(seconds, height) {
      uTime.value = seconds % (PERIOD * 500);
      uScale.value = height;
      const t = seconds;
      plants.forEach((plant) => plant.sway(t));
      const SPAN = 36; // clouds leave on the right and come back on the left
      for (const { cloud, x, y, speed } of clouds) {
        cloud.position.x = ((((x + t * speed + SPAN / 2) % SPAN) + SPAN) % SPAN) - SPAN / 2;
        cloud.position.y = y + 0.06 * Math.sin(t * 0.3 + x);
      }
      boat.position.set(4.1 + 0.5 * Math.sin(t * 0.07), SEA_LEVEL + 0.1 + 0.05 * Math.sin(t * 1.05), -16);
      boat.rotation.set(0.05 * Math.sin(t * 0.8 + 1), Math.PI - 0.35, 0.045 * Math.sin(t * 1.05 + 0.6));
      // The Quack My CV duck rides the waves, tipping up as each one lifts it
      const x = 2.15 + 0.12 * Math.sin(t * 0.23), z = -7.4, now = uTime.value;
      const back = waterHeight(x, z - 0.45, now), front = waterHeight(x, z + 0.45, now);
      duck.position.set(x, SEA_LEVEL - 0.07 + (back + waterHeight(x, z, now) + 3 * front) / 5, z);
      duck.rotation.set((back - front) * 0.6, 0.62 + 0.14 * Math.sin(t * 0.31), 0.05 * Math.sin(t * 1.3));
      quacks.update(t, duck.position);
      // Every so often the cube does a little hop, squashing as it lands
      const beat = (t % 9) - 6.5, hop = beat > 0 && beat < 0.55 ? Math.sin((beat / 0.55) * Math.PI) : 0;
      const land = beat >= 0.55 && beat < 0.95 ? Math.sin(((beat - 0.55) / 0.4) * Math.PI) * 0.1 : 0;
      cube.position.set(-1.3, 0.36 + hop * 0.15, -1.76);
      cube.rotation.set(0, -0.42 + 0.03 * Math.sin(t * 0.9), 0.02 * Math.sin(t * 1.7) + hop * 0.12);
      cube.scale.set(0.43 * (1 + land * 0.6), 0.43 * (1 - land), 0.43 * (1 + land * 0.6));
    },
  };
}

// The height of the water above sea level: the same waves as WAVES and the water's shader, in the open sea
function waterHeight(x, z, t) {
  const f = (z + 0.55 * Math.sin(x * 0.55 + 0.6) + 0.2 * Math.sin(x * 1.5)) / 4 - t / PERIOD;
  const d = f - Math.round(f), crest = Math.exp(-((d / (d > 0 ? 0.16 : 0.24)) ** 2));
  return (0.16 + 0.34 * ease(-20, -3.6, z)) * crest * (0.86 + 0.14 * Math.sin(x * 1.3 + t * 0.5))
    + 0.018 * Math.sin(x * 3.1 + t * 1.3) + 0.018 * Math.sin(z * 4.3 - t * 1.7 + x);
}

// Every so often the duck says a couple of faint quacks, which drift up from its beak and fade
async function buildQuacks() {
  const EVERY = 8, LASTS = 2.8, STARTS = [3, 3.8]; // seconds; none are showing at STILL_AT
  const font = '600 60px "Schibsted Grotesk", sans-serif';
  await document.fonts.load(font).catch(() => {}); // any font will do if it is missing
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 96;
  const pen = canvas.getContext("2d");
  Object.assign(pen, { font, textAlign: "center", textBaseline: "middle", fillStyle: "#12294d" });
  pen.fillText("quack", 128, 44);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const root = new THREE.Group();
  const words = STARTS.map((start, i) => {
    const word = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, rotation: i ? -0.1 : 0.14 }));
    word.renderOrder = 1; // over the water
    root.add(word);
    return { word, start, side: i ? 0.04 : -0.12 };
  });
  return {
    root,
    update(t, { x, y, z }) {
      for (const { word, start, side } of words) {
        const age = ((t % EVERY) - start) / LASTS;
        word.visible = age > 0 && age < 1;
        if (!word.visible) continue;
        const size = 0.5 + 0.24 * ease(0, 0.5, age);
        word.position.set(x - 0.9 + side * age + 0.04 * Math.sin(age * 7), y + 0.72 + 0.75 * age, z + 0.6);
        word.scale.set(size, size * canvas.height / canvas.width, 1);
        word.material.opacity = 0.55 * ease(0, 0.15, age) * (1 - ease(0.5, 1, age));
      }
    },
  };
}

// Copies of one plant over the grass, kept clear of his feet, that lean with the breeze
function scatter(group, { count, from, to, front, size, seed }) {
  const random = seeded(seed), source = group.children[0], spot = new THREE.Object3D(), matrix = new THREE.Matrix4();
  source.updateMatrix();
  const mesh = new THREE.InstancedMesh(source.geometry, source.material, count);
  mesh.receiveShadow = true;
  const places = Array.from({ length: count }, () => {
    const x = (random() < 0.5 ? -1 : 1) * (from + random() ** 1.3 * (to - from)), z = -1.2 + random() * (front + 1.2);
    return { x, z, y: groundHeight(x, z) - 0.005, turn: (random() - 0.5) * 1.6, size: size * (0.75 + random() * 0.5) };
  });
  const sway = (t) => {
    places.forEach(({ x, y, z, turn, size }, i) => {
      const gust = 0.07 * Math.sin(t * 1.5 - x * 1.4 + z) + 0.035 * Math.sin(t * 2.9 + x * 3);
      spot.position.set(x, y, z);
      spot.rotation.set(0, turn, -0.04 - gust);
      spot.scale.setScalar(size);
      spot.updateMatrix();
      mesh.setMatrixAt(i, matrix.multiplyMatrices(spot.matrix, source.matrix));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  sway(0);
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += 0.2;
  return { mesh, sway };
}

// A soft, low sun behind the mist on the horizon
function sun() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec2 vAt;
      void main() {
        float r = length(vAt), disc = 1.0 - smoothstep(0.170, 0.182, r), halo = pow(max(1.0 - r, 0.0), 2.6);
        gl_FragColor = vec4(mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.90, 0.62), disc), max(disc * 0.95, halo * 0.55));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.set(-7.7, 0.9, -37);
  mesh.renderOrder = -1;
  return mesh;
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
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, ${SEA_LEVEL.toFixed(2)} + h, p.y + c * c * growth(p.y) * 0.3, 1.0);
      }`,
    fragmentShader: `${WAVES}
      varying vec2 vSpot; varying vec3 vNormal2;
      void main() {
        float c = crest(vSpot), d = fromCrest(vSpot), g = growth(vSpot.y) / 0.5;
        float light = clamp(dot(normalize(vNormal2), normalize(vec3(-3, 6, 5))), 0.0, 1.0);
        vec3 deep = vec3(0.10, 0.42, 0.43), body = vec3(0.19, 0.58, 0.56), lip = vec3(0.46, 0.82, 0.75);
        vec3 color = mix(deep, body, 0.25 + 0.75 * light);
        color = mix(color, lip, smoothstep(0.25, 0.95, c) * 0.75 * g);
        // Foam: a thin soft cap, a little lace trailing behind it, and wash around the rocks
        vec2 drift = vec2(vSpot.x, vSpot.y - uTime * LENGTH / PERIOD);
        float n = noise(drift * vec2(3.0, 5.0)) * 0.6 + noise(drift * vec2(8.0, 12.0)) * 0.4;
        float cap = smoothstep(0.88, 1.02, c + (n - 0.5) * 0.22) * 0.9;
        float lace = smoothstep(0.60, 0.68, n) * smoothstep(-0.34, -0.03, d) * step(d, 0.0) * 0.22;
        float near = smoothstep(-3.0, -2.3, vSpot.y) * (1.0 - smoothstep(-1.6, 0.4, vSpot.y));
        float age = fract(uTime / PERIOD - (ROCKS + bend(vSpot.x)) / LENGTH);
        float wash = near * smoothstep(0.30 + age * 0.35, 0.42 + age * 0.35, noise(vSpot * 5.0 + uTime * 0.25) * 0.6 + noise(vSpot * 12.0) * 0.4);
        color = mix(color, vec3(0.90, 0.97, 0.94), clamp(max(cap * smoothstep(0.1, 0.5, g), max(lace * g, wash * 0.5)), 0.0, 1.0));
        // Fade into the mist at the horizon
        gl_FragColor = vec4(color, 1.0 - smoothstep(-13.0, -34.0, vSpot.y));
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry, material);
}

function spray(uTime, uScale) {
  const COUNT = 860, MIST = 210, random = seeded(7), start = [], launch = [], alpha = [];
  for (let i = 0; i < COUNT; i++) {
    const mist = i < MIST; // a few big soft puffs behind many fine drops
    const x = (random() - 0.5) * 11.5, power = 0.4 + 0.6 * Math.abs(Math.sin(x * 1.45 + 0.75));
    start.push(x, SEA_LEVEL + 0.35, -2.3 + random() * 0.2);
    // sideways speed, upward speed, size, delay
    launch.push((random() - 0.5) * (mist ? 0.4 : 0.7), (mist ? 0.9 + 0.5 * random() : 1.0 + 1.3 * random() ** 1.3) * power,
      mist ? 0.35 + 0.35 * random() : 0.014 + 0.026 * random() ** 3, random() * 0.7);
    alpha.push(mist ? 0.32 : 0.9);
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
        float life = launch.y / 1.1 + 0.15; // up and back down
        vec3 p = position + vec3(launch.x * age, launch.y * age - 1.1 * age * age, 0.12 * age);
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

const GRASS = new THREE.Color(0x93b98d), MOSS = new THREE.Color(0x86a67d), EARTH = new THREE.Color(0xb9b496);
const ease = (from, to, v) => { const t = Math.min(Math.max((v - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };

// Level where he stands, then rising unevenly to meet the rocks and dropping into the water behind them
function groundHeight(x, z) {
  const rise = ease(-0.45, -1.45, z) * (0.13 + 0.07 * Math.sin(x * 1.7 + 0.5) + 0.05 * Math.sin(x * 3.9));
  return rise - ease(-1.65, -2.0, z) * 0.6;
}

function land() {
  const geometry = new THREE.PlaneGeometry(28, 10, 220, 90).rotateX(-Math.PI / 2).translate(0, 0, 3);
  const at = geometry.attributes.position, colors = [], color = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i);
    at.setY(i, groundHeight(x, z));
    // Soft patches of darker grass, turning to bare earth among the stones
    const patch = 0.5 + 0.25 * Math.sin(x * 1.3 + z * 2.1) + 0.25 * Math.sin(x * 2.7 - z * 1.6 + 2);
    color.copy(GRASS).lerp(MOSS, patch * 0.7).lerp(EARTH, ease(-0.95, -1.5, z + 0.16 * Math.sin(x * 2.9) + 0.1 * Math.sin(x * 6.1)) * 0.85);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  return ground;
}

// Repeatable random numbers, so the scene looks the same on every visit
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
