// PASAR SUBUH GP — 8 racers, 3 heats, 12 stalls, 24 crates.
// Boot, race simulation, HUD, draft, debrief and screenshot staging.
// You are Raka, the fastest vegetable courier in the market. Three heats
// (los ikan / los sayur / los rempah), 3 laps each, 7 named rivals in
// gerobak karts built from their own stalls. Items are market goods:
// cabai boost, es balok slick, kerupuk shield, terasi stink cloud.
// Between heats you draft 1 of 3 upgrades; after heat 3 the buku utang
// (debt ledger) settles who treats whom to coffee. First buyer at 06:00.
import * as THREE from 'three';
import { RACERS, HEATS, ITEMS, ITEM_KEYS, UPGRADES, POINTS, DEBTS } from './racers-and-heats.js';
import { makeTrack, buildWorld, buildKart, buildCrate, buildSlick, ROAD_HALF } from './pasar-world.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || 7);
function rng() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const $ = (id) => document.getElementById(id);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(SHOT ? 1 : Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(HEATS[0].sky);
scene.fog = new THREE.Fog(HEATS[0].fog, 90, 260);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 500);
scene.add(new THREE.HemisphereLight(0xfff3d6, 0x9c6b3c, 1.05));
const sunLight = new THREE.DirectionalLight(0xffdfae, 2.1);
sunLight.position.set(-60, 70, -40);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -70; sunLight.shadow.camera.right = 70;
sunLight.shadow.camera.top = 70; sunLight.shadow.camera.bottom = -70;
scene.add(sunLight, sunLight.target);

const track = makeTrack();
buildWorld(scene, track);

// ---------- racers ----------
const racers = RACERS.map((def, i) => {
  const built = buildKart(def);
  scene.add(built.group);
  return {
    def, i, ...built,
    s: 0, lat: 0, speed: 0, lap: 1, progress: 0, points: 0,
    item: null, item2: null, boost: 0, spin: 0, shield: 0, slow: 0,
    driftCharge: 0, yaw: 0, finished: false, finishTime: 0, aiPhase: rng() * 9,
    itemTimer: 4 + rng() * 6,
  };
});
const player = racers[0];
const upgradesOwned = [];
const hasUp = (id) => upgradesOwned.includes(id);

// 24 item crates: 8 stations x 3 lanes, respawn after 6 s
const crates = [];
for (let k = 0; k < 8; k++) for (let lane = -1; lane <= 1; lane++) {
  const s = ((k + 0.5) / 8) * track.length + lane * 3;
  const mesh = buildCrate();
  mesh.position.copy(track.posAt(s, lane * 3.6, 1.5));
  scene.add(mesh);
  crates.push({ s, lat: lane * 3.6, mesh, taken: 0 });
}
const slicks = []; // {s, lat, mesh, life}

// ---------- audio: tiny gamelan-ish blips, no assets ----------
let audio = null;
function beep(freq, dur = 0.12, type = 'triangle', gain = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch { /* silent is fine */ }
}

// ---------- state ----------
let mode = 'grid';        // grid | race | draft | debrief
let heatIdx = 0, heatTime = 0, countdown = 3.2, bannerTimer = 0, toastTimer = 0;
let draftChoices = [], heatResults = [], routeNote = '';

function gridPositions() {
  // 8 karts on the grid behind the finish line, player last (8th):
  // the whole game is the climb through the pack.
  const order = [1, 2, 3, 4, 5, 6, 7, 0];
  order.forEach((ri, slot) => {
    const r = racers[ri];
    r.s = -8 - Math.floor(slot / 2) * 7.5;
    r.lat = slot % 2 ? 3.1 : -3.1;
    r.speed = 0; r.lap = 1; r.progress = r.s; r.finished = false;
    r.item = null; r.item2 = null; r.boost = 0; r.spin = 0; r.slow = 0; r.shield = 0;
  });
}

