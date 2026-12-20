// Cinder Coast: a dawn archipelago of volcanic islets, one airstrip, open sea.
// The world is a pure height function, so physics, rendering and the minimap
// all read the same ground and nothing is ever loaded from disk.

export const SEA_LEVEL = 0;

// Volcanic cones: centre, radius, summit height, and a "cinder" tint shift.
const CONES = [
  { x: -2600, z: 3400, r: 2100, h: 640, tint: 0.10 },
  { x: 3100, z: 5200, r: 2600, h: 880, tint: -0.06 },
  { x: -5200, z: 900, r: 2400, h: 520, tint: 0.04 },
  { x: 5600, z: -600, r: 1900, h: 430, tint: 0.14 },
  { x: 900, z: 9800, r: 3400, h: 1150, tint: -0.10 },
  { x: -6800, z: 7200, r: 3000, h: 760, tint: 0.0 },
  { x: 7200, z: 8600, r: 2800, h: 690, tint: 0.08 },
  { x: -1800, z: -4600, r: 2200, h: 380, tint: 0.16 },
  { x: 4200, z: -5200, r: 2600, h: 560, tint: -0.04 },
  { x: 0, z: 15000, r: 5200, h: 1400, tint: -0.14 },
];

// The home strip sits on a low apron island just south of the big cones.
export const RUNWAY = { x: 0, z0: -520, z1: 620, halfWidth: 26, heading: 0 };
const APRON = { x: 0, z: 60, r: 1500, h: 46 };

function smoothstep(a, b, t) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Deterministic value noise from integer lattice points; no Math.random, so
// the coast is identical on every load and in every screenshot.
function lattice(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz), b = lattice(ix + 1, iz);
  const c = lattice(ix, iz + 1), d = lattice(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function coneHeight(cone, x, z) {
  const dx = x - cone.x, dz = z - cone.z;
  const d = Math.sqrt(dx * dx + dz * dz) / cone.r;
  if (d >= 1.35) return 0;
  const fall = Math.max(0, 1 - d * d);
  const ridged = 0.72 + 0.55 * noise2(x / 420 + cone.x * 0.001, z / 420);
  return cone.h * fall * fall * ridged - 26 * smoothstep(0.85, 1.35, d);
}

// Ground elevation in metres. Sea is 0; the strip apron is flattened so the
// runway is landable, and a shallow shelf rings every island for the floats.
export function terrainHeight(x, z) {
  let h = -34;
  for (const cone of CONES) h = Math.max(h, coneHeight(cone, x, z));
  const adx = x - APRON.x, adz = z - APRON.z;
  const ad = Math.sqrt(adx * adx + adz * adz) / APRON.r;
  if (ad < 1.4) {
    const apron = APRON.h * Math.max(0, 1 - ad * ad) - 20 * smoothstep(0.9, 1.4, ad);
    h = Math.max(h, apron);
  }
  // Flatten the strip and its shoulders into a level bench at 14 m.
  const bench = smoothstep(240, 90, Math.abs(x - RUNWAY.x)) *
    smoothstep(980, 760, Math.abs(z - 50));
  if (bench > 0) h = h * (1 - bench) + 14 * bench;
  if (h > 4) h += (noise2(x / 150, z / 150) - 0.5) * Math.min(26, h * 0.08) * (1 - bench);
  return h;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}

export function groundKind(x, z, h) {
  if (onRunway(x, z)) return 'runway';
  if (h < 1.5) return 'sea';
  if (h < 7) return 'sand';
  if (h < 150) return 'scrub';
  if (h < 420) return 'forest';
  if (h < 780) return 'cinder';
  return 'ashcap';
}

// Beacon gates and rescue sites the missions fly between.
export const SITES = {
  strip: { x: 0, z: 40, name: 'Cinder Strip' },
  westBeacon: { x: -2350, z: 3050, alt: 520, name: 'West Beacon' },
  eastBeacon: { x: 2950, z: 4750, alt: 760, name: 'East Beacon' },
  raft: { x: 1750, z: 2350, name: 'Fishing raft K-7' },
  clinic: { x: -5200, z: 1250, alt: 300, name: 'Tern Clinic' },
  lighthouse: { x: 5450, z: -350, alt: 340, name: 'Gull Light' },
  summit: { x: 900, z: 9650, alt: 1330, name: 'Mount Vesper' },
};

// Fixed cloud field, seeded once: positions the renderer billboards.
export const CLOUDS = (() => {
  const list = [];
  let seed = 1234567;
  const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 90; i++) {
    list.push({
      x: (next() - 0.5) * 24000,
      z: (next() - 0.5) * 24000 + 4000,
      y: 980 + next() * 820,
      r: 240 + next() * 540,
      shade: next(),
    });
  }
  return list;
})();
