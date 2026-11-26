// config.js — every tuning number for Island Ring Rally in one place.
// Distances are metres, speeds metres/second, angles radians unless a name
// says otherwise. The world is a square of ocean WORLD.size across, centred
// on the origin; x grows east, z grows south, y grows up. Heading 0 points
// north (toward -z) and increases clockwise, like a compass.

export const WORLD = {
  size: 5200,            // ocean square, metres across
  seaLevel: 0,
  ceiling: 900,          // soft ceiling: lift fades out above this
};

export const PLANE = {
  spawnHeading: 0,               // take off toward the north
  minSpeed: 0,
  maxSpeed: 78,                  // ~152 kt at full throttle
  accel: 11,                     // m/s^2 at full throttle along the nose
  dragK: 0.0016,                 // quadratic drag coefficient
  gravity: 9.81,
  stallSpeed: 21,                // below this the wing stops holding the nose up
  liftK: 0.055,                  // climb authority per m/s above stall
  pitchRate: 1.15,               // rad/s of elevator at full deflection
  rollRate: 2.3,                 // rad/s of aileron at full deflection
  maxBank: 1.15,                 // rad of bank the ailerons will hold
  turnK: 1.35,                   // heading change per rad of bank per second at speed
  groundRollFriction: 1.9,       // m/s^2 slowing a rolling plane
  brakeDecel: 6.5,               // m/s^2 with the brakes held
  rotateSpeed: 24,               // speed the nose may lift on the runway
  fuelBurn: 0.011,               // tank fraction per second at full throttle
  fuelIdle: 0.0015,              // tank fraction per second at idle
  tankSize: 1,                   // fuel is kept as a fraction of a full tank
};

export const RING = {
  radius: 26,                    // fly-through hoop radius, metres
  passPoints: 250,
  centerBonus: 150,              // extra for threading the middle of the hoop
};

export const LANDING = {
  perfectSink: 1.2,              // m/s descent at touchdown or gentler
  smoothSink: 2.6,
  firmSink: 4.5,
  maxLandSpeed: 34,              // faster than this on the ground is a crash
  perfectPoints: 600,
  smoothPoints: 400,
  firmPoints: 200,
};

export const CAMERA = {
  distance: 17,                  // metres behind the plane
  height: 5.2,                   // metres above the plane
  lookAhead: 26,                 // metres in front of the plane the camera aims at
  fovDeg: 62,
  rollFollow: 0.55,              // how much of the plane's bank the camera takes
  smoothing: 4.2,                // per-second chase smoothing
};

export const WEATHER = {
  calm:   { gustBase: 1.2, gustSwing: 1.0, gustPeriod: 23, turbulence: 0.05, label: 'Calm sea breeze' },
  breezy: { gustBase: 3.2, gustSwing: 2.4, gustPeriod: 17, turbulence: 0.14, label: 'Fresh trade wind' },
  storm:  { gustBase: 6.5, gustSwing: 5.0, gustPeriod: 11, turbulence: 0.34, label: 'Squall line' },
};
