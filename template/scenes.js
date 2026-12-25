// The SynthDigest robots: small 3D scenes that loop perfectly.
// Every movement is built from whole cycles, so the last frame meets the first.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TAU = Math.PI * 2;
const COATS = ['#f4eee2', '#ff8a66', '#5cc4b4', '#ffcf5c', '#a99bf0', '#f4eee2', '#6fb0ee', '#f59ab5'];
let seed = 11;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const wave = (t, cycles = 1, phase = 0) => Math.sin(TAU * (t * cycles + phase));

const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: .6, clearcoatRoughness: .25, ...o });
const glow = (color, power = 3) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: power });
const gold = () => new THREE.MeshPhysicalMaterial({ color: '#ffbe4d', metalness: 1, roughness: .16 });
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  return m;
}

function robot(i, { hat, veil } = {}) {
  const g = new THREE.Group(), coat = mat(COATS[i % COATS.length]), dark = mat('#141a33', { roughness: .15 });
  const head = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(.72, .66, .56, 6, .22), coat, 0, .5, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CapsuleGeometry(.1, .14, 6, 14), dark, s * .18, .12, 0));
    const arm = new THREE.Group(); arm.position.set(s * .4, .66, 0);
    arm.add(mesh(new THREE.CapsuleGeometry(.082, .26, 6, 14), coat, s * .05, -.17, .02)); arm.rotation.z = s * .22;
    g.add(arm); g.userData[s < 0 ? 'armL' : 'armR'] = arm;
  }
  head.position.y = .86;
  head.add(mesh(new RoundedBoxGeometry(1.02, .78, .8, 8, .3), coat, 0, .36, 0));
  head.add(mesh(new RoundedBoxGeometry(.8, .5, .2, 8, .1), dark, 0, .36, .35));
  const eyes = new THREE.Group(); eyes.position.set(0, .38, .455);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .08, 6, 14), glow('#ffd9a0', 2.6)); e.position.x = s * .18; eyes.add(e);
  }
  head.add(eyes);
  if (hat) {
    head.add(mesh(new THREE.CylinderGeometry(.46, .46, .05, 40), dark, 0, .77, 0), mesh(new THREE.CylinderGeometry(.29, .27, .4, 40), dark, 0, .97, 0),
      mesh(new THREE.CylinderGeometry(.285, .275, .09, 40), mat('#ff8a66'), 0, .84, 0));
  } else {
    head.add(mesh(new THREE.CylinderGeometry(.018, .018, .2, 10), dark, 0, .84, 0), mesh(new THREE.SphereGeometry(.065, 20, 16), glow('#ffb347', 2.2), 0, .97, 0));
  }
  if (veil) {
    const v = new THREE.Mesh(new THREE.SphereGeometry(.78, 40, 24, Math.PI * 1.04, Math.PI * .92, 0, Math.PI * .72),
      new THREE.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .5, side: THREE.DoubleSide, roughness: .8, depthWrite: false }));
    v.scale.set(.92, 1.25, .95); v.position.y = .12; head.add(v);
    for (let k = 0; k < 7; k++) { const a = -Math.PI * .8 + k * Math.PI * .1; head.add(mesh(new THREE.SphereGeometry(.075, 14, 12), mat(k % 2 ? '#fff4ea' : '#f59ab5'), Math.cos(a) * -.42 * (k - 3) / 3 * -1, .76, .12)); }
  }
  g.add(head);
  Object.assign(g.userData, { head, eyes, phase: rand(), cycles: 1 + (i % 2) });
  return g;
}
// Breathing, looking around and blinking.
function live(r, t, hop = .05) {
  const u = r.userData, p = u.phase;
  r.position.y = (u.y || 0) + Math.abs(wave(t, u.cycles, p)) * hop;
  u.head.rotation.z = wave(t, 1, p) * .07; u.head.rotation.y = wave(t, 1, p + .3) * .14;
  u.armL.rotation.z = -.22 - Math.max(0, wave(t, u.cycles, p)) * .5; u.armR.rotation.z = .22 + Math.max(0, wave(t, u.cycles, p + .1)) * .5;
  u.eyes.scale.y = Math.abs(((t + p) % 1) - .5) < .018 ? .12 : 1;
}

