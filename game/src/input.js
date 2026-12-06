// Input: keyboard and mouse, and nothing else. Keys call the same action
// functions the self-test calls, so a headless check exercises the real game.

import { CONFIG } from './config.js';
import {
  scanWorld, dockPort, undock, lightBeacon, landRover, liftOff, collectSample,
  warpJump, pingAnomaly, contextAction, replotCourse,
} from './actions.js';
import { logLine } from './sector.js';

export const keys = {
  thrust: false, left: false, right: false, brake: false,
};

export function bindInput(state, canvas, hooks) {
  const press = (code) => {
    if (code === 'KeyW' || code === 'ArrowUp') keys.thrust = true;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
    if (code === 'KeyS' || code === 'ArrowDown') keys.brake = true;
  };
  const release = (code) => {
    if (code === 'KeyW' || code === 'ArrowUp') keys.thrust = false;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
    if (code === 'KeyS' || code === 'ArrowDown') keys.brake = false;
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    press(code);
    if (state.mode === 'title' && (code === 'Enter' || code === 'Space')) {
      hooks.begin();
      return;
    }
    if (code === 'KeyP') {
      hooks.togglePause();
      return;
    }
    if (code === 'KeyM') {
      state.muted = !state.muted;
      logLine(state, state.muted ? 'Sound muted.' : 'Sound on.');
      return;
    }
    if (code === 'KeyC') {
      state.codexOpen = !state.codexOpen;
      hooks.refreshCodex();
      return;
    }
    if (state.mode === 'fly' && !state.paused) {
      if (code === 'KeyE') hooks.feedback(contextAction(state));
      if (code === 'KeyL') hooks.feedback(landRover(state));
      if (code === 'KeyB') hooks.feedback(lightBeacon(state));
      if (code === 'KeyG') hooks.feedback(warpJump(state));
      if (code === 'KeyX') hooks.feedback(pingAnomaly(state));
    } else if (state.mode === 'rover' && !state.paused) {
      if (code === 'KeyS' || code === 'ArrowDown') hooks.feedback(collectSample(state));
      if (code === 'KeyQ' || code === 'Escape') hooks.feedback(liftOff(state));
    } else if (state.mode === 'docked' && code === 'Escape') {
      hooks.feedback(undock(state));
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => release(event.code));

  // Click a world to plot a course; the plotter answers with ETA and fuel.
  canvas.addEventListener('click', (event) => {
    if (state.mode !== 'fly' || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const cam = state.camera;
    const wx = (px - CONFIG.canvasWidth / 2) / cam.zoom + cam.x;
    const wy = (py - CONFIG.canvasHeight / 2) / cam.zoom + cam.y;
    const plot = replotCourse(state, wx, wy);
    if (plot) {
      hooks.feedback(
        `Course plotted to ${plot.target.name} — ETA ${plot.eta}s, fuel ~${plot.fuel}${plot.slingshot ? ', slingshot via Marrow −40%' : ''}.`,
      );
    }
  });
}
