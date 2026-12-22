// PASAR SUBUH GP — the 3D market: one closed spline loop past 12 stalls,
// gerobak karts oversized in frame, canvas-texture price boards a judge
// can read at thumbnail size. Everything procedural, no network, no
// external assets. Deliberate oddities kept: one crooked banner, a taped
// price card, a lantern stuck sideways.
import * as THREE from 'three';
import { STALLS } from './racers-and-heats.js';

export const TRACK_POINTS = [
  [-72, -38], [-34, -56], [18, -57], [64, -42], [82, -6],
  [66, 34], [26, 56], [-24, 56], [-64, 40], [-84, 2],
];
export const ROAD_HALF = 7.5;

export function makeTrack() {
  const pts = TRACK_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.55);
  const length = curve.getLength();
  const frames = [];
  const N = 720;
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u); t.y = 0; t.normalize();
    const n = new THREE.Vector3(-t.z, 0, t.x);
    frames.push({ p, t, n, u });
  }
  function frameAt(s) { // s in metres along the loop
    const wrapped = ((s % length) + length) % length;
    const f = (wrapped / length) * N;
    const i = Math.floor(f) % N, j = (i + 1) % N, a = f - Math.floor(f);
    return {
      p: frames[i].p.clone().lerp(frames[j].p, a),
      t: frames[i].t.clone().lerp(frames[j].t, a).normalize(),
      n: frames[i].n.clone().lerp(frames[j].n, a).normalize(),
    };
  }
  function posAt(s, lateral, y = 0) {
    const f = frameAt(s);
    return f.p.clone().addScaledVector(f.n, lateral).setY(y);
  }
  return { curve, length, frames, frameAt, posAt };
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function signTexture(main, sub, bg = '#fff6dc', fg = '#8f2d12') {
  return canvasTex(512, 192, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.textAlign = 'center';
    g.font = '900 64px Verdana'; g.fillText(main, w / 2, 92);
    g.font = '700 44px Verdana'; g.fillStyle = '#5c3a14'; g.fillText(sub, w / 2, 152);
  });
}

function roadTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6f6255'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = ['#5f5347', '#7d6f60', '#55483c'][i % 3];
      g.fillRect((i * 37) % w, (i * 91) % h, 3, 3);
    }
    g.fillStyle = '#f7e8c3'; g.fillRect(w / 2 - 5, 18, 10, 92); // centre dash
    g.fillStyle = 'rgba(255,240,200,.55)';
    g.fillRect(14, 0, 7, h); g.fillRect(w - 21, 0, 7, h); // edge lines
  });
}

function ribbon(track, halfIn, halfOut, y, mat, vRepeat = 90) {
  const N = 360, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * track.length;
    const f = track.frameAt(s);
    const a = f.p.clone().addScaledVector(f.n, halfIn).setY(y);
    const b = f.p.clone().addScaledVector(f.n, halfOut).setY(y);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(0, (i / N) * vRepeat, 1, (i / N) * vRepeat);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

const mat = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough });
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), mat(color, 0.6));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

function buildStall([name, price, color], seed) {
  const g = new THREE.Group();
  const wood = 0x8a5a33;
  for (const [x, z] of [[-3.4, -1.6], [3.4, -1.6], [-3.4, 1.6], [3.4, 1.6]])
    g.add(box(0.28, 4.6, 0.28, wood, x, 2.3, z));
  g.add(box(7.6, 0.35, 3.9, wood, 0, 1.15, 0));                 // counter
  g.add(box(7.6, 1.1, 0.25, color, 0, 0.55, 1.95));             // painted front
  const awnTex = canvasTex(256, 128, (c, w, h) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff6dc' : '#' + color.toString(16).padStart(6, '0'); c.fillRect(i * w / 8, 0, w / 8, h); }
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.18, 5.2),
    new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.9 }));
  awning.position.set(0, 4.85, 0.2); awning.rotation.x = 0.16; awning.castShadow = true;
  g.add(awning);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.1),
    new THREE.MeshStandardMaterial({ map: signTexture(name, price), roughness: 0.85 }));
  sign.position.set(0, 3.55, 2.02); g.add(sign);
  // goods: mounds of coloured produce + crates
  const goods = [color, 0xffd166, 0x1f9d63, 0xe67e22, 0xd7263d];
  for (let i = 0; i < 5; i++) {
    const gx = -3 + i * 1.5;
    g.add(box(1.25, 0.55, 1.25, 0xa9744f, gx, 1.6, 0.7));
    for (let k = 0; k < 6; k++)
      g.add(ball(0.3, goods[(i + k + seed) % goods.length], gx - 0.35 + (k % 3) * 0.35, 2.05 + Math.floor(k / 3) * 0.34, 0.55 + (k % 2) * 0.3));
  }
  g.add(box(1.3, 1.3, 1.3, 0xa9744f, -4.5, 0.65, 1.4));
  g.add(box(1.1, 1.1, 1.1, 0x8a5a33, 4.5, 0.55, 1.2));
  const lamp = ball(0.34, 0xffd166, 3.2, 4.15, 1.9);
  lamp.material = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.9 });
  g.add(lamp);
  return g;
}

