// Cinder Coast Airlift — boot, game loop, screens and screenshot scenes.
// You fly the Kestrel-9 floatplane on rescue sorties over a dawn archipelago.
import { newFlightState, stepFlight } from './flight.js';
import { newMissionState, updateMission, dropCrate, stepCrates, SORTIES } from './missions.js';
import { renderScene } from './render.js';
import { drawHud, drawTargetMarker } from './hud.js';
import { createInput, CONTROL_HELP } from './input.js';
import { createAudio } from './audio.js';

addEventListener('error', (e) => {
  const box = document.getElementById('fallback');
  if (box) { box.style.zIndex = '5'; box.querySelector('p').textContent = `Something failed to start: ${e.message}`; }
});

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

let flight = newFlightState();
let mission = newMissionState(0);
let cameraMode = 'chase';
let screen = 'title'; // title | flying
let stallHornAt = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize);
resize();

function restart(sortieIndex) {
  flight = newFlightState();
  mission = newMissionState(sortieIndex);
  screen = 'flying';
}

function handleFlightEvents(events) {
  for (const e of events) {
    if (e.type === 'touchdown') {
      audio.thud();
      if (e.onWater) audio.splash();
      mission.message = e.quality === 'greased'
        ? `Greased it on · sink ${e.sink.toFixed(1)} m/s`
        : e.quality === 'firm'
          ? `Firm arrival on the ${e.onStrip ? 'strip' : 'water'}`
          : 'Rough arrival — the hull felt that';
      mission.messageUntil = flight.time + 4;
    }
    if (e.type === 'crash') audio.thud();
    if (e.type === 'damage') {
      mission.message = `${e.why} · hull ${Math.round(e.hull)}%`;
      mission.messageUntil = flight.time + 4;
    }
  }
}

function step(dt) {
  if (input.take('KeyC')) cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
  if (input.take('KeyM')) audio.toggleMute();
  if (input.take('KeyR')) { restart(mission.sortieIndex); return; }
  if (input.take('KeyN')) { restart((mission.sortieIndex + 1) % SORTIES.length); return; }
  if (input.take('Space')) {
    const crate = dropCrate(mission, flight);
    if (crate) {
      mission.message = 'Crate away — watch the splash';
      mission.messageUntil = flight.time + 3;
    }
  }
  const events = stepFlight(flight, input.intent(), dt);
  handleFlightEvents(events);
  const missionEvent = updateMission(mission, flight, events);
  const crateEvent = stepCrates(mission, flight, dt);
  for (const e of [missionEvent, crateEvent]) {
    if (!e) continue;
    if (e.type === 'leg-complete') { if (e.finished) audio.fanfare(); else audio.chime(); }
    if (e.type === 'drop-missed') audio.splash();
  }
  if (flight.stallWarn && flight.time - stallHornAt > 0.9) {
    stallHornAt = flight.time;
    audio.stallHorn();
  }
  audio.update(flight.throttle, flight.speed, flight.airborne);
}

