// Three sorties over the Cinder Coast, each teaching a different discipline:
// beacon threading, a supply drop to a raft, then a clinic run and home.
import { SITES } from './world.js';

export const SORTIES = [
  {
    id: 'dawn-patrol',
    title: 'Sortie 1 · Dawn Patrol',
    brief: 'Take off north, thread the West and East beacon rings, then land back on Cinder Strip.',
    legs: [
      { kind: 'takeoff', label: 'Take off from Cinder Strip', points: 100 },
      { kind: 'ring', site: 'westBeacon', label: 'Thread the West Beacon ring', points: 250 },
      { kind: 'ring', site: 'eastBeacon', label: 'Thread the East Beacon ring', points: 250 },
      { kind: 'land-strip', label: 'Land on Cinder Strip and stop', points: 300 },
    ],
  },
  {
    id: 'raft-drop',
    title: 'Sortie 2 · Raft K-7',
    brief: 'A fishing raft is taking water east of the strip. Drop a supply crate within 150 m of its flare (Space), slow and low, then come home.',
    legs: [
      { kind: 'takeoff', label: 'Take off from Cinder Strip', points: 100 },
      { kind: 'drop', site: 'raft', label: 'Drop a crate by raft K-7 (Space)', points: 450 },
      { kind: 'land-strip', label: 'Land on Cinder Strip and stop', points: 300 },
    ],
  },
  {
    id: 'clinic-run',
    title: 'Sortie 3 · Tern Clinic',
    brief: 'Carry serum west to the Tern Clinic ring, climb past Mount Vesper, and bring the Kestrel home before the tanks run dry.',
    legs: [
      { kind: 'takeoff', label: 'Take off from Cinder Strip', points: 100 },
      { kind: 'ring', site: 'clinic', label: 'Thread the Tern Clinic ring', points: 300 },
      { kind: 'ring', site: 'summit', label: 'Clear the Mount Vesper ring', points: 400 },
      { kind: 'land-strip', label: 'Land on Cinder Strip and stop', points: 350 },
    ],
  },
];

export function newMissionState(sortieIndex) {
  return {
    sortie: SORTIES[sortieIndex % SORTIES.length],
    sortieIndex,
    leg: 0,
    score: 0,
    startedAt: 0,
    finished: false,
    message: '',
    messageUntil: 0,
    cratesDropped: [],
  };
}

export function currentLeg(m) {
  return m.finished ? null : m.sortie.legs[m.leg];
}

// Rough par times, shown in the brief so a clean run has something to chase.
export const PAR_SECONDS = { 'dawn-patrol': 420, 'raft-drop': 300, 'clinic-run': 540 };

export function legTarget(m) {
  const leg = currentLeg(m);
  if (!leg) return null;
  if (leg.kind === 'ring' || leg.kind === 'drop') return SITES[leg.site];
  if (leg.kind === 'land-strip') return SITES.strip;
  return null;
}

function say(m, text, now, holdSeconds = 4) {
  m.message = text;
  m.messageUntil = now + holdSeconds;
}

function completeLeg(m, s, bonusNote) {
  const leg = currentLeg(m);
  if (!leg) return null;
  // Fuel and hull left in the tanks are worth points on the final landing.
  let points = leg.points;
  if (leg.kind === 'land-strip') points += Math.round(s.fuel * 1.5 + s.hull * 1.2);
  m.score += points;
  m.leg += 1;
  const done = m.leg >= m.sortie.legs.length;
  if (done) {
    m.finished = true;
    say(m, `Sortie complete · ${m.score} pts${bonusNote ? ' · ' + bonusNote : ''}`, s.time, 9);
  } else {
    say(m, `+${points} · ${currentLeg(m).label}`, s.time, 4.5);
  }
  return { type: 'leg-complete', points, finished: done };
}

// Advance the mission from flight events and the plane's position.
// Returns an event for audio/score popups, or null.
export function updateMission(m, s, flightEvents) {
  if (m.finished) return null;
  const leg = currentLeg(m);
  for (const e of flightEvents) {
    if (e.type === 'liftoff' && leg.kind === 'takeoff') return completeLeg(m, s);
    if (e.type === 'touchdown' && leg.kind === 'land-strip' && e.onStrip) {
      m.pendingLanding = true;
    }
    if (e.type === 'crash') say(m, 'The Kestrel is down. Press R to try the sortie again.', s.time, 8);
  }
  if (leg.kind === 'land-strip' && m.pendingLanding && !s.airborne && s.speed < 1.5) {
    m.pendingLanding = false;
    return completeLeg(m, s, 'tanks and hull counted');
  }
  if (leg.kind === 'ring') {
    const site = SITES[leg.site];
    const dx = s.x - site.x, dz = s.z - site.z, dy = s.y - site.alt;
    if (s.airborne && dx * dx + dz * dz < 95 * 95 && Math.abs(dy) < 85) {
      return completeLeg(m, s);
    }
  }
  return null;
}

// A dropped crate falls with the plane's forward speed; where it splashes
// decides the drop leg. Called from main when the pilot presses Space.
export function dropCrate(m, s) {
  if (s.crates <= 0 || !s.airborne) return null;
  s.crates -= 1;
  const crate = {
    x: s.x, y: s.y - 3, z: s.z,
    vx: Math.sin(s.heading) * s.speed * 0.82,
    vz: Math.cos(s.heading) * s.speed * 0.82,
    vy: s.vertical,
    landed: false, scored: false,
  };
  m.cratesDropped.push(crate);
  return crate;
}

export function stepCrates(m, s, dt) {
  let event = null;
  for (const c of m.cratesDropped) {
    if (c.landed) continue;
    // The crate falls under a parachute: brisk descent, quick drift decay,
    // so a pilot who leads the raft by a few seconds can judge the splash.
    c.vy = Math.max(-14, c.vy - 9.8 * dt);
    c.vx *= (1 - 0.45 * dt); c.vz *= (1 - 0.45 * dt);
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    if (c.y <= 1) {
      c.y = 1; c.landed = true;
      const leg = currentLeg(m);
      if (leg && leg.kind === 'drop' && !c.scored) {
        const site = SITES[leg.site];
        const dist = Math.hypot(c.x - site.x, c.z - site.z);
        c.scored = true;
        if (dist <= 150) {
          event = completeLeg(m, s, `crate ${Math.round(dist)} m from the flare`);
        } else {
          say(m, `Crate splashed ${Math.round(dist)} m from the raft — ${s.crates} left.`, s.time, 5);
          event = { type: 'drop-missed', dist };
        }
      }
    }
  }
  return event;
}
