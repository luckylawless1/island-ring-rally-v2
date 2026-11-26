// hud.js — everything painted over the 3D view: the instrument cluster
// (airspeed, altitude, vertical speed), a heading tape, an artificial
// horizon, a fuel gauge, a wind readout, a live minimap of the archipelago,
// objective and score readouts, warning captions, the title screen and the
// end-of-sortie panels.

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8, 20, 32, ${alpha == null ? 0.55 : alpha})`;
  ctx.strokeStyle = 'rgba(160, 210, 240, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || '#cfe8f7';
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function bigNumber(ctx, text, x, y, size, color) {
  ctx.fillStyle = color || '#ffffff';
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, w, h, game) {
  const { plane, wind } = game;
  const kt = Math.round(plane.speed * 1.944);
  const altFt = Math.max(0, Math.round(plane.y * 3.281));
  const vsi = Math.round(plane.vy * 196.85);

  // Left instrument cluster.
  panel(ctx, 14, 14, 168, 118);
  label(ctx, 'AIRSPEED', 26, 32, 10, '#8fc3e2');
  bigNumber(ctx, `${kt}`, 26, 56, 30);
  label(ctx, 'kt', 26 + ctx.measureText(`${kt}`).width + 34, 62, 12, '#8fc3e2');
  label(ctx, 'ALTITUDE', 26, 92, 10, '#8fc3e2');
  bigNumber(ctx, `${altFt} ft`, 26, 114, 19);
  label(ctx, `VSI ${vsi >= 0 ? '+' : ''}${vsi} fpm`, 104, 32, 11, vsi < -700 ? '#ff9d7a' : '#cfe8f7');

  // Throttle and fuel, under the cluster.
  panel(ctx, 14, 140, 168, 58);
  label(ctx, 'THROTTLE', 26, 154, 10, '#8fc3e2');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(26, 164, 144, 8);
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(26, 164, 144 * plane.throttle, 8);
  label(ctx, 'FUEL', 26, 186, 10, '#8fc3e2');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(62, 180, 108, 8);
  ctx.fillStyle = plane.fuel < 0.22 ? '#ff6b57' : '#7ae08a';
  ctx.fillRect(62, 180, 108 * plane.fuel, 8);

  drawHeadingTape(ctx, w, plane.heading);
  drawHorizon(ctx, 84, h - 92, 62, plane);
  drawMinimap(ctx, w, h, game);
  drawObjective(ctx, w, game);

  // Wind readout, top right above the map.
  panel(ctx, w - 196, 14, 182, 46);
  label(ctx, `WIND ${Math.round(wind.strength * 1.944)} kt`, w - 184, 30, 12, '#cfe8f7');
  const cx = w - 40, cy = 30, a = Math.atan2(wind.x, -wind.z);
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(a) * 9, cy + Math.cos(a) * 9);
  ctx.lineTo(cx + Math.sin(a) * 9, cy - Math.cos(a) * 9);
  ctx.stroke();
  label(ctx, game.weatherLabel, w - 184, 48, 10, '#8fc3e2');

  // Warnings.
  if (plane.stalled) {
    if (Math.floor(game.t * 4) % 2 === 0) {
      label(ctx, 'STALL', w / 2, 108, 30, '#ff5347', 'center');
      ctx.font = `700 30px ${FONT}`;
    }
  }
  if (plane.fuel <= 0.001 && !plane.onGround) label(ctx, 'ENGINE OUT — GLIDE TO A STRIP', w / 2, 140, 16, '#ff9d7a', 'center');
  else if (plane.fuel < 0.18) label(ctx, 'LOW FUEL', w / 2, 140, 14, '#ffb84d', 'center');

  if (game.toast && game.toast.until > game.t) {
    const fade = Math.min(1, (game.toast.until - game.t) / 0.5);
    ctx.globalAlpha = fade;
    label(ctx, game.toast.text, w / 2, 176, 21, '#ffd94d', 'center');
    ctx.globalAlpha = 1;
  }
}

function drawHeadingTape(ctx, w, heading) {
  const deg = ((heading * 180 / Math.PI) % 360 + 360) % 360;
  panel(ctx, w / 2 - 130, 14, 260, 34);
  ctx.save();
  ctx.beginPath();
  ctx.rect(w / 2 - 126, 16, 252, 30);
  ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const tickDeg = Math.round((deg + d) / 5) * 5;
    const x = w / 2 + (tickDeg - deg) * 3.4;
    const norm = ((tickDeg % 360) + 360) % 360;
    ctx.strokeStyle = 'rgba(207,232,247,0.6)';
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x, norm % 15 === 0 ? 32 : 36);
    ctx.stroke();
    if (norm % 45 === 0) label(ctx, names[norm], x, 25, 11, '#ffffff', 'center');
    else if (norm % 15 === 0) label(ctx, `${norm / 10}`, x, 25, 9, '#8fc3e2', 'center');
  }
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 6, 48);
  ctx.lineTo(w / 2 + 6, 48);
  ctx.lineTo(w / 2, 54);
  ctx.closePath();
  ctx.fill();
}

function drawHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  panel(ctx, cx - r - 8, cy - r - 8, (r + 8) * 2, (r + 8) * 2);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 130;
  ctx.fillStyle = '#5ea9dd';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  for (const off of [-30, -15, 15, 30]) {
    ctx.beginPath();
    ctx.moveTo(-14, pitchPx + off);
    ctx.lineTo(14, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy + 5);
  ctx.stroke();
}

function drawMinimap(ctx, w, h, game) {
  const size = 178, x0 = w - size - 14, y0 = h - size - 14;
  panel(ctx, x0, y0, size, size, 0.62);
  const range = 2700;
  const toMap = (x, z) => [x0 + size / 2 + (x / range) * (size / 2), y0 + size / 2 + (z / range) * (size / 2)];
  label(ctx, 'N', x0 + size / 2, y0 + 10, 10, '#8fc3e2', 'center');
  for (const island of game.world.islands) {
    const [ix, iy] = toMap(island.x, island.z);
    ctx.fillStyle = '#4d8f43';
    ctx.beginPath();
    ctx.arc(ix, iy, Math.max(3, (island.radius / range) * (size / 2)), 0, Math.PI * 2);
    ctx.fill();
    if (island.runway) {
      const r = island.runway;
      const [rx, ry] = toMap(r.cx, r.cz);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx - Math.sin(r.heading) * 9, ry + Math.cos(r.heading) * 9);
      ctx.lineTo(rx + Math.sin(r.heading) * 9, ry - Math.cos(r.heading) * 9);
      ctx.stroke();
    }
  }
  game.rings.forEach((ringPt, i) => {
    const [rx, ry] = toMap(ringPt.x, ringPt.z);
    ctx.fillStyle = ringPt.passed ? '#5ae682' : i === game.nextRing ? '#ffd94d' : '#57e6e6';
    ctx.beginPath();
    ctx.arc(rx, ry, i === game.nextRing ? 3.6 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  });
  const [px, py] = toMap(game.plane.x, game.plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4.6, 5);
  ctx.lineTo(0, 2.6);
  ctx.lineTo(-4.6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawObjective(ctx, w, game) {
  const total = game.rings.length;
  const done = game.rings.filter(r => r.passed).length;
  panel(ctx, w / 2 - 150, 58, 300, 40);
  const text = game.state === 'flying'
    ? (done < total ? `RING ${done + 1} OF ${total}` : `ALL RINGS — LAND AT ${game.sortie.finish.name.toUpperCase()}`)
    : game.sortie.name.toUpperCase();
  label(ctx, text, w / 2, 72, 13, '#ffffff', 'center');
  label(ctx, `SCORE ${game.score}`, w / 2, 89, 11, '#ffd94d', 'center');
}

export function drawTitle(ctx, w, h, game) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(6,18,30,0.25)');
  g.addColorStop(0.55, 'rgba(6,18,30,0.45)');
  g.addColorStop(1, 'rgba(6,18,30,0.78)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  label(ctx, 'ISLAND RING RALLY', w / 2, h * 0.2, 54, '#ffffff', 'center');
  ctx.font = `700 54px ${FONT}`;
  label(ctx, 'Thread the rings. Mind the fuel. Grease the landing.', w / 2, h * 0.2 + 44, 17, '#ffd94d', 'center');
  const cardW = 300, gap = 22, totalW = cardW * 3 + gap * 2, x0 = (w - totalW) / 2, y0 = h * 0.42;
  game.world.sorties.forEach((s, i) => {
    const x = x0 + i * (cardW + gap);
    panel(ctx, x, y0, cardW, 168, i === game.menuIndex ? 0.85 : 0.6);
    if (i === game.menuIndex) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y0, cardW, 168, 8);
      ctx.stroke();
    }
    label(ctx, `${s.id}. ${s.name}`, x + 18, y0 + 28, 19, '#ffffff');
    label(ctx, s.brief, x + 18, y0 + 62, 12.5, '#cfe8f7');
    label(ctx, `Weather: ${game.weatherLabels[s.weather]}`, x + 18, y0 + 108, 12, '#8fc3e2');
    label(ctx, `${s.rings.length} rings · par ${s.par}s`, x + 18, y0 + 132, 12, '#8fc3e2');
  });
  label(ctx, 'W/S throttle · ↑/↓ or mouse pitch · ←/→ bank · B brake · P pause · M mute', w / 2, y0 + 205, 14, '#cfe8f7', 'center');
  label(ctx, 'Press 1, 2 or 3 to pick a sortie, Enter to fly', w / 2, y0 + 232, 15, '#ffd94d', 'center');
}

export function drawPanel(ctx, w, h, title, lines, footer) {
  ctx.fillStyle = 'rgba(6,18,30,0.55)';
  ctx.fillRect(0, 0, w, h);
  const pw = 520, ph = 240, x = (w - pw) / 2, y = (h - ph) / 2;
  panel(ctx, x, y, pw, ph, 0.88);
  label(ctx, title, w / 2, y + 42, 26, '#ffffff', 'center');
  ctx.font = `700 26px ${FONT}`;
  lines.forEach((line, i) => label(ctx, line, w / 2, y + 92 + i * 30, 15, i === lines.length - 1 ? '#ffd94d' : '#cfe8f7', 'center'));
  label(ctx, footer, w / 2, y + ph - 28, 13, '#8fc3e2', 'center');
}
