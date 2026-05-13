import { useEffect, useMemo, useRef } from 'react';
import { AvatarLayer, AvatarState } from '../engine/StateMachine';
import { approach, clamp, pick, randomBetween, springAxis } from '../engine/motionUtils';

const palettes = {
  idle: ['#00ffcc', '#38bdf8'],
  hover: ['#7dd3fc', '#00ffcc'],
  click: ['#ffd166', '#00ffcc', '#ff7ab6'],
  drag: ['#38bdf8', '#00ffcc', '#f43f5e'],
  alert: ['#f43f5e', '#fb7185', '#ffd166'],
  thinking: ['#a78bfa', '#c4b5fd', '#ffd166'],
  polling: ['#38bdf8', '#00ffcc', '#7dd3fc'],
  sleep: ['#475569', '#7dd3fc'],
  wake: ['#00ffcc', '#7dd3fc', '#f8fafc'],
  happy: ['#ffd166', '#00ffcc'],
  curious: ['#38bdf8', '#a78bfa'],
  processing: ['#00ffcc', '#94a3b8'],
  notification: ['#f43f5e', '#ffd166'],
  focus_mode: ['#38bdf8', '#e2e8f0'],
};

const stateTargets = {
  idle: { scaleX: 1, scaleY: 1, glow: 0.7, breathe: 1, lean: 0 },
  hover: { scaleX: 1.025, scaleY: 1.025, glow: 1.05, breathe: 1.15, lean: 1 },
  click: { scaleX: 1.08, scaleY: 0.92, glow: 1.25, breathe: 1.35, lean: 0 },
  drag: { scaleX: 0.94, scaleY: 1.12, glow: 0.95, breathe: 0.9, lean: 1.2 },
  alert: { scaleX: 1.03, scaleY: 1, glow: 1.35, breathe: 1.2, lean: 0 },
  thinking: { scaleX: 0.98, scaleY: 1.02, glow: 0.95, breathe: 0.85, lean: -0.4 },
  polling: { scaleX: 1, scaleY: 1.01, glow: 1.1, breathe: 1, lean: 0 },
  sleep: { scaleX: 1.04, scaleY: 0.9, glow: 0.25, breathe: 0.35, lean: 0 },
  wake: { scaleX: 1.06, scaleY: 1.08, glow: 1.4, breathe: 1.3, lean: 0 },
};

function normalizeState(snapshot) {
  if (typeof snapshot === 'string') {
    return { primary: snapshot, layers: [], sequence: 0 };
  }
  return {
    primary: snapshot?.primary || AvatarState.IDLE,
    layers: snapshot?.layers || [],
    sequence: snapshot?.sequence || 0,
  };
}

function getClassParts(snapshot) {
  const primary = snapshot.primary.toLowerCase();
  const layers = snapshot.layers.map((layer) => `layer-${layer.toLowerCase()}`);
  return { primary, className: [`state-${primary}`, ...layers].join(' ') };
}

