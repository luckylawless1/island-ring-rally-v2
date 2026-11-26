// main.js — Island Ring Rally. Owns the game state machine (title, flying,
// paused, crashed, complete), the chase camera, ring scoring, particles and
// the frame loop, and wires the world, physics, renderer, HUD, input and
// audio together. A sortie: take off, thread every ring in order, land on
// the finish strip. Stopovers on any strip refuel you.
//
// Shot mode (?shot=cover|rings|landing|storm&seed=n) parks the game in a
// staged, frozen scene so the maker can screenshot real renders of it.

import { CAMERA, RING, WEATHER } from './config.js';
import { buildWorld } from './world.js';
import { spawnOnRunway, stepPlane, windAt } from './physics.js';
import { drawScene, makeCamera } from './render.js';
import { drawHud, drawTitle, drawPanel } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = buildWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
window.addEventListener('pointerdown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());

const game = {
  state: 'title',
  menuIndex: 0,
  sortie: world.sorties[0],
  rings: [],
  nextRing: 0,
  plane: spawnOnRunway(world.sorties[0].start),
  score: 0,
  t: 0,
  elapsed: 0,
  toast: null,
  particles: [],
  weatherLabels: Object.fromEntries(Object.entries(WEATHER).map(([k, v]) => [k, v.label])),
  world,
  camPos: null,
  endLines: [],
  endTitle: '',
  stallBeep: 0,
};
game.rings = game.sortie.rings.map(r => ({ ...r }));

function showToast(text, seconds) {
  game.toast = { text, until: game.t + seconds };
}

function startSortie(index) {
  game.sortie = world.sorties[index];
  game.menuIndex = index;
  game.rings = game.sortie.rings.map(r => ({ ...r, passed: false }));
  game.nextRing = 0;
  game.plane = spawnOnRunway(game.sortie.start);
  game.score = 0;
  game.elapsed = 0;
  game.particles = [];
  input.setThrottle(0);
  game.camPos = null;
  game.state = 'flying';
  showToast(`${game.sortie.name} — ${game.sortie.brief}`, 4.5);
}

function burst(x, y, z, color, count, speed, size) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
    game.particles.push({
      x, y, z,
      vx: Math.cos(a) * Math.cos(e) * speed * Math.random(),
      vy: Math.abs(Math.sin(e)) * speed * Math.random() + 2,
      vz: Math.sin(a) * Math.cos(e) * speed * Math.random(),
      life: 0.7 + Math.random() * 0.5, color, size: size * (0.6 + Math.random() * 0.8),
    });
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 4.5 * dt;
    p.life -= dt * 0.85;
  }
  game.particles = game.particles.filter(p => p.life > 0);
}

// Did the plane just cross the next ring's plane, inside the hoop?
let prevAlong = null;
function checkRing() {
  const ringPt = game.rings[game.nextRing];
  if (!ringPt) { prevAlong = null; return; }
  const p = game.plane;
  const dx = Math.sin(ringPt.heading), dz = -Math.cos(ringPt.heading);
  const relX = p.x - ringPt.x, relY = p.y - ringPt.y, relZ = p.z - ringPt.z;
  const along = relX * dx + relZ * dz;
  if (prevAlong !== null && prevAlong !== 0 && Math.sign(along) !== Math.sign(prevAlong) && Math.abs(along) < 9) {
    const radial = Math.hypot(relX - dx * along, relY, relZ - dz * along);
    if (radial < RING.radius) {
      ringPt.passed = true;
      const centerBonus = Math.round(RING.centerBonus * (1 - radial / RING.radius));
      const gained = RING.passPoints + centerBonus;
      game.score += gained;
      game.nextRing += 1;
      burst(ringPt.x, ringPt.y, ringPt.z, '#ffd94d', 26, 9, 1.6);
      audio.ringChime();
      showToast(
        game.nextRing >= game.rings.length
          ? `All rings! Land at ${game.sortie.finish.name}  +${gained}`
          : `Ring ${game.nextRing}/${game.rings.length}  +${gained}`,
        2.2,
      );
    }
  }
  prevAlong = along;
}