function startHeat(idx) {
  heatIdx = idx; heatTime = 0; countdown = 3.2; mode = 'grid';
  const heat = HEATS[idx];
  scene.background.set(heat.sky); scene.fog.color.set(heat.fog);
  sunLight.color.set(heat.sun);
  $('st-heat').textContent = `${heat.n} / 3`;
  $('st-heat-name').textContent = `HEAT · ${heat.zone}`;
  $('route-title').textContent = `HEAT ${heat.n} — ${heat.zone}`;
  $('route-text').textContent = heat.route;
  gridPositions();
  slicks.forEach((sl) => scene.remove(sl.mesh)); slicks.length = 0;
  crates.forEach((c) => { c.taken = 0; c.mesh.visible = true; });
  showBanner(`HEAT ${heat.n} — ${heat.zone}`);
  updateHud();
}

function showBanner(text, secs = 2.2) {
  const b = $('banner'); b.textContent = text; b.style.display = 'block';
  bannerTimer = secs;
}
function toast(text, secs = 2.4) {
  const t = $('toast'); t.textContent = text; t.style.display = 'block';
  toastTimer = secs;
}

function standings() {
  return [...racers].sort((a, b) => b.progress - a.progress);
}
function playerPos() { return standings().indexOf(player) + 1; }

// ---------- items ----------
function giveItem(r) {
  const key = ITEM_KEYS[Math.floor(rng() * ITEM_KEYS.length)];
  if (!r.item) r.item = key;
  else if (r === player && hasUp('rotan') && !r.item2) r.item2 = key;
  else return false;
  if (r === player) { toast(`Dapat ${ITEMS[key].icon} ${ITEMS[key].name}!`); beep(880, 0.15); }
  return true;
}
function useItem(r) {
  if (!r.item || r.spin > 0) return;
  const key = r.item; r.item = r.item2 || null; r.item2 = null;
  if (key === 'cabai') { r.boost = hasUp('pompa') && r === player ? 3.2 : 2.2; if (r === player) beep(520, 0.3, 'sawtooth', 0.04); }
  if (key === 'kerupuk') r.shield = 6;
  if (key === 'es') {
    const mesh = buildSlick();
    const s = r.s - 6;
    mesh.position.copy(track.posAt(s, r.lat));
    scene.add(mesh);
    slicks.push({ s, lat: r.lat, mesh, life: 14, owner: r });
  }
  if (key === 'terasi') {
    const ahead = standings().filter((o) => o !== r && o.progress > r.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead && ahead.progress - r.progress < 90) {
      if (ahead.shield > 0) { ahead.shield = 0; if (ahead === player) toast('Kerupuk kaleng menahan terasi!'); }
      else if (!(ahead === player && hasUp('payung'))) {
        ahead.slow = 2.6;
        if (r === player) toast(`Terasi kena ${ahead.def.name}!`);
        if (ahead === player) toast('Kena awan terasi! 💨');
      }
    }
  }
}

// ---------- input ----------
const keys = {};
let mouseSteer = 0;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); if (mode === 'race') useItem(player); }
  if (mode === 'draft' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code))
    pickUpgrade(Number(e.code.slice(-1)) - 1);
  if (mode === 'debrief' && e.code === 'Enter') location.reload();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousemove', (e) => { mouseSteer = (e.clientX / innerWidth - 0.5) * 2; });