export function useAvatarMotion(snapshot, refs) {
  const normalized = useMemo(() => normalizeState(snapshot), [snapshot]);
  const classParts = useMemo(() => getClassParts(normalized), [normalized]);
  const snapshotRef = useRef(normalized);
  const mouseRef = useRef({ x: 0, y: 0, active: 0 });
  const autoLookRef = useRef({ x: 0, y: 0, tx: 0, ty: 0, nextAt: 0 });
  const particlesRef = useRef([]);
  const blinkRef = useRef({ scale: 1, target: 1, nextAt: 0, phase: 'open' });
  const motionRef = useRef({
    x: { value: 0, velocity: 0 },
    y: { value: 0, velocity: 0 },
    rotate: { value: 0, velocity: 0 },
    scaleX: { value: 1, velocity: 0 },
    scaleY: { value: 1, velocity: 0 },
    glow: 0.7,
    breatheSeed: randomBetween(0, 100),
    burstUntil: 0,
  });

  useEffect(() => {
    snapshotRef.current = normalized;
    if ([AvatarState.CLICK, AvatarState.ALERT, AvatarState.WAKE].includes(normalized.primary)) {
      motionRef.current.burstUntil = performance.now() + 650;
    }
  }, [normalized]);

  useEffect(() => {
    const onMouseMove = (event) => {
      const wrapper = refs.wrapperRef.current;
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const influence = clamp(1 - dist / 360, 0, 1);

      mouseRef.current = {
        x: (dx / dist) * 5.5 * influence,
        y: (dy / dist) * 4.2 * influence,
        active: influence,
      };
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, [refs.wrapperRef]);

  useEffect(() => {
    const canvas = refs.canvasRef.current;
    const root = refs.wrapperRef.current;
    if (!canvas || !root) return undefined;

    const ctx = canvas.getContext('2d');
    const size = 180;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    let last = performance.now();

    const spawnParticle = (kind, count = 1) => {
      const state = snapshotRef.current;
      const primary = state.primary.toLowerCase();
      const layer = state.layers[0]?.toLowerCase();
      const palette = palettes[kind] || palettes[layer] || palettes[primary] || palettes.idle;

      for (let i = 0; i < count; i += 1) {
        if (particlesRef.current.length > 46) return;
        const angle = randomBetween(0, Math.PI * 2);
        const speed = randomBetween(0.15, kind === 'alert' ? 1.5 : 0.75);
        particlesRef.current.push({
          x: randomBetween(64, 116),
          y: randomBetween(48, 120),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - randomBetween(0.1, 0.8),
          size: randomBetween(0.9, kind === 'alert' ? 2.6 : 2.1),
          color: pick(palette),
          life: 1,
          decay: randomBetween(0.012, 0.028),
          fragment: kind === 'polling' || kind === 'processing',
        });
      }
    };

    const tick = (now) => {
      const delta = Math.min((now - last) / 1000, 0.033);
      last = now;
      const time = now / 1000;
      const state = snapshotRef.current;
      const primary = state.primary.toLowerCase();
      const layers = state.layers.map((layer) => layer.toLowerCase());
      const motion = motionRef.current;
      const target = { ...(stateTargets[primary] || stateTargets.idle) };

      if (layers.includes(AvatarLayer.HOVER.toLowerCase())) {
        Object.assign(target, stateTargets.hover);
      }
      if (layers.includes(AvatarLayer.HAPPY.toLowerCase())) {
        target.glow = Math.max(target.glow, 1.2);
        target.scaleX = 1.04;
        target.scaleY = 1.02;
      }
      if (layers.includes(AvatarLayer.FOCUS_MODE.toLowerCase())) {
        target.breathe *= 0.65;
        target.glow *= 0.75;
      }

      const breathe = Math.sin(time * (1.55 + target.breathe * 0.18) + motion.breatheSeed) * 2.2 * target.breathe;
      const float = Math.sin(time * 1.1 + motion.breatheSeed * 0.7) * 4.8 * (primary === 'sleep' ? 0.35 : 1);
      const microX = Math.sin(time * 0.73 + motion.breatheSeed) * 1.4;
      const alertShake = primary === 'alert' ? Math.sin(time * 48) * 2.4 : 0;
      const burst = now < motion.burstUntil ? Math.sin((motion.burstUntil - now) * 0.035) * 3 : 0;

      autoLookRef.current.x = approach(autoLookRef.current.x, autoLookRef.current.tx, 0.055, delta);
      autoLookRef.current.y = approach(autoLookRef.current.y, autoLookRef.current.ty, 0.055, delta);
      if (now > autoLookRef.current.nextAt) {
        const range = primary === 'sleep' ? 1 : layers.includes('curious') ? 4.8 : 3.2;
        autoLookRef.current.tx = randomBetween(-range, range);
        autoLookRef.current.ty = randomBetween(-range * 0.6, range * 0.65);
        autoLookRef.current.nextAt = now + randomBetween(1700, 5200);
      }

      const desiredLookX = mouseRef.current.x * (0.75 + target.lean * 0.1) + autoLookRef.current.x * (1 - mouseRef.current.active * 0.65);
      const desiredLookY = mouseRef.current.y * 0.7 + autoLookRef.current.y * (1 - mouseRef.current.active * 0.65);
      root.style.setProperty('--eye-x', `${desiredLookX.toFixed(2)}px`);
      root.style.setProperty('--eye-y', `${desiredLookY.toFixed(2)}px`);

      const nowMs = now;
      if (blinkRef.current.nextAt === 0) {
        blinkRef.current.nextAt = nowMs + randomBetween(2200, 6200);
      }
      blinkRef.current.target = 1;
      blinkRef.current.phase = 'open';
      blinkRef.current.scale = approach(blinkRef.current.scale, 1, 0.38, delta);
      root.style.setProperty('--blink', '1');
      root.style.setProperty('--eye-wide', layers.includes('hover') || primary === 'alert' ? '1.16' : '1');

      springAxis(motion.x, microX + alertShake, { stiffness: 55, damping: 15 }, delta);
      springAxis(motion.y, float - burst, { stiffness: 60, damping: 16 }, delta);
      springAxis(motion.rotate, (desiredLookX * 0.34 * target.lean) + (primary === 'thinking' ? -5 : 0), { stiffness: 65, damping: 16 }, delta);
      springAxis(motion.scaleX, target.scaleX, { stiffness: 165, damping: 20 }, delta);
      springAxis(motion.scaleY, target.scaleY, { stiffness: 165, damping: 20 }, delta);
      motion.glow = approach(motion.glow, target.glow, 0.08, delta);

      root.style.setProperty('--motion-x', `${motion.x.value.toFixed(2)}px`);
      root.style.setProperty('--motion-y', `${motion.y.value.toFixed(2)}px`);
      root.style.setProperty('--motion-rotate', `${motion.rotate.value.toFixed(2)}deg`);
      root.style.setProperty('--squash-x', motion.scaleX.value.toFixed(3));
      root.style.setProperty('--squash-y', motion.scaleY.value.toFixed(3));
      root.style.setProperty('--body-breathe', `${breathe.toFixed(2)}px`);
      root.style.setProperty('--glow-strength', motion.glow.toFixed(3));

      const emission = {
        idle: 0.016,
        hover: 0.032,
        click: 0.18,
        drag: 0.06,
        alert: 0.16,
        thinking: 0.065,
        polling: 0.09,
        sleep: 0.018,
        wake: 0.12,
      }[primary] || 0.02;
      const layerEmission = layers.includes('processing') || layers.includes('notification') ? 0.04 : 0;
      if (Math.random() < emission + layerEmission) {
        spawnParticle(layers.includes('processing') ? 'processing' : primary, primary === 'click' ? 2 : 1);
      }

      ctx.clearRect(0, 0, size, size);
      particlesRef.current = particlesRef.current.filter((particle) => particle.life > 0);
      for (const particle of particlesRef.current) {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += primary === 'sleep' ? -0.006 : 0.012;
        particle.life -= particle.decay;
        ctx.save();
        ctx.globalAlpha = clamp(particle.life, 0, 1);
        ctx.fillStyle = particle.color;
        ctx.shadowBlur = particle.fragment ? 10 : 7;
        ctx.shadowColor = particle.color;
        if (particle.fragment) {
          ctx.translate(particle.x, particle.y);
          ctx.rotate(time + particle.x);
          ctx.fillRect(-particle.size, -particle.size * 0.45, particle.size * 2.5, particle.size * 0.9);
        } else {
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [refs.canvasRef, refs.wrapperRef]);

  return {
    primary: classParts.primary,
    className: classParts.className,
    layers: normalized.layers,
  };
}