function finishSortie(touchdown) {
  const timeBonus = Math.max(0, Math.round((game.sortie.par - game.elapsed) * 5));
  const fuelBonus = Math.round(game.plane.fuel * 200);
  game.score += touchdown.points + timeBonus + fuelBonus;
  game.state = 'complete';
  game.endTitle = touchdown.quality === 'perfect' ? 'PERFECT LANDING' : 'SORTIE COMPLETE';
  game.endLines = [
    `Landing at ${touchdown.runway.name}: ${touchdown.quality} (+${touchdown.points})`,
    `Sink ${touchdown.sink.toFixed(1)} m/s · speed ${Math.round(touchdown.speed * 1.944)} kt`,
    `Time bonus +${timeBonus} · fuel bonus +${fuelBonus}`,
    `FINAL SCORE ${game.score}`,
  ];
}

function updateFlying(dt) {
  game.elapsed += dt;
  const controls = input.controls(dt, true);
  const events = stepPlane(game.plane, controls, world, game.sortie.weather, game.t, dt);
  checkRing();
  if (game.plane.stalled) {
    game.stallBeep -= dt;
    if (game.stallBeep <= 0) { audio.stallWarn(); game.stallBeep = 0.45; }
  }
  if (events.touchdown) {
    audio.touchdown();
    const td = events.touchdown;
    burst(game.plane.x, game.plane.y + 1, game.plane.z, '#d8c9a3', 14, 5, 1.2);
    if (td.runway === game.sortie.finish && game.nextRing >= game.rings.length) {
      finishSortie(td);
    } else {
      game.plane.fuel = 1;
      showToast(
        game.nextRing >= game.rings.length
          ? `Down at ${td.runway.name} — refuelled. The finish strip is ${game.sortie.finish.name}.`
          : `Down at ${td.runway.name} — refuelled. ${game.rings.length - game.nextRing} rings to go.`,
        3.4,
      );
    }
  }
  if (events.crash) {
    game.state = 'crashed';
    game.endTitle = 'CRASHED';
    game.endLines = [events.crash.reason, `Score held at ${game.score}.`, 'The sea is warm, at least.'];
    burst(game.plane.x, Math.max(2, game.plane.y), game.plane.z, '#bfe6f5', 30, 8, 1.8);
    audio.crash();
  }
  audio.update(game.plane);
}

// The chase camera: behind and above the plane, eased toward its perch,
// aimed ahead of the nose, horizon rolled part-way with the bank.
function planeBasis(plane) {
  const F = {
    x: Math.sin(plane.heading) * Math.cos(plane.pitch),
    y: Math.sin(plane.pitch),
    z: -Math.cos(plane.heading) * Math.cos(plane.pitch),
  };
  let R = { x: -F.z, y: 0, z: F.x };
  const rl = Math.hypot(R.x, R.z) || 1;
  R = { x: R.x / rl, y: 0, z: R.z / rl };
  const U = { x: R.y * F.z - R.z * F.y, y: R.z * F.x - R.x * F.z, z: R.x * F.y - R.y * F.x };
  return { F, R, U };
}

function updateCamera(dt) {
  const p = game.plane;
  if (game.state === 'title') {
    const a = game.t * 0.05;
    const cx = world.islands[0].x + Math.cos(a) * 560;
    const cz = world.islands[0].z + Math.sin(a) * 560;
    game.camera = makeCamera({ x: cx, y: 150, z: cz },
      Math.atan2(world.islands[0].x - cx, -(world.islands[0].z - cz)), -0.16, 0);
    return;
  }
  const { F, U } = planeBasis(p);
  const desired = {
    x: p.x - F.x * CAMERA.distance + U.x * CAMERA.height,
    y: p.y - F.y * CAMERA.distance + U.y * CAMERA.height + 1.2,
    z: p.z - F.z * CAMERA.distance + U.z * CAMERA.height,
  };
  if (!game.camPos) game.camPos = { ...desired };
  const k = 1 - Math.exp(-CAMERA.smoothing * dt);
  game.camPos.x += (desired.x - game.camPos.x) * k;
  game.camPos.y += (desired.y - game.camPos.y) * k;
  game.camPos.z += (desired.z - game.camPos.z) * k;
  const target = { x: p.x + F.x * CAMERA.lookAhead, y: p.y + F.y * CAMERA.lookAhead + 1.6, z: p.z + F.z * CAMERA.lookAhead };
  const dx = target.x - game.camPos.x, dy = target.y - game.camPos.y, dz = target.z - game.camPos.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const yaw = Math.atan2(dx, -dz);
  const pitch = Math.asin(Math.max(-1, Math.min(1, dy / len)));
  game.camera = makeCamera(game.camPos, yaw, pitch, p.roll * CAMERA.rollFollow);
}

