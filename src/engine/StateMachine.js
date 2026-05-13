/**
 * Layered avatar state machine.
 *
 * Brainy has one primary animation state plus lightweight overlay layers.
 * Example: IDLE + CURIOUS, THINKING + PROCESSING, ALERT + NOTIFICATION.
 */

export const AvatarState = {
  IDLE: 'IDLE',
  HOVER: 'HOVER',
  CLICK: 'CLICK',
  DRAG: 'DRAG',
  ALERT: 'ALERT',
  THINKING: 'THINKING',
  POLLING: 'POLLING',
  SLEEP: 'SLEEP',
  WAKE: 'WAKE',
  HAPPY: 'HAPPY',
  CURIOUS: 'CURIOUS',
  PROCESSING: 'PROCESSING',
  NOTIFICATION: 'NOTIFICATION',
  FOCUS_MODE: 'FOCUS_MODE',
};

export const AvatarLayer = {
  HOVER: AvatarState.HOVER,
  HAPPY: AvatarState.HAPPY,
  CURIOUS: AvatarState.CURIOUS,
  PROCESSING: AvatarState.PROCESSING,
  NOTIFICATION: AvatarState.NOTIFICATION,
  FOCUS_MODE: AvatarState.FOCUS_MODE,
};

const PRIMARY_STATES = new Set([
  AvatarState.IDLE,
  AvatarState.CLICK,
  AvatarState.DRAG,
  AvatarState.ALERT,
  AvatarState.THINKING,
  AvatarState.POLLING,
  AvatarState.SLEEP,
  AvatarState.WAKE,
]);

const STATE_DURATIONS = {
  [AvatarState.IDLE]: null,
  [AvatarState.CLICK]: 720,
  [AvatarState.DRAG]: null,
  [AvatarState.ALERT]: 5200,
  [AvatarState.THINKING]: 5200,
  [AvatarState.POLLING]: 3600,
  [AvatarState.SLEEP]: null,
  [AvatarState.WAKE]: 1200,
};

const LAYER_DURATIONS = {
  [AvatarLayer.HOVER]: null,
  [AvatarLayer.HAPPY]: 1200,
  [AvatarLayer.CURIOUS]: 2400,
  [AvatarLayer.PROCESSING]: null,
  [AvatarLayer.NOTIFICATION]: 5200,
  [AvatarLayer.FOCUS_MODE]: null,
};

const SLEEP_IDLE_MINUTES = 2;
const AMBIENT_LAYERS = new Set([
  AvatarLayer.CURIOUS,
  AvatarLayer.PROCESSING,
]);

export class AvatarStateMachine {
  constructor(onStateChange) {
    this.primaryState = AvatarState.IDLE;
    this.layers = new Set();
    this.onStateChange = onStateChange;
    this._autoTimer = null;
    this._sleepTimer = null;
    this._layerTimers = new Map();
    this._listeners = [];
    this._sequence = 0;
    this._startSleepTimer();
  }

  getState() {
    return this.primaryState;
  }

  getSnapshot() {
    return {
      primary: this.primaryState,
      layers: Array.from(this.layers),
      sequence: this._sequence,
    };
  }

  transition(newState) {
    if (!newState) return false;

    if (!PRIMARY_STATES.has(newState)) {
      return this.addLayer(newState);
    }

    const prev = this.getSnapshot();
    this.primaryState = newState;
    this._sequence += 1;
    this._clearAutoTimer();

    const duration = STATE_DURATIONS[newState];
    if (duration !== null) {
      this._autoTimer = setTimeout(() => {
        this.transition(AvatarState.IDLE);
      }, duration);
    }

    if (newState !== AvatarState.SLEEP) {
      this._resetSleepTimer();
    }

    this._emit(prev);
    return true;
  }

  forceState(newState) {
    return this.transition(newState);
  }

  addLayer(layer, duration = LAYER_DURATIONS[layer]) {
    if (!layer) return false;

    const prev = this.getSnapshot();
    this.layers.add(layer);
    this._sequence += 1;

    this._clearLayerTimer(layer);
    if (duration !== null && duration !== undefined) {
      this._layerTimers.set(layer, setTimeout(() => {
        this.removeLayer(layer);
      }, duration));
    }

    if (!AMBIENT_LAYERS.has(layer)) {
      this._resetSleepTimer();
    }
    this._emit(prev);
    return true;
  }

  removeLayer(layer) {
    if (!this.layers.has(layer)) return false;

    const prev = this.getSnapshot();
    this.layers.delete(layer);
    this._sequence += 1;
    this._clearLayerTimer(layer);
    this._emit(prev);
    return true;
  }

  clearLayers() {
    if (this.layers.size === 0) return;
    const prev = this.getSnapshot();
    this.layers.clear();
    this._layerTimers.forEach((timer) => clearTimeout(timer));
    this._layerTimers.clear();
    this._sequence += 1;
    this._emit(prev);
  }

  addListener(fn) {
    this._listeners.push(fn);
    return () => {
      this._listeners = this._listeners.filter((listener) => listener !== fn);
    };
  }

  wakeUp() {
    if (this.primaryState === AvatarState.SLEEP) {
      this.transition(AvatarState.WAKE);
      return;
    }
    this._resetSleepTimer();
  }

  _emit(prevSnapshot) {
    const next = this.getSnapshot();
    this.onStateChange?.(next, prevSnapshot);
    this._listeners.forEach((fn) => fn(next, prevSnapshot));
  }

  _clearAutoTimer() {
    if (!this._autoTimer) return;
    clearTimeout(this._autoTimer);
    this._autoTimer = null;
  }

  _clearLayerTimer(layer) {
    const timer = this._layerTimers.get(layer);
    if (!timer) return;
    clearTimeout(timer);
    this._layerTimers.delete(layer);
  }

  _startSleepTimer() {
    this._sleepTimer = setTimeout(() => {
      if (this.primaryState === AvatarState.IDLE && !this.layers.has(AvatarLayer.HOVER)) {
        this.transition(AvatarState.SLEEP);
      }
    }, SLEEP_IDLE_MINUTES * 60 * 1000);
  }

  _resetSleepTimer() {
    if (this._sleepTimer) clearTimeout(this._sleepTimer);
    if (this.primaryState !== AvatarState.SLEEP) {
      this._startSleepTimer();
    }
  }

  destroy() {
    this._clearAutoTimer();
    if (this._sleepTimer) clearTimeout(this._sleepTimer);
    this._layerTimers.forEach((timer) => clearTimeout(timer));
    this._layerTimers.clear();
    this._listeners = [];
  }
}
