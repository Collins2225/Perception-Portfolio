import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('robot');
const hud = document.querySelector('.robot-hud');
const hudText = document.getElementById('hud-text');
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = reduceMQ.matches;
reduceMQ.addEventListener?.('change', e => { reduce = e.matches; });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerpAngle = (a, b, t) => a + (((b - a + 540) % 360) - 180) * t;
const rad = d => d * Math.PI / 180;

const MOODS = { cyan: new THREE.Color(0x00d4ff), green: new THREE.Color(0x00ff88), orange: new THREE.Color(0xff6b35) };
const CSS_MOOD = { cyan: '#00d4ff', green: '#00ff88', orange: '#ff6b35' };

/* ------------------------------------------------------------------
   Where the robot goes. One stop per anchor element, in page order.
   dx / dy are viewport units (-1..1, y up) added to the anchor's own
   position; dxEl shifts by a fraction of the anchor's width.
   ------------------------------------------------------------------ */
const STOPS = [
    { sel: '.hero-text',                         dy: -.04, dxEl: .43, s: .6, yaw: -22, pitch: 4, roll: -3, mood: 'cyan',   label: 'ONLINE · AWAITING INPUT',
      m: { x: .80, y: .66, s: .32 } },
    { sel: '#about .section-header',              dy: .02, dx: .86,  s: .9,  yaw: -30, pitch: 4, roll: -5, mood: 'cyan',   label: 'READING · OPERATOR FILE',
      m: { x: .80, y: .52, s: .42 } },
    { sel: '.profile-photo-frame',               dy: -.18, dx: -.30, s: 1.0, yaw: 28,  pitch: 6, roll: 4,  mood: 'cyan',   label: 'SCANNING · OPERATOR PROFILE',
      m: { x: .81, y: -.55, s: .42 } },
    { sel: '#projects .section-header',           dy: .02, dx: .86,  s: .9,  yaw: -30, pitch: 4, roll: -5, mood: 'cyan',   label: 'INDEXING · 07 PROJECTS',
      m: { x: .80, y: .52, s: .42 } },
    ...[0, 1, 2, 3, 4, 5, 6].map(i => ({
      sel: `.projects-grid .project-card:nth-child(${i + 1}) .project-visual, .projects-grid .project-card.no-visual:nth-child(${i + 1})`, card: true,
      dxEl: .22, dy: -.02, s: .92, yaw: -24, pitch: 5, roll: i % 2 ? 4 : -4,
      mood: ['cyan', 'green', 'orange'][i % 3], label: `TARGET LOCKED · PROJECT 0${i + 1}/07`,
      m: { x: .81, y: -.58 + (i % 2) * .12, s: .42 } })),
    { sel: '#skills .section-header',            dy: .02, dx: .86,  s: .9,  yaw: -30, pitch: 4, roll: -5, mood: 'green',  label: 'LOADING · SKILL MODULES',
      m: { x: .81, y: -.55, s: .42 } },
    { sel: '#interests .section-header',         dy: .02, dx: -.86, s: .9,  yaw: 30,  pitch: 4, roll: 5,  mood: 'orange', label: 'MAPPING · RESEARCH VECTORS',
      m: { x: .81, y: -.5, s: .42 } },
    { sel: '#resume .section-header',            dy: .02, dx: -.86, s: .9,  yaw: 30,  pitch: 4, roll: 5,  mood: 'orange', label: 'COMPILING · RESUME',
      m: { x: .81, y: -.5, s: .42 } },
    { sel: '#contact .contact-cards',             dy: -.26, dxEl: .34, s: .75, yaw: -28, pitch: 4, roll: -4, mood: 'cyan',   label: 'LINK READY · OPEN CHANNEL',
      m: { x: .81, y: -.55, s: .42 } },
    { sel: 'footer', edge: 'top', final: true,   dyPx: -80, dx: 0,   s: .52, yaw: 0,   pitch: 0, roll: 0,  mood: 'cyan',   label: 'STANDBY · DOCKED', sleep: true,
      m: { x: 0, y: -.35, s: .45 } },
];

/* ------------------------------------------------------------------
   Renderer / scene
   ------------------------------------------------------------------ */
