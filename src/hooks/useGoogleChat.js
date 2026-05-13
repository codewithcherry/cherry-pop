import { useState, useEffect, useCallback } from 'react';

/**
 * useGoogleChat — React hook that bridges renderer ↔ Google Chat IPC
 *
 * Manages:
 * - Connection status
 * - OAuth flow trigger
 * - Space listing & selection
 * - Real-time status updates from main process
 */
export function useGoogleChat() {
  const [status, setStatus] = useState({
    connected:       false,
    hasCredentials:  false,
    monitoredSpaces: [],
    userProfile:     null, // { name, email, picture }
  });
  const [spaces, setSpaces] = useState([]);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState(null);

  // ── Bootstrap: get initial status ────────────────────────────────────────
  useEffect(() => {
    if (!window.electronAPI) return;

    window.electronAPI.chatGetStatus().then(setStatus).catch(() => {});

    // Subscribe to real-time status updates from main
    const cleanup = window.electronAPI.onChatStatus((payload) => {
      setStatus((prev) => ({ ...prev, ...payload }));
    });

    return cleanup;
  }, []);

  // ── Save OAuth credentials ────────────────────────────────────────────────
  const saveCredentials = useCallback((clientId, clientSecret) => {
    if (!window.electronAPI) return;
    window.electronAPI.chatSaveCredentials({ clientId, clientSecret });
    setStatus((prev) => ({ ...prev, hasCredentials: !!(clientId && clientSecret) }));
  }, []);

  // ── Trigger OAuth2 flow ───────────────────────────────────────────────────
  const authenticate = useCallback(async () => {
    if (!window.electronAPI) return;
    setAuthLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI.chatAuthenticate();
      if (!result.success) {
        setError(result.error || 'Authentication failed');
      } else {
        setStatus((prev) => ({ ...prev, connected: true }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // ── Fetch available spaces ────────────────────────────────────────────────
  const loadSpaces = useCallback(async () => {
    if (!window.electronAPI || !status.connected) return;
    setLoadingSpaces(true);
    setError(null);
    try {
      const result = await window.electronAPI.chatListSpaces();
      if (result.success) {
        setSpaces(result.spaces);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSpaces(false);
    }
  }, [status.connected]);

  // ── Toggle a space in/out of monitored list ───────────────────────────────
  const toggleSpace = useCallback((spaceName) => {
    setStatus((prev) => {
      const isMonitored = prev.monitoredSpaces.includes(spaceName);
      const updated = isMonitored
        ? prev.monitoredSpaces.filter((n) => n !== spaceName)
        : [...prev.monitoredSpaces, spaceName];

      window.electronAPI?.chatSetMonitoredSpaces(updated);
      return { ...prev, monitoredSpaces: updated };
    });
  }, []);

  // ── Sign out ──────────────────────────────────────────────────────────────
  const signOut = useCallback(() => {
    window.electronAPI?.chatSignOut();
    setStatus((prev) => ({ ...prev, connected: false, monitoredSpaces: [], userProfile: null }));
    setSpaces([]);
  }, []);

  return {
    status,
    spaces,
    loadingSpaces,
    authLoading,
    error,
    saveCredentials,
    authenticate,
    loadSpaces,
    toggleSpace,
    signOut,
  };
}
