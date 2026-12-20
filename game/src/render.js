// Chase/cockpit rendering: a projected heightfield archipelago at dawn,
// the Kestrel-9 drawn as layered vector shapes, beacon rings, the strip.
import { terrainHeight, RUNWAY, SITES, CLOUDS, noise2 } from './world.js';

const SKY_TOP = '#274b7d';
const SKY_MID = '#7d86b8';
const HORIZON = '#f2a56b';
const HAZE = [242, 165, 107];

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}

// Dawn palette by elevation band, warmed on sun-facing slopes.
function groundColor(h, slope, x, z, dist) {
  let c;
  if (h < 1.5) {
    const glitter = noise2(x / 90, z / 90);
    c = mix([24, 84, 102], [52, 138, 150], glitter);
    if (glitter > 0.86) c = mix(c, [255, 196, 128], 0.55);
  } else if (h < 7) c = [222, 190, 138];
  else if (h < 150) c = mix([78, 122, 62], [156, 168, 88], noise2(x / 210, z / 210));
  else if (h < 420) c = mix([40, 92, 56], [96, 138, 72], noise2(x / 190, z / 190));
  else if (h < 780) c = mix([110, 84, 66], [148, 106, 78], noise2(x / 200, z / 200));
  else c = mix([168, 148, 140], [226, 214, 204], Math.min(1, (h - 780) / 420));
  const lit = 0.82 + Math.max(-0.3, Math.min(0.42, slope)) ;
  c = [c[0] * lit, c[1] * lit, c[2] * lit];
  const fog = Math.min(0.82, Math.max(0, (dist - 1400) / 8200));
  return css(mix(c, HAZE, fog));
}

export function makeCamera(s, mode, w, h) {
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  const pitchAim = mode === 'cockpit' ? s.pitch * 0.8 : s.pitch * 0.55;
  const back = mode === 'cockpit' ? 0 : 30;
  const up = mode === 'cockpit' ? 2.6 : 9.5;
  const cam = { x: s.x - fx * back, y: s.y + up, z: s.z - fz * back };
  let fwd = { x: fx * Math.cos(pitchAim), y: Math.sin(pitchAim) - (mode === 'cockpit' ? 0.02 : 0.10), z: fz * Math.cos(pitchAim) };
  const fl = Math.hypot(fwd.x, fwd.y, fwd.z);
  fwd = { x: fwd.x / fl, y: fwd.y / fl, z: fwd.z / fl };
  let right = { x: fwd.z, y: 0, z: -fwd.x };
  const rl = Math.hypot(right.x, right.z) || 1;
  right = { x: right.x / rl, y: 0, z: right.z / rl };
  // Roll the whole frame a little with the bank so turns feel flown.
  const roll = -s.bank * (mode === 'cockpit' ? 0.85 : 0.38);
  const upv = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const rightR = { x: right.x * cr + upv.x * sr, y: right.y * cr + upv.y * sr, z: right.z * cr + upv.z * sr };
  const upR = { x: upv.x * cr - right.x * sr, y: upv.y * cr - right.y * sr, z: upv.z * cr - right.z * sr };
  const focal = h * 0.92;
  return {
    cam, fwd, w, h,
    project(x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 2) return null;
      const cx = dx * rightR.x + dy * rightR.y + dz * rightR.z;
      const cy = dx * upR.x + dy * upR.y + dz * upR.z;
      return { x: w / 2 + (cx / cz) * focal, y: h / 2 - (cy / cz) * focal, d: cz, s: focal / cz };
    },
  };
}