function handleKeys() {
  const pressed = input.takePressed();
  if (game.state === 'title') {
    if (pressed.has('Digit1')) game.menuIndex = 0;
    if (pressed.has('Digit2')) game.menuIndex = 1;
    if (pressed.has('Digit3')) game.menuIndex = 2;
    if (pressed.has('ArrowRight')) game.menuIndex = (game.menuIndex + 1) % 3;
    if (pressed.has('ArrowLeft')) game.menuIndex = (game.menuIndex + 2) % 3;
    game.rings = world.sorties[game.menuIndex].rings.map(r => ({ ...r }));
    game.sortie = world.sorties[game.menuIndex];
    if (pressed.has('Enter') || pressed.has('MouseDown')) startSortie(game.menuIndex);
  } else if (game.state === 'flying') {
    if (pressed.has('KeyP') || pressed.has('Escape')) game.state = 'paused';
    if (pressed.has('KeyM')) audio.toggleMute();
  } else if (game.state === 'paused') {
    if (pressed.has('KeyP') || pressed.has('Escape') || pressed.has('Enter')) game.state = 'flying';
  } else if (game.state === 'crashed' || game.state === 'complete') {
    if (pressed.has('KeyR') || pressed.has('Enter') || pressed.has('MouseDown')) startSortie(game.menuIndex);
    if (pressed.has('Escape')) game.state = 'title';
  }
}

// Staged scenes for the maker's screenshots: the game frozen mid-moment.
function applyShot(name) {
  const put = (sortieIndex, passed, x, y, z, heading, pitch, roll, speed) => {
    game.sortie = world.sorties[sortieIndex];
    game.menuIndex = sortieIndex;
    game.rings = game.sortie.rings.map((r, i) => ({ ...r, passed: i < passed }));
    game.nextRing = passed;
    game.plane = {
      ...spawnOnRunway(game.sortie.start),
      x, y, z, heading, pitch, roll, speed,
      onGround: false, throttle: 0.62, fuel: 0.82, propSpin: 3,
    };
    game.score = passed * 320;
    game.state = 'flying';
    game.camPos = null;
    updateCamera(10);
  };
  if (name === 'cover') put(0, 0, 70, 118, 545, -0.19, 0.03, 0.12, 47);
  else if (name === 'rings') put(0, 2, -235, 152, -415, 0.4, 0.05, -0.3, 53);
  else if (name === 'landing') put(0, 6, 7, 46, 1565, 0.02, -0.07, 0, 27);
  else if (name === 'storm') put(2, 3, 960, 190, -1060, 0.44, 0.02, 0.18, 56);
}

const shotName = params.get('shot');
if (shotName) applyShot(shotName);

let last = performance.now();
let frames = 0;
function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dt = shotName ? 0 : rawDt;
  game.t += rawDt;
  handleKeys();
  if (!shotName) {
    if (game.state === 'flying') {
      const sub = 2, sdt = rawDt / sub;
      for (let i = 0; i < sub; i++) updateFlying(sdt);
    }
    updateParticles(rawDt);
    updateCamera(rawDt);
  }
  const wind = windAt(game.sortie.weather, game.t, game.plane.x, game.plane.z);
  drawScene(ctx, canvas.width, canvas.height, {
    world, plane: game.plane, rings: game.rings, nextRing: game.nextRing,
    t: game.t, weatherKey: game.sortie.weather, particles: game.particles, camera: game.camera,
  });
  const hudGame = { ...game, wind, weatherLabel: game.weatherLabels[game.sortie.weather] };
  if (game.state === 'title') {
    drawHud(ctx, canvas.width, canvas.height, { ...hudGame, state: 'title' });
    drawTitle(ctx, canvas.width, canvas.height, game);
  } else if (game.state === 'paused') {
    drawHud(ctx, canvas.width, canvas.height, hudGame);
    drawPanel(ctx, canvas.width, canvas.height, 'PAUSED', ['Take a breath. The wind waits for no one,', 'but it will wait for you.'], 'P or Enter to resume');
  } else if (game.state === 'crashed' || game.state === 'complete') {
    drawHud(ctx, canvas.width, canvas.height, hudGame);
    drawPanel(ctx, canvas.width, canvas.height, game.endTitle, game.endLines, 'R or Enter to fly it again · Esc for the menu');
  } else {
    drawHud(ctx, canvas.width, canvas.height, hudGame);
  }
  frames += 1;
  if (frames === 12) window.__shotReady = true;
  window.__gameDebug = { state: game.state, score: game.score, nextRing: game.nextRing, fuel: game.plane.fuel, speed: game.plane.speed };
  void dt;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
