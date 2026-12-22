import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { createHero } from './hero.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
// The phone address bar showing or hiding must not make pinned scenes jump.
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const SVGNS = 'http://www.w3.org/2000/svg';

$('#yr').textContent = new Date().getFullYear();

/* ---------- Smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
window.scrollTo(0, 0);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* ---------- Hero 3D ---------- */
let hero = null;
try {
  hero = createHero($('#hero-canvas'), { reduced });
} catch (err) {
  console.warn('WebGL unavailable, hero falls back to static.', err);
}

/* ---------- Loader ---------- */
function runLoader() {
  return new Promise((resolve) => {
    const counter = { v: 0 };
    const num = $('.loader__num');
    gsap.set('.l-i', { scaleY: 0, transformOrigin: '50% 100%' });
    gsap.set('.l-wick', { scaleY: 0, transformOrigin: '50% 50%' });
    gsap.set('.l-body', { y: 26, autoAlpha: 0 });
    gsap.set('.loader__word span', { yPercent: 110 });

    const tl = gsap.timeline();
    tl.to(counter, {
      v: 100, duration: reduced ? 0.4 : 1.5, ease: 'power2.inOut',
      onUpdate: () => { num.textContent = Math.round(counter.v); },
    }, 0)
      .to('.loader__bar i', { scaleX: 1, duration: reduced ? 0.4 : 1.5, ease: 'power2.inOut' }, 0)
      .to('.l-i', { scaleY: 1, duration: 1.0, ease: 'expo.out' }, 0.15)
      // anticipation: the candle dips before it rises past its mark
      .to('.l-body', { autoAlpha: 1, y: 32, duration: 0.25, ease: 'power2.out' }, 0.45)
      .to('.l-body', { y: 0, duration: 0.9, ease: 'back.out(2.4)' }, 0.7)
      .to('.l-wick', { scaleY: 1, duration: 0.8, ease: 'expo.out' }, 0.8)
      .to('.loader__word span', { yPercent: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out' }, 0.7);

    Promise.all([document.fonts.ready, new Promise((r) => tl.eventCallback('onComplete', r))]).then(() => {
      gsap.timeline({ onComplete: resolve })
        .to('.loader__inner, .loader__count, .loader__bar', { y: -30, autoAlpha: 0, duration: 0.5, ease: 'power2.in', stagger: 0.04 })
        .to('.loader', { yPercent: -100, duration: 1.05, ease: 'power4.inOut' }, '-=0.1')
        .set('.loader', { display: 'none' });
    });
  });
}

/* ---------- Hero intro ---------- */
function heroIntro() {
  hero?.start();
  const tl = gsap.timeline();
  tl.from('.nav', { autoAlpha: 0, y: -30, duration: 1, ease: 'expo.out', clearProps: 'transform,opacity,visibility' }, 0)
    .from('.hero__copy--a .eyebrow', { y: 20, autoAlpha: 0, duration: 0.8, ease: 'expo.out' }, 0.1)
    .from('.hero__copy--a .line__in', { yPercent: 115, duration: 1.3, stagger: 0.1, ease: 'expo.out' }, 0.15)
    .from('.hero__sub', { y: 24, autoAlpha: 0, duration: 1, ease: 'expo.out' }, 0.55)
    .from('.hero__ctas > *', { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out' }, 0.65)
    .from('.hero__meta, .hero__ticker span', { autoAlpha: 0, x: 10, duration: 0.8, stagger: 0.05, ease: 'power2.out' }, 0.8);
  return tl;
}

/* ---------- Scroll scenes ---------- */
function buildScenes() {
  const mm = gsap.matchMedia();

  // Progress bar
  gsap.to('.progress i', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.documentElement, start: 0, end: 'max', scrub: 0.3 } });

  // Nav: glass after hero starts, hide on scroll down
  const nav = $('.nav');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (s) => {
      const y = s.scroll();
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', s.direction === 1 && y > window.innerHeight * 0.8);
    },
  });

  /* Hero pinned morph */
  gsap.set('.hero__copy--b .line__in', { yPercent: 115 });
  gsap.set('.hero__copy--b .eyebrow', { autoAlpha: 0, y: 20 });
  const htl = gsap.timeline({
    scrollTrigger: {
      trigger: '#hero', start: 'top top', end: '+=170%', pin: true, scrub: 0.8,
      onUpdate: (s) => hero?.setProgress(s.progress),
    },
  });
  htl.to('.hero__copy--a', { y: -90, autoAlpha: 0, ease: 'power2.in', duration: 0.3 }, 0.04)
    .to('.hero__meta, .hero__ticker', { autoAlpha: 0, duration: 0.15 }, 0)
    .to('.hero__copy--b .eyebrow', { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.42)
    .to('.hero__copy--b .line__in', { yPercent: 0, stagger: 0.07, ease: 'expo.out', duration: 0.35 }, 0.45)
    .to('.hero__veil', { opacity: window.innerWidth <= 1000 ? 0 : 0.75, duration: 0.3 }, 0.2)
    .to({}, { duration: 0.3 });

  /* Manifesto words ink in */
  const words = SplitText.create('[data-words]', { type: 'words', wordsClass: 'w' });
  gsap.to(words.words, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.manifesto__text', start: 'top 78%', end: 'bottom 45%', scrub: 0.6 },
  });

  /* Fact counters */
  $$('[data-count]').forEach((el) => {
    const n = +el.dataset.count, pad = +el.dataset.pad || 0, o = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 88%', once: true,
      onEnter: () => gsap.to(o, { v: n, duration: 1.4, ease: 'power3.out', onUpdate: () => { el.textContent = String(Math.round(o.v)).padStart(pad, '0'); } }),
    });
  });
  gsap.from('.fact', { y: 40, autoAlpha: 0, stagger: 0.08, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.facts', start: 'top 85%' } });

  /* Line reveals on headings */
  $$('.reveal-lines').forEach((el) => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, {
        yPercent: 135, stagger: 0.09, duration: 1.2, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none reverse' },
      }),
    });
  });

  /* Marquee reacts to scroll velocity */
  const mq = gsap.to('.marquee__track', { xPercent: -50, repeat: -1, duration: 32, ease: 'none' });
  mq.totalTime(32 * 50); // headroom so it can also run backwards
  const skewTo = gsap.quickTo('.marquee__track', 'skewX', { duration: 0.5, ease: 'power3' });
  const drive = { boost: 0, dir: 1 };
  ScrollTrigger.create({
    trigger: '.marquee', start: 'top bottom', end: 'bottom top',
    onUpdate: (s) => {
      const v = s.getVelocity();
      drive.dir = s.direction;
      drive.boost = Math.max(drive.boost, Math.min(4, Math.abs(v) / 400));
      skewTo(gsap.utils.clamp(-8, 8, v / -250));
    },
  });
  let speed = 1;
  gsap.ticker.add((t, ms) => {
    // speed eases back to normal once scrolling stops
    if (drive.boost > 0.05) { drive.boost *= Math.exp(-ms / 350); if (drive.boost <= 0.05) skewTo(0); }
    speed += (drive.dir * (1 + drive.boost) - speed) * Math.min(1, ms / 130);
    mq.timeScale(Math.abs(speed) < 0.02 ? 0.02 : speed);
  });

  /* Market lens chart */
  buildChart();

  /* Services */
  const panelFx = { options: fxOptions, crypto: fxCrypto, sip: fxSip, account: fxAccount };
  const played = new WeakSet();
  const play = (panel) => {
    if (played.has(panel)) return;
    played.add(panel);
    gsap.from(panel.querySelectorAll('.panel__copy > *'), { y: 30, autoAlpha: 0, stagger: 0.07, duration: 0.9, ease: 'expo.out' });
    panelFx[panel.dataset.panel]?.(panel);
  };
  const panels = $$('.panel');

  mm.add('(min-width: 1001px)', () => {
    const track = $('.services__track');
    const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '.services', start: 'top top', end: () => '+=' + dist(),
        pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (st) => {
          gsap.set('.services__prog u', { scaleX: 0.25 + st.progress * 0.75 });
          $('.services__prog b').textContent = '0' + Math.min(4, 1 + Math.round(st.progress * 3));
        },
      },
    });
    ScrollTrigger.create({ trigger: '.services__pin', start: 'top 70%', once: true, onEnter: () => play(panels[0]) });
    panels.slice(1).forEach((p) => ScrollTrigger.create({
      trigger: p, containerAnimation: tween, start: 'left 75%', once: true, onEnter: () => play(p),
    }));
    // panels lean slightly toward the direction of travel
    panels.forEach((p) => gsap.fromTo(p, { rotateY: -6, transformPerspective: 1600 }, {
      rotateY: 6, ease: 'none',
      scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
    }));
  });
  mm.add('(max-width: 1000px)', () => {
    panels.forEach((p) => ScrollTrigger.create({ trigger: p, start: 'top 75%', once: true, onEnter: () => play(p) }));
  });

  /* Theta decay chart */
  buildTheta(mm);

  /* Crypto: one day on the globe */
  const globe = lazyScene('#globe-canvas', async (cv) => (await import('./globe.js')).createGlobe(cv, { reduced }));
  const clock = $('#day-clock'), nse = $('#day-nse'), needle = $('.day__needle');
  const setDay = (p) => {
    const min = Math.min(1435, Math.round((p * 1440) / 5) * 5);
    clock.textContent = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
    nse.classList.toggle('is-open', min >= 555 && min <= 930);
    needle.style.setProperty('--p', p);
  };
  ScrollTrigger.create({
    trigger: '.globe__pin', start: 'top top', end: '+=180%', pin: true,
    onUpdate: (st) => { globe.set(st.progress); setDay(st.progress); },
  });
  sceneCopy('.globe', '.globe__copy > *, .day');

  /* Compounding coins */
  const yrEl = $('.coins__yr b');
  const coins = lazyScene('#coins-canvas', async (cv) => (await import('./coins.js')).createCoins(cv, {
    reduced,
    onYear: (y) => {
      yrEl.textContent = String(y).padStart(2, '0');
      gsap.fromTo(yrEl, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.4, ease: 'expo.out', overwrite: true });
    },
  }));
  // The first coins land while the scene scrolls in, so it never arrives empty.
  ScrollTrigger.create({
    trigger: '.coins', start: 'top 60%', end: 'top top',
    onUpdate: (st) => { if (st.progress < 1) coins.set(st.progress * 0.12); },
  });
  ScrollTrigger.create({
    trigger: '.coins__pin', start: 'top top', end: '+=200%', pin: true,
    onUpdate: (st) => coins.set(0.12 + st.progress * 0.88),
  });
  sceneCopy('.coins', '.coins__copy > *, .coins__legend > *');

  /* Process */
  gsap.to('.process__line', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.process__list', start: 'top 60%', end: 'bottom 60%', scrub: 0.5 } });
  $$('.step').forEach((s) => {
    ScrollTrigger.create({ trigger: s, start: 'top 60%', onToggle: (st) => s.classList.toggle('is-on', st.isActive || st.progress > 0), end: 'max' });
    gsap.from(s.children, { y: 40, autoAlpha: 0, stagger: 0.06, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: s, start: 'top 80%' } });
  });

  /* Cards */
  gsap.from('.card', {
    y: 90, rotateX: -18, autoAlpha: 0, stagger: 0.1, duration: 1.3, ease: 'expo.out', transformPerspective: 1200,
    scrollTrigger: { trigger: '.cards', start: 'top 82%' },
  });

  /* Partner */
  gsap.from('.partner__badge > *', { y: 40, autoAlpha: 0, stagger: 0.1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.partner', start: 'top 80%' } });
  gsap.from('.partner__text', { y: 30, autoAlpha: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.partner', start: 'top 78%' } });

  /* Zoom through the mark into the dark CTA */
  gsap.set('.zm-body, .zm-wick', { transformOrigin: '50% 100%' });
  gsap.timeline({ scrollTrigger: { trigger: '.zoom', start: 'top 85%', end: 'top 5%', scrub: 0.5 } })
    .from('.zm-body', { scaleY: 0.15, ease: 'back.out(2.2)', duration: 1 }, 0)
    .from('.zm-wick', { scaleY: 0, ease: 'power2.out', duration: 1 }, 0.1)
    .from('.zoom__line', { y: 60, autoAlpha: 0, ease: 'power2.out', duration: 0.8 }, 0.3);
  gsap.timeline({ scrollTrigger: { trigger: '.zoom__pin', start: 'top top', end: '+=110%', pin: true, scrub: 0.7 } })
    .to('.zoom__copy', { y: -40, autoAlpha: 0, duration: 0.18, ease: 'power2.in' }, 0.12)
    .to('.zoom__mark', { scale: 70, transformOrigin: '33.6% 55%', duration: 0.82, ease: 'power3.in' }, 0.15)
    .set('.zoom__pin', { backgroundColor: '#0D1421' }, 0.98);

  /* CTA */
  gsap.fromTo('.cta__bg', { xPercent: 8 }, { xPercent: -30, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.cta__sub, .contact__row', { y: 30, autoAlpha: 0, stagger: 0.08, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.cta__sub', start: 'top 88%' } });

  /* Founder card swings in */
  gsap.fromTo('.bizcard__in', { rotationY: -58, rotationX: 18, rotationZ: -8, y: 120 }, {
    rotationY: -14, rotationX: 6, rotationZ: -3, y: 0, ease: 'none',
    scrollTrigger: { trigger: '.bizcard', start: 'top bottom', end: 'top 45%', scrub: 0.8 },
  });
  drawOnEnter('.bizcard__line path', '.bizcard');

  /* Floating WhatsApp: after the hero, until the contact section takes over */
  ScrollTrigger.create({
    trigger: '#manifesto', start: 'top 60%', endTrigger: '.zoom', end: 'top 60%',
    onToggle: (st) => $('.wa-float').classList.toggle('is-on', st.isActive),
  });
  ScrollTrigger.create({
    trigger: '.cta', start: 'top 60px', end: 'max',
    onToggle: (st) => nav.classList.toggle('is-dark', st.isActive || st.progress === 1),
  });

  ScrollTrigger.refresh();
}

// Build a WebGL scene only when the visitor gets close to it.
function lazyScene(sel, make) {
  const cv = $(sel);
  let scene = null, p = 0;
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    make(cv).then((s) => { scene = s; s.setProgress(p); }).catch((err) => console.warn('3D scene unavailable', sel, err));
  }, { rootMargin: '150% 0px' });
  io.observe(cv);
  return { set(v) { p = v; scene?.setProgress(v); } };
}

