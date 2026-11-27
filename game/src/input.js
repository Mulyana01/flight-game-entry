// Keyboard and mouse, gathered into one controls object the flight model
// reads each frame. The mouse steers by offset from the screen centre;
// keys always win while they are held.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    mouseX: null,
    mouseY: null,
    started: false,   // set true by the gesture that should launch / restart
    paused: false,
    muted: false,
    togglePause: false,
    toggleMute: false,
  };

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Enter' || e.code === 'Space') input.started = true;
    if (e.code === 'KeyP') input.togglePause = true;
    if (e.code === 'KeyM') input.toggleMute = true;
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) / rect.width;
    input.mouseY = (e.clientY - rect.top) / rect.height;
  });
  canvas.addEventListener('pointerdown', () => { input.started = true; });

  /** The control triple for this frame: pitch/roll in -1..1, throttleDelta -1..1. */
  input.read = (width, height) => {
    let pitch = 0;
    let roll = 0;
    let throttleDelta = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('PageUp')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('PageDown')) throttleDelta -= 1;
    if (roll === 0 && pitch === 0 && input.mouseX !== null) {
      roll = clampUnit((input.mouseX - 0.5) * 2.4);
      pitch = clampUnit((0.52 - input.mouseY) * 2.2);
    }
    return { pitch, roll, throttleDelta };
  };
  return input;
}

function clampUnit(v) {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}
