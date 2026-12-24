// A stylized low-poly Peter, built from simple shapes (no model file to download).
// Each clickable region is a named group: head, eyes, mouth, heart, hands, legs (and torso, which only holds the shirt).
import * as THREE from "../lib/three/three.module.min.js";

const COLORS = {
  skin: 0xe9b48f, skinShade: 0xdfa27e, hair: 0x2b211c, shirt: 0xf6f7f5, shirtShade: 0xe3e7e4,
  black: 0x1b1c1f, tie: 0x141518, buckle: 0xb9bcc0, lip: 0xb9605a, heart: 0xe0314f, drink: 0xd9568c, glass: 0xffffff,
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildPeter() {
  const root = new THREE.Group();
  const part = {};
  for (const name of ["head", "eyes", "mouth", "torso", "heart", "hands", "legs"]) {
    part[name] = new THREE.Group();
    part[name].name = name;
  }
  // Every region gets its own materials so one can be highlighted alone.
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: COLORS[color], roughness: 0.75, ...extra, name });
  const add = (group, geometry, material, position, scale, rotation) => {
    const mesh = new THREE.Mesh(geometry, material);
    if (position) mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const tube = (points, radius, segments = 24) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 14);

  /* ---------- legs ---------- */
  const trousers = mat("trousers", "black");
  const shoes = mat("shoes", "tie", { roughness: 0.35 });
  add(part.legs, new THREE.SphereGeometry(0.44, 28, 18), trousers, [0, 1.48, 0], [1, 0.52, 0.66]);
  for (const side of [-1, 1]) {
    add(part.legs, new THREE.CylinderGeometry(0.25, 0.185, 1.4, 22), trousers, [side * 0.21, 0.8, 0], [1, 1, 0.95], [0, 0, side * 0.03]);
    add(part.legs, new THREE.SphereGeometry(0.2, 22, 14), shoes, [side * 0.245, 0.1, 0.12], [0.85, 0.55, 1.6]);
  }

  /* ---------- torso ---------- */
  const DEPTH = 0.64;
  const profile = [[0.425, 1.5], [0.43, 1.62], [0.44, 1.8], [0.485, 2.05], [0.555, 2.3], [0.57, 2.48], [0.53, 2.62], [0.4, 2.74], [0.2, 2.82], [0.001, 2.84]];
  const smooth = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(48);
  const radiusAt = (y) => {
    for (let i = 1; i < smooth.length; i++) {
      if (y <= smooth[i].y) {
        const a = smooth[i - 1], b = smooth[i];
        return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1);
      }
    }
    return 0.01;
  };
  const shirt = mat("shirt", "shirt");
  const shirtDetail = mat("shirt-detail", "shirtShade");
  const tie = mat("tie", "tie", { roughness: 0.45, side: THREE.DoubleSide });
  const buckle = mat("buckle", "buckle", { metalness: 0.7, roughness: 0.3 });
  add(part.torso, new THREE.LatheGeometry(smooth, 44), shirt, null, [1, 1, DEPTH]);
  add(part.torso, new THREE.CylinderGeometry(0.446, 0.446, 0.11, 40, 1, true), mat("belt", "tie", { roughness: 0.4 }), [0, 1.53, 0], [1, 1, DEPTH]);
  add(part.torso, new THREE.BoxGeometry(0.15, 0.1, 0.03), buckle, [0, 1.53, 0.292]);

  // A strip that follows the curve of the chest: used for the tie and the shirt front.
  const strip = (top, bottom, width, lift) => {
    const rows = 26, cols = 6, position = [], index = [];
    for (let i = 0; i <= rows; i++) {
      const y = top + ((bottom - top) * i) / rows, w = width(i / rows), r = radiusAt(y);
      for (let j = 0; j <= cols; j++) {
        const x = (j / cols - 0.5) * w;
        position.push(x, y, DEPTH * Math.sqrt(Math.max(r * r - x * x, 0)) + lift);
        if (i < rows && j < cols) {
          const k = i * (cols + 1) + j;
          index.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  add(part.torso, strip(2.66, 1.6, () => 0.13, 0.008), shirtDetail);
  add(part.torso, strip(2.62, 1.62, (t) => (t > 0.9 ? 0.2 * (1 - t) * 10 : 0.095 + 0.115 * t), 0.03), tie);
  add(part.torso, new THREE.CylinderGeometry(0.085, 0.055, 0.13, 4), tie, [0, 2.665, 0.315], [1, 1, 0.7], [-0.45, Math.PI / 4, 0]);

  // Heart outline on his left chest, following the curve of the shirt
  const HEART = { x: 0.215, y: 2.4 };
  const onChest = (x, y, lift) => V(x, y, DEPTH * Math.sqrt(Math.max(radiusAt(y) ** 2 - x * x, 0)) + lift);
  const heartLine = Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return onChest(HEART.x + x * 0.0078, HEART.y + y * 0.0078, 0.012).sub(onChest(HEART.x, HEART.y, 0));
  });
  part.heart.position.copy(onChest(HEART.x, HEART.y, 0));
  add(part.heart, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(heartLine, true), 90, 0.0155, 10, true), mat("heart", "heart", { roughness: 0.4 }));

  // Neck and collar
  add(part.torso, new THREE.CylinderGeometry(0.165, 0.185, 0.3, 22), mat("neck", "skinShade"), [0, 2.9, 0]);
  add(part.torso, new THREE.CylinderGeometry(0.19, 0.235, 0.16, 26, 1, true), mat("collar-band", "shirt", { side: THREE.DoubleSide }), [0, 2.83, 0]);
  const wing = new THREE.Shape([[0, 0], [0.2, 0.03], [0.16, -0.17], [0.05, -0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wingGeometry = new THREE.ExtrudeGeometry(wing, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2 });
  for (const side of [-1, 1]) {
    add(part.torso, wingGeometry, mat("collar", "shirt", { side: THREE.DoubleSide }), [side * 0.025, 2.83, 0.235], [side, 1, 1], [-0.5, side * 0.35, 0]);
  }

  /* ---------- arms: sleeves belong to the torso, hands are their own region ---------- */
  const skin = mat("hand", "skin");
  const hand = (group) => {
    add(group, new THREE.SphereGeometry(0.115, 20, 16), skin, [0, 0.09, 0], [0.95, 1.1, 0.55]);
    [-0.075, -0.026, 0.026, 0.075].forEach((x, i) =>
      add(group, new THREE.CapsuleGeometry(0.027, [0.1, 0.14, 0.13, 0.09][i], 5, 10), skin, [x * 1.1, [0.24, 0.27, 0.26, 0.225][i], 0], null, [0, 0, -x * 2]));
    add(group, new THREE.CapsuleGeometry(0.032, 0.1, 5, 10), skin, [0.125, 0.12, 0.02], null, [0, 0, -0.75]);
  };
  const cuff = new THREE.CylinderGeometry(0.115, 0.115, 0.09, 20);

  // His right arm (viewer's left): raised in a wave, pivoting at the elbow
  add(part.torso, tube([V(-0.3, 2.53, 0), V(-0.46, 2.52, 0), V(-0.62, 2.4, 0), V(-0.8, 2.14, 0.04), V(-0.9, 1.98, 0.08)], 0.142), shirt);
  add(part.torso, new THREE.SphereGeometry(0.145, 18, 14), shirt, [-0.9, 1.98, 0.08]);
  const waveArm = new THREE.Group(), waveHand = new THREE.Group();
  waveArm.position.set(-0.9, 1.98, 0.08);
  waveHand.position.set(-0.9, 1.98, 0.08);
  add(waveArm, tube([V(0, 0, 0), V(-0.08, 0.26, 0.09), V(-0.14, 0.54, 0.15)], 0.122), shirt);
  add(waveArm, cuff, shirtDetail, [-0.145, 0.56, 0.155], null, [0.2, 0, 0.2]);
  const wavePalm = new THREE.Group();
  wavePalm.position.set(-0.155, 0.6, 0.165);
  wavePalm.rotation.set(0.1, 0, 0.12);
  hand(wavePalm);
  waveHand.add(wavePalm);
  part.torso.add(waveArm);
  part.hands.add(waveHand);

  // His left arm (viewer's right): holding a drink
  add(part.torso, tube([V(0.3, 2.53, 0), V(0.46, 2.52, 0), V(0.62, 2.4, 0.01), V(0.75, 2.1, 0.08), V(0.77, 1.95, 0.17)], 0.142), shirt);
  add(part.torso, new THREE.SphereGeometry(0.145, 18, 14), shirt, [0.77, 1.94, 0.18]);
  add(part.torso, tube([V(0.77, 1.94, 0.18), V(0.7, 2.02, 0.4), V(0.6, 2.12, 0.6)], 0.122), shirt);
  add(part.torso, cuff, shirtDetail, [0.595, 2.125, 0.61], null, [1.15, 0, 0.45]);
  const grip = new THREE.Group();
  grip.position.set(0.5, 2.2, 0.72);
  add(grip, new THREE.SphereGeometry(0.115, 18, 14), skin, [0.07, -0.02, -0.03], [0.9, 1, 0.9]);
  for (let i = 0; i < 4; i++) {
    const y = 0.07 - i * 0.055;
    add(grip, tube([V(0.1, y, 0.02), V(0.07, y, 0.125), V(-0.04, y, 0.135)], 0.028, 10), skin);
    add(grip, new THREE.SphereGeometry(0.028, 10, 8), skin, [-0.04, y, 0.135]);
  }
  add(grip, new THREE.CylinderGeometry(0.108, 0.092, 0.4, 28, 1, true), mat("glass", "glass", { transparent: true, opacity: 0.38, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), [-0.02, 0.07, 0.02]);
  add(grip, new THREE.CylinderGeometry(0.096, 0.088, 0.17, 28), mat("drink", "drink", { roughness: 0.3 }), [-0.02, -0.04, 0.02]);
  part.hands.add(grip);

  /* ---------- head ---------- */
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 3.0, 0);
  const CY = 0.52; // head centre above the neck pivot
  const face = mat("face", "skin");
  const skull = new THREE.SphereGeometry(0.56, 48, 36);
  const p = skull.attributes.position;
  const shapeHead = (x, y, z) => {
    const down = Math.max(0, -y / 0.56);
    return [x * (0.89 - 0.13 * down ** 2.2), y * (y < 0 ? 1.06 : 1.1), z * (0.96 - 0.08 * down)];
  };
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...shapeHead(p.getX(i), p.getY(i), p.getZ(i)));
  skull.computeVertexNormals();
  add(part.head, skull, face, [0, CY, 0]);
  for (const side of [-1, 1]) add(part.head, new THREE.SphereGeometry(0.105, 18, 14), mat("ear", "skinShade"), [side * 0.495, CY - 0.06, 0], [0.5, 1.15, 0.8]);
  add(part.head, new THREE.SphereGeometry(0.052, 18, 14), mat("nose", "skinShade"), [0, CY - 0.125, 0.53], [0.95, 0.9, 0.7]);

  // Hair: a cap over the crown and back, then tapered locks sweeping across the forehead
  const hair = mat("hair", "hair", { roughness: 0.5 });
  add(part.head, new THREE.SphereGeometry(0.6, 44, 26, 0, Math.PI * 2, 0, Math.PI * 0.53), hair, [0, CY + 0.045, -0.035], [0.95, 1.1, 1.0], [-0.62, 0, 0]);
  const onHead = (azimuth, polar, r) => {
    const a = THREE.MathUtils.degToRad(azimuth), b = THREE.MathUtils.degToRad(polar);
    return V(Math.sin(a) * Math.sin(b) * r * 0.93, CY + 0.03 + Math.cos(b) * r * 1.1, Math.cos(a) * Math.sin(b) * r);
  };
  const lock = (from, to, width, lift = 0.07) => {
    const curve = new THREE.CatmullRomCurve3([0, 0.33, 0.66, 1].map((t) =>
      onHead(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, 0.585 + lift * Math.sin(t * Math.PI) - 0.004 * t)));
    const steps = 16, around = 10, position = [], index = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, c = curve.getPoint(t), tangent = curve.getTangent(t);
      const out = c.clone().sub(V(0, CY, 0)).normalize();
      const across = new THREE.Vector3().crossVectors(tangent, out).normalize();
      const w = width * (t < 0.45 ? 1 : 1 - ((t - 0.45) / 0.55) ** 1.7) + 0.004;
      for (let j = 0; j <= around; j++) {
        const a = (j / around) * Math.PI * 2;
        const v = c.clone().addScaledVector(across, Math.cos(a) * w).addScaledVector(out, Math.sin(a) * Math.min(w * 0.75, 0.062));
        position.push(v.x, v.y, v.z);
        if (i < steps && j < around) {
          const k = i * (around + 1) + j;
          index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    add(part.head, geometry, mat("lock", "hair", { roughness: 0.42, side: THREE.DoubleSide })).receiveShadow = false;
  };
  // [azimuth, polar angle] in degrees; positive azimuth is the viewer's right
  [
    // under layer: sides and temples
    [[-50, 34], [-100, 106], 0.15, 0.06], [[50, 34], [100, 106], 0.15, 0.06], [[-30, 26], [-80, 98], 0.14, 0.07], [[38, 26], [78, 98], 0.14, 0.07],
    // fringe, swept both ways from a part just right of centre
    [[2, 12], [-60, 90], 0.125, 0.085], [[26, 14], [62, 90], 0.125, 0.085],
    [[8, 12], [-42, 83], 0.12, 0.095], [[24, 12], [45, 82], 0.115, 0.095],
    [[12, 12], [-25, 80], 0.115, 0.105], [[20, 12], [29, 77], 0.1, 0.105],
    [[15, 12], [-9, 76], 0.105, 0.115], [[17, 12], [15, 68], 0.075, 0.11],
  ].forEach(([from, to, width, lift]) => lock(from, to, width, lift));

  // Eyes, brows and mouth sit on the front of the face
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const iris = new THREE.MeshStandardMaterial({ color: 0x24160f, roughness: 0.25 });
  const lids = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.2, CY - 0.005, 0.475);
    eye.rotation.y = side * 0.32;
    add(eye, new THREE.SphereGeometry(0.085, 22, 16), white, null, [1.08, 0.66, 0.42]);
    add(eye, new THREE.SphereGeometry(0.052, 18, 14), iris, [-side * 0.006, 0, 0.022], [1, 1.06, 0.45]);
    add(eye, new THREE.SphereGeometry(0.013, 10, 8), white, [0.016, 0.02, 0.046]);
    add(eye, tube([V(-0.095, -0.004, 0.012), V(-0.045, 0.05, 0.034), V(0.045, 0.05, 0.034), V(0.095, -0.004, 0.012)], 0.0125, 14), iris);
    part.eyes.add(eye);
    lids.push(eye);
    add(part.eyes, tube([V(side * 0.1, CY + 0.115, 0.527), V(side * 0.2, CY + 0.14, 0.5), V(side * 0.31, CY + 0.11, 0.437)], 0.021, 14), mat("brow", "hair"));
  }
  add(part.mouth, tube([V(-0.115, CY - 0.262, 0.462), V(-0.05, CY - 0.292, 0.49), V(0.05, CY - 0.292, 0.49), V(0.115, CY - 0.258, 0.462)], 0.0175, 18), mat("lips", "lip"));

  // Invisible, larger targets so small features are easy to click
  const target = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hit = (group, size, position) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), target);
    mesh.position.set(...position);
    mesh.userData.target = true;
    group.add(mesh);
  };
  hit(part.eyes, [0.68, 0.26, 0.1], [0, CY + 0.03, 0.56]);
  hit(part.mouth, [0.42, 0.18, 0.1], [0, CY - 0.27, 0.55]);
  hit(part.heart, [0.3, 0.3, 0.08], [0, 0, 0.03]);
  hit(waveHand, [0.42, 0.5, 0.3], [-0.17, 0.78, 0.17]);
  hit(grip, [0.36, 0.5, 0.36], [0, 0.05, 0.02]);

  headPivot.add(part.head, part.eyes, part.mouth);
  root.add(part.legs, part.torso, part.heart, part.hands, headPivot);
  return { root, parts: part, headPivot, wave: [waveArm, waveHand], lids };
}
