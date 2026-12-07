// Striker Cup — keyboard and mouse.
// One file, one job: turn raw DOM events into the small state the
// match reads each frame.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // A click on the pitch: the driven player runs toward this point.
    clickTarget: null,
    // True for one frame when the player asks to shoot, pass or switch.
    shootPressed: false,
    passPressed: false,
    switchPressed: false,
    anyPressed: false,
  };

  const DIRECTIONS = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
  };

  window.addEventListener('keydown', (e) => {
    if (DIRECTIONS[e.code]) {
      input.keys.add(DIRECTIONS[e.code]);
      e.preventDefault();
    }
    if (e.code === 'Space') {
      if (!e.repeat) input.shootPressed = true;
      input.anyPressed = true;
      e.preventDefault();
    }
    if (e.code === 'KeyX' || e.code === 'KeyP') {
      if (!e.repeat) input.passPressed = true;
      input.anyPressed = true;
    }
    if (e.code === 'Tab' || e.code === 'KeyQ') {
      if (!e.repeat) input.switchPressed = true;
      input.anyPressed = true;
      e.preventDefault();
    }
    if (e.code === 'Enter' || e.code === 'KeyR') input.anyPressed = true;
  });
  window.addEventListener('keyup', (e) => {
    if (DIRECTIONS[e.code]) input.keys.delete(DIRECTIONS[e.code]);
  });
  // Losing focus must never leave a key stuck down.
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    input.clickTarget = {
      x: (e.clientX - r.left) * sx,
      y: (e.clientY - r.top) * sy,
    };
    input.anyPressed = true;
  });

  return input;
}

// The move direction from the held keys, -1..1 on each axis.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

// Clear the one-frame edge presses after the match consumed them.
export function endFrame(input) {
  input.shootPressed = false;
  input.passPressed = false;
  input.switchPressed = false;
}