addEventListener('mousedown', () => { if (mode === 'race') useItem(player); });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- simulation ----------
const TOP = 30; // m/s, ~108 km/h on a vegetable cart
function stepRacer(r, dt) {
  const heat = HEATS[heatIdx];
  const isPlayer = r === player;
  let top = TOP * r.def.skill;
  if (isPlayer && hasUp('pompa')) top *= 1.08;
  if (!isPlayer) { // rubber-band, capped
    const gap = r.progress - player.progress;
    top *= gap > 60 ? 0.94 : gap < -60 ? 1.06 : 1 - gap / 1000;
  }
  if (r.boost > 0) { r.boost -= dt; top *= 1.45; }
  if (r.slow > 0) { r.slow -= dt; top *= 0.55; }
  if (r.spin > 0) { r.spin -= dt; top = 0; }
  const accel = (isPlayer && hasUp('rantai') ? 16.8 : 14);
  if (isPlayer && mode === 'race') {
    const gas = keys.KeyW || keys.ArrowUp;
    const brake = keys.KeyS || keys.ArrowDown;
    if (gas) r.speed = Math.min(top, r.speed + accel * dt);
    else r.speed = Math.max(0, r.speed - 6 * dt);
    if (brake) r.speed = Math.max(0, r.speed - 26 * dt);
    if (r.boost > 0) r.speed = Math.min(top, r.speed + 22 * dt);
    if (r.spin > 0) r.speed = Math.max(0, r.speed - 30 * dt);
  } else if (mode === 'race') {
    r.speed += Math.sign(top - r.speed) * Math.min(Math.abs(top - r.speed), accel * 0.8 * dt);
    if (r.spin > 0) r.speed = Math.max(0, r.speed - 30 * dt);
  }
  // steering: lateral position on the road
  const grip = heat.grip * (isPlayer && hasUp('ban-besi') ? 1.25 : 1);
  let steer = 0, drifting = false;
  if (isPlayer && mode === 'race') {
    steer = ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0);
    if (!steer && Math.abs(mouseSteer) > 0.25) steer = Math.sign(mouseSteer) * 0.7;
    drifting = (keys.ShiftLeft || keys.ShiftRight) && steer !== 0 && r.speed > 14;
    const latSpeed = (drifting ? 13 : 9.5) * grip;
    r.lat += steer * latSpeed * dt * Math.min(1, r.speed / 12);
    if (drifting) {
      r.driftCharge = Math.min(1.6, r.driftCharge + dt);
      r.speed = Math.max(12, r.speed - 2.2 * dt);
    } else if (r.driftCharge > 0.45) {
      r.boost = Math.max(r.boost, r.driftCharge * 0.9);
      toast('DRIFT BOOST! 🔥', 1.2); beep(660, 0.2, 'sawtooth', 0.035);
      r.driftCharge = 0;
    } else r.driftCharge = 0;
    r.yaw += ((drifting ? steer * 0.55 : steer * 0.16) - r.yaw) * Math.min(1, dt * 7);
  } else if (mode === 'race') {
    const target = Math.sin(heatTime * 0.35 + r.aiPhase) * 3.4;
    r.lat += Math.sign(target - r.lat) * Math.min(Math.abs(target - r.lat), 3.2 * dt);
    r.yaw += ((target - r.lat) * 0.05 - r.yaw) * Math.min(1, dt * 4);
    // AI item economy: pick up on the line, fire on a timer
    r.itemTimer -= dt;
    if (r.item && r.itemTimer <= 0) { useItem(r); r.itemTimer = 5 + rng() * 7; }
  }
  // gang tikus shortcut: inner lane is faster, heat 2-3
  let speedMul = 1;
  if (heat.shortcut && r.lat < -4.6) speedMul = 1.18;
  // walls
  if (Math.abs(r.lat) > ROAD_HALF - 1.4) {
    r.lat = Math.sign(r.lat) * (ROAD_HALF - 1.4);
    if (r.speed > 16) { r.speed *= 0.82; if (isPlayer) beep(140, 0.15, 'square', 0.04); }
  }
  const prevLapS = Math.floor(r.progress / track.length);
  r.s += r.speed * speedMul * dt;
  r.progress = r.s;
  const newLapS = Math.floor(r.progress / track.length);
  if (newLapS > prevLapS && r.progress > 0) {
    r.lap = newLapS + 1;
    if (isPlayer && r.lap <= heat.laps) { showBanner(r.lap === heat.laps ? 'LAP TERAKHIR!' : `LAP ${r.lap}`, 1.4); beep(740, 0.18); }
  }
  if (!r.finished && r.progress >= heat.laps * track.length) {
    r.finished = true; r.finishTime = heatTime;
  }
  // crates
  for (const c of crates) {
    if (c.taken > 0) continue;
    let ds = Math.abs(((r.s - c.s) % track.length + track.length * 1.5) % track.length - track.length / 2);
    if (ds < 3.2 && Math.abs(r.lat - c.lat) < 2.4) {
      if (giveItem(r)) { c.taken = 6; c.mesh.visible = false; }
    }
  }
  // slicks
  for (const sl of slicks) {
    if (sl.owner === r && heatTime < 1) continue;
    let ds = Math.abs(((r.s - sl.s) % track.length + track.length * 1.5) % track.length - track.length / 2);
    if (ds < 2.6 && Math.abs(r.lat - sl.lat) < 2.2 && r.spin <= 0 && r.speed > 8) {
      if (r.shield > 0) { r.shield = 0; if (isPlayer) toast('Kerupuk kaleng menyelamatkanmu!'); }
      else if (isPlayer && hasUp('payung')) { /* payung warung: lewat saja */ }
      else {
        r.spin = heatIdx === 0 ? 1.7 : 1.3; // los ikan basah: licin dobel
        if (isPlayer) { toast('TERGELINCIR ES BALOK! 🧊'); beep(220, 0.35, 'sine', 0.06); }
      }
    }
  }
  if (r.shield > 0) r.shield -= dt;
}

