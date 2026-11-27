// Screenshot scenes behind ?shot=start|play|dusk|end&seed=N.
// Each scene flies the real rules forward with a simple autopilot at a
// fixed step, so the frame is an honest moment of the game and the same
// seed always stages the same frame.

import { createFlight, startRun, stepFlight } from './flight.js';
import { clamp } from './random.js';
import { groundHeight, ringAt } from './terrain.js';

const STEP = 1 / 60;

/** Steer for the centre of the next ring, throttle held near cruise. */
function autopilot(f) {
  const ring = ringAt(f.nextRing);
  return {
    roll: clamp((ring.x - f.x) * 0.006, -1, 1),
    pitch: clamp((ring.alt - f.alt) * 0.012, -0.85, 0.85),
    throttleDelta: clamp((0.74 - f.throttle) * 3, -1, 1),
  };
}

/** A pilot in a hurry: aims at the high hills and pushes the nose down. */
function reckless(f) {
  return {
    roll: clamp((950 - f.x) * 0.006, -1, 1),
    pitch: -0.55,
    throttleDelta: 1,
  };
}

function fly(f, seconds, pilot) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepFlight(f, STEP, pilot(f));
    if (f.screen === 'over') break;
  }
}

/**
 * Stage the named scene on a fresh flight and return the palette to draw
 * it with. Any name other than play/dusk/end stages the title scene.
 */
export function stageShot(name, seed) {
  const f = createFlight(seed);
  if (name === 'play' || name === 'dusk') {
    startRun(f);
    fly(f, name === 'play' ? 20 : 23, autopilot);
    if (f.screen === 'over') { startRun(f); fly(f, 9, autopilot); }
    return { flight: f, palette: name === 'dusk' ? 'dusk' : 'day' };
  }
  if (name === 'end') {
    startRun(f);
    f.lives = 1;
    fly(f, 20, autopilot);
    fly(f, 60, reckless);
    if (f.screen === 'over') {
      // Lift the camera clear of the hillside for a readable backdrop.
      f.pitch = 0;
      f.roll = 0.22;
      f.alt = Math.max(f.alt, groundHeight(f.x, f.dist) + 130);
    }
    return { flight: f, palette: 'day' };
  }
  fly(f, 6.0, autopilot);
  f.screen = 'title';
  return { flight: f, palette: 'day' };
}
