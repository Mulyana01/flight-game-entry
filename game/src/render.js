// All drawing for Nusa Wings: a chase view over the coast, the plane in
// frame, a lit cockpit along the bottom and the flight data on the HUD.
// Pure canvas 2D, everything drawn from code, no images.

import { PALETTES, RUNWAY, VIEW } from './config.js';
import { clamp, hash2, lerp } from './random.js';
import { coastEdge, fieldColor, groundHeight, riverCenter, RIVER_HALF, ringAt, sceneryInChunk } from './terrain.js';

const W = VIEW.width;
const H = VIEW.height;

/** Project a world point (x east, y up, z ahead of the plane) to the screen. */
function project(f, horizon, wx, wy, wz) {
  const d = wz - f.dist;
  if (d < 4) return null;
  const s = VIEW.focal / d;
  let sx = W / 2 + (wx - f.x) * s;
  let sy = horizon + (f.alt - wy) * s;
  // Bank the world a little against the plane's roll, around the horizon.
  const ang = -f.roll * 0.26;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const dx = sx - W / 2;
  const dy = sy - horizon;
  sx = W / 2 + dx * cos - dy * sin;
  sy = horizon + dx * sin + dy * cos;
  return { x: sx, y: sy, s, d };
}

function quad(ctx, a, b, c, d, fill) {
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, f, pal, horizon) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizon + 2);
  // Sun with a soft halo.
  const sunX = W * pal.sunX - f.x * 0.03;
  const sunY = H * pal.sunY - f.pitch * 14;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
  halo.addColorStop(0, pal.sunGlow);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
  // Two mountain ridges resting on the horizon.
  ridge(ctx, f, horizon, 0.012, 26, pal.ridgeFar, 0);
  ridge(ctx, f, horizon, 0.03, 15, pal.ridgeNear, 40);
}

function ridge(ctx, f, horizon, par, amp, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 1);
  for (let sx = 0; sx <= W; sx += 32) {
    const wx = sx * 2.2 + f.x * par * 60 + f.dist * par;
    const y = horizon - 6 - (Math.sin(wx * 0.011 + seed) * 0.5 + 0.5) * amp - hash2(Math.floor(wx / 90), seed) * amp * 0.5;
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(W, horizon + 1);
  ctx.closePath();
  ctx.fill();
}

function drawClouds(ctx, f, pal, horizon) {
  for (let block = Math.floor(f.dist / 700) - 0; block < f.dist / 700 + 4; block += 1) {
    for (let k = 0; k < 2; k += 1) {
      const wz = block * 700 + hash2(block, k * 3 + 1) * 560 + 260;
      const wx = -950 + hash2(block, k * 5 + 2) * 1900;
      const wy = 235 + hash2(block, k * 7 + 3) * 95;
      const p = project(f, horizon, wx, wy, wz);
      if (!p || p.x < -220 || p.x > W + 220) continue;
      const r = 95 * p.s;
      if (r < 3) continue;
      ctx.fillStyle = pal.cloudShade;
      blob(ctx, p.x, p.y + r * 0.16, r);
      ctx.fillStyle = pal.cloud;
      blob(ctx, p.x, p.y, r * 0.92);
    }
  }
}

function blob(ctx, x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.45, y + r * 0.05, r * 0.55, r * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.45, y + r * 0.05, r * 0.55, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain(ctx, f, pal, horizon) {
  // Distant ground haze, so the far band's edge melts into the horizon.
  const hazeGrad = ctx.createLinearGradient(0, horizon - 2, 0, horizon + 40);
  hazeGrad.addColorStop(0, pal.skyLow);
  hazeGrad.addColorStop(1, pal.haze);
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, horizon - 2, W, H - horizon + 2);
  // Depth bands, far to near, spacing growing geometrically.
  const edges = [7];
  while (edges[edges.length - 1] < VIEW.maxDrawDist) edges.push(edges[edges.length - 1] * 1.13);
  for (let bi = edges.length - 2; bi >= 0; bi -= 1) {
    const zN = f.dist + edges[bi];
    const zF = f.dist + edges[bi + 1];
    const zM = (zN + zF) / 2;
    const coastN = coastEdge(zN);
    const coastF = coastEdge(zF);
    const riverN = riverCenter(zN);
    const riverF = riverCenter(zF);
    const bandShade = bi % 2 === 0 ? 1 : 0.965;
    // Sea, beach, then land segments split by the river.
    seg(ctx, f, horizon, -1700, coastN - 14, -1700, coastF - 14, zN, zF, bi % 2 ? pal.seaDeep : pal.sea, 0);
    seg(ctx, f, horizon, coastN - 14, coastN + 20, coastF - 14, coastF + 20, zN, zF, pal.sand, 0);
    fields(ctx, f, horizon, coastN + 20, riverN - RIVER_HALF, coastF + 20, riverF - RIVER_HALF, zN, zF, zM, bandShade);
    seg(ctx, f, horizon, riverN - RIVER_HALF, riverN + RIVER_HALF, riverF - RIVER_HALF, riverF + RIVER_HALF, zN, zF, '#3d7ab8', 0.4);
    fields(ctx, f, horizon, riverN + RIVER_HALF, 1700, riverF + RIVER_HALF, 1700, zN, zF, zM, bandShade);
  }
  drawRunway(ctx, f, horizon);
}

