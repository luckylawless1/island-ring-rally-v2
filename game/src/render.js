// render.js — a small software 3D renderer on a 2D canvas. It projects the
// archipelago with a chase camera, clips polygons against the near plane,
// shades faces against a fixed sun, and paints in painter's order: sky,
// sea, shallows, islands with their strips and palms, rings, the plane.
// No images, no libraries: every pixel is drawn from the game's own code.

import { CAMERA } from './config.js';

const PALETTES = {
  calm:   { skyTop: '#2f6fb4', skyMid: '#7db6e6', skyLow: '#cfe9f7', sea: '#1d6f8e', seaDeep: '#175a76', sun: '#fff3c4' },
  breezy: { skyTop: '#2a63a8', skyMid: '#74aede', skyLow: '#c4e2f2', sea: '#1a6884', seaDeep: '#14536c', sun: '#ffedb8' },
  storm:  { skyTop: '#3d4c60', skyMid: '#6d8098', skyLow: '#a9bccb', sea: '#274b5c', seaDeep: '#1d3a48', sun: '#d8dee2' },
};

export function paletteFor(weatherKey) {
  return PALETTES[weatherKey] || PALETTES.calm;
}

// Camera basis from a position and a look direction, with a rolled horizon.
export function makeCamera(pos, yaw, pitch, roll) {
  const f = {
    x: Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  };
  let r = { x: -f.z, y: 0, z: f.x };
  const rl = Math.hypot(r.x, r.z) || 1;
  r = { x: r.x / rl, y: 0, z: r.z / rl };
  const u = {
    x: r.y * f.z - r.z * f.y,
    y: r.z * f.x - r.x * f.z,
    z: r.x * f.y - r.y * f.x,
  };
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const right = { x: r.x * cr + u.x * sr, y: r.y * cr + u.y * sr, z: r.z * cr + u.z * sr };
  const up = { x: u.x * cr - r.x * sr, y: u.y * cr - r.y * sr, z: u.z * cr - r.z * sr };
  return { pos, f, right, up };
}

// Project a world point; returns null when behind the near plane.
export function project(cam, focal, w, h, p) {
  const dx = p.x - cam.pos.x, dy = p.y - cam.pos.y, dz = p.z - cam.pos.z;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  const cz = dx * cam.f.x + dy * cam.f.y + dz * cam.f.z;
  if (cz < 1.5) return null;
  return { x: w / 2 + (cx * focal) / cz, y: h / 2 - (cy * focal) / cz, z: cz, scale: focal / cz };
}

function toCam(cam, p) {
  const dx = p.x - cam.pos.x, dy = p.y - cam.pos.y, dz = p.z - cam.pos.z;
  return {
    x: dx * cam.right.x + dy * cam.right.y + dz * cam.right.z,
    y: dx * cam.up.x + dy * cam.up.y + dz * cam.up.z,
    z: dx * cam.f.x + dy * cam.f.y + dz * cam.f.z,
  };
}

// Sutherland–Hodgman clip of a camera-space polygon against cz >= near.
function clipNear(points, near) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const ain = a.z >= near, bin = b.z >= near;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (near - a.z) / (b.z - a.z);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: near });
    }
  }
  return out;
}

