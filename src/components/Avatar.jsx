import React, { useRef, useEffect, useCallback, useMemo } from 'react';
import { AvatarStateMachine, AvatarState, AvatarLayer } from '../engine/StateMachine';
import { AvatarAudioCue, emitAvatarAudioCue } from '../engine/audioCues';
import { useDrag } from '../hooks/useDrag';
import { useNotifications } from '../hooks/useNotifications';
import { useAvatarBehaviorScheduler } from '../hooks/useAvatarBehaviorScheduler';
import { useAvatarAudio } from '../hooks/useAvatarAudio';
import SpeechBubble from './SpeechBubble';
import SettingsPanel from './SettingsPanel';
import RobotAvatar from './RobotAvatar';
import './Avatar.css';

export default function Avatar() {
  const stateMachineRef = useRef(null);

  const [currentState, setCurrentState] = React.useState({
    primary: AvatarState.IDLE,
    layers: [],
    sequence: 0,
  });
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  const stateMachine = useMemo(() => {
    const sm = new AvatarStateMachine((snapshot) => {
      setCurrentState(snapshot);
    });
    stateMachineRef.current = sm;
    return sm;
  }, []);

  const { currentNotification, isVisible, enqueue, dismiss } =
    useNotifications(stateMachine);

  const { onMouseDown, getIsDragging } = useDrag(stateMachine);
  useAvatarBehaviorScheduler(stateMachine);
  useAvatarAudio();

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.setIgnoreMouseEvents(true, { forward: true });
    }
  }, []);

  useEffect(() => {
    return () => stateMachine.destroy();
  }, [stateMachine]);

  const triggerTestNotification = useCallback(() => {
    enqueue({
      id: `test-${Date.now()}`,
      title: 'Mention in #dev-team',
      message: 'Hey @you - urgent deploy issue on Shopify prod',
      priority: 'HIGH',
      source: 'Google Chat',
    });
    stateMachine.addLayer(AvatarLayer.NOTIFICATION);
    stateMachine.transition(AvatarState.ALERT);
    emitAvatarAudioCue(AvatarAudioCue.NOTIFICATION, { priority: 'HIGH' });
  }, [enqueue, stateMachine]);

  useEffect(() => {
    if (!window.electronAPI) return undefined;
    const cleanupSettings = window.electronAPI.onOpenSettings(() => {
      setSettingsOpen(true);
    });
    const cleanupTest = window.electronAPI.onTestNotification(() => {
      triggerTestNotification();
    });
    const cleanupPolling = window.electronAPI.onChatPolling((isPolling) => {
      if (isPolling) {
        stateMachine.wakeUp();
        stateMachine.addLayer(AvatarLayer.PROCESSING);
        stateMachine.transition(AvatarState.POLLING);
      } else {
        stateMachine.removeLayer(AvatarLayer.PROCESSING);
      }
    });
    return () => {
      cleanupSettings();
      cleanupTest();
      cleanupPolling();
    };
  }, [triggerTestNotification, stateMachine]);

  const onDoubleClick = useCallback(() => {
    stateMachine.wakeUp();
    stateMachine.addLayer(AvatarLayer.PROCESSING);
    stateMachine.transition(AvatarState.THINKING);
    emitAvatarAudioCue(AvatarAudioCue.THINKING);
  }, [stateMachine]);

  const handleMouseDown = useCallback((e) => {
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
      window.electronAPI?.showContextMenu();
    } else {
      onMouseDown(e);
    }
  }, [onMouseDown]);

  const handleMouseEnter = useCallback(() => {
    window.electronAPI?.setIgnoreMouseEvents(false);
    stateMachine.wakeUp();
    stateMachine.addLayer(AvatarLayer.HOVER);
    emitAvatarAudioCue(AvatarAudioCue.HOVER);
  }, [stateMachine]);

  const handleMouseLeave = useCallback(() => {
    stateMachine.removeLayer(AvatarLayer.HOVER);
    if (!getIsDragging()) {
      window.electronAPI?.setIgnoreMouseEvents(true, { forward: true });
    }
  }, [getIsDragging, stateMachine]);

  return (
    <div
      className="avatar-root"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {settingsOpen && (
        <SettingsPanel onClose={() => setSettingsOpen(false)} />
      )}

      <div
        className="avatar-interactive-area"
        onMouseDown={handleMouseDown}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        title="Brainy - Right-click for options"
      >
        {isVisible && currentNotification && (
          <SpeechBubble
            notification={currentNotification}
            onDismiss={dismiss}
          />
        )}
        <RobotAvatar state={currentState} />
      </div>
    </div>
  );
}