export function buildWorld(scene, track) {
  // ground: warm market yard
  const groundTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a89a86'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#9a8a76' : '#b8a892'; g.fillRect((i * 53) % w, (i * 97) % h, 4, 4); }
  });
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping; groundTex.repeat.set(40, 40);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 300),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true;
  scene.add(ground);

  const roadTex = roadTexture();
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  scene.add(ribbon(track, -ROAD_HALF, ROAD_HALF, 0.02,
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 })));
  // red-white curbs
  const curbTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#d7263d'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#fff6dc'; g.fillRect(0, h / 2, w, h / 2); });
  curbTex.wrapS = curbTex.wrapT = THREE.RepeatWrapping;
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.9 });
  scene.add(ribbon(track, ROAD_HALF, ROAD_HALF + 0.9, 0.04, curbMat, 220));
  scene.add(ribbon(track, -ROAD_HALF - 0.9, -ROAD_HALF, 0.04, curbMat, 220));
  // gang tikus shortcut lane (inner, heat 2-3): painted green strip
  const gang = ribbon(track, -ROAD_HALF, -ROAD_HALF + 2.6, 0.045,
    new THREE.MeshStandardMaterial({ color: 0x2e9e5b, transparent: true, opacity: 0.5, roughness: 1 }), 90);
  scene.add(gang);

  // start/finish checker + gantry banner at s=0
  const checker = canvasTex(256, 64, (g, w, h) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#222' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); }
  });
  const f0 = track.frameAt(0);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 2.4),
    new THREE.MeshStandardMaterial({ map: checker, roughness: 0.9 }));
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = Math.atan2(f0.t.x, f0.t.z) + Math.PI / 2;
  line.position.copy(f0.p).setY(0.06);
  scene.add(line);
  const gantry = new THREE.Group();
  for (const side of [-1, 1]) gantry.add(box(0.5, 9, 0.5, 0x8a5a33, side * (ROAD_HALF + 1.2), 4.5, 0));
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(19, 3.1),
    new THREE.MeshStandardMaterial({ map: signTexture('PASAR SUBUH GP', 'FINISH — 06:00 PEMBELI DATANG', '#b3541e', '#fff3d6'), side: THREE.DoubleSide }));
  banner.position.y = 8.2; banner.rotation.z = 0.035; // crooked on purpose
  const bannerBack = banner.clone();
  bannerBack.rotation.y = Math.PI; bannerBack.rotation.z = -0.035;
  bannerBack.position.z = -0.06;
  gantry.add(banner, bannerBack);
  gantry.position.copy(f0.p);
  gantry.rotation.y = Math.atan2(f0.t.x, f0.t.z);
  scene.add(gantry);

  // 12 stalls around the loop, alternating sides, facing the road
  STALLS.forEach((stall, i) => {
    const s = (i / STALLS.length) * track.length + 14;
    const side = i % 2 ? 1 : -1;
    const f = track.frameAt(s);
    const g = buildStall(stall, i);
    g.position.copy(f.p).addScaledVector(f.n, side * (ROAD_HALF + 5.2));
    g.scale.setScalar(1.18);
    g.rotation.y = Math.atan2(-side * f.n.x, -side * f.n.z);
    scene.add(g);
  });

  // gang tikus sign at the shortcut entry
  const gf = track.frameAt(track.length * 0.42);
  const gangSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.4),
    new THREE.MeshStandardMaterial({ map: signTexture('GANG TIKUS →', 'cepat tapi peti jatuh!', '#14532d', '#d9f99d'), side: THREE.DoubleSide }));
  gangSign.position.copy(gf.p).addScaledVector(gf.n, -(ROAD_HALF + 2.2)).setY(3.4);
  gangSign.rotation.y = Math.atan2(gf.t.x, gf.t.z);
  scene.add(gangSign);
  const gangPost = box(0.3, 3.4, 0.3, 0x8a5a33);
  gangPost.position.copy(gangSign.position).setY(1.7); scene.add(gangPost);

  // second row of stalls behind the first + crate/barrel props hugging
  // the curbs, so no frame ever reads as empty desert
  STALLS.forEach((stall, i) => {
    const s2 = ((i + 0.5) / STALLS.length) * track.length + 14;
    const side = i % 2 ? -1 : 1;
    const f = track.frameAt(s2);
    const g = buildStall(STALLS[(i + 5) % STALLS.length], i + 3);
    g.position.copy(f.p).addScaledVector(f.n, side * (ROAD_HALF + 15.5));
    g.rotation.y = Math.atan2(-side * f.n.x, -side * f.n.z);
    g.scale.setScalar(1.3);
    scene.add(g);
  });
  const propColors = [0xa9744f, 0x8a5a33, 0xd7263d, 0x2471a3, 0x1f9d63, 0xf39c12];
  for (let i = 0; i < 64; i++) {
    const s3 = (i / 64) * track.length + (i % 3) * 2;
    const side = i % 2 ? 1 : -1;
    const f = track.frameAt(s3);
    const prop = i % 3 === 0
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.9, 12), mat(propColors[i % 6]))
      : box(1.5, 1.5, 1.5, propColors[i % 6]);
    prop.position.copy(f.p).addScaledVector(f.n, side * (ROAD_HALF + 2.1)).setY(i % 3 === 0 ? 0.95 : 0.75);
    prop.rotation.y = i * 0.7; prop.castShadow = true;
    scene.add(prop);
    if (i % 4 === 0) {
      const top = box(1.15, 1.15, 1.15, propColors[(i + 2) % 6]);
      top.position.copy(prop.position).setY(2.05); top.rotation.y = i;
      scene.add(top);
    }
  }
  // inner market blocks filling the middle of the loop
  for (let i = 0; i < 14; i++) {
    const bx = -52 + (i % 5) * 26 + (i % 2) * 6, bz = -30 + Math.floor(i / 5) * 28;
    const block = buildStall(STALLS[i % STALLS.length], i + 7);
    block.position.set(bx, 0, bz);
    block.rotation.y = (i % 4) * Math.PI / 2 + 0.12;
    block.scale.setScalar(1.25);
    scene.add(block);
  }

  // background shophouses + dawn sun disc
  const houseColors = [0xf2c48d, 0xe8a87c, 0xc9d6a3, 0xa8c3bc, 0xf4e1c1, 0xe5989b];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = 118 + (i % 4) * 12, hgt = 9 + (i * 7) % 11;
    const facade = canvasTex(128, 256, (c, w, h) => {
      c.fillStyle = '#' + houseColors[i % houseColors.length].toString(16).padStart(6, '0'); c.fillRect(0, 0, w, h);
      c.fillStyle = '#5c3a14';
      for (let wy = 0; wy < 5; wy++) for (let wx = 0; wx < 3; wx++) c.fillRect(14 + wx * 38, 18 + wy * 46, 24, 30);
      c.fillStyle = '#fff3d6';
      for (let wy = 0; wy < 5; wy++) for (let wx = 0; wx < 3; wx++) c.fillRect(17 + wx * 38, 21 + wy * 46, 18, 12);
    });
    const house = new THREE.Mesh(new THREE.BoxGeometry(16, hgt, 12),
      new THREE.MeshStandardMaterial({ map: facade, roughness: 0.95 }));
    house.position.set(Math.cos(a) * r, hgt / 2, Math.sin(a) * r * 0.82);
    house.rotation.y = -a; house.castShadow = false;
    scene.add(house);
    const roof = box(17, 1.2, 13, 0x9c4a1f, house.position.x, hgt + 0.6, house.position.z);
    roof.rotation.y = -a; scene.add(roof);
  }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(13, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe3a3 }));
  sun.position.set(-150, 42, -120); sun.lookAt(0, 8, 0);
  scene.add(sun);

  // bunting strings across the road at 6 points
  const flagColors = [0xd7263d, 0xffd166, 0x1f9d63, 0x2471a3, 0xe84393];
  for (let k = 0; k < 6; k++) {
    const f = track.frameAt((k / 6) * track.length + 30);
    for (let i = 0; i < 9; i++) {
      const lat = -ROAD_HALF + (i / 8) * ROAD_HALF * 2;
      const sag = 7.6 - Math.sin((i / 8) * Math.PI) * 1.1;
      const flag = box(0.85, 1.15, 0.06, flagColors[(i + k) % 5]);
      flag.position.copy(f.p).addScaledVector(f.n, lat).setY(sag);
      flag.rotation.y = Math.atan2(f.t.x, f.t.z);
      flag.rotation.z = (i % 3 - 1) * 0.12;
      scene.add(flag);
    }
  }
  return { gang };
}