// Fill one world-space polygon, clipped and projected. Returns its depth.
function fillPoly(ctx, cam, focal, w, h, worldPoints, color, alpha) {
  const camPts = worldPoints.map(p => toCam(cam, p));
  const clipped = clipNear(camPts, 1.5);
  if (clipped.length < 3) return;
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.beginPath();
  clipped.forEach((p, i) => {
    const sx = w / 2 + (p.x * focal) / p.z, sy = h / 2 - (p.y * focal) / p.z;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

const SUN_DIR = { x: 0.45, y: 0.62, z: -0.64 };

function faceShade(normal, base) {
  const d = Math.max(0.25, normal.x * SUN_DIR.x + normal.y * SUN_DIR.y + normal.z * SUN_DIR.z);
  return 0.45 + 0.55 * d + (base || 0);
}

function drawSky(ctx, cam, focal, w, h, pal, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(0.78, pal.skyLow);
  g.addColorStop(0.781, pal.seaDeep);
  g.addColorStop(1, pal.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const sunPos = project(cam, focal, w, h, {
    x: cam.pos.x + SUN_DIR.x * 6000, y: cam.pos.y + SUN_DIR.y * 6000, z: cam.pos.z + SUN_DIR.z * 6000,
  });
  if (sunPos) {
    const r = 46;
    const rg = ctx.createRadialGradient(sunPos.x, sunPos.y, 4, sunPos.x, sunPos.y, r * 2.6);
    rg.addColorStop(0, pal.sun);
    rg.addColorStop(0.25, pal.sun + 'aa');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(sunPos.x, sunPos.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
  }
  void t;
}

function drawClouds(ctx, cam, focal, w, h, clouds, t, alpha) {
  ctx.save();
  for (const c of clouds) {
    const drifted = { x: c.x + t * c.drift, y: c.y, z: c.z };
    if (drifted.x > 2800) drifted.x -= 5600;
    const p = project(cam, focal, w, h, drifted);
    if (!p || p.z > 4200) continue;
    const s = p.scale * c.scale;
    if (s < 6) continue;
    ctx.globalAlpha = alpha * Math.min(1, 900 / p.z + 0.35);
    ctx.fillStyle = '#ffffff';
    for (const [ox, oy, orr] of [[0, 0, 0.5], [-0.42, 0.08, 0.34], [0.4, 0.1, 0.36], [0.05, -0.16, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.5, orr * s, orr * s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSeaAndIslands(ctx, cam, focal, w, h, world, pal) {
  // The sea: one huge quad at y=0, then a turquoise shallows disc per island.
  const S = 9000;
  fillPoly(ctx, cam, focal, w, h, [
    { x: -S, y: 0, z: -S }, { x: S, y: 0, z: -S }, { x: S, y: 0, z: S }, { x: -S, y: 0, z: S },
  ], pal.sea);
  const sorted = [...world.islands].sort((a, b) =>
    Math.hypot(b.x - cam.pos.x, b.z - cam.pos.z) - Math.hypot(a.x - cam.pos.x, a.z - cam.pos.z));
  for (const island of sorted) {
    const shallow = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      shallow.push({ x: island.x + Math.cos(a) * island.radius * 1.45, y: 0.12, z: island.z + Math.sin(a) * island.radius * 1.45 });
    }
    fillPoly(ctx, cam, focal, w, h, shallow, '#3fa8a0', 0.5);
  }
  for (const island of sorted) drawIsland(ctx, cam, focal, w, h, island);
  drawLighthouse(ctx, cam, focal, w, h, world.lighthouse);
}

function drawIsland(ctx, cam, focal, w, h, island) {
  const rim = island.rim;
  // Cliff sides, shaded by their facing.
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i], b = rim[(i + 1) % rim.length];
    const midA = a.a + 0.2;
    const n = { x: Math.cos(midA), y: 0.15, z: Math.sin(midA) };
    fillPoly(ctx, cam, focal, w, h, [
      { x: a.x, y: island.height, z: a.z },
      { x: b.x, y: island.height, z: b.z },
      { x: b.x * 1.04 + island.x * -0.04, y: -3, z: b.z * 1.04 + island.z * -0.04 },
      { x: a.x * 1.04 + island.x * -0.04, y: -3, z: a.z * 1.04 + island.z * -0.04 },
    ], shade('#8a7a5c', faceShade(n)));
  }
  // Beach skirt: a sand polygon a step below the top edge.
  const beach = rim.map(p => ({ x: p.x, y: island.height - 0.7, z: p.z }));
  fillPoly(ctx, cam, focal, w, h, beach, '#e6d29a');
  // Grassy top.
  const top = rim.map(p => ({
    x: island.x + (p.x - island.x) * 0.94, y: island.height, z: island.z + (p.z - island.z) * 0.94,
  }));
  fillPoly(ctx, cam, focal, w, h, top, '#5da24e');
  if (island.runway) drawRunway(ctx, cam, focal, w, h, island.runway);
  for (const hut of island.huts) drawHut(ctx, cam, focal, w, h, hut);
  // Palms: billboard trunks and fronds, near ones only.
  for (const palm of island.palms) {
    const p = project(cam, focal, w, h, palm);
    if (!p || p.z > 1500) continue;
    const s = p.scale * palm.size;
    ctx.strokeStyle = '#7a5c38';
    ctx.lineWidth = Math.max(1, s * 0.35);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + palm.lean * s * 6, p.y - s * 5, p.x + palm.lean * s * 10, p.y - s * 8.5);
    ctx.stroke();
    ctx.strokeStyle = '#3f8f3a';
    ctx.lineWidth = Math.max(1, s * 0.28);
    const tx = p.x + palm.lean * s * 10, ty = p.y - s * 8.5;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + palm.lean * 4;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * s * 3.4, ty + Math.sin(a) * s * 1.4 - s * 1.2, tx + Math.cos(a) * s * 5.4, ty + Math.sin(a) * s * 2.6 + s * 1.4);
      ctx.stroke();
    }
  }
}

function drawRunway(ctx, cam, focal, w, h, runway) {
  const dx = Math.sin(runway.heading), dz = -Math.cos(runway.heading);
  const px = -dz, pz = dx; // across direction
  const hl = runway.length / 2, hw = runway.width / 2, y = runway.y + 0.1;
  const corner = (along, across) => ({
    x: runway.cx + dx * along + px * across, y, z: runway.cz + dz * along + pz * across,
  });
  fillPoly(ctx, cam, focal, w, h, [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)], '#4b4f55');
  fillPoly(ctx, cam, focal, w, h, [corner(-hl, -hw * 0.32), corner(-hl + 26, -hw * 0.32), corner(-hl + 26, hw * 0.32), corner(-hl, hw * 0.32)], '#e8e8e8', 0.85);
  fillPoly(ctx, cam, focal, w, h, [corner(hl - 26, -hw * 0.32), corner(hl, -hw * 0.32), corner(hl, hw * 0.32), corner(hl - 26, hw * 0.32)], '#e8e8e8', 0.85);
  // Centreline dashes.
  for (let a = -hl + 44; a < hl - 30; a += 42) {
    fillPoly(ctx, cam, focal, w, h, [corner(a, -1.1), corner(a + 20, -1.1), corner(a + 20, 1.1), corner(a, 1.1)], '#f5f5f0', 0.9);
  }
}

function drawHut(ctx, cam, focal, w, h, hut) {
  const c = Math.cos(hut.rot), s = Math.sin(hut.rot);
  const corner = (lx, lz, y) => ({ x: hut.x + lx * c - lz * s, y, z: hut.z + lx * s + lz * c });
  const hw = hut.w / 2, hd = hut.d / 2, top = hut.y + hut.h;
  fillPoly(ctx, cam, focal, w, h, [corner(-hw, -hd, hut.y), corner(hw, -hd, hut.y), corner(hw, -hd, top), corner(-hw, -hd, top)], shade(hut.color, 0.8));
  fillPoly(ctx, cam, focal, w, h, [corner(hw, -hd, hut.y), corner(hw, hd, hut.y), corner(hw, hd, top), corner(hw, -hd, top)], shade(hut.color, 0.62));
  fillPoly(ctx, cam, focal, w, h, [corner(-hw - 2, -hd - 2, top), corner(hw + 2, -hd - 2, top), corner(hw + 2, hd + 2, top), corner(-hw - 2, hd + 2, top)], '#a34d2e');
}

function drawLighthouse(ctx, cam, focal, w, h, lh) {
  if (!lh) return;
  const seg = 5, bandH = lh.height / seg;
  for (let i = 0; i < seg; i++) {
    const y0 = lh.baseY + i * bandH, y1 = y0 + bandH;
    const r0 = 5.2 - i * 0.55, r1 = 5.2 - (i + 1) * 0.55;
    const color = i % 2 === 0 ? '#e33f2e' : '#f4f1e6';
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
      fillPoly(ctx, cam, focal, w, h, [
        { x: lh.x + Math.cos(a0) * r0, y: y0, z: lh.z + Math.sin(a0) * r0 },
        { x: lh.x + Math.cos(a1) * r0, y: y0, z: lh.z + Math.sin(a1) * r0 },
        { x: lh.x + Math.cos(a1) * r1, y: y1, z: lh.z + Math.sin(a1) * r1 },
        { x: lh.x + Math.cos(a0) * r1, y: y1, z: lh.z + Math.sin(a0) * r1 },
      ], shade(color, 0.75 + 0.25 * Math.cos(a0 + 0.4)));
    }
  }
  const topP = project(cam, focal, w, h, { x: lh.x, y: lh.baseY + lh.height + 3, z: lh.z });
  if (topP) {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(topP.x, topP.y, Math.max(2, topP.scale * 2.4), 0, Math.PI * 2); ctx.fill();
  }
}

function drawRings(ctx, cam, focal, w, h, rings, nextIndex, t) {
  rings.forEach((ringPt, i) => {
    const d = { x: Math.sin(ringPt.heading), y: 0, z: -Math.cos(ringPt.heading) };
    const up = { x: 0, y: 1, z: 0 };
    let v = { x: d.y * up.z - d.z * up.y, y: d.z * up.x - d.x * up.z, z: d.x * up.y - d.y * up.x };
    const vl = Math.hypot(v.x, v.y, v.z) || 1;
    v = { x: v.x / vl, y: v.y / vl, z: v.z / vl };
    const u2 = { x: v.y * d.z - v.z * d.y, y: v.z * d.x - v.x * d.z, z: v.x * d.y - v.y * d.x };
    const pts = [];
    let behind = false;
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const p = project(cam, focal, w, h, {
        x: ringPt.x + (u2.x * Math.cos(a) + v.x * Math.sin(a)) * ringPtRadius(),
        y: ringPt.y + (u2.y * Math.cos(a) + v.y * Math.sin(a)) * ringPtRadius(),
        z: ringPt.z + (u2.z * Math.cos(a) + v.z * Math.sin(a)) * ringPtRadius(),
      });
      if (!p) { behind = true; break; }
      pts.push(p);
    }
    if (behind || pts.length < 4) return;
    const isNext = i === nextIndex;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(t * 5) : 1;
    const color = ringPt.passed ? 'rgba(90,230,130,0.4)' : isNext ? `rgba(255,217,77,${pulse})` : 'rgba(87,230,230,0.75)';
    const widthPx = Math.max(2, Math.min(22, pts[0].scale * 1.5));
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, k) => { if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
    if (isNext) {
      const top = project(cam, focal, w, h, { x: ringPt.x, y: ringPt.y + ringPtRadius() + 14 + Math.sin(t * 3) * 2.5, z: ringPt.z });
      if (top) {
        ctx.fillStyle = 'rgba(255,217,77,0.95)';
        const s = Math.max(6, Math.min(20, top.scale * 3));
        ctx.beginPath();
        ctx.moveTo(top.x, top.y + s);
        ctx.lineTo(top.x - s * 0.62, top.y - s * 0.6);
        ctx.lineTo(top.x + s * 0.62, top.y - s * 0.6);
        ctx.closePath(); ctx.fill();
      }
    }
  });
}

function ringPtRadius() { return 26; }

// The plane as a small low-poly mesh in its own basis (x right, y up,
// z toward the nose), transformed by heading, pitch and roll.
const PLANE_FACES = buildPlaneFaces();

function buildPlaneFaces() {
  const faces = [];
  const box = (cx, cy, cz, sx, sy, sz, color) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    faces.push({ pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], color, n: [0, 1, 0] });
    faces.push({ pts: [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]], color, n: [0, -1, 0] });
    faces.push({ pts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], color, n: [1, 0, 0] });
    faces.push({ pts: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], color, n: [-1, 0, 0] });
    faces.push({ pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color, n: [0, 0, 1] });
    faces.push({ pts: [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], color, n: [0, 0, -1] });
  };
  box(0, 0, -0.4, 1.05, 1.05, 7.6, '#f4f1e6');            // fuselage
  box(0, 0.18, 3.9, 0.8, 0.8, 1.4, '#d84f35');              // nose
  box(0, 0.05, 0.5, 10.6, 0.16, 1.7, '#d84f35');            // main wing
  box(-4.6, 0.05, 0.5, 1.6, 0.18, 1.7, '#f4f1e6');          // wing tips
  box(4.6, 0.05, 0.5, 1.6, 0.18, 1.7, '#f4f1e6');
  box(0, 0.1, -4.1, 3.6, 0.14, 1.1, '#d84f35');             // tailplane
  box(0, 0.85, -4.1, 0.14, 1.7, 1.1, '#d84f35');            // fin
  box(0, 0.78, 1.15, 0.86, 0.5, 1.9, '#274b63');            // canopy
  return faces;
}

