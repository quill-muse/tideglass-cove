// Tideglass Cove — keyboard + mouse, normalised to the 1280x720 stage.
// Edge events (pressed / clicked / released) are collected per frame and
// cleared by the main loop after it has consumed them.

import { W, H } from './species.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouse = { x: W * 0.7, y: 180, down: false };
    this.mouseDownEdge = false;
    this.mouseUpEdge = false;
    this.clicks = [];
    this.anyGesture = false;

    window.addEventListener('keydown', (event) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.pressed.add(event.code);
        this.anyGesture = true;
      }
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      this.released.add(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    canvas.addEventListener('mousemove', (event) => {
      const pos = this.toStage(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });
    canvas.addEventListener('mousedown', (event) => {
      const pos = this.toStage(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      this.mouseDownEdge = true;
      this.anyGesture = true;
      this.clicks.push({ x: pos.x, y: pos.y });
    });
    window.addEventListener('mouseup', () => {
      if (this.mouse.down) this.mouseUpEdge = true;
      this.mouse.down = false;
    });
    canvas.addEventListener('touchstart', (event) => {
      const touch = event.touches[0];
      if (!touch) return;
      const pos = this.toStage(touch);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      this.mouseDownEdge = true;
      this.anyGesture = true;
      this.clicks.push({ x: pos.x, y: pos.y });
      event.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (event) => {
      const touch = event.touches[0];
      if (!touch) return;
      const pos = this.toStage(touch);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      event.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', (event) => {
      if (this.mouse.down) this.mouseUpEdge = true;
      this.mouse.down = false;
      event.preventDefault();
    }, { passive: false });
  }

  toStage(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = W / Math.max(1, rect.width);
    const scaleY = H / Math.max(1, rect.height);
    return {
      x: Math.max(0, Math.min(W, (event.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(H, (event.clientY - rect.top) * scaleY)),
    };
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  wasReleased(code) {
    return this.released.has(code);
  }

  actionHeld() {
    return this.keys.has('Space') || this.mouse.down;
  }

  actionPressed() {
    return this.pressed.has('Space') || this.mouseDownEdge;
  }

  actionReleased() {
    return this.released.has('Space') || this.mouseUpEdge;
  }

  clearFrame() {
    this.pressed.clear();
    this.released.clear();
    this.clicks.length = 0;
    this.mouseDownEdge = false;
    this.mouseUpEdge = false;
  }
}
