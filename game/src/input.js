/**
 * Keyboard + mouse input controller for 5-a-side soccer.
 * Maps pointer coordinates cleanly into logical 1280x720 canvas space,
 * supports tap-to-pass, hold-to-charge shots, right-click through-balls,
 * teammate switching, tackling, pause, and mute.
 */

import { CANVAS } from './config.js';

const LMB_SHOT_HOLD_THRESHOLD = 0.22;
const CHARGE_RATE = 1.15;

export function createInputController(canvas, onFirstGesture) {
  const keys = new Set();
  const pendingActions = [];

  const pointer = {
    x: CANVAS.width * 0.65,
    y: CANVAS.height * 0.5,
    active: false,
    leftDown: false,
    leftHoldSec: 0,
  };

  const keyCharge = {
    shotDown: false,
    power: 0,
  };

  let gestureFired = false;
  function notifyGesture() {
    if (!gestureFired && typeof onFirstGesture === 'function') {
      gestureFired = true;
      onFirstGesture();
    }
  }

  function updatePointerCoords(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * CANVAS.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * CANVAS.height;
    pointer.active = true;
  }

  function onKeyDown(event) {
    notifyGesture();
    const code = event.code;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      event.preventDefault();
    }

    if (event.repeat) return;
    keys.add(code);

    if (code === 'KeyJ') {
      pendingActions.push({ type: 'pass' });
    } else if (code === 'KeyK' || code === 'KeyE') {
      pendingActions.push({ type: 'through' });
    } else if (code === 'KeyL' || code === 'KeyF') {
      keyCharge.shotDown = true;
      keyCharge.power = 0.14;
    } else if (code === 'KeyQ') {
      pendingActions.push({ type: 'switch' });
    } else if (code === 'KeyT') {
      pendingActions.push({ type: 'tackle' });
    } else if (code === 'KeyP') {
      pendingActions.push({ type: 'pause' });
    } else if (code === 'KeyM') {
      pendingActions.push({ type: 'mute' });
    } else if (code === 'Enter') {
      pendingActions.push({ type: 'confirm' });
    } else if (code === 'Space') {
      pendingActions.push({ type: 'space' });
    }
  }

  function onKeyUp(event) {
    const code = event.code;
    keys.delete(code);

    if ((code === 'KeyL' || code === 'KeyF') && keyCharge.shotDown) {
      pendingActions.push({ type: 'shot', power: Math.max(0.2, Math.min(1, keyCharge.power)) });
      keyCharge.shotDown = false;
      keyCharge.power = 0;
    }
  }

  function onMouseMove(event) {
    updatePointerCoords(event);
  }

  function onMouseDown(event) {
    notifyGesture();
    updatePointerCoords(event);
    canvas.focus({ preventScroll: true });

    if (event.button === 0) {
      pointer.leftDown = true;
      pointer.leftHoldSec = 0;
    } else if (event.button === 2) {
      pendingActions.push({ type: 'through' });
    }
  }

  function onMouseUp(event) {
    updatePointerCoords(event);
    if (event.button === 0 && pointer.leftDown) {
      const held = pointer.leftHoldSec;
      pointer.leftDown = false;
      pointer.leftHoldSec = 0;

      if (held >= LMB_SHOT_HOLD_THRESHOLD) {
        const power = Math.min(1, Math.max(0.25, (held - 0.12) * CHARGE_RATE));
        pendingActions.push({ type: 'shot', power });
      } else {
        pendingActions.push({ type: 'click' });
      }
    }
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    keys.clear();
    pointer.leftDown = false;
    pointer.leftHoldSec = 0;
    keyCharge.shotDown = false;
    keyCharge.power = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  function sample(dt) {
    let moveX = 0;
    let moveY = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;

    const mag = Math.hypot(moveX, moveY);
    if (mag > 0) {
      moveX /= mag;
      moveY /= mag;
    }

    const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');

    if (pointer.leftDown) {
      pointer.leftHoldSec += dt;
    }
    if (keyCharge.shotDown) {
      keyCharge.power = Math.min(1, keyCharge.power + dt * CHARGE_RATE);
    }

    let charge = { active: false, type: 'shot', power: 0 };
    if (keyCharge.shotDown) {
      charge = { active: true, type: 'shot', power: keyCharge.power };
    } else if (pointer.leftDown && pointer.leftHoldSec >= 0.12) {
      const power = Math.min(1, Math.max(0.08, (pointer.leftHoldSec - 0.1) * CHARGE_RATE));
      charge = {
        active: true,
        type: pointer.leftHoldSec >= LMB_SHOT_HOLD_THRESHOLD ? 'shot' : 'pass',
        power,
      };
    }

    const actions = pendingActions.splice(0, pendingActions.length);

    return {
      moveX,
      moveY,
      sprinting,
      aimX: pointer.x,
      aimY: pointer.y,
      aimActive: pointer.active,
      charge,
      actions,
    };
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
  }

  return { sample, destroy };
}
