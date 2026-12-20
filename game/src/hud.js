// Flight instruments: speed and altitude tapes, heading ribbon, attitude
// ball, engine/fuel/hull gauges, mission banner, target marker, minimap.
import { headingDegrees, knots, feet, PLANE } from './flight.js';
import { currentLeg, legTarget } from './missions.js';
import { terrainHeight, SITES } from './world.js';

const INK = '#eaf6ff';
const DIM = 'rgba(190,220,240,0.75)';
const AMBER = '#ffb042';
const PANEL = 'rgba(9,20,32,0.62)';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(140,210,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, format, label, warnBelow = null) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const pxPerUnit = h / (step * 4.4);
  const first = Math.floor((value - step * 2.4) / step) * step;
  for (let v = first; v < value + step * 2.6; v += step) {
    if (v < 0) continue;
    const yy = y + h / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = DIM;
    ctx.beginPath(); ctx.moveTo(x + w - 14, yy); ctx.lineTo(x + w - 4, yy); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(format(v), x + w / 2 - 4, yy + 4);
  }
  ctx.restore();
  // Current-value window with a pointer.
  ctx.fillStyle = warnBelow !== null && value < warnBelow ? '#c0392b' : '#0e2c42';
  ctx.strokeStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 3, y + h / 2 - 17, w - 6, 34, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(format(Math.round(value)), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w, y + h / 2 - 8); ctx.lineTo(x + w + 10, y + h / 2); ctx.lineTo(x + w, y + h / 2 + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 7);
}

function headingRibbon(ctx, s, w) {
  const bw = Math.min(460, w * 0.44), x = w / 2 - bw / 2, y = 16;
  panel(ctx, x, y, bw, 46);
  const hdg = headingDegrees(s);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, bw, 46, 10); ctx.clip();
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let deg = Math.floor((hdg - 75) / 5) * 5; deg <= hdg + 75; deg += 5) {
    const shown = ((deg % 360) + 360) % 360;
    const xx = w / 2 + (deg - hdg) * (bw / 150);
    const degLabel = shown;
    if (degLabel % 45 === 0) {
      ctx.fillStyle = degLabel === 0 ? AMBER : INK;
      ctx.fillText(names[degLabel], xx, y + 20);
      ctx.fillRect(xx - 1, y + 26, 2, 12);
    } else if (degLabel % 15 === 0) {
      ctx.fillStyle = DIM;
      ctx.fillText(String(degLabel).padStart(3, '0'), xx, y + 20);
      ctx.fillRect(xx - 0.75, y + 28, 1.5, 8);
    } else {
      ctx.fillStyle = DIM;
      ctx.fillRect(xx - 0.5, y + 32, 1, 5);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, y + 46); ctx.lineTo(w / 2 + 8, y + 46); ctx.lineTo(w / 2, y + 58);
  ctx.closePath(); ctx.fill();
  panel(ctx, w / 2 - 44, y + 58, 88, 32, 7);
  ctx.fillStyle = INK;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, w / 2, y + 81);
}

function attitudeBall(ctx, s, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-s.bank);
  const pitchPx = s.pitch * r * 1.15;
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
  for (const off of [-0.45, -0.22, 0.22, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, pitchPx + off * r);
    ctx.lineTo(r * 0.34, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,210,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}

function gaugeBar(ctx, x, y, w, label, frac, color, text) {
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * Math.min(1, frac)), 11, 5); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 4);
}

function engineCluster(ctx, s, x, y) {
  panel(ctx, x, y, 196, 118);
  ctx.fillStyle = AMBER;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL-9 · TWIN', x + 14, y + 22);
  gaugeBar(ctx, x + 14, y + 44, 168, 'THROTTLE', s.throttle, '#ffb042', `${Math.round(s.throttle * 100)}%`);
  gaugeBar(ctx, x + 14, y + 72, 168, 'FUEL', s.fuel / PLANE.fuelCapacity,
    s.fuel < 22 ? '#ff5040' : '#3ddc97', `${Math.round(s.fuel)}`);
  gaugeBar(ctx, x + 14, y + 100, 168, 'HULL', s.hull / 100,
    s.hull < 40 ? '#ff5040' : '#57b8ff', `${Math.round(s.hull)}%`);
}

