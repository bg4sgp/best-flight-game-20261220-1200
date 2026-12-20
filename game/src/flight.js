// Flight model for the Kestrel-9 twin-prop floatplane: throttle, lift,
// stall, coordinated turns, fuel burn, hull damage and water/runway landings.
import { terrainHeight, onRunway, SEA_LEVEL } from './world.js';

export const PLANE = {
  name: 'Kestrel-9',
  stallSpeed: 24,        // m/s, below this the wing lets go
  rotateSpeed: 31,
  maxSpeed: 92,
  cruiseSpeed: 64,
  maxClimb: 13,          // m/s at full throttle, light
  fuelCapacity: 100,
  fuelBurn: 0.55,        // units per second at full throttle
};

export function newFlightState() {
  return {
    x: 0, y: 16.2, z: -430,          // parked at the south end of the strip
    heading: 0, pitch: 0, bank: 0,
    speed: 0, throttle: 0, vertical: 0,
    fuel: PLANE.fuelCapacity, hull: 100,
    airborne: false, crashed: false, splashed: false,
    propAngle: 0, time: 0, distance: 0,
    stallWarn: false, gearNote: 'floats down',
    lastTouchdown: null, crates: 2,
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// One physics step. `input` carries pitch/roll/throttle intents in [-1, 1]
// plus brake; events are returned so missions/audio can react without the
// model knowing about either.
export function stepFlight(s, input, dt) {
  const events = [];
  if (s.crashed) return events;
  s.time += dt;

  // Throttle lever moves at a human pace; an empty tank kills the engines.
  s.throttle = clamp(s.throttle + input.throttle * dt * 0.55, 0, 1);
  const power = s.fuel > 0 ? s.throttle : 0;
  s.fuel = Math.max(0, s.fuel - PLANE.fuelBurn * power * dt);
  s.propAngle += dt * (4 + power * 46);

  // Pitch and bank answer faster with airflow, sluggishly when slow.
  // The stick commands a target attitude, so holding a gentle descent
  // on final does not wind the nose ever further down.
  const authority = clamp(s.speed / 46, 0.25, 1.15);
  const targetPitch = input.pitch * 0.52;
  s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 2.4 * authority);
  s.pitch = clamp(s.pitch, -0.62, 0.58);
  const targetBank = input.roll * 1.05;
  s.bank += (targetBank - s.bank) * Math.min(1, dt * (input.roll ? 3.2 : 2.1));

  // Speed: thrust against drag and the gravity bill for climbing.
  const thrust = power * 15.5;
  const drag = 0.0016 * s.speed * s.speed + (s.airborne ? 0 : 0.35);
  const gravityBill = Math.sin(s.pitch) * 9.8 * (s.airborne ? 1 : 0.25);
  s.speed = clamp(s.speed + (thrust - drag - gravityBill) * dt, 0, PLANE.maxSpeed + 26);
  if (input.brake && !s.airborne) s.speed = Math.max(0, s.speed - 13 * dt);

  // Coordinated turn: bank buys heading, steep bank bleeds speed.
  const turnRate = s.airborne ? Math.tan(s.bank) * 9.8 / Math.max(26, s.speed) : s.bank * 0.35;
  s.heading = (s.heading + turnRate * dt + Math.PI * 2) % (Math.PI * 2);
  if (Math.abs(s.bank) > 0.75 && s.airborne) s.speed = Math.max(18, s.speed - 4.5 * dt);

  // Lift, stall and the vertical path.
  const lift = clamp((s.speed - 18) / 26, 0, 1);
  s.stallWarn = s.airborne && s.speed < PLANE.stallSpeed + 4;
  let climb = Math.sin(s.pitch) * s.speed * lift;
  // A wing short of airflow sinks whether the nose is up or down.
  if (s.airborne) climb -= (1 - lift) * 6.5;
  if (s.airborne && s.speed < PLANE.stallSpeed) climb -= (PLANE.stallSpeed - s.speed) * 0.55;
  climb = clamp(climb, -34, PLANE.maxClimb + 8);
  // On the surface the floats/struts hold her down until rotation speed.
  const rotating = s.speed > PLANE.rotateSpeed && s.pitch > 0.05;
  if (!s.airborne && !rotating) climb = Math.min(climb, 0);
  s.vertical += (climb - s.vertical) * Math.min(1, dt * 2.6);

  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  s.x += fx * s.speed * dt;
  s.z += fz * s.speed * dt;
  s.y += s.vertical * dt;
  s.distance += s.speed * dt;

  // Ground contact: runway bench, open water for the floats, or terrain.
  const ground = terrainHeight(s.x, s.z);
  const surface = Math.max(ground, SEA_LEVEL);
  const clearance = 2.2;
  if (s.y <= surface + clearance) {
    const sink = -s.vertical;
    const wasAirborne = s.airborne;
    s.y = surface + clearance;
    if (wasAirborne) {
      const onStrip = onRunway(s.x, s.z) && ground > 8;
      const onWater = ground < 1.5;
      const aligned = Math.abs(Math.sin(s.heading)) < 0.35;
      const gentle = sink < 4.2 && Math.abs(s.bank) < 0.42;
      if ((onStrip && aligned && gentle) || (onWater && sink < 3.4 && Math.abs(s.bank) < 0.3)) {
        s.airborne = false;
        s.splashed = onWater;
        s.lastTouchdown = { sink, speed: s.speed, onStrip, onWater, quality: sink < 1.6 ? 'greased' : 'firm' };
        events.push({ type: 'touchdown', ...s.lastTouchdown });
        if (sink > 2.6) damage(s, (sink - 2.6) * 7, events, 'hard landing');
      } else if (sink > 9 || Math.abs(s.bank) > 0.85 || (!onStrip && !onWater && s.speed > 34)) {
        s.crashed = true;
        s.hull = Math.max(0, s.hull - 68);
        events.push({ type: 'crash', sink, speed: s.speed });
      } else {
        s.airborne = false;
        s.splashed = onWater;
        damage(s, 9 + sink * 3, events, onStrip ? 'rough arrival' : 'terrain scrape');
        events.push({ type: 'touchdown', sink, speed: s.speed, onStrip, onWater, quality: 'rough' });
      }
    }
    s.vertical = 0;
    s.pitch += (0 - s.pitch) * Math.min(1, dt * 4);
    // Rolling resistance, and refuel/repair while stopped on the strip.
    s.speed = Math.max(0, s.speed - (s.splashed ? 3.4 : 1.1) * dt * (power > 0.15 ? 0.25 : 1));
    if (onRunway(s.x, s.z) && s.speed < 1.2) {
      if (s.fuel < PLANE.fuelCapacity) { s.fuel = Math.min(PLANE.fuelCapacity, s.fuel + 9 * dt); events.push({ type: 'refuelling' }); }
      if (s.hull < 100) s.hull = Math.min(100, s.hull + 2.4 * dt);
      if (s.crates < 2) s.crates = 2;
    }
    // Lift off again once the wing is honestly flying.
    if (!s.crashed && s.speed > PLANE.rotateSpeed && s.pitch > 0.06) {
      s.airborne = true;
      s.splashed = false;
      events.push({ type: 'liftoff', speed: s.speed });
    }
  } else if (!s.airborne && s.y > surface + clearance + 1) {
    s.airborne = true;
    s.splashed = false;
    events.push({ type: 'liftoff', speed: s.speed });
  }
  if (s.hull <= 0 && !s.crashed) { s.crashed = true; events.push({ type: 'crash', sink: 0, speed: s.speed }); }
  return events;
}

function damage(s, amount, events, why) {
  s.hull = Math.max(0, s.hull - amount);
  events.push({ type: 'damage', amount, why, hull: s.hull });
}

export function headingDegrees(s) {
  const deg = Math.round(s.heading * 180 / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function knots(s) { return Math.round(s.speed * 1.944); }
export function feet(s) { return Math.round(s.y * 3.281); }
