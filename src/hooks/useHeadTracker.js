import { useEffect, useRef, useCallback } from 'react';

export function useHeadTracker() {
  const videoRef = useRef(null);
  const headTarget = useRef({ x: 0, y: 0, z: 3.45 });
  const headCurrent = useRef({ x: 0, y: 0, z: 3.45 });
  const modeRef = useRef('pointer');
  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);

  useEffect(() => {
    const onPointerMove = (e) => {
      if (modeRef.current === 'mediapipe') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      headTarget.current.x = nx * 0.95;
      headTarget.current.y = -ny * 0.58;
      headTarget.current.z = 3.45;
    };

    const onDeviceOrientation = (e) => {
      if (modeRef.current === 'mediapipe' || e.gamma === null || e.beta === null) return;
      const gx = Math.max(-30, Math.min(30, e.gamma)) / 30;
      const gy = Math.max(-25, Math.min(25, e.beta - 45)) / 25;
      headTarget.current.x = gx * 0.95;
      headTarget.current.y = -gy * 0.58;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
    };
  }, []);

  const stopCamera = useCallback(() => {
    modeRef.current = 'pointer';
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');

        if (!landmarkerRef.current) {
          const resolver = await FilesetResolver.forVisionTasks(
            'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
          );
          landmarkerRef.current = await FaceLandmarker.createFromOptions(resolver, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
              delegate: 'GPU'
            },
            runningMode: 'VIDEO',
            numFaces: 1
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (!videoEl) return;
        videoEl.srcObject = stream;
        await videoEl.play();

        modeRef.current = 'mediapipe';

        const loop = () => {
          if (cancelled || modeRef.current !== 'mediapipe' || !landmarkerRef.current || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = v.currentTime;
            const res = landmarkerRef.current.detectForVideo(v, performance.now());
            if (res?.faceLandmarks?.length > 0) {
              const lm = res.faceLandmarks[0];
              const nose = lm[168] || lm[1];
              const leftEye = lm[33];
              const rightEye = lm[263];
              if (nose) {
                const mx = (0.5 - nose.x) * 2.0;
                const my = (0.5 - nose.y) * 1.4;
                headTarget.current.x = Math.max(-1.25, Math.min(1.25, mx * 1.25));
                headTarget.current.y = Math.max(-0.75, Math.min(0.75, my * 0.85));
              }
              if (leftEye && rightEye) {
                const eyeDist = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
                const depth = 3.45 * (0.14 / Math.max(0.06, Math.min(0.28, eyeDist)));
                headTarget.current.z = Math.max(2.3, Math.min(4.5, depth));
              }
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch (_) {
        // Sin permisos de cámara: mantener controles por defecto (cursor / giroscopio) sin mostrar avisos
        stopCamera();
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    headTarget,
    headCurrent
  };
}