function sceneCopy(trigger, targets) {
  gsap.from(targets, { y: 40, autoAlpha: 0, stagger: 0.07, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger, start: 'top 55%' } });
}

function drawOnEnter(sel, trigger) {
  const len = $(sel).getTotalLength() * 3; // covers non-uniform stretch
  gsap.fromTo(sel, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 3, ease: 'power2.out', scrollTrigger: { trigger, start: 'top 75%' } });
}

/* ---------- Panel motion graphics ---------- */
function drawPath(path, dur = 1.6, delay = 0) {
  const len = path.getTotalLength();
  gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: dur, delay, ease: 'power2.inOut' });
}

function fxOptions(panel) {
  const line = $('.pay-line', panel);
  drawPath(line, 1.6, 0.2);
  gsap.from($('.pay-fill', panel), { autoAlpha: 0, scaleY: 0, transformOrigin: '50% 100%', duration: 1.1, ease: 'expo.out', delay: 1.1 });
  gsap.from($$('.strikes > *', panel), { autoAlpha: 0, y: 8, stagger: 0.06, duration: 0.6, delay: 1.2 });
  const spot = $('.spot', panel);
  gsap.from(spot, { autoAlpha: 0, duration: 0.5, delay: 1.5 });
  // Price wanders inside the range; the premium is kept while it stays between strikes.
  gsap.fromTo(spot, { x: -42 }, { x: 42, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.5 });
}

