import { useEffect, useCallback, useRef } from 'react';
import { AvatarState, AvatarLayer } from '../engine/StateMachine';
import { AvatarAudioCue, emitAvatarAudioCue } from '../engine/audioCues';

/**
 * Handles Electron window dragging and preserves click reactions.
 */
export function useDrag(stateMachine) {
  const isDragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const hasMoved = useRef(false);

  const onMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    isDragging.current = true;
    hasMoved.current = false;
    lastPos.current = { x: e.screenX, y: e.screenY };
    e.preventDefault();
  }, []);

  const onMouseMove = useCallback((e) => {
    if (!isDragging.current) return;

    const deltaX = e.screenX - lastPos.current.x;
    const deltaY = e.screenY - lastPos.current.y;
    lastPos.current = { x: e.screenX, y: e.screenY };

    if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
      if (!hasMoved.current) {
        hasMoved.current = true;
        stateMachine?.removeLayer?.(AvatarLayer.HOVER);
        stateMachine?.transition(AvatarState.DRAG);
      }
      window.electronAPI?.moveWindow({ deltaX, deltaY });
    }
  }, [stateMachine]);

  const onMouseUp = useCallback(() => {
    if (!isDragging.current) return;
    isDragging.current = false;

    window.electronAPI?.setIgnoreMouseEvents(true, { forward: true });

    if (hasMoved.current) {
      stateMachine?.transition(AvatarState.IDLE);
    } else {
      stateMachine?.addLayer?.(AvatarLayer.HAPPY);
      stateMachine?.transition(AvatarState.CLICK);
      emitAvatarAudioCue(AvatarAudioCue.CLICK);
    }

    stateMachine?.wakeUp();
  }, [stateMachine]);

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [onMouseMove, onMouseUp]);

  const getIsDragging = useCallback(() => isDragging.current, []);

  return { onMouseDown, getIsDragging };
}
