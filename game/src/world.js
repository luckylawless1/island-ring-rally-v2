// world.js — grows the archipelago from a seed: four islands with beaches and
// palm trees, three grass-and-tarmac airstrips, a lighthouse rock, drifting
// clouds, and the three sortie courses (ring layouts, weather, briefings).
// Everything the physics and the renderer need to know about the place lives
// here; nothing in this file draws or flies.

import { makeRng, randRange } from './random.js';

// One island: a rim of points around a centre, a flat top, one optional
// runway strip laid across the top, palms scattered clear of the strip.
function makeIsland(rng, spec) {
  const rim = [];
  const points = 16;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = spec.radius * randRange(rng, 0.82, 1.12);
    rim.push({ x: spec.x + Math.cos(a) * r, z: spec.z + Math.sin(a) * r, a });
  }
  const island = {
    name: spec.name,
    x: spec.x, z: spec.z,
    radius: spec.radius,
    height: spec.height,
    rim,
    runway: null,
    palms: [],
    huts: [],
  };
  if (spec.runway) {
    island.runway = {
      island,
      cx: spec.x + (spec.runway.dx || 0),
      cz: spec.z + (spec.runway.dz || 0),
      y: spec.height + 0.06,
      heading: spec.runway.heading,
      length: spec.runway.length,
      width: spec.runway.width,
      name: spec.runway.name,
    };
  }
  const palmCount = Math.round(spec.radius / 16);
  for (let i = 0; i < palmCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = spec.radius * Math.sqrt(rng()) * 0.86;
    const x = spec.x + Math.cos(a) * r;
    const z = spec.z + Math.sin(a) * r;
    if (island.runway && distanceToRunway(island.runway, x, z) < island.runway.width * 0.9) continue;
    island.palms.push({ x, z, y: spec.height, lean: randRange(rng, -0.16, 0.16), size: randRange(rng, 0.8, 1.3) });
  }
  return island;
}

// Distance from a point to a runway's centreline segment (for keeping palms
// and huts off the strip, and for judging landings).
export function distanceToRunway(runway, x, z) {
  const dx = Math.sin(runway.heading), dz = -Math.cos(runway.heading);
  const along = (x - runway.cx) * dx + (z - runway.cz) * dz;
  const clamped = Math.max(-runway.length / 2, Math.min(runway.length / 2, along));
  const px = runway.cx + dx * clamped, pz = runway.cz + dz * clamped;
  return Math.hypot(x - px, z - pz);
}

// Along-strip and across-strip coordinates of a point, in the runway's own
// frame: along is metres from the centre toward the landing heading.
export function runwayFrame(runway, x, z) {
  const dx = Math.sin(runway.heading), dz = -Math.cos(runway.heading);
  return {
    along: (x - runway.cx) * dx + (z - runway.cz) * dz,
    across: (x - runway.cx) * dz - (z - runway.cz) * dx,
  };
}

function pointInIsland(island, x, z) {
  // Even-odd ray cast against the rim polygon.
  let inside = false;
  const rim = island.rim;
  for (let i = 0, j = rim.length - 1; i < rim.length; j = i++) {
    const xi = rim[i].x, zi = rim[i].z, xj = rim[j].x, zj = rim[j].z;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// The ground under a point: an island top, or the sea.
export function groundHeightAt(world, x, z) {
  for (const island of world.islands) {
    const d = Math.hypot(x - island.x, z - island.z);
    if (d < island.radius * 1.25 && pointInIsland(island, x, z)) return island.height;
  }
  return 0;
}

export function runwayAt(world, x, z) {
  for (const runway of world.runways) {
    const f = runwayFrame(runway, x, z);
    if (Math.abs(f.along) <= runway.length / 2 && Math.abs(f.across) <= runway.width / 2) return runway;
  }
  return null;
}

function ring(x, y, z, heading) {
  return { x, y, z, heading, passed: false };
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const home = makeIsland(rng, {
    name: 'Kestrel Cay', x: 0, z: 950, radius: 430, height: 14,
    runway: { heading: 0, length: 640, width: 46, name: 'Kestrel Cay Strip' },
  });
  const palm = makeIsland(rng, {
    name: 'Palm Atoll', x: -1300, z: -300, radius: 340, height: 11,
    runway: { heading: -0.55, length: 520, width: 42, name: 'Palm Atoll Strip' },
  });
  const turtle = makeIsland(rng, {
    name: 'Turtle Rock', x: 1200, z: -850, radius: 300, height: 20,
  });
  const reef = makeIsland(rng, {
    name: 'North Reef', x: 200, z: -1800, radius: 270, height: 9,
    runway: { heading: 0.45, length: 480, width: 40, name: 'North Reef Strip' },
  });
  const islands = [home, palm, turtle, reef];

  // A few harbour huts on Kestrel Cay, east of the strip.
  for (let i = 0; i < 5; i++) {
    home.huts.push({
      x: 120 + i * 34, z: 830 + (i % 2) * 46, y: home.height,
      w: 22, d: 16, h: 9 + (i % 3) * 2, rot: 0.2 * i,
      color: ['#e8e3d5', '#d9e6ee', '#f2dfc2', '#e5d5e8', '#dcead2'][i],
    });
  }

  const lighthouse = { x: turtle.x + 40, z: turtle.z - 30, baseY: turtle.height, height: 34 };

  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: randRange(rng, -2600, 2600), z: randRange(rng, -2600, 2600),
      y: randRange(rng, 260, 520), scale: randRange(rng, 60, 150),
      drift: randRange(rng, 1.5, 4),
    });
  }

  const sorties = [
    {
      id: 1, name: 'Coral Circuit', weather: 'calm', par: 150,
      brief: 'Six rings around Kestrel Cay, then land back on the home strip.',
      start: home.runway, finish: home.runway,
      rings: [
        ring(0, 95, 250, 0), ring(-320, 130, -260, -0.6), ring(-90, 170, -780, -2.6),
        ring(430, 140, -420, 2.4), ring(430, 105, 260, 1.4), ring(120, 80, 700, 2.9),
      ],
    },
    {
      id: 2, name: 'Two-Island Hop', weather: 'breezy', par: 260,
      brief: 'Cross the channel to Palm Atoll through seven rings and land on its strip.',
      start: home.runway, finish: palm.runway,
      rings: [
        ring(-160, 110, 240, -0.3), ring(-560, 150, -60, -0.9), ring(-880, 120, 260, -2.2),
        ring(-1180, 180, -40, -1.2), ring(-980, 90, -560, 0.9), ring(-1420, 130, -640, 2.2),
        ring(-1150, 85, -330, 2.6),
      ],
    },
    {
      id: 3, name: 'Squall Run', weather: 'storm', par: 340,
      brief: 'Nine rings past Turtle Rock and North Reef in a squall, then home if you can.',
      start: home.runway, finish: home.runway,
      rings: [
        ring(180, 120, 180, 0.4), ring(760, 190, -260, 1.0), ring(1230, 150, -700, 1.6),
        ring(1050, 210, -1250, 2.8), ring(480, 160, -1620, -2.6), ring(120, 120, -1330, -2.9),
        ring(-360, 180, -1050, -2.2), ring(-260, 100, -360, -1.4), ring(90, 85, 420, 2.95),
      ],
    },
  ];

  return {
    islands,
    runways: islands.filter(i => i.runway).map(i => i.runway),
    lighthouse,
    clouds,
    sorties,
  };
}