function fxCrypto(panel) {
  const ticks = $('.ticks', panel);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, r1 = 158, r2 = i % 6 === 0 ? 170 : 164;
    const l = document.createElementNS(SVGNS, 'line');
    l.setAttribute('x1', Math.cos(a) * r1); l.setAttribute('y1', Math.sin(a) * r1);
    l.setAttribute('x2', Math.cos(a) * r2); l.setAttribute('y2', Math.sin(a) * r2);
    l.setAttribute('stroke', i % 6 === 0 ? '#0A8F5E' : 'rgba(13,20,33,.3)');
    ticks.appendChild(l);
  }
  gsap.from(ticks.children, { autoAlpha: 0, stagger: 0.03, duration: 0.3 });
  gsap.from($('.hex', panel), { scale: 0, rotation: -90, transformOrigin: '50% 50%', duration: 1.2, ease: 'back.out(2)' });
  const orbs = [['.orb--a', 18, 1, 150, 0], ['.orb--b', 11, -1, 0, -105], ['.orb--c', 7, 1, -60, 0]];
  orbs.forEach(([sel, dur, dir, bx, by], i) => {
    const rad = Math.hypot(bx, by);
    const el = $(sel, panel), o = { a: i * 70 };
    gsap.from(el, { autoAlpha: 0, duration: 0.8, delay: 0.3 + i * 0.15 });
    gsap.to(o, { a: o.a + 360 * dir, duration: dur, repeat: -1, ease: 'none', onUpdate: () => {
      // translate instead of rotate, so the labels stay upright
      const a = (o.a * Math.PI) / 180;
      el.setAttribute('transform', `translate(${Math.cos(a) * rad - bx} ${Math.sin(a) * rad - by})`);
    } });
  });
}