const dotTexture = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
function spark(color, size, x, y, z, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.position.set(x, y, z); s.scale.setScalar(size); return s;
}
function lanterns(scene, from, to, n, sag) {
  const pts = [], ticks = [];
  for (let i = 0; i <= n; i++) { const k = i / n; pts.push(new THREE.Vector3().lerpVectors(from, to, k).add(new THREE.Vector3(0, -Math.sin(k * Math.PI) * sag, 0))); }
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .012, 6), mat('#0a0d1c')));
  pts.slice(1, -1).forEach((p, i) => {
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(.09, 18, 14), glow('#ffb14a', 4)).translateX(p.x).translateY(p.y - .1).translateZ(p.z));
    const h = spark('#ff9a3c', .95, p.x, p.y - .1, p.z, .5); scene.add(h);
    ticks.push(t => { h.material.opacity = .42 + .13 * wave(t, 1 + i % 3, i * .37); });
  });
  return t => ticks.forEach(f => f(t));
}
function island(scene, r, color = '#39406e') {
  scene.add(mesh(new THREE.CylinderGeometry(r, r * .96, .4, 96), mat(color, { roughness: .75, clearcoat: 0 }), 0, -.2, 0));
  const lake = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#0d1638', roughness: .22, metalness: .55 }));
  lake.rotation.x = -Math.PI / 2; lake.position.y = -.42; lake.receiveShadow = true; scene.add(lake);
}