function step(dt) {
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) $('banner').style.display = 'none'; }
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').style.display = 'none'; }
  if (mode === 'grid') {
    countdown -= dt;
    if (countdown > 0.2) showBanner(String(Math.ceil(countdown - 0.2)), 0.3);
    else if (mode === 'grid') { mode = 'race'; showBanner('GAS! 🏁', 1.1); beep(990, 0.3); }
  }
  if (mode === 'race') {
    heatTime += dt;
    for (const r of racers) stepRacer(r, dt);
    // kart-kart bumps: gentle push apart, small speed loss
    for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i], b = racers[j];
      if (Math.abs(a.s - b.s) < 4.4 && Math.abs(a.lat - b.lat) < 2.6) {
        const push = (a.lat < b.lat ? -1 : 1) * 2.4 * dt;
        a.lat += push; b.lat -= push;
        const slower = a.speed < b.speed ? a : b;
        slower.speed *= (1 - 0.25 * dt);
      }
    }
    for (const c of crates) if (c.taken > 0) { c.taken -= dt; if (c.taken <= 0) c.mesh.visible = true; }
    for (let i = slicks.length - 1; i >= 0; i--) {
      slicks[i].life -= dt;
      if (slicks[i].life <= 0) { scene.remove(slicks[i].mesh); slicks.splice(i, 1); }
    }
    if (player.finished) finishHeat();
  }
  // place karts + spin wheels + bob crates
  const t = performance.now() / 1000;
  for (const r of racers) {
    const f = track.frameAt(r.s);
    r.group.position.copy(f.p).addScaledVector(f.n, r.lat);
    const heading = Math.atan2(f.t.x, f.t.z);
    const spinYaw = r.spin > 0 ? Math.sin(t * 14) * 0.9 : 0;
    r.group.rotation.y = heading + r.yaw + spinYaw;
    r.group.rotation.z = -r.yaw * 0.22;
    r.group.position.y = Math.abs(Math.sin(t * 9 + r.i)) * 0.05 * Math.min(1, r.speed / 20);
    for (const w of r.wheels) w.rotation.x += r.speed * dt / 0.85;
    r.driver.rotation.z = -r.yaw * 0.5;
    r.sprite.material.opacity = r === player ? 0 : 1;
  }
  crates.forEach((c, i) => {
    c.mesh.rotation.y = t * 1.6 + i;
    c.mesh.position.y = 1.5 + Math.sin(t * 2.4 + i * 1.3) * 0.28;
  });
  updateCamera(dt);
  updateHud();
}