function fxSip(panel) {
  const g = $('.bars', panel), N = 14, base = 310, maxH = 240, x0 = 48, step = 32, bw = 20;
  const vals = [];
  for (let n = 1; n <= N; n++) {
    let v = 0;
    for (let k = 0; k < n; k++) v += Math.pow(1.12, k + 0.5);
    vals.push({ inv: n, val: v });
  }
  const max = vals[N - 1].val;
  const pts = [];
  vals.forEach((d, i) => {
    const x = x0 + i * step;
    const hInv = (d.inv / max) * maxH, hVal = (d.val / max) * maxH;
    const gain = document.createElementNS(SVGNS, 'rect');
    gain.setAttribute('x', x); gain.setAttribute('y', base - hVal); gain.setAttribute('width', bw); gain.setAttribute('height', hVal - hInv);
    gain.setAttribute('fill', '#12B981'); gain.setAttribute('rx', 3);
    const inv = document.createElementNS(SVGNS, 'rect');
    inv.setAttribute('x', x); inv.setAttribute('y', base - hInv); inv.setAttribute('width', bw); inv.setAttribute('height', hInv);
    inv.setAttribute('fill', '#0D1421'); inv.setAttribute('rx', 3);
    g.append(gain, inv);
    pts.push(`${x + bw / 2},${base - hVal - 10}`);
  });
  const curve = $('.sip-curve', panel);
  curve.setAttribute('d', 'M' + pts.join(' L'));
  const invs = $$('rect[fill="#0D1421"]', g), gains = $$('rect[fill="#12B981"]', g);
  gsap.from(invs, { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.05, duration: 0.8, ease: 'expo.out' });
  gsap.from(gains, { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.07, duration: 1, ease: 'back.out(1.6)', delay: 0.4 });
  drawPath(curve, 1.8, 0.9);
}