const scenes = {
  // 17 robots, two of them getting married by a lake.
  wedding({ scene, camera }) {
    island(scene, 5.4);
    const all = [], a = robot(0, { veil: true }), b = robot(6, { hat: true });
    a.position.set(-.62, 0, .5); a.rotation.y = .5; b.position.set(.62, 0, .5); b.rotation.y = -.5;
    a.scale.setScalar(1.18); b.scale.setScalar(1.18); all.push(a, b);
    let n = 0;
    for (const [count, rad, y] of [[6, 2.5, 0], [9, 3.95, .55]]) for (let i = 0; i < count; i++) {
      const ang = Math.PI * (1.02 - 1.04 * i / (count - 1)), r = robot(++n);
      r.position.set(Math.cos(ang) * rad, y, -Math.sin(ang) * rad * .62 + .3); r.userData.y = y;
      r.rotation.y = -Math.cos(ang) * .75; all.push(r);
      if (y) scene.add(mesh(new THREE.CylinderGeometry(.56, .6, y, 32), mat('#4a5188', { roughness: .8, clearcoat: 0 }), r.position.x, y / 2, r.position.z));
    }
    all.forEach(r => scene.add(r));
    const arch = new THREE.Group(); arch.position.set(0, 1.45, -.45);
    for (let i = 0; i <= 46; i++) {
      const g = Math.PI * i / 46; arch.add(mesh(new THREE.SphereGeometry(.12 + rand() * .11, 14, 12), mat(['#f59ab5', '#fff4ea', '#ff8a66', '#3f8f7d'][Math.floor(rand() * 4)], { roughness: .7 }),
        Math.cos(g) * 1.62 + (rand() - .5) * .14, Math.sin(g) * 1.75 + (rand() - .5) * .14, (rand() - .5) * .22));
    }
    for (const s of [-1, 1]) arch.add(mesh(new THREE.CylinderGeometry(.06, .06, 1.45, 12), mat('#fff4ea'), s * 1.62, -.72, 0));
    scene.add(arch);
    const L = [lanterns(scene, new THREE.Vector3(-6, 5.6, -2), new THREE.Vector3(.2, 5.5, -2.6), 9, 1), lanterns(scene, new THREE.Vector3(.2, 5.5, -2.6), new THREE.Vector3(6, 5.6, -2), 9, 1)];
    const petals = Array.from({ length: 70 }, (_, i) => {
      const m = mesh(new THREE.CircleGeometry(.055, 10), new THREE.MeshStandardMaterial({ color: ['#f59ab5', '#fff4ea', '#ffcf5c'][i % 3], side: THREE.DoubleSide, emissive: '#40202a' }));
      m.userData = { x: (rand() - .5) * 9, z: (rand() - .5) * 5 + 1, p: rand(), s: rand() }; scene.add(m); return m;
    });
    const warm = new THREE.PointLight('#ff9d4d', 42, 14, 1.8); warm.position.set(0, 3.6, 2.4); scene.add(warm);
    return t => {
      all.forEach((r, i) => live(r, t, i < 2 ? .03 : .13)); L.forEach(f => f(t));
      petals.forEach(m => { const u = m.userData, k = (t + u.p) % 1; m.position.set(u.x + wave(t, 1, u.s) * .3, 6 * (1 - k), u.z); m.rotation.set(TAU * (t + u.s), TAU * (t * 2 + u.p), 0); });
      camera.position.set(wave(t) * .6, 4.1, 14.6); camera.lookAt(0, 1.75, 0);
    };
  },

  // The job: robots at work on a giant chip.
  chip({ scene, camera }) {
    const board = mesh(new THREE.BoxGeometry(30, .3, 30), mat('#101f45', { roughness: .55 }), 0, -.45, 0); scene.add(board);
    scene.add(mesh(new RoundedBoxGeometry(6.2, .5, 6.2, 5, .12), mat('#1d2442', { roughness: .3 }), 0, -.05, 0), mesh(new RoundedBoxGeometry(3.5, .16, 3.5, 5, .06), new THREE.MeshPhysicalMaterial({ color: '#8f9cc9', metalness: .9, roughness: .28 }), 0, .26, 0));
    const pulses = [];
    for (let side = 0; side < 4; side++) for (let i = 0; i < 11; i++) {
      const o = (i - 5) * .52, g = new THREE.Group(); g.rotation.y = side * Math.PI / 2;
      g.add(mesh(new THREE.BoxGeometry(.2, .1, .5), gold(), o, -.18, 3.3));
      const line = new THREE.Mesh(new THREE.BoxGeometry(.045, .02, 9), new THREE.MeshStandardMaterial({ color: '#2d6f9c', emissive: '#1b5c8c', emissiveIntensity: .7 })); line.position.set(o, -.29, 8); g.add(line);
      const p = new THREE.Mesh(new THREE.BoxGeometry(.075, .04, .7), glow('#ffb347', 5)), h = spark('#ff9a3c', .8, 0, 0, 0, .6); h.material.depthTest = false; g.add(p, h); scene.add(g);
      pulses.push([p, h, o, rand(), side % 2 ? 1 : -1]);
    }
    const spots = [[-1.05, .34, .9, .5], [.2, .34, 1.1, -.2], [1.15, .34, .1, -.6], [-.4, .34, -.7, .3], [-2.35, .2, 1.9, .7], [2.35, .2, 1.7, -.7], [2.3, .2, -1.4, -.4], [-2.3, .2, -1.2, .5]];
    const all = spots.map(([x, y, z, ry], i) => { const r = robot(i); r.position.set(x, y, z); r.rotation.y = ry; r.userData.y = y; r.scale.setScalar(.82); scene.add(r); return r; });
    const l = new THREE.PointLight('#ff9d4d', 30, 14, 1.8); l.position.set(2, 4, 3); scene.add(l);
    return t => {
      all.forEach(r => live(r, t, .06));
      pulses.forEach(([p, h, o, ph, d]) => { const k = (t + ph) % 1, z = 3.6 + 8.5 * (d > 0 ? k : 1 - k); p.position.set(o, -.27, z); h.position.set(o, -.2, z); });
      camera.position.set(5.2 + wave(t) * .4, 6.8, 9.4); camera.lookAt(0, .4, 0);
    };
  },

  // Poem, music, school.
  hobbies({ scene, camera }) {
    island(scene, 5.2, '#443c72');
    const [poet, singer, teacher, pupil] = [robot(1), robot(4), robot(3), robot(2)];
    poet.position.set(-2.5, 0, .7); poet.rotation.y = .35; singer.position.set(-.35, 0, 1.1); teacher.position.set(1.55, 0, .1); teacher.rotation.y = .25; pupil.position.set(3.0, 0, 1.3); pupil.rotation.y = -.75; pupil.scale.setScalar(.8);
    const all = [poet, singer, teacher, pupil]; all.forEach(r => scene.add(r));
    const book = new THREE.Group();
    for (const s of [-1, 1]) { const pg = mesh(new THREE.BoxGeometry(.42, .03, .56), mat('#fff4ea', { roughness: .8 }), s * .2, 0, 0); pg.rotation.z = s * .22; book.add(pg); const cv = mesh(new THREE.BoxGeometry(.45, .03, .6), mat('#c9402e'), s * .2, -.035, 0); cv.rotation.z = s * .22; book.add(cv); }
    book.position.set(0, .62, .62); book.rotation.x = .75; poet.add(book);
    scene.add(mesh(new RoundedBoxGeometry(2.5, 1.6, .1, 4, .05), mat('#1f5a4c', { roughness: .9 }), 2.35, 2.35, -1), mesh(new RoundedBoxGeometry(2.7, 1.8, .08, 4, .05), mat('#e0a45e'), 2.35, 2.35, -1.05));
    for (const s of [-1, 1]) scene.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.6, 10), mat('#e0a45e'), 2.35 + s * 1, .75, -1.1));
    [[-.55, .3, 1], [-.35, 0, 1.4], [-.6, -.3, .9]].forEach(([x, y, w]) => scene.add(mesh(new THREE.BoxGeometry(w, .05, .02), glow('#fff4ea', .8), 2.35 + x + .2, 2.35 + y, -.93)));
    const notes = Array.from({ length: 7 }, (_, i) => {
      const n = new THREE.Group(), m = mat(['#ffcf5c', '#f59ab5', '#5cc4b4'][i % 3], { emissive: ['#ffcf5c', '#f59ab5', '#5cc4b4'][i % 3], emissiveIntensity: .35 });
      const hd = mesh(new THREE.SphereGeometry(.14, 20, 14), m); hd.scale.set(1.25, .9, .8); n.add(hd, mesh(new THREE.CylinderGeometry(.028, .028, .6, 8), m, .15, .3, 0));
      const fl = mesh(new THREE.BoxGeometry(.24, .08, .04), m, .26, .54, 0); fl.rotation.z = -.5; n.add(fl); scene.add(n); return [n, i / 7];
    });
    const L = lanterns(scene, new THREE.Vector3(-6, 4.5, -2), new THREE.Vector3(6, 4.5, -2), 14, .8);
    const l = new THREE.PointLight('#ff9d4d', 34, 14, 1.8); l.position.set(-1, 3.8, 3); scene.add(l);
    return t => {
      all.forEach(r => live(r, t, r === singer ? .16 : .05)); L(t); poet.userData.head.rotation.x = .28; poet.userData.armL.rotation.set(-1.1, 0, .2); poet.userData.armR.rotation.set(-1.1, 0, -.2);
      notes.forEach(([n, p]) => { const k = (t + p) % 1; n.position.set(-.35 + wave(k, 1, p) * .8, 1.9 + k * 2.5, .9); n.scale.setScalar(Math.sin(k * Math.PI) * 1.05 + .001); n.rotation.z = wave(t, 1, p) * .3; });
      camera.position.set(.3 + wave(t) * .4, 3.2, 12.6); camera.lookAt(.3, 1.45, 0);
    };
  },

  // The tiny model and its many parents.
  tiny({ scene, camera }) {
    island(scene, 6, '#2c3157');
    const baby = robot(7); baby.scale.setScalar(.5); baby.userData.y = .5; baby.position.set(0, .5, 1.3);
    scene.add(mesh(new THREE.CylinderGeometry(.62, .7, .5, 48), mat('#fff4ea'), 0, .25, 1.3), baby);
    const all = [-1.05, -.5, .5, 1.05].map((k, i) => { const r = robot(i + 1); r.position.set(k * 3, 0, -.5 + Math.abs(k) * 1.6); r.rotation.y = -k * 1.05; r.scale.setScalar(1.25); scene.add(r); return r; });
    const spot = new THREE.SpotLight('#ffd49a', 130, 12, .42, .7, 1.6); spot.position.set(0, 7, 3); spot.target = baby; spot.castShadow = true; scene.add(spot);
    const dust = Array.from({ length: 34 }, () => { const s = spark('#ffcf8a', .07 + rand() * .08, 0, 0, 0); s.userData = { x: (rand() - .5) * 2.6, z: 1.3 + (rand() - .5) * 2, p: rand() }; scene.add(s); return s; });
    return t => {
      live(baby, t, .14); all.forEach(r => { live(r, t, .03); r.userData.head.rotation.x = .3; });
      dust.forEach(s => { const k = (t + s.userData.p) % 1; s.position.set(s.userData.x + wave(t, 1, s.userData.p) * .15, .6 + k * 3.4, s.userData.z); s.material.opacity = Math.sin(k * Math.PI) * .9; });
      camera.position.set(wave(t) * .35, 2.7, 9.6); camera.lookAt(0, 1.3, 0);
    };
  },

  // A robot checking the others with a magnifying glass.
  inspect({ scene, camera }) {
    island(scene, 5.6, '#2f3a6b');
    const boss = robot(0), a = robot(2), b = robot(1), c = robot(4);
    boss.scale.setScalar(1.45); boss.position.set(-1.55, 0, .5); boss.rotation.y = .62;
    a.position.set(1.0, 0, .55); a.rotation.y = -.45; b.position.set(2.3, 0, -.1); b.rotation.y = -.5; c.position.set(.9, 0, -1.6); c.rotation.y = -.3;
    const all = [boss, a, b, c]; all.forEach(r => scene.add(r));
    const lens = new THREE.Group();
    lens.add(mesh(new THREE.TorusGeometry(.62, .075, 24, 80), gold()), mesh(new THREE.CylinderGeometry(.075, .095, .95, 20), mat('#c9402e'), 0, -1.15, 0));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(.6, 64), new THREE.MeshPhysicalMaterial({ color: '#bfe0ff', transparent: true, opacity: .2, roughness: .05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); lens.add(glass); scene.add(lens);
    const l = new THREE.PointLight('#ff9d4d', 40, 14, 1.8); l.position.set(1.5, 4, 3.4); scene.add(l);
    const S = Array.from({ length: 40 }, () => { const s = spark('#8fb4ff', .06 + rand() * .16, (rand() - .5) * 11, 2.5 + rand() * 5, -3 - rand() * 2); s.userData.p = rand(); scene.add(s); return s; });
    return t => {
      all.forEach(r => live(r, t, r === boss ? .02 : .1));
      boss.userData.armR.rotation.set(-1.0, 0, .75 + wave(t) * .08); boss.userData.head.rotation.x = .1;
      lens.position.set(.3 + wave(t) * .22, 1.95 + wave(t, 1, .25) * .1, 1.75); lens.rotation.set(0, .1, -.6 + wave(t) * .1);
      S.forEach(s => { s.material.opacity = .4 + .4 * wave(t, 1, s.userData.p); });
      camera.position.set(.3 + wave(t) * .35, 2.9, 11.2); camera.lookAt(.3, 1.2, 0);
    };
  },

  // Two linked gold rings.
  rings({ scene, camera }) {
    const g = new THREE.Group(), geo = new THREE.TorusGeometry(1.35, .2, 48, 160), a = mesh(geo, gold()), b = mesh(geo, gold());
    a.position.x = -.78; b.position.x = .78; b.rotation.set(.5, 1.05, 0); a.rotation.y = -.35; g.add(a, b); scene.add(g);
    const gem = mesh(new THREE.OctahedronGeometry(.36, 0), new THREE.MeshPhysicalMaterial({ color: '#d6efff', roughness: .02, metalness: .1, clearcoat: 1, emissive: '#5a86b8', emissiveIntensity: .5, flatShading: true }), 0, 1.68, 0); a.add(gem);
    const bits = Array.from({ length: 80 }, () => { const s = spark(rand() > .5 ? '#ffcf8a' : '#f59ab5', .05 + rand() * .3, (rand() - .5) * 11, (rand() - .5) * 9, -4 + rand() * 6); s.userData = { p: rand(), y: s.position.y }; scene.add(s); return s; });
    for (const [c, x, y] of [['#ff9d4d', 4, 3], ['#ff6f91', -4, -1], ['#7fa8ff', -3, 4]]) { const l = new THREE.PointLight(c, 60, 20, 1.6); l.position.set(x, y, 4); scene.add(l); }
    return t => {
      g.rotation.y = wave(t) * .55; g.rotation.z = wave(t, 1, .25) * .1; g.position.y = wave(t, 1, .1) * .12;
      bits.forEach(s => { s.material.opacity = .35 + .35 * wave(t, 1, s.userData.p); s.position.y = s.userData.y + wave(t, 1, s.userData.p) * .15; });
      camera.position.set(0, .5, 9.2); camera.lookAt(0, .15, 0);
    };
  },
};

