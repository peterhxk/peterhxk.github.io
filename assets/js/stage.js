// Runs the 3D model on the home page and the pop-ups for its body parts.
// The section links are plain anchors, so the page works without this script, and the
// pop-ups work without WebGL (a still image shows instead of the model).
const stage = document.querySelector("[data-stage]");
const pops = stage ? setUpPops() : null;
if (stage) start().catch((error) => console.warn("3D model unavailable, showing the still image.", error));

function setUpPops() {
  const view = stage.querySelector("[data-view]");
  const all = [...stage.querySelectorAll("[data-pop]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const targets = {}; // where a pop-up shrinks to, if not to the point it was opened from
  let current = null, returnTo = null, origin = null;
  // Shrink and fade a pop-up into its body part
  const shrink = (pop, name) => {
    const { x, y } = targets[name]?.() ?? origin;
    pop.style.transformOrigin = `${x - pop.offsetLeft}px ${y - pop.offsetTop}px`;
    pop.inert = true;
    const animation = pop.animate(
      [{ opacity: 1, transform: "none" }, { opacity: 0.9, offset: 0.6 }, { opacity: 0, transform: "scale(0.06)" }],
      { duration: 380, easing: "cubic-bezier(.5, 0, .75, .4)" });
    animation.onfinish = () => { pop.hidden = true; pop.inert = false; };
  };
  const close = () => {
    if (!current) return;
    const hadFocus = current.contains(document.activeElement);
    const pop = current;
    current = null;
    if (still.matches) pop.hidden = true;
    else shrink(pop, pop.dataset.pop);
    if (hadFocus) returnTo?.focus({ preventScroll: true });
  };
  // Opens a pop-up, or closes it if it is already open.
  // x and y are where to point, in pixels inside the model's view
  const open = (name, x = view.clientWidth * 0.5, y = view.clientHeight * 0.4, from = null) => {
    const again = current?.dataset.pop === name;
    close();
    if (again) return;
    current = all.find((pop) => pop.dataset.pop === name);
    if (!current) return;
    returnTo = from;
    origin = { x, y };
    current.getAnimations().forEach((animation) => animation.cancel()); // it may still be closing
    current.inert = false;
    current.style.transformOrigin = "";
    current.hidden = false;
    const { offsetWidth: w, offsetHeight: h } = current, room = view.clientHeight - h - 12;
    // Below the point if it fits, else above it, unless that would cover his face
    const above = y - h - 20, top = y + 20 <= room ? y + 20 : above > view.clientHeight * 0.3 ? above : room;
    current.style.left = `${Math.max(12, Math.min(x - w / 2, view.clientWidth - w - 12))}px`;
    current.style.top = `${Math.max(12, Math.min(top, room))}px`;
    current.focus({ preventScroll: true });
  };
  for (const pop of all) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pop-close";
    button.setAttribute("aria-label", "Close");
    button.textContent = "\u00d7";
    button.addEventListener("click", close);
    pop.append(button);
    pop.querySelector(".pop-go")?.addEventListener("click", close);
  }
  // Heart and Shore have no section on the page, so their buttons open the pop-up
  stage.querySelectorAll("button[data-part]").forEach((button) =>
    button.addEventListener("click", () => open(button.dataset.part, undefined, undefined, button)));
  // A plain link to the contact section when this script is off
  const talk = stage.querySelector("[data-talk]");
  talk.setAttribute("role", "button");
  talk.setAttribute("aria-haspopup", "dialog");
  talk.addEventListener("click", (event) => {
    event.preventDefault();
    const box = view.getBoundingClientRect();
    open("contact", box.width, talk.getBoundingClientRect().top - box.top + 8, talk);
  });
  talk.addEventListener("keydown", (event) => {
    if (event.key === " ") { event.preventDefault(); talk.click(); }
  });
  stage.querySelectorAll(".parts a").forEach((link) => link.addEventListener("click", close));
  addEventListener("keydown", (event) => event.key === "Escape" && close());
  return { open, close, targets };
}

async function start() {
  const version = new URL(import.meta.url).search; // load the matching copies of the other scripts
  const [THREE, { loadPeter }, { buildSea, STILL_AT }] = await Promise.all([
    import("../lib/three/three.module.min.js"),
    import(`./peter-model.js${version}`),
    import(`./sea.js${version}`),
  ]);
  const model = (name) => new URL(`../models/${name}.glb${version}`, import.meta.url).href;
  const [peter, sea] = await Promise.all([loadPeter(model("peter")), buildSea(model("shore"))]);
  const view = stage.querySelector("[data-view]");
  const label = stage.querySelector("[data-label]");
  const links = [...stage.querySelectorAll("[data-part]")];
  const sectionLinks = [...stage.querySelectorAll(".parts a")];
  // What to call each clickable thing. The cube and the duck are not in the menu, so their pop-ups name them
  const names = Object.fromEntries([
    ...[...stage.querySelectorAll("[data-pop][data-name]")].map((pop) => [pop.dataset.pop, pop.dataset.name]),
    ...links.map((link) => [link.dataset.part, link.querySelector("span").textContent]),
  ]);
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
  scene.add(sea.root);

  scene.add(peter.root);

  // Each region's own materials, for highlighting
  const glow = {};
  for (const [name, group] of Object.entries(peter.parts)) {
    const materials = new Set();
    group.traverse((node) => node.material?.emissive && materials.add(node.material));
    glow[name] = [...materials];
    glow[name].forEach((material) => material.emissive.set(0xf5b335));
  }

  let hovered = null, active = "about", yaw = 0, targetYaw = 0, drag = null, visible = true;
  const pointer = new THREE.Vector2(), look = new THREE.Vector2(), raycaster = new THREE.Raycaster();

  const partAt = (event) => {
    const box = view.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    let node = raycaster.intersectObjects([peter.root, sea.shore, sea.duck], true)[0]?.object;
    while (node && !names[node.name]) node = node.parent;
    return node?.name ?? null;
  };
  const paint = () => {
    for (const [name, materials] of Object.entries(glow)) {
      const strength = name === hovered ? 0.3 : 0;
      materials.forEach((material) => (material.emissiveIntensity = strength));
    }
    sea.highlight(hovered);
    links.forEach((link) => link.classList.toggle("is-hovered", link.dataset.part === hovered));
    sectionLinks.forEach((link) => {
      if (link.hash === `#${active}`) link.setAttribute("aria-current", "true");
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
      label.textContent = names[name];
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
    if (name) {
      const box = view.getBoundingClientRect();
      label.hidden = true;
      pops.open(name, event.clientX - box.left, event.clientY - box.top);
    } else if (wasClick) pops.close();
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

  // The heart pop-up shrinks into the heart on the model, whichever way it is turned
  pops.targets.heart = () => {
    const spot = peter.parts.heart.getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: (spot.x + 1) / 2 * view.clientWidth, y: (1 - spot.y) / 2 * view.clientHeight };
  };

  // Mark the section being read, among those in the menu
  const sections = sectionLinks.map((link) => document.querySelector(link.hash));
  const markSection = () => {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const current = atEnd ? sections.at(-1) : sections.findLast((section) => section.getBoundingClientRect().top < innerHeight * 0.25) ?? sections[0];
    if (current.id !== active) { active = current.id; paint(); }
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
      const pulse = 1 + Math.max(0, Math.sin(t * 5)) ** 6 * 0.12;
      peter.parts.heart.scale.set(pulse, pulse, 1);
      const beat = t % 7, wave = beat < 2.4 ? Math.sin(beat * 7.8) * Math.sin((beat / 2.4) * Math.PI) * 0.26 : 0;
      peter.wave.forEach((group) => (group.rotation.z = wave));
      const shut = (t % 4.3) / 0.2;
      peter.blink(shut < 1 ? Math.sin(shut * Math.PI) : 0);
    }
    peter.root.rotation.y = yaw;
    sea.update(still.matches ? STILL_AT : t, renderer.domElement.height);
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