function fxAccount(panel) {
  const lis = $$('.steps li', panel);
  const card = $('.phone__card b', panel);
  gsap.from($('.phone', panel), { y: 80, rotation: -6, autoAlpha: 0, duration: 1.2, ease: 'expo.out' });
  const tl = gsap.timeline({ delay: 0.6, repeat: -1, repeatDelay: 1.8 });
  tl.set(lis.map((l) => l.querySelector('i')), { '--s': 0 })
    .call(() => { card.textContent = 'Ready to begin'; });
  lis.forEach((li) => {
    tl.to(li.querySelector('i'), { '--s': 1, duration: 0.45, ease: 'back.out(3)' }, '+=0.35')
      .fromTo(li, { x: 0 }, { x: 4, duration: 0.15, yoyo: true, repeat: 1, ease: 'power1.inOut' }, '<');
  });
  tl.call(() => { card.textContent = 'You’re all set'; });
}

/* ---------- Market lens: candle chart drawn on scroll ---------- */
function buildChart() {
  const cv = $('.chart__cv'), ctx = cv.getContext('2d');
  const stage = $('.chart__stage');
  // Seeded, range-bound walk with a mild upward bias (illustrative only).
  let seed = 20261222;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const N = 96, data = [];
  let p = 100;
  for (let i = 0; i < N; i++) {
    const o = p;
    // trend first, then a range: price oscillates around a level (where sellers collect premium)
    const pull = i > 52 ? (110 - o) * 0.16 + Math.sin(i / 4) * 0.9 : 0.22 + Math.sin(i / 8) * 0.5;
    const c = o + (rnd() - 0.5) * (i > 52 ? 1.6 : 2.3) + pull;
    data.push({ o, c, h: Math.max(o, c) + rnd() * 1.2, l: Math.min(o, c) - rnd() * 1.2, v: 0.3 + rnd() * 0.7 });
    p = c;
  }
  let ema = data[0].c;
  data.forEach((d) => { ema = ema + (d.c - ema) * (2 / 13); d.e = ema; });

  let W = 0, H = 0, dpr = 1, prog = 0, shown = 0, lo = 95, hi = 105, mx = -1, my = -1, visible = false;
  const fit = () => {
    dpr = Math.min(window.devicePixelRatio, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  };
  fit();
  window.addEventListener('resize', fit);
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  stage.addEventListener('pointerleave', () => { mx = my = -1; });

  const WIN = 52;
  function draw() {
    if (!visible) return requestAnimationFrame(draw);
    const target = 6 + prog * (N - 6);
    shown += (target - shown) * 0.12;
    const full = Math.floor(shown), frac = shown - full;
    const first = Math.max(0, full - WIN + 8);
    const list = data.slice(first, Math.min(N, full + 1));
    let tlo = Infinity, thi = -Infinity;
    list.forEach((d) => { tlo = Math.min(tlo, d.l); thi = Math.max(thi, d.h); });
    const pad = (thi - tlo) * 0.18 + 0.5;
    lo += (tlo - pad - lo) * 0.08; hi += (thi + pad - hi) * 0.08;

    const padR = W < 600 ? 58 : 84, chartH = H * 0.8, top = H * 0.06;
    const cw = (W - padR - 20) / WIN;
    const X = (i) => 20 + (i - first + 0.5) * cw;
    const Y = (v) => top + (1 - (v - lo) / (hi - lo)) * chartH;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = 'rgba(13,20,33,.06)'; ctx.lineWidth = 1;
    ctx.font = '500 11px "Geist Mono", monospace'; ctx.fillStyle = 'rgba(13,20,33,.38)';
    for (let g = 0; g <= 5; g++) {
      const y = top + (g / 5) * chartH;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W - padR + 6, y); ctx.stroke();
      ctx.fillText((hi - (g / 5) * (hi - lo)).toFixed(1), W - padR + 12, y + 4);
    }
    // range band (the seller's zone) fades in late
    const bandA = clamp01((prog - 0.62) / 0.12);
    if (bandA > 0) {
      const recent = data.slice(Math.max(53, full - 30), full + 1);
      let bl = Infinity, bh = -Infinity;
      recent.forEach((d) => { bl = Math.min(bl, d.l); bh = Math.max(bh, d.h); });
      bl -= 0.8; bh += 0.8;
      const y1 = Y(bh), y2 = Y(bl);
      ctx.fillStyle = `rgba(18,185,129,${0.09 * bandA})`;
      const bx = Math.max(0, X(53) - cw / 2), be = bx + (W - padR + 6 - bx) * bandA;
      ctx.fillRect(bx, y1, be - bx, y2 - y1);
      ctx.setLineDash([5, 6]); ctx.strokeStyle = `rgba(10,143,94,${0.7 * bandA})`; ctx.lineWidth = 1.2;
      [y1, y2].forEach((y) => { ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(be, y); ctx.stroke(); });
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(10,143,94,${bandA})`;
      ctx.fillText('CE', bx + 10, y1 - 8); ctx.fillText('PE', bx + 10, y2 + 16);
    }
    // volume
    list.forEach((d, k) => {
      const i = first + k, partial = i === full ? frac : 1;
      const vh = d.v * H * 0.08 * partial;
      ctx.fillStyle = d.c >= d.o ? 'rgba(10,143,94,.18)' : 'rgba(13,20,33,.1)';
      ctx.fillRect(X(i) - cw * 0.3, H - vh - 40, cw * 0.6, vh);
    });
    // candles
    list.forEach((d, k) => {
      const i = first + k, partial = i === full ? frac : 1;
      if (partial <= 0.02) return;
      const c = d.o + (d.c - d.o) * partial;
      const up = c >= d.o, x = X(i);
      ctx.strokeStyle = ctx.fillStyle = up ? '#0A8F5E' : '#0D1421';
      ctx.lineWidth = Math.max(1, cw * 0.09);
      ctx.beginPath();
      ctx.moveTo(x, Y(Math.max(d.o, c) + (d.h - Math.max(d.o, d.c)) * partial));
      ctx.lineTo(x, Y(Math.min(d.o, c) - (Math.min(d.o, d.c) - d.l) * partial));
      ctx.stroke();
      const y1 = Y(Math.max(d.o, c)), y2 = Y(Math.min(d.o, c));
      const bw = cw * 0.62;
      ctx.fillRect(x - bw / 2, y1, bw, Math.max(1.5, y2 - y1));
    });
    // EMA
    ctx.beginPath(); ctx.strokeStyle = 'rgba(18,185,129,.85)'; ctx.lineWidth = 2;
    list.forEach((d, k) => { const i = first + k; const x = X(i), y = Y(d.e); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    // last price tag
    const lastD = data[Math.min(full, N - 1)];
    const lastC = lastD.o + (lastD.c - lastD.o) * frac;
    const ly = Y(lastC), up = lastC >= lastD.o;
    ctx.setLineDash([2, 4]); ctx.strokeStyle = 'rgba(13,20,33,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(full), ly); ctx.lineTo(W - padR + 6, ly); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = up ? '#0A8F5E' : '#0D1421';
    const tw = padR - 12;
    ctx.beginPath(); ctx.roundRect(W - padR + 6, ly - 11, tw, 22, 11); ctx.fill();
    ctx.fillStyle = '#F5F3EE'; ctx.fillText(lastC.toFixed(1), W - padR + 14, ly + 4);
    // pulse on the live candle
    const pr = 5 + (Math.sin(performance.now() / 260) + 1) * 4;
    ctx.fillStyle = up ? 'rgba(10,143,94,.18)' : 'rgba(13,20,33,.12)';
    ctx.beginPath(); ctx.arc(X(full), ly, pr, 0, Math.PI * 2); ctx.fill();
    // crosshair
    if (mx > 0 && mx < W - padR) {
      ctx.strokeStyle = 'rgba(13,20,33,.25)'; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, H); ctx.moveTo(0, my); ctx.lineTo(W - padR + 6, my); ctx.stroke(); ctx.setLineDash([]);
      const v = hi - ((my - top) / chartH) * (hi - lo);
      ctx.fillStyle = '#0D1421'; ctx.beginPath(); ctx.roundRect(W - padR + 6, my - 11, tw, 22, 11); ctx.fill();
      ctx.fillStyle = '#F5F3EE'; ctx.fillText(v.toFixed(1), W - padR + 14, my + 4);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);

  gsap.timeline({ scrollTrigger: { trigger: '.chart__pin', start: 'top top', end: '+=170%', pin: true, scrub: 0.5, onUpdate: (st) => { prog = st.progress; } } })
    .from('.chart__stage', { scale: 0.92, autoAlpha: 0.4, duration: 0.15, ease: 'power2.out' }, 0)
    .to({}, { duration: 0.85 });
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/* ---------- Theta ---------- */
function buildTheta(mm) {
  const X0 = 40, X1 = 620, Y0 = 380, H = 300, D = 30;
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const d = D - (i / 120) * D;
    const x = X0 + (i / 120) * (X1 - X0);
    const y = Y0 - Math.sqrt(d / D) * H;
    pts.push([x, y]);
  }
  const d = 'M' + pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' L');
  const line = $('.decay-line'), ghost = $('.decay-ghost'), fill = $('.decay-fill');
  line.setAttribute('d', d); ghost.setAttribute('d', d);
  fill.setAttribute('d', `${d} L${X1},${Y0} L${X0},${Y0} Z`);
  const len = line.getTotalLength();
  gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
  const dot = $('.decay-dot'), clip = $('.clip-rect');
  const days = $('#th-days'), prem = $('#th-prem');
  const caps = $$('.cap');
  let capIdx = 0;

  const update = (p) => {
    gsap.set(line, { strokeDashoffset: len * (1 - p) });
    const pt = line.getPointAtLength(len * p);
    dot.setAttribute('transform', `translate(${pt.x},${pt.y})`);
    clip.setAttribute('width', Math.max(0, pt.x - X0));
    const dd = D * (1 - p);
    days.textContent = String(Math.ceil(dd - 1e-6)).padStart(2, '0');
    prem.textContent = '₹' + Math.round(240 * Math.sqrt(Math.max(0, dd) / D));
    const ci = p < 0.38 ? 0 : p < 0.82 ? 1 : 2;
    if (ci !== capIdx) {
      caps[capIdx].classList.remove('is-on'); caps[ci].classList.add('is-on'); capIdx = ci;
      gsap.fromTo('.theta__chart', { scale: 1.015 }, { scale: 1, duration: 0.6, ease: 'expo.out' });
    }
  };
  update(0);
  const o = { p: 0 };
  mm.add('(min-width: 1001px), (max-width: 1000px) and (min-height: 700px)', () => {
    gsap.to(o, {
      p: 1, ease: 'none', onUpdate: () => update(o.p),
      scrollTrigger: { trigger: '.theta__pin', start: 'top top', end: '+=180%', pin: true, scrub: 0.6 },
    });
  });
  mm.add('(max-width: 1000px) and (max-height: 699px)', () => {
    gsap.to(o, {
      p: 1, ease: 'none', onUpdate: () => update(o.p),
      scrollTrigger: { trigger: '.theta__chart', start: 'top 80%', end: 'bottom 30%', scrub: 0.6 },
    });
  });
  gsap.from('.theta__copy > *', { y: 30, autoAlpha: 0, stagger: 0.06, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.theta', start: 'top 70%' } });
}

/* ---------- Interaction: cursor, magnetic, tilt, anchors ---------- */
function interactions() {
  if (finePointer) {
    const cur = $('.cursor');
    const xTo = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' });
    const yTo = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
    window.addEventListener('pointermove', (e) => {
      if (!cur.classList.contains('is-live')) cur.classList.add('is-live');
      xTo(e.clientX); yTo(e.clientY);
    }, { passive: true });
    $$('a, .card, .btn').forEach((el) => {
      el.addEventListener('pointerenter', () => cur.classList.add('is-hover'));
      el.addEventListener('pointerleave', () => cur.classList.remove('is-hover'));
    });

    $$('.magnetic').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
      const my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.3);
        my((e.clientY - r.top - r.height / 2) * 0.4);
      });
      el.addEventListener('pointerleave', () => {
        gsap.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.35)', overwrite: true });
      });
    });

    const biz = $('.bizcard');
    const bizX = gsap.quickTo(biz, 'rotationX', { duration: 0.8, ease: 'power3' });
    const bizY = gsap.quickTo(biz, 'rotationY', { duration: 0.8, ease: 'power3' });
    $('.cta').addEventListener('pointermove', (e) => {
      const nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
      bizY(nx * 26); bizX(-ny * 18);
      biz.style.setProperty('--sx', `${50 + nx * 90}%`);
    });

    $$('.tilt').forEach((el) => {
      const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3' });
      const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 12);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
      });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }

  const menu = $('.menu'), burger = $('.burger');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    menu.inert = !open;
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  burger.addEventListener('click', () => setMenu(menu.inert));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.inert) { setMenu(false); burger.focus(); }
  });
  matchMedia('(min-width: 1001px)').addEventListener('change', () => setMenu(false));

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const t = id === '#top' ? 0 : $(id);
      if (t === null) return;
      e.preventDefault();
      setMenu(false);
      if (lenis) lenis.scrollTo(t, { duration: 1.6, easing: (x) => 1 - Math.pow(1 - x, 4) });
      else window.scrollTo({ top: t === 0 ? 0 : t.getBoundingClientRect().top + window.scrollY, behavior: 'smooth' });
    });
  });
}

/* ---------- Boot ---------- */
(async function boot() {
  await runLoader();
  document.body.classList.remove('is-loading');
  lenis?.start();
  heroIntro();
  buildScenes();
  interactions();
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
