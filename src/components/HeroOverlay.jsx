import React, { useEffect, useRef } from 'react';

const NAV_ITEMS = [
  { id: 0, label: 'PORTAL' },
  { id: 1, label: 'ARCHIVO' },
  { id: 2, label: 'NOSOTROS' }
];

const COLLECTIVE = [
  { name: 'Juan Orjuela', role: 'Dev & Diseño Sonoro' },
  { name: 'Cesar M', role: 'Modelos 3D' },
  { name: 'Camilo Adams', role: 'Technical Artist' }
];

export default function HeroOverlay({
  section,
  onNavigate,
  activeItem,
  lightboxOpen,
  onCloseLightbox,
  onStepSlide,
  audioPlaying,
  onToggleAudio
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (!lightboxOpen && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [lightboxOpen]);

  return (
    <div className="stage-ui">
      {/* Navegación superior derecha minimalista — esquina superior izquierda libre */}
      <nav className="top-nav" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-link ${section === item.id ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            {section === item.id && <span className="nav-dot" aria-hidden="true" />}
            {item.label}
          </button>
        ))}

        <button
          type="button"
          className={`audio-toggle ${audioPlaying ? 'is-playing' : ''}`}
          onClick={onToggleAudio}
          aria-label={audioPlaying ? 'Silenciar banda sonora' : 'Activar banda sonora'}
          title={audioPlaying ? 'Silenciar OST' : 'Activar OST'}
        >
          <span className="eq-bar" />
          <span className="eq-bar" />
          <span className="eq-bar" />
        </button>
      </nav>

      {/* CAPÍTULO 01: PORTAL (Hero minimalista) */}
      <section className={`chapter-layer hero-layer ${section === 0 ? 'is-visible' : ''}`} aria-hidden={section !== 0}>
        <footer className="hero-bottom">
          <h1 className="hero-title">UMBRA</h1>

          <div className="hero-invite">
            <p className="hero-copy">
              Experiencia fulldome interactiva — Domo del Planetario de Bogotá.
            </p>
            <button
              type="button"
              className="hero-pill"
              onClick={() => onNavigate(1)}
            >
              EXPLORAR ↓
            </button>
          </div>
        </footer>
      </section>

      {/* CAPÍTULO 02: ARCHIVO — solo flechas laterales sutiles para navegar sin contaminación */}
      {section === 1 && !lightboxOpen && (
        <>
          <button
            type="button"
            className="edge-arrow is-left"
            onClick={() => onStepSlide(-1)}
            aria-label="Anterior"
          >
            ‹
          </button>
          <button
            type="button"
            className="edge-arrow is-right"
            onClick={() => onStepSlide(1)}
            aria-label="Siguiente"
          >
            ›
          </button>
        </>
      )}

      {/* CAPÍTULO 03: NOSOTROS */}
      <section className={`chapter-layer about-layer ${section === 2 ? 'is-visible' : ''}`} aria-hidden={section !== 2}>
        <div className="about-content">
          <span className="about-eyebrow">NOSOTROS</span>
          <h2 className="about-title">Proyecto Umbra</h2>
          <p className="about-bio">
            Colectivo dedicado a experiencias inmersivas y mundos interactivos en tiempo real.
          </p>

          <div className="about-divider" />

          <ul className="roster-list">
            {COLLECTIVE.map((member) => (
              <li key={member.name} className="roster-item">
                <span className="roster-name">{member.name}</span>
                <span className="roster-role">{member.role}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Visor limpio dinámico: abre el video o foto exacta a la que diste clic */}
      {lightboxOpen && activeItem && (
        <div
          className="cinema-backdrop"
          role="dialog"
          aria-label="Registro UMBRA"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseLightbox();
          }}
        >
          <button
            type="button"
            className="edge-arrow is-left is-lightbox"
            onClick={() => onStepSlide(-1)}
            aria-label="Anterior"
          >
            ‹
          </button>

          <div className="cinema-shell">
            <button
              type="button"
              className="cinema-close"
              onClick={onCloseLightbox}
              aria-label="Cerrar"
            >
              ×
            </button>

            {activeItem.type === 'video' ? (
              <video
                key={activeItem.id}
                ref={videoRef}
                className="cinema-media"
                src={activeItem.src}
                poster={activeItem.poster}
                controls
                playsInline
                autoPlay
                preload="auto"
              />
            ) : (
              <img
                key={activeItem.id}
                className="cinema-media"
                src={activeItem.src}
                alt="Registro Domo Planetario UMBRA"
              />
            )}
          </div>

          <button
            type="button"
            className="edge-arrow is-right is-lightbox"
            onClick={() => onStepSlide(1)}
            aria-label="Siguiente"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
