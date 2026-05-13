/**
 * Sprite Animation Engine
 * Handles frame-based animation rendering on a <canvas> element.
 * Works with sprite sheets or single-frame fallbacks (CSS-based).
 *
 * Sprite Sheet Layout:
 * Each state occupies a row. Each column is a frame.
 * Sheet format: state → { row, frameCount, fps }
 */

export const SPRITE_CONFIG = {
  // Mapping states to frame indices (0-4) for the 5-frame mascot character
  IDLE:     { frameIndex: 0 },
  CLICK:    { frameIndex: 1 },
  SLEEP:    { frameIndex: 2 },
  DRAG:     { frameIndex: 2 }, // Using the broken/sitting frame for dragging
  THINKING: { frameIndex: 3 },
  ALERT:    { frameIndex: 4 },
};

// Sprite sheet frame dimensions (px)
export const FRAME_WIDTH  = 64;
export const FRAME_HEIGHT = 64;

export class SpriteAnimator {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLImageElement|null} spriteSheet
   */
  constructor(canvas, spriteUrl = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.spriteUrl = spriteUrl;
    this.processedSheet = null;

    this.currentState = 'IDLE';
    this.currentFrame = 0;
    this.frameTimer = 0;
    this.lastTime = null;
    this._rafId = null;
    this._running = false;

    // Canvas rendering resolution
    this.canvas.width  = FRAME_WIDTH;
    this.canvas.height = FRAME_HEIGHT;

    // Source frame dimensions (will be updated dynamically if sprite is loaded)
    this.srcFrameWidth = FRAME_WIDTH;
    this.srcFrameHeight = FRAME_HEIGHT;

    if (spriteUrl) {
      this._loadAndProcessImage(spriteUrl);
    }
  }

  _loadAndProcessImage(url) {
    const img = new Image();
    img.src = url;
    img.onload = () => {
      // The new mascot image is a single static high-quality image
      this.srcFrameWidth = img.width;
      this.srcFrameHeight = img.height;

      const offCanvas = document.createElement('canvas');
      offCanvas.width = img.width;
      offCanvas.height = img.height;
      const oCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      oCtx.drawImage(img, 0, 0);

      const imgData = oCtx.getImageData(0, 0, img.width, img.height);
      const data = imgData.data;
      // Chroma key: replace pure or near white with transparent
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 240 && data[i+1] > 240 && data[i+2] > 240) {
          data[i+3] = 0;
        }
      }
      oCtx.putImageData(imgData, 0, 0);
      this.processedSheet = offCanvas;
      
      this._draw(SPRITE_CONFIG[this.currentState] || SPRITE_CONFIG.IDLE);
    };
  }

  setState(state) {
    if (this.currentState === state) return;
    this.currentState = state;
    this.currentFrame = 0;
    this.frameTimer = 0;
  }

  start() {
    if (this._running) return;
    this._running = true;
    this.lastTime = performance.now();
    this._tick(this.lastTime);
  }

  stop() {
    this._running = false;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _tick(now) {
    if (!this._running) return;

    const delta = now - (this.lastTime || now);
    this.lastTime = now;

    const config = SPRITE_CONFIG[this.currentState] || SPRITE_CONFIG.IDLE;
    
    // It's a static frame per state now, no animation loop needed
    this._draw(config);
    this._rafId = requestAnimationFrame((t) => this._tick(t));
  }

  _draw(config) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const t = performance.now() / 1000;

    if (this.processedSheet) {
      ctx.save();
      
      // Pivot at the bottom center of the avatar for realistic squash/stretch/tilt
      ctx.translate(w / 2, h);

      let scaleX = 1;
      let scaleY = 1;
      let rot = 0;
      let offsetY = 0;
      let offsetX = 0;

      // Apply procedural physics based on state
      switch (this.currentState) {
        case 'IDLE':
          // Smooth breathing / hovering
          offsetY = Math.sin(t * 3) * 3;
          scaleY = 1 + Math.sin(t * 3) * 0.02;
          scaleX = 1 - Math.sin(t * 3) * 0.01;
          break;
        case 'CLICK':
          // Fast bouncy squash and stretch
          scaleY = 0.85 + Math.abs(Math.sin(t * 15)) * 0.3;
          scaleX = 1.15 - Math.abs(Math.sin(t * 15)) * 0.2;
          offsetY = -Math.abs(Math.sin(t * 15)) * 10;
          break;
        case 'DRAG':
          // Dangling pendulum effect
          rot = Math.sin(t * 12) * 0.25;
          offsetY = -10; // Lifted up
          break;
        case 'THINKING':
          // Gentle curious tilt
          rot = Math.sin(t * 2) * 0.1;
          offsetY = Math.sin(t * 4) * 2;
          break;
        case 'ALERT':
          // Aggressive vibrating / shaking
          offsetX = (Math.random() - 0.5) * 4;
          offsetY = (Math.random() - 0.5) * 4 - 5;
          scaleY = 1.05;
          break;
        case 'SLEEP':
          // Squashed down, powered off
          scaleY = 0.85;
          scaleX = 1.05;
          offsetY = 10;
          ctx.globalAlpha = 0.8; // Slightly dimmed
          break;
      }

      // Apply calculated transforms
      ctx.translate(offsetX, offsetY);
      ctx.rotate(rot);
      ctx.scale(scaleX, scaleY);
      
      // Draw the premium image centered on the pivot
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        this.processedSheet,
        0, 0, this.srcFrameWidth, this.srcFrameHeight,
        -w / 2, -h, w, h
      );

      ctx.restore();

      // ─── Particle Effects Overlay ───
      this._drawParticles(ctx, w, h, t);

    } else {
      // Fallback if image fails to load
      this._drawPlaceholder(config);
    }
  }

  _drawParticles(ctx, w, h, t) {
    switch (this.currentState) {
      case 'THINKING': {
        ctx.fillStyle = '#ffd700';
        const dots = [0, 1, 2];
        dots.forEach((i) => {
          const a = Math.sin(t * 4 + i) * 0.5 + 0.5;
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(w/2 + 16 + i * 6, h/2 - 20 - i * 4, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        break;
      }
      case 'ALERT': {
        const flashAlpha = Math.abs(Math.sin(t * 10));
        ctx.fillStyle = '#ff3333';
        ctx.globalAlpha = flashAlpha;
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', w/2 + 24, h/2 - 10);
        ctx.globalAlpha = 1;
        break;
      }
      case 'SLEEP': {
        const zOffset = ((t * 20) % 30);
        ctx.fillStyle = '#c3e4ff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.globalAlpha = 1 - (zOffset / 30);
        ctx.fillText('Z', w/2 + 20 + Math.sin(t * 2) * 5, h/2 - 10 - zOffset);
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText('z', w/2 + 28 + Math.sin(t * 3) * 5, h/2 - 20 - zOffset * 0.8);
        ctx.globalAlpha = 1;
        break;
      }
    }
  }

  _drawPlaceholder(config) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = performance.now() / 1000;

    // Background circle
    const gradient = ctx.createRadialGradient(w/2, h/2, 4, w/2, h/2, w/2);
    gradient.addColorStop(0, '#ff6b9d');
    gradient.addColorStop(1, '#c62a6a');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(w/2, h/2, w/2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // State-specific expressions
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;

    switch (this.currentState) {
      case 'IDLE': {
        // Soft blinking eyes
        const blink = Math.sin(t * 1.2) > 0.95;
        const eyeH = blink ? 1 : 4;
        this._drawEye(ctx, w/2 - 8, h/2 - 4, 3, eyeH);
        this._drawEye(ctx, w/2 + 8, h/2 - 4, 3, eyeH);
        // Gentle smile
        ctx.beginPath();
        ctx.arc(w/2, h/2 + 6, 7, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        break;
      }
      case 'CLICK': {
        // Excited ^-^ eyes
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('^', w/2 - 8, h/2);
        ctx.fillText('^', w/2 + 8, h/2);
        // Big smile
        ctx.beginPath();
        ctx.arc(w/2, h/2 + 4, 9, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
        // Stars
        ctx.fillStyle = '#ffd700';
        ctx.font = '8px sans-serif';
        ctx.fillText('✦', 4, 10);
        ctx.fillText('✦', w - 10, 12);
        break;
      }
      case 'DRAG': {
        // Floating expression — slight tilt
        ctx.save();
        ctx.translate(w/2, h/2);
        ctx.rotate(0.1);
        this._drawEye(ctx, -9, -4, 3, 4);
        this._drawEye(ctx, 9, -4, 3, 4);
        // Open mouth (O shape)
        ctx.beginPath();
        ctx.arc(0, 8, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'THINKING': {
        // Half-closed eye + question mark
        const pulse = Math.sin(t * 3) * 0.5 + 0.5;
        ctx.globalAlpha = 0.5 + pulse * 0.5;
        this._drawEye(ctx, w/2 - 8, h/2 - 4, 3, 2);
        this._drawEye(ctx, w/2 + 8, h/2 - 4, 3, 4);
        ctx.globalAlpha = 1;
        // Squiggly mouth
        ctx.beginPath();
        ctx.moveTo(w/2 - 6, h/2 + 8);
        ctx.quadraticCurveTo(w/2, h/2 + 4, w/2 + 6, h/2 + 8);
        ctx.stroke();
        // Thought dots
        ctx.fillStyle = '#ffd700';
        const dots = [0, 1, 2];
        dots.forEach((i) => {
          const a = Math.sin(t * 4 + i) * 0.5 + 0.5;
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(w/2 + 12 + i * 5, h/2 - 14 - i * 3, 2, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        break;
      }
      case 'ALERT': {
        // Alert ! expression
        const flashAlpha = Math.abs(Math.sin(t * 8));
        // Wide eyes
        this._drawEye(ctx, w/2 - 8, h/2 - 4, 4, 5);
        this._drawEye(ctx, w/2 + 8, h/2 - 4, 4, 5);
        // Worried mouth
        ctx.beginPath();
        ctx.arc(w/2, h/2 + 10, 5, -0.9 * Math.PI, -0.1 * Math.PI);
        ctx.stroke();
        // ! exclamation
        ctx.fillStyle = '#ffd700';
        ctx.globalAlpha = flashAlpha;
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', w/2 + 18, h/2 - 8);
        ctx.globalAlpha = 1;
        break;
      }
      case 'SLEEP': {
        // Sleeping — closed eyes, zzz
        ctx.beginPath();
        ctx.moveTo(w/2 - 10, h/2 - 2);
        ctx.lineTo(w/2 - 4, h/2 - 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w/2 + 4, h/2 - 2);
        ctx.lineTo(w/2 + 10, h/2 - 2);
        ctx.stroke();
        // Zzz floating
        const zOffset = ((t * 15) % 20) - 10;
        ctx.fillStyle = '#c3e4ff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.globalAlpha = 1 - (zOffset + 10) / 25;
        ctx.fillText('z', w/2 + 14 + zOffset * 0.3, h/2 - 12 - zOffset);
        ctx.font = 'bold 6px sans-serif';
        ctx.fillText('z', w/2 + 18 + zOffset * 0.2, h/2 - 20 - zOffset * 0.8);
        ctx.globalAlpha = 1;
        break;
      }
      default:
        break;
    }
  }

  _drawEye(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  destroy() {
    this.stop();
  }
}