function drawTitle() {
  // The title sits over the live scene: the Kestrel parked at dawn.
  const { width: w, height: h } = canvas;
  const camera = renderScene(ctx, flight, mission, 'chase', 2.4);
  drawTargetMarker(ctx, camera, flight, mission);
  ctx.fillStyle = 'rgba(7,16,28,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb042';
  ctx.font = `800 ${Math.round(h * 0.026)}px system-ui, sans-serif`;
  ctx.fillText('DAWN RESCUE SERVICE · EST. FIRST LIGHT', w / 2, h * 0.16);
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `900 ${Math.round(h * 0.098)}px Georgia, serif`;
  ctx.fillText('Cinder Coast Airlift', w / 2, h * 0.27);
  ctx.font = `600 ${Math.round(h * 0.028)}px system-ui, sans-serif`;
  ctx.fillStyle = '#d7ecff';
  ctx.fillText('Fly the Kestrel-9 floatplane: thread beacon rings, drop crates to a raft,', w / 2, h * 0.335);
  ctx.fillText('carry serum over volcanic islets — and mind the fuel gauge.', w / 2, h * 0.372);

  const bw = Math.min(620, w * 0.62), bx = w / 2 - bw / 2, by = h * 0.42;
  ctx.fillStyle = 'rgba(9,20,32,0.78)';
  ctx.strokeStyle = 'rgba(140,210,255,0.4)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, h * 0.30, 14); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(h * 0.024)}px system-ui, sans-serif`;
  CONTROL_HELP.forEach(([key, what], i) => {
    const col = i < 5 ? 0 : 1;
    const row = i % 5;
    const x = bx + 34 + col * bw * 0.52;
    const y = by + 42 + row * h * 0.05;
    ctx.fillStyle = '#ffb042';
    ctx.fillText(key, x, y);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(what, x + bw * 0.20, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3ddc97';
  ctx.font = `900 ${Math.round(h * 0.036)}px system-ui, sans-serif`;
  ctx.fillText('Press ENTER to start Sortie 1 · Dawn Patrol', w / 2, h * 0.80);
  ctx.fillStyle = 'rgba(215,236,255,0.8)';
  ctx.font = `600 ${Math.round(h * 0.022)}px system-ui, sans-serif`;
  ctx.fillText('Take off north from Cinder Strip · land on the strip or the sea · refuel stopped on the strip', w / 2, h * 0.845);
}

function draw() {
  if (screen === 'title') { drawTitle(); return; }
  const camera = renderScene(ctx, flight, mission, cameraMode, flight.time);
  drawTargetMarker(ctx, camera, flight, mission);
  drawHud(ctx, flight, mission, cameraMode);
}

// Deterministic scenes for the entry screenshots (?shot=1..4): the same
// renderer and HUD, posed mid-sortie, clock frozen.
function poseShot(n) {
  screen = 'flying';
  if (n === 1) {
    mission = newMissionState(0); mission.leg = 2; mission.score = 350;
    Object.assign(flight, {
      x: 2280, y: 748, z: 3980, heading: 0.72, pitch: 0.05, bank: -0.20,
      speed: 63, throttle: 0.78, vertical: 2.1, fuel: 81, hull: 100,
      airborne: true, time: 148, distance: 9100, propAngle: 2.2,
    });
    mission.message = '+250 · West Beacon threaded';
    mission.messageUntil = 999;
  } else if (n === 2) {
    mission = newMissionState(0); mission.leg = 3; mission.score = 600;
    Object.assign(flight, {
      x: 10, y: 68, z: -940, heading: 0.012, pitch: -0.07, bank: 0.05,
      speed: 41, throttle: 0.34, vertical: -2.4, fuel: 64, hull: 96,
      airborne: true, time: 312, distance: 18900, propAngle: 4.1,
    });
    mission.message = 'Final approach · floats down, sink gentle';
    mission.messageUntil = 999;
  } else if (n === 3) {
    cameraMode = 'cockpit';
    mission = newMissionState(2); mission.leg = 1; mission.score = 100;
    Object.assign(flight, {
      x: -3920, y: 392, z: 1520, heading: -1.76, pitch: 0.03, bank: 0.16,
      speed: 58, throttle: 0.72, vertical: 1.2, fuel: 88, hull: 100,
      airborne: true, time: 96, distance: 5400, propAngle: 1.3,
    });
    mission.message = 'Serum aboard · Tern Clinic ahead';
    mission.messageUntil = 999;
  } else {
    mission = newMissionState(1); mission.leg = 1; mission.score = 100;
    Object.assign(flight, {
      x: 1180, y: 168, z: 2080, heading: 1.02, pitch: -0.02, bank: 0.24,
      speed: 39, throttle: 0.55, vertical: -0.8, fuel: 73, hull: 100,
      airborne: true, time: 187, distance: 11200, propAngle: 5.0, crates: 1,
    });
    mission.cratesDropped.push({
      x: 1391, y: 104, z: 2312, vx: 26, vz: 15, vy: -9, landed: false, scored: false,
    });
    mission.message = 'Crate away — watch the splash';
    mission.messageUntil = 999;
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  poseShot(Number(shot));
  draw();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (screen === 'title') {
      if (input.take('Enter') || input.take('Space')) {
        audio.unlock();
        restart(0);
      }
      input.clearPressed();
    } else {
      step(dt);
    }
    draw();
    requestAnimationFrame(frame);
  };
  addEventListener('pointerdown', () => audio.unlock(), { once: true });
  requestAnimationFrame(frame);
}
