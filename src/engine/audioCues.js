const listeners = new Set();

export const AvatarAudioCue = {
  HOVER: 'hover',
  CLICK: 'click',
  NOTIFICATION: 'notification',
  WAKE: 'wake',
  SLEEP: 'sleep',
  THINKING: 'thinking',
};

export function emitAvatarAudioCue(cue, payload = {}) {
  listeners.forEach((listener) => listener(cue, payload));
}

export function subscribeAvatarAudioCues(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function createAvatarSynth() {
  let context = null;
  let master = null;

  const getContext = () => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;

    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.13;
      master.connect(context.destination);
    }

    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }

    return context;
  };

  const tone = (frequency, start, duration, type = 'sine', gain = 0.45) => {
    const ctx = getContext();
    if (!ctx || !master) return;

    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(envelope);
    envelope.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  };

  const play = (cue) => {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (cue === AvatarAudioCue.HOVER) {
      tone(880, now, 0.045, 'sine', 0.16);
      return;
    }

    if (cue === AvatarAudioCue.CLICK) {
      tone(620, now, 0.06, 'triangle', 0.28);
      tone(930, now + 0.055, 0.08, 'sine', 0.22);
      return;
    }

    if (cue === AvatarAudioCue.NOTIFICATION) {
      tone(740, now, 0.09, 'triangle', 0.28);
      tone(1040, now + 0.09, 0.12, 'sine', 0.22);
      return;
    }

    if (cue === AvatarAudioCue.THINKING) {
      tone(420, now, 0.07, 'sine', 0.12);
      tone(460, now + 0.12, 0.07, 'sine', 0.1);
      tone(500, now + 0.24, 0.07, 'sine', 0.1);
      return;
    }

    if (cue === AvatarAudioCue.WAKE) {
      tone(360, now, 0.08, 'sine', 0.12);
      tone(720, now + 0.08, 0.12, 'sine', 0.18);
      return;
    }

    if (cue === AvatarAudioCue.SLEEP) {
      tone(420, now, 0.12, 'sine', 0.08);
      tone(260, now + 0.09, 0.16, 'sine', 0.06);
    }
  };

  return { play };
}