export function start(canvas, name, shift) {
  if (!scenes[name]) throw new Error(`Unknown scene "${name}". Use one of: ${Object.keys(scenes).join(', ')}`);
  const W = 1080, H = 1350;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, W / H, .1, 100);
  camera.setViewOffset(W, H, 0, shift, W, H);
  const c = document.createElement('canvas'); c.width = 8; c.height = 512; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 512);
  [[0, '#0a1030'], [.32, '#26255f'], [.52, '#6b3b78'], [.62, '#b8586f'], [.7, '#141b40'], [1, '#080c22']].forEach(s => gr.addColorStop(...s)); x.fillStyle = gr; x.fillRect(0, 0, 8, 512);
  const bg = new THREE.CanvasTexture(c); bg.colorSpace = THREE.SRGBColorSpace; scene.background = bg;
  scene.fog = new THREE.Fog('#1b1d4a', 13, 34);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .38;
  const moon = new THREE.DirectionalLight('#b9c8ff', 1.7); moon.position.set(-5, 9, 6); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -.0004; moon.shadow.normalBias = .02;
  Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); scene.add(moon);
  const tick = scenes[name]({ scene, camera });
  window.frame = (t, type = 'image/jpeg') => { tick(t); renderer.render(scene, camera); return canvas.toDataURL(type, .95); };
}