let renderer;
try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (err) {
    canvas.remove(); hud?.remove();
    throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
camera.position.set(0, 0, 10);

scene.add(new THREE.HemisphereLight(0xcfeaff, 0x1a2a3a, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 6); scene.add(key);
const rim = new THREE.DirectionalLight(0x35d6ff, 2.6); rim.position.set(-5, 2, -4); scene.add(rim);

/* ------------------------------------------------------------------
   The robot. Procedural, built from primitives, faces +Z.
   ------------------------------------------------------------------ */
const glowMat = new THREE.MeshBasicMaterial({ color: MOODS.cyan, toneMapped: false });
const haloMat = new THREE.MeshBasicMaterial({ color: MOODS.cyan, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff6b35, toneMapped: false });

function gradTex(stops, w, h, vertical) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const gr = vertical ? g.createLinearGradient(0, 0, 0, h) : g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildRobot() {
    const shell = new THREE.MeshStandardMaterial({ color: 0xdfe8f1, metalness: .4, roughness: .3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x141b24, metalness: .65, roughness: .38 });
    const visorM = new THREE.MeshStandardMaterial({ color: 0x03060a, metalness: .95, roughness: .1 });
    const R = new THREE.Group();
    const parts = {};

    // torso (egg)
    const body = new THREE.Mesh(new THREE.SphereGeometry(.3, 48, 32), shell);
    body.scale.set(1, 1.2, .96); body.position.y = -.12; R.add(body);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(.262, .02, 12, 64), dark);
    belt.rotation.x = Math.PI / 2; belt.scale.y = .96; belt.position.y = -.31; R.add(belt);
    const chest = new THREE.Mesh(new THREE.TorusGeometry(.075, .014, 12, 40), glowMat);
    chest.position.set(0, -.1, .282); R.add(chest);
    const core = new THREE.Mesh(new THREE.CircleGeometry(.045, 24), glowMat);
    core.position.set(0, -.1, .284); R.add(core); parts.core = core;

    // neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .1, 20), dark);
    neck.position.y = .22; R.add(neck);

    // head (tracks the cursor)
    const head = new THREE.Group(); head.position.y = .42; R.add(head); parts.head = head;
    head.add(new THREE.Mesh(new RoundedBoxGeometry(.62, .46, .5, 6, .14), shell));
    const visor = new THREE.Mesh(new RoundedBoxGeometry(.5, .3, .07, 4, .06), visorM);
    visor.position.z = .225; head.add(visor);
    const eyes = new THREE.Group(); eyes.position.set(0, .005, .258); head.add(eyes); parts.eyes = eyes;
    parts.eye = [-1, 1].map(sx => {
        const e = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .06, 4, 12), glowMat);
        e.scale.z = .35; e.position.x = sx * .115; eyes.add(e); return e;
    });
    [-1, 1].forEach(sx => {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .05, 32), dark);
        ear.rotation.z = Math.PI / 2; ear.position.set(sx * .335, 0, 0); head.add(ear);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.055, .01, 10, 32), glowMat);
        ring.rotation.y = Math.PI / 2; ring.position.set(sx * .362, 0, 0); head.add(ring);
    });
    const ant = new THREE.Group(); ant.position.set(.13, .22, 0); ant.rotation.z = -.14; head.add(ant); parts.ant = ant;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.01, .012, .16, 10), dark); stem.position.y = .08; ant.add(stem);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.032, 16, 12), beaconMat); tip.position.y = .17; ant.add(tip); parts.tip = tip;

    // floating arms
    parts.arm = [-1, 1].map(sx => {
        const a = new THREE.Group(); a.position.set(sx * .31, -.02, 0); R.add(a);
        a.add(new THREE.Mesh(new THREE.SphereGeometry(.055, 16, 12), dark));
        const limb = new THREE.Mesh(new THREE.CapsuleGeometry(.042, .2, 6, 16), shell); limb.position.y = -.16; a.add(limb);
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(.044, .01, 8, 24), glowMat); cuff.rotation.x = Math.PI / 2; cuff.position.y = -.2; a.add(cuff);
        a.userData.sx = sx; return a;
    });

    // thruster, halo and hover beam
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(.13, .07, .1, 24), dark); nozzle.position.y = -.52; R.add(nozzle);
    const nring = new THREE.Mesh(new THREE.TorusGeometry(.105, .012, 10, 36), glowMat); nring.rotation.x = Math.PI / 2; nring.position.y = -.575; R.add(nring);
    const beamTex = gradTex([[0, '#ffffff'], [1, '#000000']], 4, 64, true);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(.13, .5, 28, 1, true), new THREE.MeshBasicMaterial({
        color: MOODS.cyan, alphaMap: beamTex, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam.position.y = -.83; R.add(beam); parts.beam = beam;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gradTex([[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']], 128, 128), color: MOODS.cyan, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    halo.position.y = -.6; halo.scale.setScalar(.6); R.add(halo); parts.halo = halo;
    const under = new THREE.PointLight(0x00d4ff, 2.2, 3.5, 2); under.position.set(0, -.75, .3); R.add(under); parts.light = under;

    return { R, parts };
}

const { R: robot, parts } = buildRobot();
const flight = new THREE.Group();          // world position + scale + yaw
const lean = new THREE.Group();            // pitch / roll
flight.add(lean); lean.add(robot); scene.add(flight);
robot.position.y = .08;                    // centre the visual mass on the origin

/* ------------------------------------------------------------------
   Measuring the page
   ------------------------------------------------------------------ */
const mobileMQ = matchMedia('(max-width: 760px)');
let K = [], HY = [];

const LIVE = STOPS.filter(st => document.querySelector(st.sel));

function measure() {
    const vw = innerWidth, vh = innerHeight;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const mobile = mobileMQ.matches;
    K = []; HY = [];
    LIVE.forEach((st) => {
        const el = document.querySelector(st.sel);
        const r = el.getBoundingClientRect();
        const cyDoc = r.top + scrollY + (st.edge === 'top' ? 0 : r.height / 2);
        // The scroll position at which the robot sits in this stop
        let hy = !HY.length ? 0 : st.final ? maxScroll : clamp(cyDoc - vh / 2, 0, maxScroll);
        if (HY.length) hy = Math.max(hy, HY[HY.length - 1] + 1);
        // real footage on the card: keep the robot to the side so it never hides the footage
        const hasMedia = !!st.card && el.classList.contains('has-media');
        const noVis = !!st.card && el.classList.contains('no-visual');   // text-only card: robot parks right of the text
        const cxNdc = (r.left + r.width / 2) / vw * 2 - 1;
        const cyNdc = 1 - 2 * (cyDoc - hy) / vh;          // anchor's screen y when held
        const k = {
            x: cxNdc + (st.dx || 0) + (hasMedia ? .36 : noVis ? .35 : (st.dxEl || 0)) * r.width / vw * 2,
            y: cyNdc + (st.dy || 0) + (st.dyPx || 0) / vh * 2 + (hasMedia ? -.12 : 0), s: hasMedia ? st.s * .72 : st.s, yaw: st.yaw, pitch: st.pitch, roll: st.roll,
            mood: MOODS[st.mood], moodName: st.mood, label: st.label, sleep: st.sleep ? 1 : 0,
            card: st.card ? el.closest('.project-card') : null
        };
        if (mobile) { k.x = st.m.x; k.y = st.m.y; k.s = st.m.s; k.yaw = -Math.abs(st.yaw) * .6; }
        K.push(k); HY.push(hy);
    });
}

if (!LIVE.length) { canvas.remove(); hud?.remove(); throw new Error('no robot stops on this page'); }

function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    measure();
}
addEventListener('resize', resize);
addEventListener('portfolio:media', measure);
new ResizeObserver(measure).observe(document.body);
document.fonts?.ready.then(measure);
addEventListener('load', measure);
resize();

/* ------------------------------------------------------------------
   Input
   ------------------------------------------------------------------ */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => {
    mouse.x = e.clientX / innerWidth * 2 - 1;
    mouse.y = -(e.clientY / innerHeight * 2 - 1);
}, { passive: true });

/* ------------------------------------------------------------------
   Animation
   ------------------------------------------------------------------ */
const cur = { x: 0, y: 0, s: 1, yaw: 0, pitch: 0, roll: 0, sleep: 0 };
const moodNow = MOODS.cyan.clone();
const tmp = new THREE.Color();
let seeded = false, activeIdx = -1, lockedCard = null;
let nextBlink = 2, blink = 0;
const clock = new THREE.Clock();
let booted = false; try { booted = sessionStorage.getItem('unit07') === '1'; sessionStorage.setItem('unit07', '1'); } catch (e) {}
let intro = (reduce || booted) ? 1 : 0, prevX = 0, prevY = 0, vx = 0, vy = 0;

function targetAt(sy) {
    const n = K.length;
    if (!n) return null;
    let i = 0;
    if (sy >= HY[n - 1]) i = n - 1;
    else while (i < n - 2 && sy >= HY[i + 1]) i++;
    const j = Math.min(n - 1, i + 1);
    const f = i === j ? 0 : clamp((sy - HY[i]) / (HY[j] - HY[i]), 0, 1);
    const t = ease(clamp((f - .14) / .72, 0, 1));            // hold still at each stop, fly in between
    const a = K[i], b = K[j], arc = Math.sin(t * Math.PI);
    return {
        x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - arc * .1, s: lerp(a.s, b.s, t) * (1 + arc * .1),
        yaw: lerpAngle(a.yaw, b.yaw, t) + arc * 0, pitch: lerp(a.pitch, b.pitch, t), roll: lerp(a.roll, b.roll, t),
        sleep: lerp(a.sleep, b.sleep, t), moving: arc, mood: tmp.copy(a.mood).lerp(b.mood, t),
        idx: t < .5 ? i : j, k: t < .5 ? a : b
    };
}

function setActive(tg) {
    if (tg.idx === activeIdx) return;
    activeIdx = tg.idx;
    const k = K[activeIdx];
    if (hudText) hudText.textContent = k.label;
    if (hud) hud.style.setProperty('--hud', CSS_MOOD[k.moodName]);
    if (lockedCard && lockedCard !== k.card) lockedCard.classList.remove('is-locked');
    lockedCard = k.card;
    if (lockedCard) {
        lockedCard.style.setProperty('--lock', CSS_MOOD[k.moodName]);
        const vis = lockedCard.querySelector('.project-visual');
        if (vis && !vis.querySelector('.lock-tag')) {
            const tag = document.createElement('span'); tag.className = 'lock-tag';
            tag.textContent = 'TARGET LOCKED'; vis.appendChild(tag);
        }
        lockedCard.classList.add('is-locked');
    }
}

function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    const tg = targetAt(scrollY);
    if (!tg) return;
    if (!seeded) { Object.assign(cur, { x: tg.x, y: tg.y, s: tg.s, yaw: tg.yaw, pitch: tg.pitch, roll: tg.roll, sleep: tg.sleep }); seeded = true; prevX = cur.x; prevY = cur.y; }

    const k = reduce ? 1 : 1 - Math.exp(-dt * 3.2), ky = reduce ? 1 : 1 - Math.exp(-dt * 2.6);
    cur.x = lerp(cur.x, tg.x, k); cur.y = lerp(cur.y, tg.y, k); cur.s = lerp(cur.s, tg.s, k);
    cur.pitch = lerp(cur.pitch, tg.pitch, k); cur.roll = lerp(cur.roll, tg.roll, k); cur.sleep = lerp(cur.sleep, tg.sleep, k);
    cur.yaw = lerpAngle(cur.yaw, tg.yaw, ky);
    const idt = Math.max(dt, 1e-3);
    vx = lerp(vx, (cur.x - prevX) / idt, .2); vy = lerp(vy, (cur.y - prevY) / idt, .2);
    prevX = cur.x; prevY = cur.y;

    mouse.sx = lerp(mouse.sx, mouse.x, 1 - Math.exp(-dt * 3)); mouse.sy = lerp(mouse.sy, mouse.y, 1 - Math.exp(-dt * 3));
    setActive(tg);

    // mood colour
    moodNow.lerp(tg.mood, reduce ? 1 : 1 - Math.exp(-dt * 5));
    glowMat.color.copy(moodNow); haloMat.color.copy(moodNow);
    parts.beam.material.color.copy(moodNow); parts.halo.material.color.copy(moodNow); parts.light.color.copy(moodNow);

    // intro: unit boots up (scale-in with a small overshoot)
    if (intro < 1) intro = Math.min(1, intro + dt / 1.5);
    const ib = intro >= 1 ? 1 : (() => { const c1 = 1.70158, c3 = c1 + 1, x = intro - 1; return 1 + c3 * x * x * x + c1 * x * x; })();

    // flight rig
    const halfH = Math.tan(rad(camera.fov / 2)) * camera.position.z, halfW = halfH * camera.aspect;
    const m = reduce ? 0 : 1;
    const hover = (Math.sin(t * 2.1) * .045 + Math.sin(t * 3.7) * .015) * m;
    flight.position.set(
        cur.x * halfW + Math.sin(t * 1.3) * .04 * m + mouse.sx * .1 * m,
        cur.y * halfH + hover * halfH * .6 + mouse.sy * .06 * m,
        0);
    flight.scale.setScalar(Math.max(.0001, halfH * 2 * .30 * cur.s / 1.5 * ib));
    flight.rotation.y = rad(cur.yaw + mouse.sx * 10 * m) + (1 - ib) * 2.4 * -1;
    lean.rotation.set(
        rad(cur.pitch) + rad(clamp(vy * 14, -22, 22)) + Math.sin(t * 2.1 + 1) * .05 * m,
        0,
        rad(cur.roll) - rad(clamp(vx * 12, -24, 24)) + Math.sin(t * 1.7) * .04 * m);

    // head + eyes follow the cursor
    parts.head.rotation.y = lerp(parts.head.rotation.y, mouse.sx * .38 * m, .12);
    parts.head.rotation.x = lerp(parts.head.rotation.x, -mouse.sy * .22 * m + cur.sleep * .28, .12);
    parts.eyes.position.x = mouse.sx * .035 * m; parts.eyes.position.y = .005 + mouse.sy * .02 * m;

    // blink + sleep (eyes narrow to a slit when docked)
    nextBlink -= dt; if (nextBlink <= 0 && !reduce) { blink = .14; nextBlink = 2 + Math.random() * 3.5; }
    blink = Math.max(0, blink - dt);
    const open = (1 - Math.sin(clamp(blink / .14, 0, 1) * Math.PI) * .92) * (1 - cur.sleep * .88) * clamp(ib * 1.4 - .3, 0, 1);
    parts.eye.forEach(e => { e.scale.y = Math.max(.06, open); });

    // arms swing; lift when travelling
    parts.arm.forEach(a => {
        const sx = a.userData.sx;
        a.rotation.z = sx * (.22 + tg.moving * .75 + Math.sin(t * 1.9 + sx) * .07 * m) * (1 - cur.sleep * .5);
        a.rotation.x = Math.sin(t * 1.5 + sx * 2) * .08 * m;
    });

    // thruster flicker, antenna wobble + beacon blink
    const flare = 1 + tg.moving * .8;
    parts.beam.scale.set(1 + Math.sin(t * 9) * .04 * m, flare * (1 + Math.sin(t * 7) * .06 * m), 1 + Math.sin(t * 9) * .04 * m);
    parts.beam.position.y = -.58 - .25 * flare;
    parts.beam.material.opacity = .45 * (1 - cur.sleep * .8);
    parts.halo.scale.setScalar(.6 * (1 + Math.sin(t * 11) * .05 * m) * (1 + tg.moving * .35));
    parts.light.intensity = 2.2 * (1 - cur.sleep * .7);
    parts.ant.rotation.z = -.14 + Math.sin(t * 2.6) * .06 * m + vx * -.02;
    parts.tip.scale.setScalar(reduce ? 1 : .75 + (Math.sin(t * 4) > .6 ? .5 : 0));
    parts.core.scale.setScalar(1 + Math.sin(t * 3) * .12 * m);

    renderer.render(scene, camera);
    if (!canvas.classList.contains('ready')) { canvas.classList.add('ready'); hud?.classList.add('ready'); }
}
requestAnimationFrame(frame);
