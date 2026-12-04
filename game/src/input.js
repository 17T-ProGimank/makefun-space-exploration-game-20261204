// Keyboard and mouse: what the player is doing right now, as plain data the loop reads.
// Clicking a planet plots a course to it; the loop turns that into a guidance line with
// an ETA and a fuel estimate, so the click is the route decision.
import { FIELD } from './config.js';

export const ACTION_SCAN = 1;
export const ACTION_DOCK = 2;
export const ACTION_REFUEL = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;
export const ACTION_CONFIRM = 32;
export const ACTION_RESCUE = 64;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  const actions = { bits: 0 };
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, clicked: false, clickX: 0, clickY: 0 };

  function press(bit) {
    actions.bits |= bit;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyE') press(ACTION_SCAN);
    else if (event.code === 'KeyF') press(ACTION_DOCK);
    else if (event.code === 'KeyR') press(ACTION_REFUEL);
    else if (event.code === 'KeyP' || event.code === 'Escape') press(ACTION_PAUSE);
    else if (event.code === 'KeyT') press(ACTION_RESTART);
    else if (event.code === 'Enter' || event.code === 'Space') press(ACTION_CONFIRM);
    else if (event.code === 'KeyG') press(ACTION_RESCUE);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * FIELD.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  /** Thrust, turn and brake for this frame, from keys and the held mouse. */
  function controls() {
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    const thrustKey = keys.has('KeyW') || keys.has('ArrowUp');
    return {
      thrust: thrustKey || mouse.down ? 1 : 0,
      turn: (left ? -1 : 0) + (right ? 1 : 0),
      brake: keys.has('KeyS') || keys.has('ArrowDown'),
    };
  }

  /** One-shot actions since the last call; each is consumed once. */
  function takeActions() {
    const bits = actions.bits;
    actions.bits = 0;
    return bits;
  }

  /** The last click, in logical canvas coordinates, consumed once. */
  function takeClick() {
    if (!mouse.clicked) return null;
    mouse.clicked = false;
    return toWorld(mouse.clickX, mouse.clickY);
  }

  return { controls, takeActions, takeClick, mouse };
}