let minimapCache = null;
function minimap(ctx, s, mission, x, y, size) {
  panel(ctx, x, y, size, size + 24);
  if (!minimapCache) {
    minimapCache = document.createElement('canvas');
    minimapCache.width = 96; minimapCache.height = 96;
    const mctx = minimapCache.getContext('2d');
    for (let j = 0; j < 96; j++) {
      for (let i = 0; i < 96; i++) {
        const wx = (i / 95 - 0.5) * 17000;
        const wz = (0.5 - j / 95) * 17000 + 2600;
        const h = terrainHeight(wx, wz);
        mctx.fillStyle = h < 1.5 ? '#1d5a6e' : h < 150 ? '#5d8a52' : h < 450 ? '#3f6e4a' : h < 800 ? '#7d5c44' : '#cbb9a8';
        mctx.fillRect(i, j, 1, 1);
      }
    }
  }
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 6, size - 12, size - 12, 8); ctx.clip();
  ctx.drawImage(minimapCache, x + 6, y + 6, size - 12, size - 12);
  const toMap = (wx, wz) => [
    x + 6 + ((wx / 17000) + 0.5) * (size - 12),
    y + 6 + (0.5 - (wz - 2600) / 17000) * (size - 12),
  ];
  for (const site of Object.values(SITES)) {
    const [mx, my] = toMap(site.x, site.z);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  const target = mission ? legTarget(mission) : null;
  if (target) {
    const [mx, my] = toMap(target.x, target.z);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, 7 + Math.sin(s.time * 4) * 1.6, 0, Math.PI * 2); ctx.stroke();
  }
  const [px, py] = toMap(s.x, s.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(s.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CINDER COAST', x + 12, y + size + 16);
  ctx.fillStyle = AMBER;
  ctx.textAlign = 'right';
  ctx.fillText('N ↑', x + size - 12, y + size + 16);
}

function missionBanner(ctx, s, mission, w) {
  if (!mission) return;
  const leg = currentLeg(mission);
  const bw = Math.min(560, w * 0.56);
  const x = w / 2 - bw / 2, y = 108;
  panel(ctx, x, y, bw, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(mission.sortie.title.toUpperCase(), w / 2, y + 21);
  ctx.fillStyle = INK;
  ctx.font = '700 19px system-ui, sans-serif';
  const text = mission.finished
    ? `Sortie complete · ${mission.score} pts · press N for the next`
    : leg.label;
  ctx.fillText(text, w / 2, y + 47);
  // Leg progress pips.
  const total = mission.sortie.legs.length;
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < mission.leg ? '#3ddc97' : i === mission.leg ? AMBER : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(w / 2 + (i - (total - 1) / 2) * 22, y + 58, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (mission.message && s.time < mission.messageUntil) {
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(9,20,32,0.72)';
    const tw = ctx.measureText(mission.message).width;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 16, y + 76, tw + 32, 38, 9); ctx.fill();
    ctx.fillStyle = '#ffe1a8';
    ctx.fillText(mission.message, w / 2, y + 102);
  }
}

export function drawTargetMarker(ctx, camera, s, mission) {
  const target = mission ? legTarget(mission) : null;
  if (!target) return;
  const alt = target.alt ?? 30;
  const p = camera.project(target.x, alt, target.z);
  const dist = Math.hypot(target.x - s.x, target.z - s.z);
  const { w, h } = { w: ctx.canvas.width, h: ctx.canvas.height };
  let mx, my, offscreen = false;
  if (p && p.x > 30 && p.x < w - 30 && p.y > 30 && p.y < h - 30) {
    mx = p.x; my = p.y;
  } else {
    // Clamp an edge arrow toward the target bearing.
    const bearing = Math.atan2(target.x - s.x, target.z - s.z);
    let rel = bearing - s.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    mx = w / 2 + Math.sin(rel) * w * 0.40;
    my = h * 0.42 - Math.cos(rel) * h * 0.10 + (Math.abs(rel) > 2.4 ? h * 0.16 : 0);
    offscreen = true;
  }
  ctx.save();
  ctx.translate(mx, my);
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(13, 0); ctx.lineTo(0, 17); ctx.lineTo(-13, 0);
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `${target.name} · ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`;
  ctx.fillStyle = 'rgba(9,20,32,0.66)';
  const tw = ctx.measureText(label).width;
  ctx.beginPath(); ctx.roundRect(mx - tw / 2 - 9, my + 22, tw + 18, 26, 7); ctx.fill();
  ctx.fillStyle = '#ffe1a8';
  ctx.fillText(label, mx, my + 40);
  if (offscreen) {
    ctx.fillStyle = AMBER;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('▸ turn to target ◂', mx, my - 26);
  }
}

export function drawHud(ctx, s, mission, cameraMode) {
  const { width: w, height: h } = ctx.canvas;
  headingRibbon(ctx, s, w);
  tape(ctx, 26, h * 0.28, 86, h * 0.36, knots(s), 20, (v) => String(v), 'KNOTS', 52);
  tape(ctx, w - 112, h * 0.28, 86, h * 0.36, feet(s), 500, (v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v), 'FEET');
  // Vertical-speed readout under the altitude tape.
  panel(ctx, w - 112, h * 0.64 + 12, 86, 40, 8);
  ctx.fillStyle = DIM;
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CLIMB FT/MIN', w - 69, h * 0.64 + 27);
  ctx.fillStyle = s.vertical < -6 ? '#ff8a70' : INK;
  ctx.font = '800 16px system-ui, sans-serif';
  const fpm = Math.round(s.vertical * 196.85 / 50) * 50;
  ctx.fillText(`${fpm > 0 ? '+' : ''}${fpm}`, w - 69, h * 0.64 + 46);

  attitudeBall(ctx, s, w / 2, h - 108, 62);
  engineCluster(ctx, s, 26, h - 146);
  minimap(ctx, s, mission, w - 196, h - 218, 170);
  missionBanner(ctx, s, mission, w);

  // Score and crate count, top corners.
  panel(ctx, 26, 16, 204, 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('SCORE', 42, 38);
  ctx.fillStyle = INK;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(String(mission ? mission.score : 0), 42, 68);
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`crates aboard: ${s.crates}`, 108, 68);

  panel(ctx, w - 194, 16, 168, 62);
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(cameraMode === 'cockpit' ? 'COCKPIT CAM' : 'CHASE CAM', w - 178, 38);
  ctx.fillStyle = INK;
  ctx.font = '800 19px system-ui, sans-serif';
  const mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}  ·  ${(s.distance / 1000).toFixed(1)} km`, w - 178, 66);

  if (s.stallWarn && Math.sin(s.time * 9) > -0.2) {
    ctx.fillStyle = 'rgba(192,57,43,0.92)';
    ctx.beginPath(); ctx.roundRect(w / 2 - 118, h * 0.30, 236, 46, 9); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL', w / 2, h * 0.30 + 32);
  }
  if (s.fuel < 18 && s.airborne) {
    ctx.fillStyle = AMBER;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — land on Cinder Strip to refuel', w / 2, h * 0.30 + 66);
  }
  if (s.crashed) {
    ctx.fillStyle = 'rgba(20,8,8,0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffb0a0';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE KESTREL IS DOWN', w / 2, h * 0.44);
    ctx.fillStyle = INK;
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.fillText('Press R to fly the sortie again', w / 2, h * 0.44 + 42);
  }
}
