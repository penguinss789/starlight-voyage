// Keyboard and mouse input. Keys held steer the ship; presses are counted,
// not flagged, so two quick presses in one frame still count as two. Clicks
// arrive in logical 1280x720 coordinates, whatever the window's size.

import { FIELD } from './config.js';

/** Counts of edge-triggered presses since the last read. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = { confirm: 0, pause: 0, scan: 0, mute: 0 };
  const clicks = [];

  function keyName(event) {
    // Lowercase every key: 'Enter' must match 'enter', 'Escape' 'escape',
    // 'ArrowUp' 'arrowup' — only single-character keys arrive lowercase.
    return event.key.toLowerCase();
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    if (key === 'enter' || key === ' ') pressed.confirm += 1;
    if (key === 'escape' || key === 'p') pressed.pause += 1;
    if (key === 'e') pressed.scan += 1;
    if (key === 'm') pressed.mute += 1;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    held.clear();
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    });
  });

  return {
    /** Steer/thrust/brake from the keys held right now. */
    steering() {
      const left = held.has('arrowleft') || held.has('a');
      const right = held.has('arrowright') || held.has('d');
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        thrust: held.has('arrowup') || held.has('w'),
        brake: held.has('arrowdown') || held.has('s'),
      };
    },
    /** Press counts since the last call; the counts reset to zero. */
    takePresses() {
      const out = { ...pressed };
      pressed.confirm = 0;
      pressed.pause = 0;
      pressed.scan = 0;
      pressed.mute = 0;
      return out;
    },
    /** Click points since the last call, in logical coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
