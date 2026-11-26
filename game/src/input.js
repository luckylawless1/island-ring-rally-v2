// input.js — keyboard and mouse controls. Arrows and the mouse both fly the
// plane (the mouse is a stick: up/down pitches, left/right banks), W/S work
// the throttle, and a handful of keys run the menus. Everything is read as a
// snapshot each frame so the physics never touches the DOM.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, inside: false };
  let throttle = 0;
  const pressed = new Set(); // keys that went down since the last frame

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) / rect.width;
    mouse.y = (e.clientY - rect.top) / rect.height;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('mousedown', () => pressed.add('MouseDown'));

  function dead(v, zone) {
    return Math.abs(v) < zone ? 0 : (v - Math.sign(v) * zone) / (1 - zone);
  }

  return {
    // One-shot key presses since the last frame (menus, pause, mute).
    takePressed() {
      const out = new Set(pressed);
      pressed.clear();
      return out;
    },
    // The flight controls snapshot for one physics step.
    controls(dt, useMouse) {
      if (keys.has('KeyW')) throttle = Math.min(1, throttle + dt * 0.7);
      if (keys.has('KeyS')) throttle = Math.max(0, throttle - dt * 0.7);
      let pitch = 0, roll = 0;
      if (keys.has('ArrowDown')) pitch += 1;   // pull: nose up
      if (keys.has('ArrowUp')) pitch -= 1;     // push: nose down
      if (keys.has('ArrowLeft')) roll -= 1;
      if (keys.has('ArrowRight')) roll += 1;
      if (useMouse && mouse.inside && pitch === 0 && roll === 0) {
        pitch = dead(-(mouse.y - 0.5) * 2, 0.12);
        roll = dead((mouse.x - 0.5) * 2, 0.12);
      }
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        roll: Math.max(-1, Math.min(1, roll)),
        throttle,
        brake: keys.has('KeyB') || keys.has('Space'),
      };
    },
    setThrottle(v) { throttle = Math.max(0, Math.min(1, v)); },
    get throttle() { return throttle; },
  };
}