function drawSky(ctx, camera, s) {
  const { w, h } = camera;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, SKY_TOP);
  grad.addColorStop(0.42, SKY_MID);
  grad.addColorStop(0.62, HORIZON);
  grad.addColorStop(0.72, '#c97e5a');
  grad.addColorStop(1, '#5d6d7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Low sun in the east, with a warm halo the sea glitter answers.
  const sun = camera.project(s.x + 9000, 620, s.z + 2600);
  if (sun && sun.x > -300 && sun.x < w + 300) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 340);
    halo.addColorStop(0, 'rgba(255,226,170,0.95)');
    halo.addColorStop(0.18, 'rgba(255,190,120,0.55)');
    halo.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.fillStyle = '#ffe9bd';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2); ctx.fill();
  }
  // Faint early stars up top.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173.3 + s.heading * 220) % (w + 40)) - 20;
    const y = (i * 61.7) % (h * 0.3);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

function drawTerrain(ctx, camera, s) {
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  const rx = fz, rz = -fx;
  const rows = [];
  let d = -60;
  while (d < 9800) { rows.push(d); d += d < 300 ? 42 : d < 1200 ? 95 : d < 3600 ? 240 : 520; }
  const cols = 37;
  const grid = rows.map((dist) => {
    const half = Math.abs(dist) * 0.95 + 130;
    const row = [];
    for (let i = 0; i < cols; i++) {
      const lat = (i / (cols - 1) * 2 - 1) * half;
      const x = s.x + fx * dist + rx * lat;
      const z = s.z + fz * dist + rz * lat;
      const ground = terrainHeight(x, z);
      row.push({ x, z, ground, y: Math.max(ground, 0), dist: Math.abs(dist) + Math.abs(lat) * 0.4 });
    }
    return row;
  });
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], e = grid[r + 1][c + 1], f = grid[r + 1][c];
      const pa = camera.project(a.x, a.y, a.z), pb = camera.project(b.x, b.y, b.z);
      const pe = camera.project(e.x, e.y, e.z), pf = camera.project(f.x, f.y, f.z);
      if (!pa || !pb || !pe || !pf) continue;
      const hAvg = (a.ground + b.ground + e.ground + f.ground) / 4;
      const slope = ((b.ground - a.ground) + (e.ground - f.ground)) / 160;
      ctx.fillStyle = groundColor(hAvg, slope, a.x, a.z, a.dist);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pe.x, pe.y); ctx.lineTo(pf.x, pf.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
}