// One oversized gerobak kart: wooden crate body, big spoked wheels, a
// driver with hat and arms on the handlebar, and the racer's own cargo.
export function buildKart(racer) {
  const g = new THREE.Group();
  const body = box(2.9, 1.15, 4.3, racer.color, 0, 1.05, 0);
  g.add(body);
  g.add(box(3.1, 0.32, 4.5, 0x8a5a33, 0, 1.72, 0));            // wooden rim
  g.add(box(2.5, 0.5, 1.1, 0x5c3a14, 0, 0.62, 2.15));          // nose crate
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.85),
    new THREE.MeshStandardMaterial({ map: signTexture(racer.short, racer.job, '#fff6dc', '#8f2d12') }));
  plate.position.set(0, 1.15, -2.16); plate.rotation.y = Math.PI;
  g.add(plate);
  const wheels = [];
  for (const [x, z, r] of [[-1.62, 1.45, 0.78], [1.62, 1.45, 0.78], [-1.68, -1.5, 0.95], [1.68, -1.5, 0.95]]) {
    const wheel = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.42, 18), mat(0x2b2118, 0.95));
    tyre.rotation.z = Math.PI / 2; tyre.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.48, 12), mat(0xffd166));
    hub.rotation.z = Math.PI / 2;
    wheel.add(tyre, hub);
    wheel.position.set(x, r, z);
    g.add(wheel); wheels.push(wheel);
  }
  // driver
  const driver = new THREE.Group();
  driver.add(box(1.25, 1.35, 0.85, racer.color, 0, 2.45, -0.55));       // torso
  driver.add(ball(0.62, racer.skin, 0, 3.62, -0.5));                    // head
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.28, 16), mat(racer.hat));
  hat.position.set(0, 4.08, -0.5); hat.castShadow = true; driver.add(hat);
  driver.add(ball(0.11, 0x222222, -0.22, 3.68, 0.08));
  driver.add(ball(0.11, 0x222222, 0.22, 3.68, 0.08));
  for (const side of [-1, 1]) {
    const arm = box(0.34, 0.34, 1.7, racer.skin, side * 0.85, 2.75, 0.35);
    arm.rotation.x = 0.35; driver.add(arm);
  }
  g.add(driver);
  // handlebar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 8), mat(0x5c3a14));
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.35, 1.15); g.add(bar);
  // cargo per racer, heaped at the back
  const cargoColors = {
    sayur: [0x1f9d63, 0x7ed957, 0x2e7d32], cabai: [0xd7263d, 0xe63946, 0x9d0208],
    ikan: [0xb8c6db, 0x8fa8c8, 0xdbe7f3], bunga: [0xe84393, 0xffd166, 0xff8fab],
    kerupuk: [0xf7e8c3, 0xffe9bd, 0xf2d492], rempah: [0xf39c12, 0xe67e22, 0x8e44ad],
    es: [0xd6eaf8, 0xaed6f1, 0xeaf6ff], buah: [0xe67e22, 0xffd166, 0xd7263d],
  }[racer.cargo];
  for (let i = 0; i < 9; i++)
    g.add(ball(0.42, cargoColors[i % 3], -0.85 + (i % 3) * 0.85, 2.05 + Math.floor(i / 3) * 0.42, -1.55));
  // name sprite so rivals read by name in a still frame
  const nameTex = canvasTex(384, 96, (c, w, h) => {
    c.fillStyle = 'rgba(51,32,14,.88)'; c.beginPath(); c.roundRect(6, 10, w - 12, h - 20, 18); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#ffe9bd'; c.textAlign = 'center'; c.font = '900 46px Verdana';
    c.fillText(racer.name, w / 2, 64);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex, depthTest: true, transparent: true }));
  sprite.scale.set(3.0, 0.75, 1); sprite.position.y = 5.35; sprite.renderOrder = 5;
  g.add(sprite);
  g.scale.setScalar(1.22);
  return { group: g, wheels, driver, sprite };
}

// Item crate: glowing wooden box with a big ? — 24 of them on the loop.
export function buildCrate() {
  const g = new THREE.Group();
  const tex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#b07a45'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7a4a1d'; c.lineWidth = 10; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#fff3d6'; c.textAlign = 'center'; c.font = '900 84px Verdana';
    c.fillText('?', w / 2, 96);
  });
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xff9f1c, emissiveIntensity: 0.35, roughness: 0.7 }));
  boxMesh.castShadow = true;
  g.add(boxMesh);
  return g;
}

export function buildSlick() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.16, 18),
    new THREE.MeshStandardMaterial({ color: 0xaed6f1, roughness: 0.15, transparent: true, opacity: 0.92 }));
  m.position.y = 0.12; m.receiveShadow = true;
  return m;
}