function updateCamera(dt) {
  const f = track.frameAt(player.s);
  const kartPos = f.p.clone().addScaledVector(f.n, player.lat);
  const back = mode === 'grid' ? 16 : 13;
  const camTarget = kartPos.clone().addScaledVector(f.t, -back)
    .addScaledVector(f.n, player.lat * 0.35 - 2.4).setY(6.1);
  camera.position.lerp(camTarget, Math.min(1, dt * 4.5));
  const look = kartPos.clone().addScaledVector(f.t, 15).setY(2.0);
  camera.lookAt(look);
  sunLight.position.copy(kartPos).add(new THREE.Vector3(-55, 70, -35));
  sunLight.target.position.copy(kartPos);
}

// ---------- HUD ----------
function fmtTime(s) {
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
}
function updateHud() {
  const heat = HEATS[heatIdx];
  $('st-pos').textContent = `${playerPos()} / 8`;
  $('st-lap').textContent = `${Math.min(player.lap, heat.laps)} / ${heat.laps}`;
  $('st-time').textContent = fmtTime(heatTime);
  $('st-pts').textContent = player.points;
  $('speed').innerHTML = `${Math.round(player.speed * 3.6)} <small>KM/H</small>`;
  const item = player.item ? ITEMS[player.item] : null;
  $('item-icon').textContent = item ? item.icon : '🧺';
  $('item-name').textContent = item ? item.name + (player.item2 ? ` + ${ITEMS[player.item2].icon}` : '') : 'NO ITEM';
  $('item-sub').textContent = item ? item.sub : 'RUN OVER A CRATE';
  const order = standings();
  $('stand-list').innerHTML = order.map((r, i) =>
    `<li class="${r === player ? 'me' : ''}"><span>${i + 1}. ${r.def.short}</span><span class="pts">${r.points} pts</span></li>`).join('');
  drawMinimap();
}
function drawMinimap() {
  const c = $('minimap'), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const sx = (x) => (x + 95) / 190 * c.width, sz = (z) => (z + 68) / 136 * c.height;
  g.strokeStyle = '#b3541e'; g.lineWidth = 5; g.beginPath();
  track.frames.forEach((f, i) => { const x = sx(f.p.x), y = sz(f.p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.closePath(); g.stroke();
  for (const r of racers) {
    const p = track.posAt(r.s, r.lat);
    g.fillStyle = r === player ? '#1f9d63' : '#8f2d12';
    g.beginPath(); g.arc(sx(p.x), sz(p.z), r === player ? 4.5 : 3, 0, 7); g.fill();
  }
  g.fillStyle = '#5c3a14'; g.font = '700 9px Verdana'; g.fillText('PETA PASAR', 6, 12);
}

// ---------- heat flow: results, draft, debrief ----------
function finishHeat() {
  const order = standings();
  heatResults = order;
  order.forEach((r, i) => { r.points += POINTS[i]; });
  const pos = order.indexOf(player) + 1;
  beep(pos <= 3 ? 1046 : 587, 0.4);
  if (heatIdx < 2) showDraft(pos);
  else showDebrief(pos);
}
function ledgerRows(order, showDebt) {
  return order.map((r, i) => `<tr class="${r === player ? 'me' : ''}">
    <td>${i + 1}</td><td>${r.def.name}</td><td>${r.def.job}</td>
    <td>${r.points} pts</td>${showDebt ? `<td>${i === 0 ? 'ditraktir semua ☕' : DEBTS[(i + heatIdx) % DEBTS.length]}</td>` : ''}</tr>`).join('');
}
function showDraft(pos) {
  mode = 'draft';
  const pool = UPGRADES.filter((u) => !upgradesOwned.includes(u.id));
  draftChoices = [];
  while (draftChoices.length < 3 && pool.length)
    draftChoices.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const byPoints = [...racers].sort((a, b) => b.points - a.points);
  $('panel').innerHTML = `
    <h2>HEAT ${heatIdx + 1} SELESAI — KAMU #${pos}</h2>
    <p class="sub">Draft sebelum heat ${heatIdx + 2} (${HEATS[heatIdx + 1].zone}): pilih <b>1 dari 3</b> upgrade gerobak.
    Pilihanmu dicatat di buku utang. Klik kartu atau tekan 1/2/3.</p>
    <div class="choices">${draftChoices.map((u, i) => `
      <button class="choice" data-pick="${i}"><div class="big">${u.icon}</div><b>${u.name}</b>
      <span>${u.text}</span><div class="key">TEKAN ${i + 1}</div></button>`).join('')}</div>
    <p class="sub" style="margin-top:14px"><b>KLASEMEN SEMENTARA</b></p>
    <table class="ledger"><tr><th>#</th><th>RACER</th><th>DAGANGAN</th><th>POINTS</th></tr>${ledgerRows(byPoints, false)}</table>`;
  $('panelwrap').style.display = 'flex';
  document.querySelectorAll('[data-pick]').forEach((el) =>
    el.addEventListener('click', () => pickUpgrade(Number(el.dataset.pick))));
}
function pickUpgrade(i) {
  if (mode !== 'draft' || !draftChoices[i]) return;
  upgradesOwned.push(draftChoices[i].id);
  toast(`Upgrade: ${draftChoices[i].icon} ${draftChoices[i].name}`);
  beep(784, 0.25);
  $('panelwrap').style.display = 'none';
  startHeat(heatIdx + 1);
}
function showDebrief(pos) {
  mode = 'debrief';
  const byPoints = [...racers].sort((a, b) => b.points - a.points);
  const finalPos = byPoints.indexOf(player) + 1;
  const grade = finalPos === 1 ? 'S' : finalPos <= 3 ? 'A' : finalPos <= 5 ? 'B' : 'C';
  const upNames = upgradesOwned.map((id) => UPGRADES.find((u) => u.id === id).name).join(' + ') || 'tanpa upgrade';
  $('panel').innerHTML = `
    <div id="grade">${grade}</div>
    <h2>BUKU UTANG PASAR — FINAL #${finalPos}</h2>
    <p class="sub">Jam 06:00, pembeli pertama masuk. Tiga heat selesai: los ikan, los sayur, los rempah.
    Upgrade pilihanmu: <b>${upNames}</b>. Yang kalah bayar utang di bawah ini sebelum pasar buka besok.</p>
    <table class="ledger"><tr><th>#</th><th>RACER</th><th>DAGANGAN</th><th>POINTS</th><th>UTANG / TRAKTIR</th></tr>
    ${ledgerRows(byPoints, true)}</table>
    <div class="rowbtns"><button class="act" onclick="location.reload()">BALAP LAGI BESOK SUBUH (ENTER)</button></div>`;
  $('panelwrap').style.display = 'flex';
}

// ---------- screenshot staging (?shot=cover|drift|draft|debrief) ----------
function stageShot(name) {
  seed = 42;
  if (name === 'cover') {
    // Heat 2, lap 2, POS 2/8: Raka oversized in frame, Bu Tini just ahead,
    // Pak Dullah + Neng Sari alongside, crates ahead, cabai in hand.
    startHeat(1); mode = 'race'; heatTime = 71.4;
    const base = track.length * 1.62;
    const place = (r, ds, lat, speed) => { r.s = base + ds; r.lat = lat; r.speed = speed; r.lap = 2; r.progress = r.s; };
    place(racers[1], 16, 1.2, 27);            // Bu Tini leads
    place(player, 0, -1.8, 28.5);            // Raka 2nd
    place(racers[2], -1.5, 4.6, 27.5);       // Pak Dullah right
    place(racers[3], -15, -5.0, 26.5);        // Neng Sari gang tikus
    place(racers[4], -17, 0.5, 25);
    place(racers[5], -26, -2.5, 24);
    place(racers[6], -38, 2.8, 23);
    place(racers[7], -52, -1, 22);
    racers.forEach((r) => { r.points = [14, 15, 11, 9, 7, 5, 3, 2][r.i]; });
    player.item = 'cabai'; player.boost = 1.4; player.yaw = 0.18;
    routeNote = 'gang';
  } else if (name === 'drift') {
    // Heat 1, final lap, drift at the fish stalls: ice slick behind,
    // Joko spinning on it, finish gantry ahead.
    startHeat(0); mode = 'race'; heatTime = 48.9;
    const base = track.length * 2.93;
    const place = (r, ds, lat, speed) => { r.s = base + ds; r.lat = lat; r.speed = speed; r.lap = 3; r.progress = r.s; };
    place(player, 0, 2.6, 24); player.yaw = 0.52; player.driftCharge = 1.2;
    place(racers[6], -24, -3.2, 6); racers[6].spin = 1.2;   // Joko tergelincir
    place(racers[1], 9, -2.4, 26);
    place(racers[2], -17, 4.8, 25);
    place(racers[3], -33, 0.8, 24);
    place(racers[4], -31, -1.5, 23);
    place(racers[5], -44, 3, 22);
    place(racers[7], -58, -2, 21);
    player.item = 'es';
    const mesh = buildSlick();
    mesh.position.copy(track.posAt(base - 21, -3.0));
    scene.add(mesh); slicks.push({ s: base - 21, lat: -3.0, mesh, life: 99, owner: player });
    toast('DRIFT! Lepas SHIFT = boost 🔥', 99);
  } else if (name === 'draft') {
    startHeat(1); mode = 'grid';
    racers.forEach((r) => { r.points = [10, 7, 5, 4, 3, 2, 1, 0][r.i]; r.s = -r.i * 9; r.progress = r.s; r.lat = (r.i % 3 - 1) * 3; });
    heatIdx = 0; heatResults = standings();
    showDraft(1);
    document.querySelector('[data-pick="0"]')?.classList.add('sel');
  } else if (name === 'debrief') {
    startHeat(2); mode = 'race'; heatTime = 54.2;
    const base = track.length * 3 + 6;
    racers.forEach((r, i) => {
      r.s = base - i * 9; r.lat = (i % 3 - 1) * 3; r.speed = 20 - i; r.lap = 3; r.progress = r.s;
      r.points = [24, 21, 16, 13, 10, 7, 4, 2][i];
    });
    upgradesOwned.push('ban-besi', 'pompa');
    showDebrief(1);
  }
  $('banner').style.display = 'none'; bannerTimer = 0;
  // settle camera + one deterministic step for the still
  for (let i = 0; i < 40; i++) updateCamera(1 / 30);
  step(0.0001);
  if (name === 'cover') toast('Gang tikus di kiri: +18% speed, peti jatuh acak!', 99);
  updateHud();
}

// ---------- hooks for the test loop ----------
window.render_game_to_text = () => JSON.stringify({
  mode, heat: heatIdx + 1, zone: HEATS[heatIdx].zone, heatTime: +heatTime.toFixed(1),
  player: { pos: playerPos(), lap: player.lap, speedKmh: Math.round(player.speed * 3.6), item: player.item, points: player.points },
  standings: standings().map((r) => r.def.short),
  upgrades: upgradesOwned, trackLength: Math.round(track.length),
  note: 's = metres along the market loop, lat = metres from centre line',
});
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) step(1 / 60);
  renderer.render(scene, camera);
};

startHeat(0);
if (SHOT) stageShot(SHOT);

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) step(dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
