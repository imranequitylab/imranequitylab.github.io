import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
function bounceOut(x) {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

// Illustrative SIP: 2 coins invested per year, growth at a steady assumed rate.
const YEARS = 8, PER_YEAR = 2, RATE = 1.18, H = 0.17;

export function createCoins(canvas, { reduced = false, onYear } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c7, 0.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-7, 14, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -4, near: 1, far: 40 });
  key.shadow.bias = -0.0005;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd8f5e8, 1.0);
  rim.position.set(8, 5, -10);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.14 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Beveled coin from a lathe profile.
  const r = 0.62, t = H * 0.5, b = 0.035;
  const prof = [
    new THREE.Vector2(0, -t), new THREE.Vector2(r - b, -t), new THREE.Vector2(r, -t + b),
    new THREE.Vector2(r, t - b), new THREE.Vector2(r - b, t), new THREE.Vector2(r * 0.82, t),
    new THREE.Vector2(r * 0.8, t - 0.012), new THREE.Vector2(0, t - 0.012),
  ];
  const geo = new THREE.LatheGeometry(prof, 72);
  geo.computeVertexNormals();

  const matInk = new THREE.MeshPhysicalMaterial({ color: 0x141c2b, roughness: 0.32, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const matEm = new THREE.MeshPhysicalMaterial({ color: 0x0a8f5e, roughness: 0.22, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });

  const coins = [];
  for (let i = 0; i < YEARS; i++) {
    const n = i + 1;
    const inv = PER_YEAR * n;
    let val = 0;
    for (let k = 0; k < n; k++) val += PER_YEAR * Math.pow(RATE, k + 0.5);
    const total = Math.round(val);
    for (let l = 0; l < total; l++) coins.push({ col: i, l, kind: l < inv ? 0 : 1 });
  }
  const N = coins.length;
  coins.forEach((c, j) => {
    c.start = (j / N) * 0.82;
    c.spin = ((j * 9301 + 49297) % 233280) / 233280 * Math.PI * 2;
    c.jx = (((j * 7919) % 100) / 100 - 0.5) * 0.06;
    c.jz = (((j * 104729) % 100) / 100 - 0.5) * 0.06;
  });
  const nInk = coins.filter((c) => c.kind === 0).length;
  const meshInk = new THREE.InstancedMesh(geo, matInk, nInk);
  const meshEm = new THREE.InstancedMesh(geo, matEm, N - nInk);
  for (const m of [meshInk, meshEm]) {
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  let a = 0, e = 0;
  coins.forEach((c) => { c.mesh = c.kind === 0 ? meshInk : meshEm; c.idx = c.kind === 0 ? a++ : e++; });

  const group = new THREE.Group();
  group.add(meshInk, meshEm);
  scene.add(group);

  const colX = (i) => (i - (YEARS - 1) / 2) * 1.55;
  const colZ = (i) => -Math.abs(i - (YEARS - 1) / 2) * 0.35;

  const dummy = new THREE.Object3D();
  let target = 0, prog = 0, time = 0, last = performance.now(), running = false, w = 0, h = 0, year = 0;

  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 40 : 30;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!running) return;
    if (!reduced) time += dt;
    prog += (target - prog) * Math.min(1, dt * 5);

    const mobile = camera.aspect < 1;
    // Slow orbit pushes in as the stacks grow.
    const ang = -0.3 + prog * 0.38 + Math.sin(time * 0.25) * 0.03;
    const dist = (mobile ? 42 : 28) - prog * (mobile ? 3 : 2);
    const ty = 2.2 + prog * 0.8;
    const lx = mobile ? 0 : -3.4;
    camera.position.set(lx * Math.cos(ang) + Math.sin(ang) * dist, 4 + prog * 2.5, -lx * Math.sin(ang) + Math.cos(ang) * dist);
    camera.lookAt(lx * Math.cos(ang), ty, -lx * Math.sin(ang));
    if (mobile) camera.setViewOffset(w, h, 0, -h * 0.12, w, h);
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();

    for (const c of coins) {
      const k = clamp01((prog - c.start) / 0.07);
      if (k <= 0) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
      } else {
        const fall = 1 - bounceOut(k);
        const settle = clamp01((prog - c.start - 0.07) / 0.2);
        dummy.position.set(colX(c.col) + c.jx * (1 - settle * 0.6), H * 0.5 + c.l * H + fall * 6, colZ(c.col) + c.jz * (1 - settle * 0.6));
        dummy.rotation.set(fall * 0.9, c.spin + fall * 4, fall * 0.5);
        dummy.scale.setScalar(1);
      }
      dummy.updateMatrix();
      c.mesh.setMatrixAt(c.idx, dummy.matrix);
    }
    meshInk.instanceMatrix.needsUpdate = true;
    meshEm.instanceMatrix.needsUpdate = true;

    const y = Math.min(YEARS, Math.max(1, Math.ceil(prog * YEARS / 0.86)));
    if (y !== year) { year = y; onYear?.(y); }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  const io = new IntersectionObserver(([en]) => { running = en.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);

  return { setProgress(p) { target = p; } };
}
