import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const R = 3;

// A dotted globe turning through one full day. The day side is ink, the night side glows emerald.
export function createGlobe(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-6, 8, 8);
  scene.add(key);

  const root = new THREE.Group();
  root.rotation.z = -0.32;
  scene.add(root);
  const globe = new THREE.Group();
  root.add(globe);

  // Porcelain core hides the dots on the far side.
  globe.add(new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.985, 64, 48),
    new THREE.MeshPhysicalMaterial({ color: 0xf1eee6, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
  ));

  // Fibonacci sphere of dots.
  const COUNT = 5200;
  const pos = new Float32Array(COUNT * 3), rnd = new Float32Array(COUNT);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < COUNT; i++) {
    const y = 1 - (i / (COUNT - 1)) * 2, r = Math.sqrt(1 - y * y), a = golden * i;
    pos.set([Math.cos(a) * r * R, y * R, Math.sin(a) * r * R], i * 3);
    rnd[i] = (i * 0.61803398875) % 1;
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dotGeo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const uniforms = { uT: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uPx: { value: 1 } };
  globe.add(new THREE.Points(dotGeo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float aRnd; uniform float uT; uniform vec3 uSun; uniform float uPx;
      varying float vNight; varying float vFace;
      void main() {
        vec3 n = normalize(mat3(modelMatrix) * position);
        vNight = smoothstep(0.2, -0.3, dot(n, uSun));
        float wave = sin(uT * 1.6 + aRnd * 6.283) * 0.5 + 0.5;
        vec4 mv = modelViewMatrix * vec4(position * (1.0 + vNight * wave * 0.035), 1.0);
        vFace = clamp(dot(normalize(normalMatrix * position), normalize(-mv.xyz)), 0.0, 1.0);
        gl_PointSize = uPx * (1.0 + vNight * (0.5 + wave * 0.7)) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vNight; varying float vFace;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.36, d) * smoothstep(0.0, 0.35, vFace);
        vec3 c = mix(vec3(0.05, 0.08, 0.13), vec3(0.02, 0.60, 0.38), vNight);
        gl_FragColor = vec4(c, a * mix(0.42, 1.0, vNight));
      }`,
  })));

  // Arcs with travelling pulses: trades crossing time zones.
  const at = (lat, lon, r = R) => new THREE.Vector3(
    Math.cos(lat) * Math.cos(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.sin(lon) * r);
  const routes = [[0.35, 0.2, 0.7, 1.9], [0.6, 2.2, -0.2, 3.4], [0.1, 3.5, 0.75, 4.9], [-0.35, 5.0, 0.3, 6.3], [0.8, 1.2, 0.25, 2.8], [-0.1, 4.2, 0.55, 5.8]];
  const pulseGeo = new THREE.SphereGeometry(0.06, 16, 12);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0x0a8f5e });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x0a8f5e, transparent: true, opacity: 0.4 });
  const pulses = routes.map(([a, b, c, d], i) => {
    const p = at(a, b), q = at(c, d);
    const mid = p.clone().add(q).normalize();
    const lift = R * (1.12 + p.distanceTo(q) * 0.04);
    const curve = new THREE.CubicBezierCurve3(
      p, p.clone().normalize().lerp(mid, 0.5).normalize().multiplyScalar(lift),
      q.clone().normalize().lerp(mid, 0.5).normalize().multiplyScalar(lift), q);
    globe.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.012, 6), lineMat));
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    globe.add(m);
    return { curve, m, off: i / routes.length };
  });

  // Two glossy coins on a tilted orbit.
  const profile = [[0, -0.06], [0.36, -0.06], [0.4, -0.02], [0.4, 0.02], [0.36, 0.06], [0.32, 0.06], [0.3, 0.035], [0, 0.035]];
  const coinGeo = new THREE.LatheGeometry(profile.map((v) => new THREE.Vector2(...v)), 64);
  const coins = [0x141c2b, 0x0a8f5e].map((color, i) => {
    const m = new THREE.Mesh(coinGeo, new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.22, clearcoat: 1 }));
    root.add(m);
    return { m, ph: i * Math.PI };
  });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R * 1.36, 0.007, 6, 160),
    new THREE.MeshBasicMaterial({ color: 0x0d1421, transparent: true, opacity: 0.2 }));
  ring.rotation.x = Math.PI / 2;
  root.add(ring);

  let w = 0, h = 0, target = 0, prog = 0, time = 0, last = performance.now(), running = false;
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const phone = camera.aspect < 1;
    camera.position.set(0, 0.6, phone ? 15.5 / camera.aspect : 15.5);
    camera.lookAt(0, 0, 0);
    // Reframe: globe sits right on wide screens, below the headline on phones.
    if (phone) camera.setViewOffset(w, h, 0, -h * 0.03, w, h);
    else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    camera.updateProjectionMatrix();
    uniforms.uPx.value = h * renderer.getPixelRatio() * 0.085;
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

    globe.rotation.y = time * 0.05 + prog * 2.4;
    // One full day per scroll: the sun faces the camera at 12:00.
    const sun = prog * Math.PI * 2 - Math.PI;
    uniforms.uSun.value.set(Math.sin(sun), 0.25, Math.cos(sun)).normalize();
    uniforms.uT.value = time;
    for (const p of pulses) {
      const k = (time * 0.22 + p.off) % 1;
      p.curve.getPointAt(k, p.m.position);
      p.m.scale.setScalar(Math.max(0.001, Math.sin(k * Math.PI)));
    }
    for (const c of coins) {
      const a = c.ph + time * 0.3 + prog * 3;
      c.m.position.set(Math.cos(a) * R * 1.36, 0, Math.sin(a) * R * 1.36);
      c.m.rotation.set(1.2, time * 0.9 + c.ph, 0.3);
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  new IntersectionObserver(([en]) => { running = en.isIntersecting; }).observe(canvas);

  return { setProgress(p) { target = p; } };
}