function drawStrip(ctx, camera, s) {
  const seg = 14;
  for (let i = 0; i < seg; i++) {
    const z0 = RUNWAY.z0 + (RUNWAY.z1 - RUNWAY.z0) * i / seg;
    const z1 = RUNWAY.z0 + (RUNWAY.z1 - RUNWAY.z0) * (i + 1) / seg;
    const hw = RUNWAY.halfWidth;
    const pts = [
      camera.project(-hw, 14.4, z0), camera.project(hw, 14.4, z0),
      camera.project(hw, 14.4, z1), camera.project(-hw, 14.4, z1),
    ];
    if (pts.some((p) => !p)) continue;
    poly(ctx, pts, i % 2 ? '#3d4148' : '#43474f');
  }
  // Centreline dashes, threshold bars and amber edge lights.
  ctx.fillStyle = '#f4ead2';
  for (let z = RUNWAY.z0 + 40; z < RUNWAY.z1 - 30; z += 90) {
    const pts = [camera.project(-1.6, 14.7, z), camera.project(1.6, 14.7, z),
      camera.project(1.6, 14.7, z + 42), camera.project(-1.6, 14.7, z + 42)];
    if (pts.every(Boolean)) poly(ctx, pts, '#f4ead2');
  }
  for (const zEdge of [RUNWAY.z0 + 8, RUNWAY.z1 - 8]) {
    for (let i = -3; i <= 3; i++) {
      const pts = [camera.project(i * 7 - 2, 14.7, zEdge), camera.project(i * 7 + 2, 14.7, zEdge),
        camera.project(i * 7 + 2, 14.7, zEdge + 26), camera.project(i * 7 - 2, 14.7, zEdge + 26)];
      if (pts.every(Boolean)) poly(ctx, pts, '#ffffff');
    }
  }
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 95) {
    for (const side of [-1, 1]) {
      const p = camera.project(side * (RUNWAY.halfWidth + 5), 16, z);
      if (!p) continue;
      const r = Math.max(1.4, Math.min(7, p.s * 1.1));
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      glow.addColorStop(0, 'rgba(255,205,110,0.95)');
      glow.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawBuildings(ctx, camera);
}

function box(ctx, camera, x, z, wdt, dep, hgt, base, roof, wall) {
  const y0 = base, y1 = base + hgt;
  const c = [
    [x - wdt / 2, z - dep / 2], [x + wdt / 2, z - dep / 2],
    [x + wdt / 2, z + dep / 2], [x - wdt / 2, z + dep / 2],
  ];
  const top = c.map(([cx, cz]) => camera.project(cx, y1, cz));
  const bot = c.map(([cx, cz]) => camera.project(cx, y0, cz));
  if (top.some((p) => !p) || bot.some((p) => !p)) return;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [bot[i], bot[j], top[j], top[i]], i % 2 ? wall : shade(wall, 0.78));
  }
  poly(ctx, top, roof);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) * f), g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawBuildings(ctx, camera) {
  box(ctx, camera, 95, -180, 64, 90, 22, 14, '#8a4f38', '#d9c9a8');   // hangar
  box(ctx, camera, 88, 60, 30, 30, 16, 14, '#5d6d7a', '#e8ddc4');     // ops hut
  box(ctx, camera, -92, 210, 16, 16, 52, 14, '#33414f', '#cbb894'); // tower
  const beacon = camera.project(-92, 70, 210);
  if (beacon) {
    ctx.fillStyle = 'rgba(120,255,190,0.9)';
    ctx.beginPath(); ctx.arc(beacon.x, beacon.y, Math.max(2, beacon.s * 1.6), 0, Math.PI * 2); ctx.fill();
  }
  // Fuel drums and crates by the apron.
  for (let i = 0; i < 5; i++) box(ctx, camera, 58 + i * 7, -40 + (i % 2) * 8, 4.5, 4.5, 5, 14, '#b8642f', '#cf7a3d');
}

