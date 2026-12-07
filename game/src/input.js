// Keyboard and mouse, read as one input state. Movement is WASD or the arrow
// keys; Space shoots (or tackles when defending), X passes, Shift sprints, P
// pauses, M mutes, Enter/Space confirms on menus, R restarts at full time.
// Clicking the pitch aims a shot at that spot; clicking a menu button presses it.

export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_RESTART = 32;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let lastAim = null;
  let sprint = false;

  function keyToAction(code) {
    switch (code) {
      case 'Enter':
      case 'Space':
        return ACTION_CONFIRM | ACTION_SHOOT;
      case 'KeyX':
        return ACTION_PASS;
      case 'KeyP':
      case 'Escape':
        return ACTION_PAUSE;
      case 'KeyM':
        return ACTION_MUTE;
      case 'KeyR':
        return ACTION_RESTART;
      default:
        return 0;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (MOVE_KEYS[event.code]) event.preventDefault();
      return;
    }
    held.add(event.code);
    queued |= keyToAction(event.code);
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = toGameCoords(event);
    mouse.x = point.x;
    mouse.y = point.y;
    lastAim = point;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toGameCoords(event);
    mouse.clicked = true;
    mouse.clickX = point.x;
    mouse.clickY = point.y;
    lastAim = point;
  });

  return {
    /** The held movement direction, normalised, plus whether sprint is held. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      sprint = held.has('ShiftLeft') || held.has('ShiftRight');
      const length = Math.hypot(x, y);
      if (length === 0) return { x: 0, y: 0, sprint };
      return { x: x / length, y: y / length, sprint };
    },
    /** One-shot actions since the last read; mouse clicks arrive here too. */
    takeActions() {
      const actions = queued;
      queued = 0;
      if (mouse.clicked) {
        mouse.clicked = false;
        return actions | ACTION_CONFIRM;
      }
      return actions;
    },
    /** Where the mouse last pointed on the pitch (null until it moves). */
    aim() {
      return lastAim;
    },
    /** The last click's pitch position, or null when there was none. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    /** For menus: the mouse position in game coordinates. */
    pointer() {
      return { x: mouse.x, y: mouse.y };
    },
    /** Test hook: pretend a key is held or pressed (used by the playtest). */
    __testHold(code) {
      held.add(code);
    },
    __testRelease(code) {
      held.delete(code);
    },
    __testPress(code) {
      queued |= keyToAction(code);
    },
  };
}
