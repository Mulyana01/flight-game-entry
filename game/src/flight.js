// The flight model: one small state machine the renderer only reads.
// States: 'title' (attract flight), 'flying', 'crashed' (brief), 'over'.

import { FLIGHT, RING } from './config.js';
import { clamp } from './random.js';
import { groundHeight, ringAt } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_OVER = 4;

export function createFlight(seed) {
  return {
    seed,
    screen: 'title',
    time: 0,
    dist: 0,               // metres flown along the route
    x: -215,               // lateral metres (west is negative)
    alt: FLIGHT.startAlt,
    speed: FLIGHT.startSpeed,
    throttle: 0.72,
    pitch: 0,              // smoothed pitch input, -1..1
    roll: 0,               // smoothed roll input, -1..1
    heading: 0,            // degrees, 0 = north along the route
    score: 0,
    best: 0,
    ringsHit: 0,
    nextRing: 0,           // index of the ring ahead
    lives: 3,
    invulnerable: 0,
    stall: false,
    lastEvent: 0,
    popup: null,           // { text, t } floating score note
    flash: 0,              // red crash flash, seconds remaining
  };
}

export function startRun(f) {
  const keepBest = f.best;
  Object.assign(f, createFlight(f.seed));
  f.best = keepBest;
  f.screen = 'flying';
}

/**
 * Advance the flight by dt seconds. `ctl` is { pitch, roll, throttleDelta }
 * with pitch/roll in -1..1. Returns the event flags raised this step.
 */
export function stepFlight(f, dt, ctl) {
  let events = 0;
  f.time += dt;
  if (f.popup && (f.popup.t -= dt) <= 0) f.popup = null;
  if (f.flash > 0) f.flash -= dt;
  if (f.screen !== 'flying' && f.screen !== 'title') return events;

  // Smooth the controls so the plane feels like it has weight.
  f.pitch += (clamp(ctl.pitch, -1, 1) - f.pitch) * Math.min(1, dt * 5.5);
  f.roll += (clamp(ctl.roll, -1, 1) - f.roll) * Math.min(1, dt * 4.5);
  f.throttle = clamp(f.throttle + (ctl.throttleDelta || 0) * dt, 0, 1);

  // Speed: throttle against drag; diving trades height for speed.
  const accel = f.throttle * FLIGHT.throttleAccel - f.speed * f.speed * FLIGHT.drag * 0.01 - f.pitch * 7;
  f.speed = clamp(f.speed + accel * dt, FLIGHT.minSpeed, FLIGHT.maxSpeed);

  // Climb: pitch lifts, a stall takes it away.
  f.stall = f.speed < FLIGHT.stallSpeed;
  let climb = f.pitch * FLIGHT.pitchRate * (f.speed / 60) * 10;
  if (f.stall) climb -= FLIGHT.gravitySink;
  f.alt = clamp(f.alt + climb * dt, 0, FLIGHT.ceiling);

  // Forward and sideways; banking is what turns the plane.
  f.dist += f.speed * dt;
  f.x += f.roll * FLIGHT.rollRate * dt * (0.45 + f.speed / FLIGHT.maxSpeed);
  f.x = clamp(f.x, -1150, 1150);
  f.heading = (360 + Math.round(f.roll * 26 + f.x * 0.004)) % 360;

  if (f.invulnerable > 0) f.invulnerable -= dt;

  // Rings: the moment the plane's distance crosses a ring's, judge the pass.
  const ring = ringAt(f.nextRing);
  if (f.dist >= ring.z) {
    const dx = f.x - ring.x;
    const dy = f.alt - ring.alt;
    if (Math.hypot(dx, dy) <= ring.r) {
      f.score += RING.points + Math.max(0, 40 - Math.round(Math.hypot(dx, dy)));
      f.ringsHit += 1;
      f.popup = { text: `+${RING.points}`, t: 1.1 };
      events |= EVENT_RING;
    }
    f.nextRing += 1;
  }

  // Terrain: flying into the ground costs a life, unless just respawned.
  const ground = groundHeight(f.x, f.dist);
  if (f.alt <= ground + 2 && f.invulnerable <= 0) {
    events |= EVENT_CRASH;
    f.flash = 0.5;
    f.lives -= 1;
    if (f.lives <= 0) {
      f.screen = 'over';
      f.best = Math.max(f.best, f.score);
      events |= EVENT_OVER;
    } else {
      f.alt = 150;
      f.x = -120;
      f.speed = FLIGHT.startSpeed;
      f.invulnerable = 3;
    }
  }
  return events;
}

/** Where the nose points for the renderer: pitch and bank in radians-ish units. */
export function attitude(f) {
  return { pitch: f.pitch, roll: f.roll, stall: f.stall };
}
