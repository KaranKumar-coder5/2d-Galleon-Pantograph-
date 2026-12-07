const NUDGE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

export class Input {
  constructor({ canvas, game }) {
    this.canvas = canvas;
    this.game = game;
    this.pointerId = null;
    this.held = new Set();
    this.shift = false;
    this.lastPointer = { x: 0, y: 0 };

    canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    canvas.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', () => this.clearHeld());
  }

  toDesign(event) {
    const view = this.game.view;
    const rect = this.canvas.getBoundingClientRect();
    const scale = view.scale || 1;
    return {
      x: (event.clientX - rect.left - view.offsetX) / scale,
      y: (event.clientY - rect.top - view.offsetY) / scale,
    };
  }

  handlePointerDown = (event) => {
    this.game.unlockAudio();
    if (this.pointerId !== null) return;
    const point = this.toDesign(event);
    this.pointerId = event.pointerId;
    this.lastPointer = point;
    this.canvas.setPointerCapture?.(event.pointerId);
    this.game.handlePointerDown(point, event);
    this.canvas.classList.toggle('is-grabbing', Boolean(this.game.dragging));
    event.preventDefault();
  };

  handlePointerMove = (event) => {
    if (event.pointerId !== this.pointerId) return;
    const point = this.toDesign(event);
    this.lastPointer = point;
    this.game.handlePointerMove(point, event);
    event.preventDefault();
  };

  handlePointerUp = (event) => {
    if (event.pointerId !== this.pointerId) return;
    this.game.handlePointerUp(this.toDesign(event), event);
    this.canvas.releasePointerCapture?.(event.pointerId);
    this.pointerId = null;
    this.canvas.classList.remove('is-grabbing');
  };

  handleKeyDown = (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    this.game.unlockAudio();
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.shift = true;

    if (NUDGE_KEYS.has(event.code)) {
      event.preventDefault();
      if (!this.held.has(event.code)) {
        this.held.add(event.code);
        this.game.nudgeFromKey(event.code, event.shiftKey);
      }
      return;
    }

    switch (event.code) {
      case 'KeyP':
      case 'Escape':
        event.preventDefault();
        this.game.requestPause();
        break;
      case 'KeyR':
        event.preventDefault();
        this.game.requestRestart();
        break;
      case 'KeyM':
        event.preventDefault();
        this.game.toggleMute();
        break;
      case 'Space':
        event.preventDefault();
        this.game.togglePen();
        break;
      case 'Enter':
        this.game.acceptPrimary();
        break;
      default:
        break;
    }
  };

  handleKeyUp = (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.shift = false;
    this.held.delete(event.code);
  };

  clearHeld() {
    this.held.clear();
    this.shift = false;
  }

  get nudgeVector() {
    let x = 0;
    let y = 0;
    if (this.held.has('ArrowLeft')) x -= 1;
    if (this.held.has('ArrowRight')) x += 1;
    if (this.held.has('ArrowUp')) y -= 1;
    if (this.held.has('ArrowDown')) y += 1;
    return { x, y };
  }

  cancelPointer() {
    if (this.pointerId !== null) {
      this.canvas.releasePointerCapture?.(this.pointerId);
      this.pointerId = null;
      this.canvas.classList.remove('is-grabbing');
    }
  }
}
