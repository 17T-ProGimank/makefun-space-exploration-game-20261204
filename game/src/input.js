// Input for EMBERWAKE: keyboard state plus mouse clicks on the canvas, translated
// into world coordinates so a click on a world plots a course to it.

export function createInput(canvas, onWorldClick) {
  const keys = {};
  const held = { thrust: false, left: false, right: false, brake: false };

  function syncHeld() {
    held.thrust = !!(keys.KeyW || keys.ArrowUp);
    held.left = !!(keys.KeyA || keys.ArrowLeft);
    held.right = !!(keys.KeyD || keys.ArrowRight);
    held.brake = !!(keys.KeyS || keys.ArrowDown);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys[event.code] = true;
    syncHeld();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys[event.code] = false;
    syncHeld();
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    syncHeld();
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const screenX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const screenY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    onWorldClick(screenX, screenY);
  });

  return {
    keys,
    held,
    pressed(code) {
      return !!keys[code];
    },
    consume(code) {
      const was = !!keys[code];
      keys[code] = false;
      syncHeld();
      return was;
    },
  };
}
