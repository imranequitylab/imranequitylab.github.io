import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Seeded RNG so the field looks the same on every load.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function createHero(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const BG = new THREE.Color('#F2F0EA');
  scene.fog = new THREE.Fog(BG, 22, 52);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);

  // Lights: one key from top-left, soft fill.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c7, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-9, 16, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -16; key.shadow.camera.right = 16;
  key.shadow.camera.top = 12; key.shadow.camera.bottom = -12;
  key.shadow.camera.near = 1; key.shadow.camera.far = 50;
  key.shadow.bias = -0.0006;
  key.shadow.radius = 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdff7ec, 0.8);
  rim.position.set(10, 6, -12);
  scene.add(rim);

  // Floor that only shows shadows.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.13 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Candle field.
  const COLS = 36, ROWS = 20, GAP = 0.6;
  const COUNT = COLS * ROWS;
  const geo = new RoundedBoxGeometry(0.36, 1, 0.36, 3, 0.06);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.28, metalness: 0.0, clearcoat: 0.7, clearcoatRoughness: 0.18, sheen: 0.2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  const C_PAPER = new THREE.Color('#E9E5DB');
  const C_EM = new THREE.Color('#0A8F5E');
  const C_EM2 = new THREE.Color('#12B981');
  const C_INK = new THREE.Color('#121A28');

  const rand = mulberry32(1337);
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const s = rand();
      cells.push({
        x: (c - (COLS - 1) / 2) * GAP,
        z: (r - (ROWS - 1) / 2) * GAP,
        u: c / (COLS - 1),
        v: r / (ROWS - 1),
        kind: s < 0.07 ? 2 : s < 0.2 ? 1 : 0, // 2 ink, 1 emerald, 0 porcelain
        ph: rand() * Math.PI * 2,
        jit: 0.75 + rand() * 0.5,
        h: 0.5, vel: 0,
      });
    }
  }
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // Pointer → floor intersection for the ripple.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(9, 9);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3(999, 0, 999);
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, active: false };
  window.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ptr.x = ndc.x; ptr.y = ndc.y; ptr.active = true;
  }, { passive: true });

  // Camera keyframes: overview → low grazing angle over the rising slope.
  const camA = new THREE.Vector3(-1.5, 10, 18), tgtA = new THREE.Vector3(-3.2, 0.6, 0);
  const camB = new THREE.Vector3(-3.5, 2.1, 15), tgtB = new THREE.Vector3(2.2, 2.5, 0);
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();

  let target = 0, prog = 0, intro = 0, introTarget = 0;
  let running = true, raf = 0, last = performance.now(), time = 2;
  let w = 0, h = 0;
  // Drop resolution, never frames, when a device can't keep up.
  let slow = 0, samples = 0, ratio = renderer.getPixelRatio();

  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 44 : camera.aspect < 1.2 ? 36 : 30;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!running) return;
    if (!reduced) time += dt;
    if (dt > 0.024) slow++;
    if (++samples === 120) {
      if (slow > 60 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); renderer.setPixelRatio(ratio); resize(); }
      samples = slow = 0;
    }

    prog += (target - prog) * Math.min(1, dt * 4);
    intro += (introTarget - intro) * Math.min(1, dt * 1.6);
    ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dt * 3);
    ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dt * 3);

    const e = smooth(clamp01(prog));

    // Camera with mouse parallax.
    camPos.lerpVectors(camA, camB, e);
    camTgt.lerpVectors(tgtA, tgtB, e);
    camPos.x += ptr.sx * 0.9;
    camPos.y += ptr.sy * 0.5;
    if (camera.aspect < 1) {
      camPos.multiplyScalar(1.3);
      camTgt.x += 3.2 * (1 - e);
      camTgt.y -= 2.6 * (1 - e);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTgt);
    // Phones: reframe only (animation untouched). Field sits in the upper half while the
    // headline owns the lower half; in the trend phase it drops below the top headline.
    if (camera.aspect < 1) {
      camera.setViewOffset(w, h, 0, h * ((h < 720 ? 0.17 : 0.13) * (1 - e) - 0.1 * e), w, h);
    } else if (camera.view && camera.view.enabled) {
      camera.clearViewOffset();
    }

    // Pointer hit on floor.
    if (ptr.active) {
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(plane, hit)) hit.set(999, 0, 999);
    }

    const t = time;
    for (let i = 0; i < COUNT; i++) {
      const c = cells[i];
      // Idle market wave.
      const wave = 0.3 + 1.05 * (0.5 + 0.5 * Math.sin(c.x * 0.55 + t * 0.85) * Math.cos(c.z * 0.62 - t * 0.6))
        + 0.22 * Math.sin(t * 1.4 * c.jit + c.ph);
      // Organised growth slope.
      const slope = 0.1 + Math.pow(c.u, 2.1) * 6.4 * (0.6 + 0.4 * (1 - c.v)) + 0.08 * Math.sin(t * 1.2 + c.ph);
      // Staggered rise: left columns lead slightly, giving a wave of follow-through.
      const local = smooth(clamp01(e * 1.35 - c.u * 0.35));
      let goal = wave + (slope - wave) * local;
      // Pointer ripple.
      const dx = c.x - hit.x, dz = c.z - hit.z;
      const d2 = dx * dx + dz * dz;
      const bump = Math.exp(-d2 / 1.6) * 1.1;
      goal += bump;
      goal *= 0.15 + 0.85 * smooth(clamp01(intro * 1.4 - c.u * 0.4 - c.v * 0.2 + 0.2));

      // Spring for overshoot and settle.
      const k = 90, damp = 11;
      c.vel += ((goal - c.h) * k - c.vel * damp) * dt;
      c.h += c.vel * dt;
      const hh = Math.max(0.04, c.h);

      dummy.position.set(c.x, 0, c.z);
      dummy.scale.set(1, hh, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Colour: porcelain field, emerald highlights grow along the slope.
      if (c.kind === 2) col.copy(C_INK);
      else if (c.kind === 1) col.copy(C_PAPER).lerp(C_EM, 0.35 + 0.65 * (1 - e * 0.2));
      else {
        col.copy(C_PAPER);
        const g = local * clamp01((c.u - 0.5) / 0.5) * 0.9;
        if (g > 0) col.lerp(C_EM, g);
      }
      if (bump > 0.05) col.lerp(C_EM2, Math.min(0.85, bump * 0.8));
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;

    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  const io = new IntersectionObserver(([en]) => { running = en.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);

  return {
    setProgress(p) { target = p; },
    start() { introTarget = 1; },
    dispose() { cancelAnimationFrame(raf); io.disconnect(); renderer.dispose(); },
  };
}
