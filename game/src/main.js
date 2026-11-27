// Nusa Wings — boot and game loop.
// With ?shot=<scene>&seed=<n> the page stages one deterministic frame for
// screenshots; otherwise it runs the live game: title attract flight,
// take-off on Enter or click, pause with P, sound with M.

import { VIEW } from './config.js';
import { EVENT_CRASH, EVENT_RING, createFlight, startRun, stepFlight } from './flight.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';
import { ringAt } from './terrain.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7) || 7;

const status = document.getElementById('status');
function announce(text) { if (status) status.textContent = text; }

if (shotName !== null) {
  const { flight, palette } = stageShot(shotName, seed);
  drawScene(ctx, flight, palette);
  requestAnimationFrame(() => {
    drawScene(ctx, flight, palette);
    window.__shotReady = true;
  });
} else {
  const input = createInput(canvas);
  const audio = createAudio();
  let flight = createFlight(seed);
  let userFlying = false;
  let muted = false;
  let last = performance.now();

  const attractPilot = (f) => {
    const ring = ringAt(f.nextRing);
    return {
      roll: clamp((ring.x - f.x) * 0.006, -1, 1),
      pitch: clamp((ring.alt - f.alt) * 0.012, -0.85, 0.85),
      throttleDelta: clamp((0.74 - f.throttle) * 3, -1, 1),
    };
  };

  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;

    if (input.toggleMute) { input.toggleMute = false; muted = !muted; audio.setMuted(muted); }
    if (input.togglePause) {
      input.togglePause = false;
      if (flight.screen === 'flying') flight.screen = 'paused';
      else if (flight.screen === 'paused') flight.screen = 'flying';
    }
    if (input.started) {
      input.started = false;
      audio.unlock();
      if (flight.screen === 'title' || flight.screen === 'over') {
        startRun(flight);
        userFlying = true;
        announce('Take off! Steer with the arrow keys or the mouse. Fly through the golden rings.');
      }
    }

    if (flight.screen === 'paused') {
      drawScene(ctx, flight, 'day');
    } else {
      const ctl = flight.screen === 'title' ? attractPilot(flight) : input.read();
      const events = stepFlight(flight, dt, ctl);
      if (events & EVENT_RING) { audio.chime(); announce(`Ring! Score ${flight.score}.`); }
      if (events & EVENT_CRASH) { audio.thud(); announce(flight.screen === 'over' ? 'Flight over.' : 'Crash! One life lost.'); }
      if (flight.screen === 'over' && !userFlying) flight = createFlight(seed);
      if (flight.screen === 'over') userFlying = false;
      audio.engine(flight.throttle, flight.screen === 'flying');
      drawScene(ctx, flight, 'day');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
