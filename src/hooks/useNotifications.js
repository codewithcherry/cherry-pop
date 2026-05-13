import { useState, useEffect, useCallback, useRef } from 'react';
import { AvatarLayer, AvatarState } from '../engine/StateMachine';

const STALE_CHAT_NOTIFICATION_MS = 5 * 60 * 1000;

/**
 * useNotifications — manages the notification queue and speech bubble display
 */
export function useNotifications(stateMachine) {
  const [currentNotification, setCurrentNotification] = useState(null);
  const queueRef = useRef([]);
  const currentNotificationRef = useRef(null);
  const isVisibleRef = useRef(false);
  const recentKeysRef = useRef(new Map());
  const displayTimerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  const showNext = useCallback(() => {
    if (queueRef.current.length === 0) {
      currentNotificationRef.current = null;
      isVisibleRef.current = false;
      setIsVisible(false);
      setCurrentNotification(null);
      stateMachine?.removeLayer?.(AvatarLayer.NOTIFICATION);
      stateMachine?.transition(AvatarState.IDLE);
      return;
    }

    const next = queueRef.current.shift();
    window.electronAPI?.ensureWindowVisible?.();
    currentNotificationRef.current = next;
    isVisibleRef.current = true;
    setCurrentNotification(next);
    setIsVisible(true);

    // Trigger alert state on avatar
    stateMachine?.addLayer?.(AvatarLayer.NOTIFICATION);
    stateMachine?.transition(AvatarState.ALERT);

    // Auto-dismiss after display duration
    const duration = next.priority === 'HIGH' ? 8000 : 5000;
    if (displayTimerRef.current) clearTimeout(displayTimerRef.current);
    displayTimerRef.current = setTimeout(() => {
      isVisibleRef.current = false;
      setIsVisible(false);
      setTimeout(showNext, 300); // Gap between notifications
    }, duration);
  }, [stateMachine]);

  const dismiss = useCallback(() => {
    if (displayTimerRef.current) clearTimeout(displayTimerRef.current);
    isVisibleRef.current = false;
    setIsVisible(false);
    setTimeout(showNext, 300);
  }, [showNext]);

  const enqueue = useCallback(
    (notification) => {
      if (isStaleChatNotification(notification)) {
        return;
      }

      const key = getNotificationKey(notification);
      const now = Date.now();
      const recentAt = recentKeysRef.current.get(key);
      if (recentAt && now - recentAt < 30000) {
        return;
      }
      recentKeysRef.current.set(key, now);
      for (const [storedKey, storedAt] of recentKeysRef.current) {
        if (now - storedAt > 60000) {
          recentKeysRef.current.delete(storedKey);
        }
      }

      const enriched = {
        id: Date.now() + Math.random(),
        priority: 'NORMAL',
        timestamp: new Date(),
        ...notification,
      };

      if (enriched.priority === 'HIGH') {
        // High priority: prepend to queue
        queueRef.current = [enriched, ...queueRef.current];
      } else {
        queueRef.current.push(enriched);
      }

      // If nothing showing, show immediately
      if (!currentNotificationRef.current && !isVisibleRef.current) {
        showNext();
      }
    },
    [showNext]
  );

  // Listen for IPC notifications from main process
  useEffect(() => {
    if (!window.electronAPI) return;
    const cleanup = window.electronAPI.onNotify((payload) => {
      enqueue(payload);
    });
    return cleanup;
  }, [enqueue]);

  return {
    currentNotification,
    isVisible,
    enqueue,
    dismiss,
  };
}

function isStaleChatNotification(notification) {
  const source = String(notification?.source || '').toLowerCase();
  if (!source.includes('google')) return false;

  const timestamp = notification?.timestamp;
  if (!timestamp) return false;

  const time = Date.parse(timestamp);
  return Number.isFinite(time) && Date.now() - time > STALE_CHAT_NOTIFICATION_MS;
}

function getNotificationKey(notification) {
  if (notification?.id) return `id:${notification.id}`;
  if (notification?.raw?.spaceName && notification?.raw?.text) {
    return `chat:${notification.raw.spaceName}:${notification.raw.sender || ''}:${notification.raw.text}`;
  }
  return [
    notification?.source || '',
    notification?.sender || notification?.raw?.sender || '',
    notification?.space || notification?.raw?.spaceName || '',
    notification?.title || '',
    notification?.message || '',
  ].join('|');
}