function drawPlane(ctx, cam, focal, w, h, plane) {
  const hdg = plane.heading, pch = plane.pitch, rol = plane.roll;
  const F = { x: Math.sin(hdg) * Math.cos(pch), y: Math.sin(pch), z: -Math.cos(hdg) * Math.cos(pch) };
  let R = { x: -F.z, y: 0, z: F.x };
  const rl = Math.hypot(R.x, R.z) || 1;
  R = { x: R.x / rl, y: 0, z: R.z / rl };
  const U0 = { x: R.y * F.z - R.z * F.y, y: R.z * F.x - R.x * F.z, z: R.x * F.y - R.y * F.x };
  const cr = Math.cos(rol), sr = Math.sin(rol);
  const R2 = { x: R.x * cr + U0.x * sr, y: R.y * cr + U0.y * sr, z: R.z * cr + U0.z * sr };
  const U2 = { x: U0.x * cr - R.x * sr, y: U0.y * cr - R.y * sr, z: U0.z * cr - R.z * sr };
  const toWorld = (lx, ly, lz) => ({
    x: plane.x + R2.x * lx + U2.x * ly + F.x * lz,
    y: plane.y + R2.y * lx + U2.y * ly + F.y * lz,
    z: plane.z + R2.z * lx + U2.z * ly + F.z * lz,
  });
  const drawn = [];
  for (const face of PLANE_FACES) {
    const worldPts = face.pts.map(([x, y, z]) => toWorld(x, y, z));
    const camPts = worldPts.map(p => toCam(cam, p));
    const clipped = clipNear(camPts, 1.2);
    if (clipped.length < 3) continue;
    const depth = clipped.reduce((s, p) => s + p.z, 0) / clipped.length;
    const n = face.n;
    const wn = {
      x: R2.x * n[0] + U2.x * n[1] + F.x * n[2],
      y: R2.y * n[0] + U2.y * n[1] + F.y * n[2],
      z: R2.z * n[0] + U2.z * n[1] + F.z * n[2],
    };
    drawn.push({ clipped, depth, color: shade(face.color, faceShade(wn, 0.12)) });
  }
  drawn.sort((a, b) => b.depth - a.depth);
  for (const f of drawn) {
    ctx.beginPath();
    f.clipped.forEach((p, i) => {
      const sx = w / 2 + (p.x * focal) / p.z, sy = h / 2 - (p.y * focal) / p.z;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = f.color;
    ctx.fill();
  }
  // Propeller: a blurred disc and two blade streaks at the nose.
  const nose = project(cam, focal, w, h, toWorld(0, 0.18, 4.7));
  if (nose) {
    const r = Math.max(2, nose.scale * 1.25);
    ctx.fillStyle = 'rgba(30,30,30,0.28)';
    ctx.beginPath(); ctx.arc(nose.x, nose.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    const a = plane.propSpin * 6;
    ctx.beginPath();
    ctx.moveTo(nose.x + Math.cos(a) * r, nose.y + Math.sin(a) * r);
    ctx.lineTo(nose.x - Math.cos(a) * r, nose.y - Math.sin(a) * r);
    ctx.stroke();
  }
}

function drawParticles(ctx, cam, focal, w, h, particles) {
  for (const p of particles) {
    const s = project(cam, focal, w, h, p);
    if (!s) continue;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1, s.scale * p.size), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, w, h, t) {
  ctx.strokeStyle = 'rgba(200,220,235,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173.3 + t * 620) % (w + 80)) - 40;
    const y = ((i * 97.7 + t * 900) % (h + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}

// The whole frame: world first, then the plane, then weather effects.
export function drawScene(ctx, w, h, scene) {
  const { world, plane, rings, nextRing, t, weatherKey, particles } = scene;
  const pal = paletteFor(weatherKey);
  const focal = (h / 2) / Math.tan((CAMERA.fovDeg * Math.PI / 180) / 2);
  const cam = scene.camera;
  drawSky(ctx, cam, focal, w, h, pal, t);
  drawClouds(ctx, cam, focal, w, h, world.clouds, t, weatherKey === 'storm' ? 0.55 : 0.9);
  drawSeaAndIslands(ctx, cam, focal, w, h, world, pal);
  drawRings(ctx, cam, focal, w, h, rings, nextRing, t);
  drawParticles(ctx, cam, focal, w, h, particles);
  drawPlane(ctx, cam, focal, w, h, plane);
  if (weatherKey === 'storm') drawRain(ctx, w, h, t);
  // A soft vignette to finish the frame.
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(6,16,26,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

export function focalFor(h) {
  return (h / 2) / Math.tan((CAMERA.fovDeg * Math.PI / 180) / 2);
}
