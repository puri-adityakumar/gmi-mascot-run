import { InputSnapshot } from './simulation';

export interface InputCallbacks {
  onStartOrJump: () => void;
  onPauseToggle: () => void;
  onReboot: () => void;
  onMuteToggle: () => void;
  onUserGesture: () => void;
}

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const CROUCH_KEYS = new Set(['ArrowDown', 'KeyS']);

export class InputController {
  private jumpKeysHeld = new Set<string>();
  private crouchKeysHeld = new Set<string>();
  private touchJumpHeld = false;
  private touchCrouchHeld = false;
  private jumpEdgeQueued = false;
  private callbacks: InputCallbacks;
  private attached = false;

  // Touch swipe tracking on playfield
  private swipeStartY: number | null = null;
  private swipePointerId: number | null = null;
  private swipeTriggeredCrouch = false;
  private playfieldEl: HTMLElement | null = null;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
  }

  attach(playfieldEl: HTMLElement | null): void {
    if (this.attached) return;
    this.attached = true;
    this.playfieldEl = playfieldEl;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    if (playfieldEl) {
      playfieldEl.addEventListener('pointerdown', this.handlePlayfieldPointerDown);
      playfieldEl.addEventListener('pointermove', this.handlePlayfieldPointerMove);
      playfieldEl.addEventListener('pointerup', this.handlePlayfieldPointerUp);
      playfieldEl.addEventListener('pointercancel', this.handlePlayfieldPointerUp);
    }
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);

    if (this.playfieldEl) {
      this.playfieldEl.removeEventListener('pointerdown', this.handlePlayfieldPointerDown);
      this.playfieldEl.removeEventListener('pointermove', this.handlePlayfieldPointerMove);
      this.playfieldEl.removeEventListener('pointerup', this.handlePlayfieldPointerUp);
      this.playfieldEl.removeEventListener('pointercancel', this.handlePlayfieldPointerUp);
    }
    this.playfieldEl = null;
    this.clearAll();
  }

  clearAll(): void {
    this.jumpKeysHeld.clear();
    this.crouchKeysHeld.clear();
    this.touchJumpHeld = false;
    this.touchCrouchHeld = false;
    this.jumpEdgeQueued = false;
    this.swipeStartY = null;
    this.swipePointerId = null;
    this.swipeTriggeredCrouch = false;
  }

  setTouchJump(down: boolean): void {
    this.callbacks.onUserGesture();
    if (down && !this.touchJumpHeld) {
      this.jumpEdgeQueued = true;
      this.callbacks.onStartOrJump();
    }
    this.touchJumpHeld = down;
  }

  setTouchCrouch(down: boolean): void {
    this.callbacks.onUserGesture();
    this.touchCrouchHeld = down;
  }

  consumeSnapshot(): InputSnapshot {
    const edge = this.jumpEdgeQueued;
    this.jumpEdgeQueued = false;
    return {
      jumpPressedEdge: edge,
      jumpHeld: this.jumpKeysHeld.size > 0 || this.touchJumpHeld,
      crouchHeld: this.crouchKeysHeld.size > 0 || this.touchCrouchHeld,
    };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.callbacks.onUserGesture();

    // Ignore typing in inputs if any exist
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    if (e.code === 'Space' && document.body.dataset.state === 'gameover' && target?.closest('button, a[href]')) {
      return;
    }

    if (JUMP_KEYS.has(e.code)) {
      e.preventDefault();
      if (!e.repeat && !this.jumpKeysHeld.has(e.code)) {
        this.jumpKeysHeld.add(e.code);
        this.jumpEdgeQueued = true;
        this.callbacks.onStartOrJump();
      }
      return;
    }

    if (e.code === 'Enter') {
      // Allow Enter on READY screen to start cleanly
      if (document.body.dataset.state === 'title') {
        e.preventDefault();
        this.callbacks.onStartOrJump();
      }
      return;
    }

    if (CROUCH_KEYS.has(e.code)) {
      e.preventDefault();
      this.crouchKeysHeld.add(e.code);
      return;
    }

    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      e.preventDefault();
      this.callbacks.onPauseToggle();
      return;
    }

    if (e.code === 'KeyR' && !e.repeat) {
      this.callbacks.onReboot();
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.callbacks.onMuteToggle();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (JUMP_KEYS.has(e.code)) {
      this.jumpKeysHeld.delete(e.code);
    } else if (CROUCH_KEYS.has(e.code)) {
      this.crouchKeysHeld.delete(e.code);
    }
  };

  private handleBlur = (): void => {
    this.clearAll();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  private handlePlayfieldPointerDown = (e: PointerEvent): void => {
    // Only act on direct canvas/playfield touch/click (not UI buttons)
    if (e.target !== this.playfieldEl && (e.target as HTMLElement)?.tagName !== 'CANVAS') {
      return;
    }
    this.callbacks.onUserGesture();
    if (e.pointerType === 'touch') {
      this.swipeStartY = e.clientY;
      this.swipePointerId = e.pointerId;
      this.swipeTriggeredCrouch = false;
      this.touchJumpHeld = true;
      this.jumpEdgeQueued = true;
      this.callbacks.onStartOrJump();
    }
  };

  private handlePlayfieldPointerMove = (e: PointerEvent): void => {
    if (this.swipePointerId !== e.pointerId || this.swipeStartY === null) return;
    const dy = e.clientY - this.swipeStartY;
    if (dy > 32 && !this.swipeTriggeredCrouch) {
      this.swipeTriggeredCrouch = true;
      this.touchJumpHeld = false;
      this.touchCrouchHeld = true;
    }
  };

  private handlePlayfieldPointerUp = (e: PointerEvent): void => {
    if (this.swipePointerId !== e.pointerId) return;
    this.swipeStartY = null;
    this.swipePointerId = null;
    this.touchJumpHeld = false;
    if (this.swipeTriggeredCrouch) {
      this.touchCrouchHeld = false;
      this.swipeTriggeredCrouch = false;
    }
  };
}
