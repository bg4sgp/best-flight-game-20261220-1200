// Keyboard and mouse flight controls. Keys are tracked as a set so chords
// (climb while banking, throttle while braking) behave like a real stick.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { active: false, x: 0, y: 0 };

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => { mouse.active = true; updateMouse(e); });
  addEventListener('pointerup', () => { mouse.active = false; });
  addEventListener('pointermove', (e) => { if (mouse.active) updateMouse(e); });
  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  }

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    // Continuous flight intent for the physics step.
    intent() {
      let pitch = 0, roll = 0, throttle = 0;
      if (held('ArrowUp', 'KeyW')) pitch += 1;
      if (held('ArrowDown', 'KeyS')) pitch -= 1;
      if (held('ArrowLeft', 'KeyA')) roll -= 1;
      if (held('ArrowRight', 'KeyD')) roll += 1;
      if (held('ShiftLeft', 'ShiftRight', 'Equal')) throttle += 1;
      if (held('ControlLeft', 'ControlRight', 'Minus')) throttle -= 1;
      if (mouse.active) {
        roll += Math.max(-1, Math.min(1, mouse.x * 1.6));
        pitch += Math.max(-1, Math.min(1, -mouse.y * 1.4));
      }
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        roll: Math.max(-1, Math.min(1, roll)),
        throttle,
        brake: held('KeyB'),
      };
    },
    // One-shot actions, consumed once per press.
    take(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    clearPressed() { pressed.clear(); },
  };
}

export const CONTROL_HELP = [
  ['Shift / Ctrl', 'throttle up / down'],
  ['W S or ↑ ↓', 'climb / descend'],
  ['A D or ← →', 'bank left / right'],
  ['drag mouse', 'stick'],
  ['B', 'brakes'],
  ['Space', 'drop supply crate'],
  ['C', 'camera: chase / cockpit'],
  ['R', 'restart sortie'],
  ['N', 'next sortie'],
  ['M', 'sound on / off'],
];
