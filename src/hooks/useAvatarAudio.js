import { useEffect, useRef } from 'react';
import { createAvatarSynth, subscribeAvatarAudioCues } from '../engine/audioCues';

export function useAvatarAudio() {
  const synthRef = useRef(null);
  const enabledRef = useRef(true);

  useEffect(() => {
    let cancelled = false;

    window.electronAPI?.getSettings?.().then((settings) => {
      if (cancelled) return;
      enabledRef.current = settings?.soundEnabled !== false;
    }).catch(() => {
      enabledRef.current = true;
    });

    synthRef.current = createAvatarSynth();
    const unsubscribe = subscribeAvatarAudioCues((cue) => {
      if (!enabledRef.current) return;
      synthRef.current?.play(cue);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);
}