export function drawRing(ctx, camera, site, active, time, s) {
  const radius = 72;
  const pulse = active ? 1 + Math.sin(time * 3.2) * 0.045 : 1;
  // The beacon ring is a holographic gate: it faces the approaching pilot,
  // matching the spherical threading check in missions.js.
  let nx = (s ? s.x : site.x) - site.x, nz = (s ? s.z : site.z + 1) - site.z;
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl; nz /= nl;
  const rx = nz, rz = -nx;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = i / 40 * Math.PI * 2;
    const p = camera.project(
      site.x + rx * Math.cos(a) * radius * pulse,
      site.alt + Math.sin(a) * radius * pulse,
      site.z + rz * Math.cos(a) * radius * pulse,
    );
    if (!p) return;
    pts.push(p);
  }
  const width = Math.max(1.5, Math.min(13, pts[0].s * 5.2));
  ctx.lineJoin = 'round';
  ctx.strokeStyle = active ? 'rgba(255,176,66,0.28)' : 'rgba(140,220,255,0.16)';
  ctx.lineWidth = width * 2.6;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
  ctx.strokeStyle = active ? '#ffb042' : '#8cdcff';
  ctx.lineWidth = width;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
  // Chevron markers at the cardinal points of the ring.
  ctx.fillStyle = active ? '#ffe1a8' : '#cfeeff';
  for (const idx of [0, 10, 20, 30]) {
    const p = pts[idx];
    ctx.beginPath(); ctx.arc(p.x, p.y, width * 0.85, 0, Math.PI * 2); ctx.fill();
  }
  const label = camera.project(site.x, site.alt + radius + 34, site.z);
  if (label && label.d < 6500) {
    ctx.font = `600 ${Math.max(11, Math.min(19, label.s * 15))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,18,28,0.55)';
    const text = site.name.toUpperCase();
    const tw = ctx.measureText(text).width;
    ctx.fillRect(label.x - tw / 2 - 8, label.y - 15, tw + 16, 22);
    ctx.fillStyle = active ? '#ffd9a0' : '#d7f2ff';
    ctx.fillText(text, label.x, label.y);
  }
}

function drawRaft(ctx, camera, time) {
  const site = SITES.raft;
  const hull = [camera.project(site.x - 16, 1, site.z - 5), camera.project(site.x + 16, 1, site.z - 5),
    camera.project(site.x + 12, 4.5, site.z + 5), camera.project(site.x - 12, 4.5, site.z + 5)];
  if (hull.every(Boolean)) poly(ctx, hull, '#7a4a30');
  const mast = camera.project(site.x, 26, site.z);
  const deck = camera.project(site.x, 4, site.z);
  if (mast && deck) {
    ctx.strokeStyle = '#e8ddc4'; ctx.lineWidth = Math.max(1, deck.s * 0.7);
    ctx.beginPath(); ctx.moveTo(deck.x, deck.y); ctx.lineTo(mast.x, mast.y); ctx.stroke();
  }
  // Orange distress flare with a drifting smoke column.
  for (let i = 0; i < 9; i++) {
    const rise = (time * 14 + i * 17) % 150;
    const p = camera.project(site.x + rise * 0.16, 6 + rise, site.z);
    if (!p) continue;
    const r = Math.max(2, p.s * (3 + rise * 0.09));
    ctx.fillStyle = `rgba(255,${140 + i * 8},70,${0.5 - rise / 340})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawClouds(ctx, camera, s) {
  const sorted = CLOUDS
    .map((c) => ({ c, d: Math.hypot(c.x - s.x, c.z - s.z) }))
    .filter((e) => e.d < 15000)
    .sort((a, b) => b.d - a.d);
  for (const { c } of sorted) {
    const p = camera.project(c.x, c.y, c.z);
    if (!p || p.x < -500 || p.x > camera.w + 500) continue;
    const rw = c.r * p.s, rh = rw * 0.30;
    if (rw < 6) continue;
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * rw * 0.34;
      const oy = Math.sin(i * 2.1 + c.shade * 9) * rh * 0.35;
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy, 2, p.x + ox, p.y + oy, rw * 0.42);
      g.addColorStop(0, `rgba(255,236,220,${0.22 + c.shade * 0.14})`);
      g.addColorStop(0.7, 'rgba(250,205,180,0.11)');
      g.addColorStop(1, 'rgba(250,205,180,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, rw * 0.42, rh * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCrates(ctx, camera, crates) {
  for (const c of crates) {
    const p = camera.project(c.x, c.y, c.z);
    if (!p) continue;
    const size = Math.max(3, Math.min(30, p.s * 3.4));
    if (!c.landed) {
      // Parachute canopy above the falling crate.
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.arc(p.x, p.y - size * 1.5, size * 1.15, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - size * 1.1, p.y - size * 1.5); ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x + size * 1.1, p.y - size * 1.5); ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#b8642f';
    ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    ctx.strokeStyle = '#7a3f1c'; ctx.strokeRect(p.x - size / 2, p.y - size / 2, size, size);
  }
}

// The Kestrel-9 from behind and above: cream fuselage, teal cheatline,
// twin nacelles with blurred prop discs, floats on struts, lit nav lights.
export function drawAircraft(ctx, s, w, h, time) {
  const cx = w / 2;
  const cy = h * 0.60 - s.pitch * h * 0.10;
  const scale = Math.min(w, h) / 760;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.bank * 0.72);
  ctx.scale(scale, scale);

  const cream = '#f3e9d2', teal = '#17616b', orange = '#e8763a', dark = '#26313c';

  // Floats and struts first, so the wing sits over them.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = dark; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 26, 26); ctx.lineTo(side * 74, 78);
    ctx.moveTo(side * 96, 8); ctx.lineTo(side * 78, 78);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 72, 0, 98);
    floatGrad.addColorStop(0, '#fdf6e3'); floatGrad.addColorStop(1, '#c9b48c');
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 52, 82); ctx.lineTo(side * 104, 78); ctx.lineTo(side * 116, 88);
    ctx.lineTo(side * 100, 97); ctx.lineTo(side * 58, 96); ctx.closePath(); ctx.fill();
    ctx.fillStyle = orange;
    ctx.fillRect(side > 0 ? 52 : -104, 84, 52, 4);
  }

  // Main wing with slight dihedral and orange tips.
  for (const side of [-1, 1]) {
    const wingGrad = ctx.createLinearGradient(0, -34, 0, 16);
    wingGrad.addColorStop(0, '#fdf6e3'); wingGrad.addColorStop(1, '#d8c49c');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(side * 18, -16);
    ctx.lineTo(side * 238, -40);
    ctx.lineTo(side * 252, -26);
    ctx.lineTo(side * 236, 2);
    ctx.lineTo(side * 30, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = orange;
    ctx.beginPath();
    ctx.moveTo(side * 214, -37); ctx.lineTo(side * 238, -40); ctx.lineTo(side * 252, -26); ctx.lineTo(side * 228, -1);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(38,49,60,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 60, -12); ctx.lineTo(side * 232, -32); ctx.stroke();
    // Aileron hinge line.
    ctx.beginPath(); ctx.moveTo(side * 150, 6); ctx.lineTo(side * 234, -4); ctx.stroke();
  }

  // Engine nacelles and spinning propellers.
  for (const side of [-1, 1]) {
    const nx = side * 108;
    ctx.fillStyle = teal;
    ctx.beginPath(); ctx.ellipse(nx, -8, 25, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(nx, -12, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
    const disc = ctx.createRadialGradient(nx, -14, 4, nx, -14, 52);
    disc.addColorStop(0, 'rgba(30,36,44,0.05)');
    disc.addColorStop(0.82, 'rgba(30,36,44,0.20)');
    disc.addColorStop(1, 'rgba(30,36,44,0.34)');
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.ellipse(nx, -14, 17, 52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(nx, -14);
    ctx.rotate(s.propAngle + (side > 0 ? 0.7 : 0));
    ctx.fillStyle = 'rgba(24,30,38,0.75)';
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.beginPath(); ctx.ellipse(0, -30, 4.6, 24, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = orange;
    ctx.beginPath(); ctx.arc(nx, -14, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage: tapered body, cheatline, cabin windows, glasshouse.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, '#d9c49c'); bodyGrad.addColorStop(0.5, cream); bodyGrad.addColorStop(1, '#cdb488');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-20, -58);
  ctx.quadraticCurveTo(0, -70, 20, -58);
  ctx.quadraticCurveTo(44, -18, 40, 34);
  ctx.quadraticCurveTo(34, 74, 0, 82);
  ctx.quadraticCurveTo(-34, 74, -40, 34);
  ctx.quadraticCurveTo(-44, -18, -20, -58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.moveTo(-41, 16); ctx.quadraticCurveTo(0, 30, 41, 16);
  ctx.lineTo(39, 34); ctx.quadraticCurveTo(0, 48, -39, 34);
  ctx.closePath(); ctx.fill();
  const glass = ctx.createLinearGradient(0, -66, 0, -26);
  glass.addColorStop(0, '#bfe6f2'); glass.addColorStop(1, '#2c5a72');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-19, -56); ctx.quadraticCurveTo(0, -66, 19, -56);
  ctx.quadraticCurveTo(24, -34, 16, -26); ctx.lineTo(-16, -26);
  ctx.quadraticCurveTo(-24, -34, -19, -56);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-8, -48, 5, 11, 0.5, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2c5a72';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(side * (30 - i * 3), -6 + i * 15, 5.5, 7, side * 0.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Registration on the rear fuselage, clear of the tail feathers.
  ctx.fillStyle = dark;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('K-9', 0, 58);

  // Tail: fin with orange flash, stabiliser, blinking beacon.
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.moveTo(-7, 52); ctx.lineTo(0, 6); ctx.lineTo(9, 52); ctx.lineTo(14, 78); ctx.lineTo(-12, 78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = orange;
  ctx.beginPath(); ctx.moveTo(-3, 30); ctx.lineTo(2, 12); ctx.lineTo(6, 44); ctx.lineTo(0, 52); ctx.closePath(); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.moveTo(side * 8, 62); ctx.lineTo(side * 96, 48); ctx.lineTo(side * 102, 58); ctx.lineTo(side * 14, 78);
    ctx.closePath(); ctx.fill();
  }
  if (Math.sin(time * 4.4) > 0.25) {
    ctx.fillStyle = 'rgba(255,70,60,0.95)';
    ctx.beginPath(); ctx.arc(1, 8, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,70,60,0.25)';
    ctx.beginPath(); ctx.arc(1, 8, 13, 0, Math.PI * 2); ctx.fill();
  }
  // Navigation lights: red port, green starboard.
  ctx.fillStyle = '#ff5040';
  ctx.beginPath(); ctx.arc(-248, -28, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3dff8a';
  ctx.beginPath(); ctx.arc(248, -28, 5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

export function drawCockpitFrame(ctx, s, w, h) {
  // Glareshield, pillars and the nose, so cockpit view still shows an aircraft.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, h * 0.80);
  ctx.quadraticCurveTo(w * 0.5, h * 0.70, w, h * 0.80);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b3947';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.80);
  ctx.quadraticCurveTo(w * 0.5, h * 0.70, w, h * 0.80);
  ctx.lineTo(w, h * 0.835);
  ctx.quadraticCurveTo(w * 0.5, h * 0.735, 0, h * 0.835);
  ctx.closePath(); ctx.fill();
  // Nose cowl ahead of the windscreen.
  const nose = ctx.createLinearGradient(0, h * 0.66, 0, h * 0.80);
  nose.addColorStop(0, '#f3e9d2'); nose.addColorStop(1, '#c9b48c');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(w * 0.435, h * 0.795);
  ctx.quadraticCurveTo(w * 0.5, h * 0.685, w * 0.565, h * 0.795);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17616b';
  ctx.beginPath();
  ctx.moveTo(w * 0.488, h * 0.795);
  ctx.quadraticCurveTo(w * 0.5, h * 0.70, w * 0.512, h * 0.795);
  ctx.closePath(); ctx.fill();
  // Pillars, slim enough to keep the coast in view.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.032, 0); ctx.lineTo(w * 0.085, h * 0.82); ctx.lineTo(0, h * 0.86); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w * 0.968, 0); ctx.lineTo(w * 0.915, h * 0.82); ctx.lineTo(w, h * 0.86); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.045);
}

export function renderScene(ctx, s, mission, cameraMode, time) {
  const { width: w, height: h } = ctx.canvas;
  const camera = makeCamera(s, cameraMode, w, h);
  drawSky(ctx, camera, s);
  drawTerrain(ctx, camera, s);
  drawStrip(ctx, camera, s);
  drawRaft(ctx, camera, time);
  const leg = mission && !mission.finished ? mission.sortie.legs[mission.leg] : null;
  for (const key of ['westBeacon', 'eastBeacon', 'clinic', 'summit']) {
    const active = leg && leg.kind === 'ring' && leg.site === key;
    drawRing(ctx, camera, SITES[key], active, time, s);
  }
  if (mission) drawCrates(ctx, camera, mission.cratesDropped);
  drawClouds(ctx, camera, s);
  if (cameraMode === 'cockpit') drawCockpitFrame(ctx, s, w, h);
  else drawAircraft(ctx, s, w, h, time);
  return camera;
}
