// Runs the 3D model on the home page. The section links beside it are plain anchors,
// so the page works fully without this script or without WebGL (a still image shows instead).
const stage = document.querySelector("[data-stage]");
if (stage) start().catch((error) => console.warn("3D model unavailable, showing the still image.", error));

async function start() {
  const [THREE, { buildPeter }] = await Promise.all([
    import("../lib/three/three.module.min.js"),
    import("./peter-model.js"),
  ]);
  const view = stage.querySelector("[data-view]");
  const label = stage.querySelector("[data-label]");
  const links = [...stage.querySelectorAll("[data-part]")];
  const linkFor = Object.fromEntries(links.map((link) => [link.dataset.part, link]));
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6cdb8, 2));
  const key = new THREE.DirectionalLight(0xfff1dd, 2.6);
  key.position.set(-3, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, bottom: -3, top: 5 });
  key.shadow.normalBias = 0.03;
  scene.add(key);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshStandardMaterial({ color: 0x55ab7c, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const peter = buildPeter();
  scene.add(peter.root);

  // Each region's own materials, for highlighting
  const glow = {};
  for (const [name, group] of Object.entries(peter.parts)) {
    const materials = new Set();
    group.traverse((node) => node.material?.emissive && materials.add(node.material));
    glow[name] = [...materials];
    glow[name].forEach((material) => material.emissive.set(0xf5b335));
  }

  let hovered = null, active = "eyes", yaw = 0, targetYaw = 0, drag = null, visible = true;
  const pointer = new THREE.Vector2(), look = new THREE.Vector2(), raycaster = new THREE.Raycaster();

  const partAt = (event) => {
    const box = view.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    let node = raycaster.intersectObject(peter.root, true)[0]?.object;
    while (node && !peter.parts[node.name]) node = node.parent;
    return node?.name ?? null;
  };
  const paint = () => {
    for (const [name, materials] of Object.entries(glow)) {
      const strength = name === hovered ? 0.3 : 0;
      materials.forEach((material) => (material.emissiveIntensity = strength));
    }
    links.forEach((link) => {
      link.classList.toggle("is-hovered", link.dataset.part === hovered);
      if (link.dataset.part === active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    view.style.cursor = drag ? "grabbing" : hovered ? "pointer" : "grab";
    if (still.matches) requestAnimationFrame(() => render(0));
  };
  const hover = (name, event) => {
    if (name !== hovered) {
      hovered = name;
      paint();
    }
    label.hidden = !name || !event;
    if (!label.hidden) {
      const box = view.getBoundingClientRect();
      label.textContent = linkFor[name].lastChild.textContent.trim();
      label.style.left = `${Math.min(Math.max(event.clientX - box.left, 80), box.width - 80)}px`;
      label.style.top = `${Math.max(event.clientY - box.top - 18, 34)}px`;
    }
  };

  view.addEventListener("pointermove", (event) => {
    if (drag) {
      drag.moved = Math.max(drag.moved, Math.abs(event.clientX - drag.x));
      if (drag.moved > 5) {
        targetYaw = drag.yaw + (event.clientX - drag.x) * 0.009;
        label.hidden = true;
        if (still.matches) render(0);
      }
    } else if (event.pointerType === "mouse") {
      hover(partAt(event), event);
      look.copy(pointer);
    }
  });
  view.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, y: event.clientY, yaw: targetYaw, moved: 0 };
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener("pointerup", (event) => {
    const wasClick = drag && drag.moved <= 5 && Math.abs(event.clientY - drag.y) <= 8;
    drag = null;
    const name = wasClick && partAt(event);
    if (name) linkFor[name].click();
    paint();
  });
  view.addEventListener("pointercancel", () => { drag = null; paint(); });
  view.addEventListener("pointerleave", () => { if (!drag) { hover(null); look.set(0, 0); } });
  links.forEach((link) => {
    link.addEventListener("mouseenter", () => hover(link.dataset.part));
    link.addEventListener("mouseleave", () => hover(null));
    link.addEventListener("focus", () => hover(link.dataset.part));
    link.addEventListener("blur", () => hover(null));
  });

  // Mark the section being read. Education and Teaching have no body part, so they keep a neighbour's.
  const partOf = { education: "head", teaching: "hands" };
  links.forEach((link) => (partOf[link.hash.slice(1)] = link.dataset.part));
  const sections = Object.keys(partOf).map((id) => document.getElementById(id))
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const markSection = () => {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const current = atEnd ? sections.at(-1) : sections.findLast((section) => section.getBoundingClientRect().top < innerHeight * 0.25) ?? sections[0];
    if (partOf[current.id] !== active) { active = partOf[current.id]; paint(); }
  };
  addEventListener("scroll", markSection, { passive: true });

  const resize = () => {
    const { width, height } = view.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Fit the whole figure (about 4.5 tall, 2.6 wide) at any shape
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(2.3 / half, 1.4 / (half * camera.aspect)) + 0.6;
    camera.position.set(0, 2.6, distance);
    camera.lookAt(0, 2.08, 0);
    camera.updateProjectionMatrix();
    if (still.matches) render(0);
  };

  function render(time) {
    const t = time / 1000;
    if (still.matches) {
      yaw = targetYaw;
    } else {
      if (!drag) targetYaw += (Math.round(targetYaw / (Math.PI * 2)) * Math.PI * 2 - targetYaw) * 0.012;
      yaw += (targetYaw - yaw) * 0.14;
      peter.parts.torso.scale.y = 1 + Math.sin(t * 1.8) * 0.004;
      peter.headPivot.rotation.y += (look.x * 0.32 - peter.headPivot.rotation.y) * 0.07;
      peter.headPivot.rotation.x += (-look.y * 0.12 - peter.headPivot.rotation.x) * 0.07;
      const beat = t % 7, wave = beat < 2.4 ? Math.sin(beat * 7.8) * Math.sin((beat / 2.4) * Math.PI) * 0.26 : 0;
      peter.wave.forEach((group) => (group.rotation.z = wave));
      const blink = t % 4.3 < 0.13 ? 0.12 : 1;
      peter.lids.forEach((eye) => (eye.scale.y = blink));
    }
    peter.root.rotation.y = yaw;
    renderer.render(scene, camera);
  }
  const loop = () => renderer.setAnimationLoop(visible && !document.hidden && !still.matches ? render : null);

  resize();
  render(0);
  view.append(renderer.domElement);
  view.querySelector(".stage-poster").remove();
  document.querySelector("[data-hint]").hidden = false;
  new ResizeObserver(resize).observe(view);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; loop(); }).observe(view);
  document.addEventListener("visibilitychange", loop);
  still.addEventListener("change", loop);
  paint();
  markSection();
}
