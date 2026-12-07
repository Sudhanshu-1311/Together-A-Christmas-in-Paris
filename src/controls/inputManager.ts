export interface MovementInputFrame {
  /** Normalized forward/back (-1..1, +1 = forward away from camera) */
  forward: number;
  /** Normalized strafe (-1..1, +1 = right) */
  right: number;
  /** True when running (Shift held or mobile Run toggle active) */
  running: boolean;
  /** Edge-triggered jump (buffered 120ms) */
  jumpJustPressed: boolean;
  /** Edge-triggered interact (E key or mobile Interact tap) */
  interactJustPressed: boolean;
  /** Edge-triggered wave emote (F key or HUD button) */
  waveJustPressed: boolean;
  /** Accumulated camera yaw delta in radians since last consume */
  lookDeltaX: number;
  /** Accumulated camera pitch delta in radians since last consume */
  lookDeltaY: number;
  /** Accumulated zoom delta */
  zoomDelta: number;
  /** True when F2 Free-Look Mouse-Joystick Mode is active */
  freeLookActive: boolean;
}

export interface InputCallbacks {
  onPauseToggle: () => void;
  onTitleStart: () => void;
  onFreeLookChange: (active: boolean) => void;
  isPlaying: () => boolean;
  isTitle: () => boolean;
}

/**
 * Unified PC (Keyboard + Mouse + F2 Free-Look Mouse-Joystick Mode) and Android/Touch input manager.
 * - Pressing F2 toggles Free-Look mode so moving the mouse rotates the camera smoothly without
 *   holding any mouse button (works with Pointer Lock AND fallback joystick-style cursor delta + edge turn!).
 */
export class InputManager {
  private keys = new Set<string>();
  private jumpBufferTimer = 0;
  private interactPending = false;
  private wavePending = false;

  // Virtual joystick vector from mobile UI (-1..1)
  private joyX = 0;
  private joyY = 0;
  private mobileRunToggle = false;

  // F2 Free-Look Mouse-Joystick Mode
  private freeLookActive = false;
  private cursorNormX = 0; // -1..1 across screen when pointer lock is unavailable
  private cursorNormY = 0;
  private hasFreeLookPrev = false;

  // Pointer drag / camera look accumulation
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private zoomDelta = 0;

  private isMouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private activeLookTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;

  private cameraSensitivity = 1.0;
  private controlSensitivity = 1.0;

