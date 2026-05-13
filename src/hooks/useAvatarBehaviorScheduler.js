import { useEffect, useRef } from 'react';
import { AvatarLayer, AvatarState } from '../engine/StateMachine';
import { randomBetween, pick } from '../engine/motionUtils';

const AMBIENT_LAYERS = [
  AvatarLayer.CURIOUS,
  AvatarLayer.PROCESSING,
];

export function useAvatarBehaviorScheduler(stateMachine) {
  const timerRef = useRef(null);

  useEffect(() => {
    if (!stateMachine) return undefined;

    const schedule = () => {
      timerRef.current = setTimeout(() => {
        const primary = stateMachine.getState();
        if (primary === AvatarState.IDLE) {
          const layer = pick(AMBIENT_LAYERS);
          const duration = layer === AvatarLayer.PROCESSING
            ? randomBetween(1200, 2200)
            : randomBetween(1500, 3200);
          stateMachine.addLayer(layer, duration);
        }
        schedule();
      }, randomBetween(6500, 14000));
    };

    schedule();
    return () => clearTimeout(timerRef.current);
  }, [stateMachine]);
}