function seg(ctx, f, horizon, x0n, x1n, x0f, x1f, zN, zF, fill, lift) {
  const a = project(f, horizon, x0f, groundHeight(x0f, zF) + lift, zF);
  const b = project(f, horizon, x1f, groundHeight(x1f, zF) + lift, zF);
  const c = project(f, horizon, x1n, groundHeight(x1n, zN) + lift, zN);
  const d = project(f, horizon, x0n, groundHeight(x0n, zN) + lift, zN);
  quad(ctx, a, b, c, d, fill);
}

/** The land between two edges, cut into 55 m patchwork cells. */
function fields(ctx, f, horizon, x0n, x1n, x0f, x1f, zN, zF, zM, shade) {
  if (x1n <= x0n) return;
  const start = Math.floor(x0n / 55) * 55;
  for (let cx0 = start; cx0 < x1n; cx0 += 55) {
    const cx1 = cx0 + 55;
    const lo = Math.max(cx0, x0n);
    const hi = Math.min(cx1, x1n);
    if (hi <= lo) continue;
    const col = fieldColor(lo + 2, zM);
    const a = project(f, horizon, lo, groundHeight(lo, zF), zF);
    const b = project(f, horizon, hi, groundHeight(hi, zF), zF);
    const c = project(f, horizon, hi, groundHeight(hi, zN), zN);
    const d = project(f, horizon, lo, groundHeight(lo, zN), zN);
    quad(ctx, a, b, c, d, shade === 1 ? col : shadeColor(col, shade));
  }
}

function shadeColor(hex, mul) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * mul);
  const g = Math.round(((n >> 8) & 255) * mul);
  const b = Math.round((n & 255) * mul);
  return `rgb(${r},${g},${b})`;
}

function drawRunway(ctx, f, horizon) {
  const z0 = Math.max(RUNWAY.z0, f.dist + 6);
  const z1 = RUNWAY.z1;
  if (z1 < f.dist + 6) return;
  const a = project(f, horizon, RUNWAY.x - RUNWAY.width / 2, 0.6, z1);
  const b = project(f, horizon, RUNWAY.x + RUNWAY.width / 2, 0.6, z1);
  const c = project(f, horizon, RUNWAY.x + RUNWAY.width / 2, 0.6, z0);
  const d = project(f, horizon, RUNWAY.x - RUNWAY.width / 2, 0.6, z0);
  quad(ctx, a, b, c, d, '#3a3f47');
  // Centreline dashes.
  ctx.fillStyle = '#e8e8e2';
  for (let z = Math.ceil(z0 / 44) * 44; z < z1; z += 44) {
    const p1 = project(f, horizon, RUNWAY.x - 1.1, 0.7, z + 20);
    const p2 = project(f, horizon, RUNWAY.x + 1.1, 0.7, z + 20);
    const p3 = project(f, horizon, RUNWAY.x + 1.1, 0.7, z);
    const p4 = project(f, horizon, RUNWAY.x - 1.1, 0.7, z);
    quad(ctx, p1, p2, p3, p4, '#e8e8e2');
  }
}

