export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (from, to, amount) => from + (to - from) * amount;

export function approach(current, target, stiffness, delta) {
  const normalized = 1 - Math.pow(1 - stiffness, delta * 60);
  return lerp(current, target, clamp(normalized, 0, 1));
}

export function springAxis(axis, target, config, delta) {
  const stiffness = config.stiffness ?? 170;
  const damping = config.damping ?? 20;
  const mass = config.mass ?? 1;
  const force = (target - axis.value) * stiffness;
  const dampingForce = axis.velocity * damping;
  const acceleration = (force - dampingForce) / mass;

  axis.velocity += acceleration * delta;
  axis.value += axis.velocity * delta;

  return axis.value;
}

export function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}
