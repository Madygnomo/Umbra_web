/**
 * UMBRA — Head Tracker MediaPipe (FaceLandmarker) + Fallback Mouse/Giroscopio
 * Provee desplazamiento suavizado (x, y, z) para proyección Off-Axis en tiempo real.
 */

export function createHeadTracker({ videoEl, toggleBtn }) {
    const state = {
        targetX: 0,
        targetY: 0,
        targetZ: 3.45,
        currentX: 0,
        currentY: 0,
        currentZ: 3.45,
        mode: 'pointer', // 'pointer' | 'mediapipe'
        running: false,
        faceLandmarker: null,
        stream: null,
        lastVideoTime: -1,
        rafId: null
    };

    // Fallback inmediato por mouse (escritorio)
    window.addEventListener('pointermove', (e) => {
        if (state.mode === 'mediapipe') return;
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        state.targetX = nx * 0.95;
        state.targetY = -ny * 0.58;
        state.targetZ = 3.45;
    }, { passive: true });

    // Fallback por inclinación en móviles (giroscopio)
    window.addEventListener('deviceorientation', (e) => {
        if (state.mode === 'mediapipe' || e.gamma === null || e.beta === null) return;
        const gx = Math.max(-30, Math.min(30, e.gamma)) / 30;
        const gy = Math.max(-25, Math.min(25, e.beta - 45)) / 25;
        state.targetX = gx * 0.95;
        state.targetY = -gy * 0.58;
    }, { passive: true });

    async function startMediaPipe() {
        if (state.running) {
            stopMediaPipe();
            return;
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            if (toggleBtn) toggleBtn.textContent = 'Cámara no disponible (usando cursor)';
            return;
        }

        try {
            if (toggleBtn) toggleBtn.textContent = 'Cargando MediaPipe...';

            const vision = await import('@mediapipe/tasks-vision');
            const { FilesetResolver, FaceLandmarker } = vision;

            if (!state.faceLandmarker) {
                const filesetResolver = await FilesetResolver.forVisionTasks(
                    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
                );
                state.faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
                    baseOptions: {
                        modelAssetPath:
                            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
                        delegate: 'GPU'
                    },
                    runningMode: 'VIDEO',
                    numFaces: 1
                });
            }

            state.stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
                audio: false
            });

            videoEl.srcObject = state.stream;
            await videoEl.play();

            state.mode = 'mediapipe';
            state.running = true;
            if (toggleBtn) {
                toggleBtn.textContent = 'MediaPipe Activo (Desactivar)';
                toggleBtn.classList.add('is-active');
            }

            detectLoop();
        } catch (err) {
            console.warn('[UMBRA HeadTracker] No se pudo iniciar cámara:', err);
            stopMediaPipe();
            if (toggleBtn) toggleBtn.textContent = 'Sin acceso a cámara (usando cursor)';
        }
    }

    function detectLoop() {
        if (!state.running || !state.faceLandmarker) return;

        if (videoEl.readyState >= 2 && videoEl.currentTime !== state.lastVideoTime) {
            state.lastVideoTime = videoEl.currentTime;
            const res = state.faceLandmarker.detectForVideo(videoEl, performance.now());

            if (res && res.faceLandmarks && res.faceLandmarks.length > 0) {
                const lm = res.faceLandmarks[0];
                // Puente nasal (168), ojo izq (33), ojo der (263)
                const nose = lm[168] || lm[1];
                const leftEye = lm[33];
                const rightEye = lm[263];

                if (nose) {
                    // Espejado horizontal natural (como espejo real)
                    const mx = (0.5 - nose.x) * 2.0;
                    const my = (0.5 - nose.y) * 1.4;
                    state.targetX = Math.max(-1.25, Math.min(1.25, mx * 1.25));
                    state.targetY = Math.max(-0.75, Math.min(0.75, my * 0.85));
                }

                if (leftEye && rightEye) {
                    const eyeDist = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
                    // eyeDist ~ 0.14 a distancia cómoda; acercarse agranda eyeDist y reduce Z
                    const depth = 3.45 * (0.14 / Math.max(0.06, Math.min(0.28, eyeDist)));
                    state.targetZ = Math.max(2.3, Math.min(4.5, depth));
                }
            }
        }

        state.rafId = requestAnimationFrame(detectLoop);
    }

    function stopMediaPipe() {
        state.running = false;
        state.mode = 'pointer';
        if (state.rafId) {
            cancelAnimationFrame(state.rafId);
            state.rafId = null;
        }
        if (state.stream) {
            state.stream.getTracks().forEach((t) => t.stop());
            state.stream = null;
        }
        if (videoEl) {
            videoEl.srcObject = null;
        }
        if (toggleBtn) {
            toggleBtn.textContent = 'Activar Cámara 3D (MediaPipe)';
            toggleBtn.classList.remove('is-active');
        }
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', startMediaPipe);
    }

    return {
        update(dt) {
            const alpha = 1 - Math.exp(-8.5 * Math.min(0.05, dt));
            state.currentX += (state.targetX - state.currentX) * alpha;
            state.currentY += (state.targetY - state.currentY) * alpha;
            state.currentZ += (state.targetZ - state.currentZ) * alpha;
            return {
                x: state.currentX,
                y: state.currentY,
                z: state.currentZ,
                mode: state.mode
            };
        }
    };
}
