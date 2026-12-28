// Loads the 3D Peter, which is sculpted by _blender/build_peter.py.
// Each clickable region is a named group in the file: head, eyes, mouth, torso, heart, hands, legs.
import * as THREE from "../lib/three/three.module.min.js";
import { GLTFLoader } from "../lib/three/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/three/meshopt_decoder.module.js";

export async function loadPeter(url) {
  const { scene: root } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const find = (name) => root.getObjectByName(name);
  const parts = Object.fromEntries(["head", "eyes", "mouth", "torso", "heart", "hands", "legs"].map((name) => [name, find(name)]));
  root.traverse((node) => {
    if (!node.isMesh) return;
    const clear = node.material.transparent;
    node.castShadow = !clear;
    node.receiveShadow = !clear;
    if (clear) node.material.depthWrite = false;
  });

  // Invisible, larger targets so small features are easy to click
  const target = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hit = (group, size, position) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), target);
    mesh.position.set(...position);
    group.add(mesh);
  };
  // The head's groups start at the neck, 0.52 below the middle of the head
  hit(parts.eyes, [0.68, 0.26, 0.1], [0, 0.55, 0.56]);
  hit(parts.mouth, [0.46, 0.24, 0.1], [0, 0.24, 0.55]);
  hit(parts.heart, [0.3, 0.3, 0.08], [0, 0, 0.03]);
  hit(find("waveHand"), [0.95, 0.66, 0.3], [-0.17, 0.78, 0.17]);
  hit(find("grip"), [0.36, 0.5, 0.36], [0, 0.02, 0]);

  const lids = [find("lidL"), find("lidR")];
  return {
    root, parts,
    headPivot: find("headPivot"),
    wave: [find("waveArm"), find("waveHand")],
    // 0 is open, 1 is shut
    blink: (amount) => lids.forEach((lid) => (lid.scale.y = 1 - 0.88 * amount)),
  };
}