function drawScenery(ctx, f, horizon) {
  const items = [];
  const firstChunk = Math.floor((f.dist - 40) / 90) * 90;
  for (let cz = firstChunk; cz < f.dist + 1500; cz += 90) {
    for (const item of sceneryInChunk(cz)) {
      const d = item.z - f.dist;
      if (d > 110 && d < 1500) items.push({ ...item, d });
    }
  }
  items.sort((p, q) => q.d - p.d);
  for (const item of items) {
    const base = project(f, horizon, item.x, groundHeight(item.x, item.z), item.z);
    if (!base || base.x < -60 || base.x > W + 60 || base.y < -40) continue;
    const s = Math.min(base.s * item.size, 5.5);
    if (item.kind === 'tree') {
      const h = 30 * s;
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = Math.max(1, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(base.x, base.y - h * 0.4);
      ctx.stroke();
      ctx.fillStyle = item.hue > 0.5 ? '#2e7d43' : '#359552';
      for (const [ox, oy, r] of [[0, -0.72, 0.34], [-0.2, -0.52, 0.26], [0.2, -0.52, 0.26]]) {
        ctx.beginPath();
        ctx.arc(base.x + ox * h, base.y + oy * h, r * h, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const w = 40 * s;
      const h = 22 * s;
      ctx.fillStyle = '#e8e0cc';
      ctx.fillRect(base.x - w / 2, base.y - h, w, h);
      ctx.fillStyle = item.hue > 0.5 ? '#b5502e' : '#8a5a34';
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, base.y - h);
      ctx.lineTo(base.x, base.y - h * 1.55);
      ctx.lineTo(base.x + w * 0.62, base.y - h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawRings(ctx, f, horizon) {
  for (let i = f.nextRing + 3; i >= f.nextRing; i -= 1) {
    const ring = ringAt(i);
    const p = project(f, horizon, ring.x, ring.alt, ring.z);
    if (!p || p.d > 1750) continue;
    const rx = Math.max(2.5, ring.r * p.s);
    const ry = rx * 0.94;
    if (p.x < -rx || p.x > W + rx) continue;
    const target = i === f.nextRing;
    ctx.save();
    if (target) {
      ctx.shadowColor = 'rgba(255,190,40,0.9)';
      ctx.shadowBlur = 22;
    }
    ctx.lineWidth = clamp(rx * 0.17, 2, 15);
    ctx.strokeStyle = target ? '#ffc93c' : 'rgba(255,201,60,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, rx * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (target) {
      // A chevron and a range readout ride above the ring you owe.
      const bob = Math.sin(f.time * 3.2) * 5;
      ctx.fillStyle = '#ffc93c';
      ctx.beginPath();
      ctx.moveTo(p.x - 11, p.y - ry - 26 + bob);
      ctx.lineTo(p.x + 11, p.y - ry - 26 + bob);
      ctx.lineTo(p.x, p.y - ry - 13 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 15px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,16,26,0.55)';
      const label = `RING ${Math.round(p.d)} m`;
      ctx.fillRect(p.x - 52, p.y + ry + 8, 104, 21);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(label, p.x, p.y + ry + 24);
    }
  }
}

function drawPlaneShadow(ctx, f, horizon) {
  const p = project(f, horizon, f.x, groundHeight(f.x, f.dist + 160), f.dist + 160);
  if (!p || p.y > H - 120) return;
  const shrink = clamp(1.35 - f.alt / 320, 0.3, 1.1);
  ctx.fillStyle = `rgba(12,26,18,${0.30 * shrink})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, (8 * p.s + 6) * shrink + 8, (2.2 * p.s + 2) * shrink + 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlane(ctx, f) {
  const px = W / 2;
  const py = H * 0.585 + f.pitch * 10;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.roll * 0.52);
  if (f.invulnerable > 0 && Math.sin(f.time * 16) > 0) ctx.globalAlpha = 0.35;
  // Propeller disc, at the nose (the top of the sprite is the front).
  const propAngle = f.time * 43;
  ctx.fillStyle = 'rgba(24,28,36,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, -52, 66, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,240,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.cos(propAngle) * -62, -52 + Math.sin(propAngle) * 10);
  ctx.lineTo(Math.cos(propAngle) * 62, -52 - Math.sin(propAngle) * 10);
  ctx.stroke();
  // Main wing.
  ctx.fillStyle = '#0e7f86';
  roundRectPath(ctx, -98, 2, 196, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#f2f4f2';
  roundRectPath(ctx, -98, 2, 20, 17, 8);
  ctx.fill();
  roundRectPath(ctx, 78, 2, 20, 17, 8);
  ctx.fill();
  // Fuselage, tail at the bottom of the sprite, nose at the top.
  const body = ctx.createLinearGradient(-16, 0, 16, 0);
  body.addColorStop(0, '#cfd6da');
  body.addColorStop(0.5, '#ffffff');
  body.addColorStop(1, '#c3ccd1');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(13, -40, 15, -6, 12, 26);
  ctx.bezierCurveTo(10, 48, 6, 62, 0, 66);
  ctx.bezierCurveTo(-6, 62, -10, 48, -12, 26);
  ctx.bezierCurveTo(-15, -6, -13, -40, 0, -58);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-11, 14, 22, 6);
  // Canopy with a sun glint.
  const glass = ctx.createLinearGradient(0, -34, 0, 2);
  glass.addColorStop(0, '#a8dcf0');
  glass.addColorStop(1, '#3d7ca8');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -16, 10.5, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-3.5, -24, 3, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Tailplane and fin.
  ctx.fillStyle = '#0e7f86';
  roundRectPath(ctx, -40, 52, 80, 11, 5);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(7, 62);
  ctx.lineTo(-7, 62);
  ctx.closePath();
  ctx.fill();
  // Navigation lights: red port, green starboard, white strobe on the tail.
  ctx.fillStyle = '#ff4444';
  ctx.beginPath(); ctx.arc(-97, 11, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3aff7a';
  ctx.beginPath(); ctx.arc(97, 11, 3.4, 0, Math.PI * 2); ctx.fill();
  if ((f.time * 1.3) % 1 < 0.1) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 64, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------------------------------------------------------------- cockpit

function drawCockpit(ctx, f) {
  const top = H - 126;
  ctx.fillStyle = '#131720';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, top + 16);
  ctx.quadraticCurveTo(W / 2, top - 14, W, top + 16);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#39424f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, top + 16);
  ctx.quadraticCurveTo(W / 2, top - 14, W, top + 16);
  ctx.stroke();
  const cy = H - 60;
  gaugeSpeed(ctx, W / 2 - 218, cy, 45, f);
  gaugeHorizon(ctx, W / 2, cy + 2, 55, f);
  gaugeAltimeter(ctx, W / 2 + 218, cy, 45, f);
  // Throttle lever and its lit scale, right of the altimeter.
  const tx = W / 2 + 320;
  ctx.fillStyle = '#0b0f16';
  roundRectPath(ctx, tx, top + 22, 16, 74, 7);
  ctx.fill();
  ctx.fillStyle = '#ffb03a';
  const th = 74 * f.throttle;
  roundRectPath(ctx, tx + 2, top + 22 + 74 - th, 12, th, 5);
  ctx.fill();
  ctx.fillStyle = '#8fa3b8';
  ctx.font = '600 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', tx + 8, top + 110);
  // Annunciator lights, left of the airspeed gauge.
  lamp(ctx, W / 2 - 330, cy - 18, f.stall && f.screen === 'flying', '#ff5147', 'STALL');
  lamp(ctx, W / 2 - 330, cy + 16, f.invulnerable > 0, '#ffc93c', 'RESPAWN');
  lamp(ctx, W / 2 - 330, cy + 50, f.screen === 'flying', '#3aff7a', 'ENGINE');
}

function lamp(ctx, x, y, on, color, label) {
  ctx.fillStyle = on ? color : '#232a35';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  if (on) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#8fa3b8';
  ctx.font = '600 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 13, y + 3);
}

function gaugeFace(ctx, x, y, r, label) {
  ctx.fillStyle = '#0a111e';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#46536a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,200,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7e93a8';
  ctx.font = '600 9.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 7);
}

function needle(ctx, x, y, angle, len, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * 6, y - Math.sin(angle) * 6);
  ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
  ctx.stroke();
  ctx.fillStyle = '#dfe7ee';
  ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
}

function digital(ctx, x, y, text) {
  ctx.font = '700 13px Consolas, monospace';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = '#05080d';
  roundRectPath(ctx, x - w / 2, y - 10, w, 17, 3);
  ctx.fill();
  ctx.fillStyle = '#7ce7ff';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 3);
}

function gaugeSpeed(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'AIRSPEED');
  const knots = f.speed * 1.944;
  for (let k = 0; k <= 200; k += 25) {
    const a = Math.PI * 0.75 + (k / 200) * Math.PI * 1.5;
    ctx.strokeStyle = k < 85 ? '#ff5147' : '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  needle(ctx, x, y, Math.PI * 0.75 + (clamp(knots, 0, 200) / 200) * Math.PI * 1.5, r - 13, '#ffd34d');
  digital(ctx, x, y + 21, `${Math.round(knots)} KT`);
}

function gaugeAltimeter(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'ALTIMETER');
  const feet = f.alt * 3.281;
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  needle(ctx, x, y, (feet / 1000) * Math.PI * 2 - Math.PI / 2, r - 12, '#ffd34d');
  needle(ctx, x, y, (feet / 10000) * Math.PI * 2 - Math.PI / 2, r - 20, '#7ce7ff');
  digital(ctx, x, y + 21, `${Math.round(feet)} FT`);
}

function gaugeHorizon(ctx, x, y, r, f) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#0a111e';
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.translate(x, y);
  ctx.rotate(-f.roll * 0.9);
  const lift = f.pitch * r * 0.55;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r, -r + lift - 0, r * 2, r);
  ctx.fillStyle = '#8a6034';
  ctx.fillRect(-r, lift, r * 2, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  for (const off of [-0.5, -0.25, 0.25, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, lift + off * r);
    ctx.lineTo(r * 0.28, lift + off * r);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r, lift);
  ctx.lineTo(r, lift);
  ctx.stroke();
  ctx.restore();
  // The fixed aircraft symbol, then the rim.
  ctx.strokeStyle = '#ffc93c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - 26, y);
  ctx.lineTo(x - 8, y);
  ctx.lineTo(x, y + 6);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x + 26, y);
  ctx.stroke();
  ctx.strokeStyle = '#46536a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7e93a8';
  ctx.font = '600 9.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HORIZON', x, y + r - 7);
}

// -------------------------------------------------------------------- HUD

function drawHud(ctx, f) {
  const feet = Math.round(f.alt * 3.281);
  const knots = Math.round(f.speed * 1.944);
  hudPanel(ctx, 18, 16, 218, 118);
  hudLine(ctx, 34, 48, 'ALTITUDE', `${feet} FT`);
  hudLine(ctx, 34, 82, 'SPEED', `${knots} KT`);
  hudLine(ctx, 34, 116, 'HEADING', `${String(f.heading).padStart(3, '0')}°`);
  hudPanel(ctx, W - 236, 16, 218, 118);
  hudLine(ctx, W - 220, 48, 'SCORE', `${f.score}`);
  hudLine(ctx, W - 220, 82, 'RINGS', `${f.ringsHit}`);
  // Lives as three little wings.
  ctx.fillStyle = '#8fa3b8';
  ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('L I V E S', W - 220, 116);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < f.lives ? '#ffc93c' : '#2c3542';
    const lx = W - 128 + i * 30;
    ctx.beginPath();
    ctx.moveTo(lx, 104);
    ctx.lineTo(lx + 20, 112);
    ctx.lineTo(lx, 120);
    ctx.lineTo(lx + 5, 112);
    ctx.closePath();
    ctx.fill();
  }
  drawCompass(ctx, f);
  if (f.popup) {
    const t = f.popup.t;
    ctx.save();
    ctx.globalAlpha = clamp(t, 0, 1);
    ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc93c';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.fillText(f.popup.text, W / 2, 150 - (1.1 - t) * 34);
    ctx.restore();
  }
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,14,24,0.62)';
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,235,0.35)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.stroke();
}

function hudLine(ctx, x, y, label, value) {
  ctx.fillStyle = '#8fc3e8';
  ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label.split('').join(' '), x, y - 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 23px Consolas, monospace';
  ctx.fillText(value, x + 92, y + 4);
}

function drawCompass(ctx, f) {
  const cx = W / 2;
  hudPanel(ctx, cx - 172, 16, 344, 44);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 166, 18, 332, 40);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let a = Math.floor((f.heading - 45) / 5) * 5; a <= f.heading + 45; a += 5) {
    const norm = ((a % 360) + 360) % 360;
    const x = cx + (a - f.heading) * 4.4;
    const major = norm % 30 === 0;
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, major ? 40 : 46);
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillStyle = names[norm] ? '#ffc93c' : '#cfe3f2';
      ctx.font = names[norm] ? '800 15px "Segoe UI", Arial' : '600 11px Consolas, monospace';
      ctx.fillText(names[norm] || String(norm / 10), x, 36);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff5147';
  ctx.beginPath();
  ctx.moveTo(cx - 6, 60);
  ctx.lineTo(cx + 6, 60);
  ctx.lineTo(cx, 68);
  ctx.closePath();
  ctx.fill();
}

// ----------------------------------------------------------------- screens

function drawTitle(ctx, f) {
  const g = ctx.createLinearGradient(0, 0, 0, 340);
  g.addColorStop(0, 'rgba(6,12,22,0.66)');
  g.addColorStop(1, 'rgba(6,12,22,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 340);
  ctx.textAlign = 'center';
  ctx.font = '900 84px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(10,20,34,0.55)';
  ctx.fillText('NUSA WINGS', W / 2 + 4, 128 + 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('NUSA WINGS', W / 2, 128);
  ctx.font = '600 25px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText('R I N G   F L I G H T   O V E R   T H E   A R C H I P E L A G O', W / 2, 168);
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e8f2fa';
  ctx.fillText('Thread the golden rings. Mind the hills. Three lives, one long coastline.', W / 2, 204);
  if (Math.sin(f.time * 2.6) > -0.45) {
    ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffc93c';
    ctx.fillText('PRESS ENTER OR CLICK TO TAKE OFF', W / 2, 252);
  }
  ctx.font = '500 16.5px Consolas, monospace';
  ctx.fillStyle = 'rgba(230,242,250,0.92)';
  ctx.fillText('ARROWS / WASD  steer & climb      MOUSE  glide to the pointer', W / 2, 292);
  ctx.fillText('W / S or SHIFT / CTRL  throttle      P  pause      M  sound', W / 2, 318);
  if (f.best > 0) {
    ctx.font = '700 18px Consolas, monospace';
    ctx.fillStyle = '#7ce7ff';
    ctx.fillText(`BEST SCORE ${f.best}`, W / 2, 348);
  }
}

function drawOver(ctx, f) {
  ctx.fillStyle = 'rgba(5,9,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,17,28,0.92)';
  roundRectPath(ctx, W / 2 - 250, 218, 500, 252, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,235,0.4)';
  roundRectPath(ctx, W / 2 - 250, 218, 500, 252, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5147';
  ctx.font = '900 46px "Segoe UI", Arial, sans-serif';
  ctx.fillText('FLIGHT OVER', W / 2, 282);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 25px Consolas, monospace';
  ctx.fillText(`SCORE  ${f.score}`, W / 2, 336);
  ctx.fillText(`RINGS  ${f.ringsHit}`, W / 2, 374);
  ctx.fillStyle = '#7ce7ff';
  ctx.fillText(`BEST   ${f.best}`, W / 2, 412);
  ctx.fillStyle = '#ffc93c';
  ctx.font = '800 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', W / 2, 450);
}

/** Draw one whole frame of the game. */
export function drawScene(ctx, f, paletteName) {
  const pal = PALETTES[paletteName] || PALETTES.day;
  const horizon = H * 0.415 + f.pitch * 26;
  ctx.fillStyle = pal.skyLow;
  ctx.fillRect(0, 0, W, H);
  drawSky(ctx, f, pal, horizon);
  drawClouds(ctx, f, pal, horizon);
  drawTerrain(ctx, f, pal, horizon);
  drawScenery(ctx, f, horizon);
  drawRings(ctx, f, horizon);
  drawPlaneShadow(ctx, f, horizon);
  drawPlane(ctx, f);
  drawCockpit(ctx, f);
  drawHud(ctx, f);
  if (f.flash > 0) {
    ctx.fillStyle = `rgba(200,30,20,${(f.flash * 0.55).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
  // A soft vignette to seat the frame.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(4,8,14,0.30)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  if (f.screen === 'title') drawTitle(ctx, f);
  if (f.screen === 'over') drawOver(ctx, f);
  if (f.screen === 'paused') {
    ctx.fillStyle = 'rgba(5,9,16,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2 - 60);
  }
}

export { lerp };