  private canvasEl: HTMLElement | null = null;
  private callbacks: InputCallbacks;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
  }

  attach(canvasEl: HTMLElement): void {
    this.canvasEl = canvasEl;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    canvasEl.addEventListener('mousedown', this.handleMouseDown);
    canvasEl.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvasEl.addEventListener('wheel', this.handleWheel, { passive: false });

    canvasEl.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    canvasEl.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    canvasEl.addEventListener('touchend', this.handleTouchEnd);
    canvasEl.addEventListener('touchcancel', this.handleTouchEnd);
  }

  detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    if (this.canvasEl) {
      this.canvasEl.removeEventListener('mousedown', this.handleMouseDown);
      this.canvasEl.removeEventListener('contextmenu', this.handleContextMenu);
      this.canvasEl.removeEventListener('wheel', this.handleWheel);
      this.canvasEl.removeEventListener('touchstart', this.handleTouchStart);
      this.canvasEl.removeEventListener('touchmove', this.handleTouchMove);
      this.canvasEl.removeEventListener('touchend', this.handleTouchEnd);
      this.canvasEl.removeEventListener('touchcancel', this.handleTouchEnd);
    }
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.clearAll();
  }

  setSensitivities(cameraSens: number, controlSens: number): void {
    this.cameraSensitivity = cameraSens;
    this.controlSensitivity = controlSens;
  }

  setFreeLook(active: boolean): void {
    if (this.freeLookActive === active) return;
    this.freeLookActive = active;
    this.hasFreeLookPrev = false;
    this.cursorNormX = 0;
    this.cursorNormY = 0;

    if (active && this.canvasEl && this.callbacks.isPlaying()) {
      // Request Pointer Lock for true infinite 360° PUBG-style mouse camera rotation
      try {
        const res = this.canvasEl.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Gracefully fall back to direct 1:1 mouse delta without pointer lock
          });
        }
      } catch {
        // Gracefully fall back to direct 1:1 mouse delta
      }
    } else if (!active && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }

    this.callbacks.onFreeLookChange(this.freeLookActive);
  }

  toggleFreeLook(): void {
    this.setFreeLook(!this.freeLookActive);
  }

  isFreeLookActive(): boolean {
    return this.freeLookActive;
  }

  clearAll(): void {
    this.keys.clear();
    this.isMouseDragging = false;
    this.activeLookTouchId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.jumpBufferTimer = 0;
    this.interactPending = false;
    this.wavePending = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;
    this.hasFreeLookPrev = false;
    this.cursorNormX = 0;
    this.cursorNormY = 0;
  }

  setJoystickVector(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  setMobileRun(running: boolean): void {
    this.mobileRunToggle = running;
  }

  triggerJump(): void {
    this.jumpBufferTimer = 0.13;
  }

  triggerInteract(): void {
    this.interactPending = true;
  }

  triggerWave(): void {
    this.wavePending = true;
  }

  sample(dt: number): MovementInputFrame {
    let kbForward = 0;
    let kbRight = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbRight -= 1;

    let forward = kbForward + this.joyY * this.controlSensitivity;
    let right = kbRight + this.joyX * this.controlSensitivity;

    const len = Math.hypot(forward, right);
    if (len > 1) {
      forward /= len;
      right /= len;
    }

    const running =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.mobileRunToggle;

    const jumpJustPressed = this.jumpBufferTimer > 0;
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Pure PUBG-style 1:1 mouse rotation: camera only rotates while you move the mouse (zero drift!)
    const frame: MovementInputFrame = {
      forward,
      right,
      running,
      jumpJustPressed,
      interactJustPressed: this.interactPending,
      waveJustPressed: this.wavePending,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      zoomDelta: this.zoomDelta,
      freeLookActive: this.freeLookActive,
    };

    this.interactPending = false;
    this.wavePending = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;

    return frame;
  }

  consumeJumpBuffer(): void {
    this.jumpBufferTimer = 0;
  }

  private handlePointerLockChange = () => {
    // If user pressed ESC to exit pointer lock while playing, keep state cleanly synced
    if (document.pointerLockElement !== this.canvasEl && this.freeLookActive && !this.callbacks.isPlaying()) {
      this.freeLookActive = false;
      this.callbacks.onFreeLookChange(false);
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (this.callbacks.isTitle()) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onTitleStart();
      }
      return;
    }

    // F2 toggles Free-Look Mouse-Joystick camera control!
    if (e.code === 'F2') {
      e.preventDefault();
      if (this.callbacks.isPlaying()) {
        this.toggleFreeLook();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (this.freeLookActive) {
        this.setFreeLook(false);
      }
      this.callbacks.onPauseToggle();
      return;
    }

    if (!this.callbacks.isPlaying()) return;

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.code === 'Space') this.jumpBufferTimer = 0.13;
      if (e.code === 'KeyE') this.interactPending = true;
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.isMouseDragging = false;
    this.activeLookTouchId = null;
    this.cursorNormX = 0;
    this.cursorNormY = 0;
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.keys.clear();
      this.isMouseDragging = false;
      this.activeLookTouchId = null;
      this.cursorNormX = 0;
      this.cursorNormY = 0;
    }
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (!this.callbacks.isPlaying()) return;
    // If F2 Free-Look is ON and pointer lock isn't engaged yet, clicking the game canvas locks the cursor (PUBG feel)
    if (this.freeLookActive && this.canvasEl && document.pointerLockElement !== this.canvasEl) {
      try {
        const res = this.canvasEl.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback delta remains active
      }
      return;
    }
    if (e.button === 0 || e.button === 2) {
      this.isMouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (!this.callbacks.isPlaying()) return;

    // 1. Pointer Lock active (PUBG-style 360° free mouse rotation)
    if (document.pointerLockElement === this.canvasEl) {
      // Use native movementX/Y when provided; fall back cleanly to clientX/Y delta if synthetic
      if (e.movementX !== 0 || e.movementY !== 0) {
        this.lookDeltaX -= e.movementX * 0.0046 * this.cameraSensitivity;
        this.lookDeltaY += e.movementY * 0.0042 * this.cameraSensitivity;
        return;
      }
    }

    // 2. F2 Free-Look direct 1:1 mouse movement (no click needed, zero edge drift)
    if (this.freeLookActive) {
      if (this.hasFreeLookPrev) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lookDeltaX -= dx * 0.0052 * this.cameraSensitivity;
        this.lookDeltaY += dy * 0.0048 * this.cameraSensitivity;
      }
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.hasFreeLookPrev = true;
      return;
    }

    // 3. Standard click-and-drag fallback when F2 is OFF
    if (!this.isMouseDragging) return;
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    this.lookDeltaX -= dx * 0.0055 * this.cameraSensitivity;
    this.lookDeltaY += dy * 0.0048 * this.cameraSensitivity;
  };

  private handleMouseUp = () => {
    this.isMouseDragging = false;
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.callbacks.isPlaying()) return;
    e.preventDefault();
    this.zoomDelta += Math.sign(e.deltaY) * 0.55;
  };

  private handleTouchStart = (e: TouchEvent) => {
    if (!this.callbacks.isPlaying()) return;
    if (this.activeLookTouchId !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    this.activeLookTouchId = touch.identifier;
    this.lastTouchX = touch.clientX;
    this.lastTouchY = touch.clientY;
  };

  private handleTouchMove = (e: TouchEvent) => {
    if (!this.callbacks.isPlaying() || this.activeLookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeLookTouchId) {
        e.preventDefault();
        const dx = t.clientX - this.lastTouchX;
        const dy = t.clientY - this.lastTouchY;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
        this.lookDeltaX -= dx * 0.0068 * this.cameraSensitivity;
        this.lookDeltaY += dy * 0.0058 * this.cameraSensitivity;
        break;
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent) => {
    if (this.activeLookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeLookTouchId) {
        this.activeLookTouchId = null;
        break;
      }
    }
  };
}
