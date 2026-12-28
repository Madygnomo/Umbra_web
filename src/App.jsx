import React, { useState, useEffect, useRef, useCallback } from 'react';
import PortalDiorama from './components/PortalDiorama.jsx';
import HeroOverlay from './components/HeroOverlay.jsx';
import { useHeadTracker } from './hooks/useHeadTracker.js';
import { useAmbientAudio } from './hooks/useAmbientAudio.js';

const SECTION_COUNT = 3;

export const ARCHIVE_ITEMS = [
  { id: 'vid-boss', type: 'video', src: '/gallery/domo-vid-boss.mp4', poster: '/gallery/domo-vid-boss.jpg', aspect: 9 / 16 },
  { id: 'fisura', type: 'image', src: '/gallery/domo-01-fisura.jpg', aspect: 4 / 3 },
  { id: 'vid-publico', type: 'video', src: '/gallery/domo-vid-publico.mp4', poster: '/gallery/domo-vid-publico.jpg', aspect: 9 / 16 },
  { id: 'publico', type: 'image', src: '/gallery/domo-02-publico.jpg', aspect: 4 / 3 },
  { id: 'trailer', type: 'video', src: '/media/trailer_opt2.mp4', poster: '/gallery/trailer-poster.jpg', aspect: 16 / 9 },
  { id: 'vid-portal', type: 'video', src: '/gallery/domo-vid-portal.mp4', poster: '/gallery/domo-vid-portal.jpg', aspect: 9 / 16 },
  { id: 'entidad', type: 'image', src: '/gallery/domo-03-entidad.jpg', aspect: 16 / 9 },
  { id: 'vid-cristales', type: 'video', src: '/gallery/domo-vid-cristales.mp4', poster: '/gallery/domo-vid-cristales.jpg', aspect: 9 / 16 },
  { id: 'jugador', type: 'image', src: '/gallery/domo-04-jugador.jpg', aspect: 4 / 3 }
];

export default function App() {
  const [section, setSection] = useState(0); // 0: Portal, 1: Archivo, 2: Nosotros
  const [activeSlide, setActiveSlide] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const activeItem = ARCHIVE_ITEMS[activeSlide] || ARCHIVE_ITEMS[0];

  const { videoRef, headTarget, headCurrent } = useHeadTracker();
  const { isPlaying: audioPlaying, toggleAudio } = useAmbientAudio({
    ducked: lightboxOpen && activeItem.type === 'video'
  });

  const wheelLockRef = useRef(0);
  const touchStartRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0 });
  const lastDragTimeRef = useRef(0);

  const goToSection = useCallback((next) => {
    setLightboxOpen(false);
    setSection(Math.max(0, Math.min(SECTION_COUNT - 1, next)));
  }, []);

  const stepSlide = useCallback((delta) => {
    setActiveSlide((prev) => (prev + delta + ARCHIVE_ITEMS.length) % ARCHIVE_ITEMS.length);
  }, []);

  // Navegación por rueda del ratón / trackpad y teclado
  useEffect(() => {
    const onWheel = (e) => {
      if (lightboxOpen) return;
      const now = performance.now();
      if (now - wheelLockRef.current < 620) return;

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);

      if (section === 1 && absX > absY && absX > 22) {
        wheelLockRef.current = now - 320;
        stepSlide(e.deltaX > 0 ? 1 : -1);
        return;
      }

      if (absY > 28) {
        wheelLockRef.current = now;
        goToSection(section + (e.deltaY > 0 ? 1 : -1));
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
        return;
      }

      if (lightboxOpen) {
        if (e.key === 'ArrowRight') stepSlide(1);
        else if (e.key === 'ArrowLeft') stepSlide(-1);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        goToSection(section + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        goToSection(section - 1);
      } else if (section === 1 && e.key === 'ArrowRight') {
        stepSlide(1);
      } else if (section === 1 && e.key === 'ArrowLeft') {
        stepSlide(-1);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [section, lightboxOpen, goToSection, stepSlide]);

  // Gestos táctiles y arrastre horizontal
  useEffect(() => {
    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    };

    const onTouchEnd = (e) => {
      if (e.changedTouches.length !== 1) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartRef.current.x;
      const dy = t.clientY - touchStartRef.current.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (lightboxOpen) {
        if (absX > absY && absX > 52) stepSlide(dx < 0 ? 1 : -1);
        return;
      }

      if (section === 1 && absX > absY && absX > 42) {
        stepSlide(dx < 0 ? 1 : -1);
      } else if (absY > absX && absY > 52) {
        goToSection(section + (dy < 0 ? 1 : -1));
      }
    };

    const onPointerDown = (e) => {
      if (lightboxOpen || section !== 1 || e.pointerType === 'touch') return;
      if (e.target.closest('nav, button')) return;
      dragRef.current = { active: true, startX: e.clientX };
    };

    const onPointerUp = (e) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      dragRef.current.active = false;
      if (Math.abs(dx) > 48) {
        lastDragTimeRef.current = performance.now();
        stepSlide(dx < 0 ? 1 : -1);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [section, lightboxOpen, goToSection, stepSlide]);

  const handleSelectSlide = useCallback(
    (index) => {
      if (performance.now() - lastDragTimeRef.current < 260) return;
      if (index === activeSlide) {
        setLightboxOpen(true);
      } else {
        setActiveSlide(index);
      }
    },
    [activeSlide]
  );

  return (
    <>
      <video ref={videoRef} className="tracker-video" playsInline muted />

      <PortalDiorama
        headTarget={headTarget}
        headCurrent={headCurrent}
        section={section}
        archiveItems={ARCHIVE_ITEMS}
        activeSlide={activeSlide}
        lightboxOpen={lightboxOpen}
        onSelectSlide={handleSelectSlide}
      />

      <div className="hero-vignette" />

      <HeroOverlay
        section={section}
        onNavigate={goToSection}
        activeItem={activeItem}
        lightboxOpen={lightboxOpen}
        onCloseLightbox={() => setLightboxOpen(false)}
        onStepSlide={stepSlide}
        audioPlaying={audioPlaying}
        onToggleAudio={toggleAudio}
      />
    </>
  );
}
