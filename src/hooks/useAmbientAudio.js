import { useEffect, useRef, useState, useCallback } from 'react';

const TARGET_VOLUME = 0.42;

export function useAmbientAudio({ src = '/audio/umbra-idle-ost.m4a', ducked = false } = {}) {
  const audioRef = useRef(null);
  const rafRef = useRef(null);
  const userMutedRef = useRef(false);
  const startedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const fadeTo = useCallback((target, durationMs = 700, onDone) => {
    const el = audioRef.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const startVol = el.volume;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / Math.max(1, durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      el.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        if (onDone) onDone();
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, []);

  const startPlayback = useCallback(async () => {
    const el = audioRef.current;
    if (!el || userMutedRef.current) return;
    try {
      if (el.paused) {
        el.volume = 0;
        await el.play();
      }
      startedRef.current = true;
      setIsPlaying(true);
      fadeTo(TARGET_VOLUME, 1100);
    } catch (_) {
      // Autoplay bloqueado hasta interacción del usuario
    }
  }, [fadeTo]);

  useEffect(() => {
    const el = new Audio(src);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    audioRef.current = el;

    const unlock = (e) => {
      if (e.target?.closest?.('.audio-toggle')) return;
      if (startedRef.current || userMutedRef.current) return;
      startPlayback();
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      el.pause();
      el.src = '';
      audioRef.current = null;
    };
  }, [src, startPlayback]);

  // Atenuar y pausar automáticamente al abrir el tráiler; reanudar al cerrar
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !startedRef.current || userMutedRef.current) return;

    if (ducked) {
      fadeTo(0, 420, () => {
        if (audioRef.current) audioRef.current.pause();
      });
    } else {
      el.play()
        .then(() => {
          setIsPlaying(true);
          fadeTo(TARGET_VOLUME, 800);
        })
        .catch(() => {});
    }
  }, [ducked, fadeTo]);

  const toggleAudio = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;

    if (isPlaying && !el.paused) {
      userMutedRef.current = true;
      setIsPlaying(false);
      fadeTo(0, 380, () => {
        if (audioRef.current) audioRef.current.pause();
      });
    } else {
      userMutedRef.current = false;
      startPlayback();
    }
  }, [isPlaying, fadeTo, startPlayback]);

  return { isPlaying, toggleAudio };
}
