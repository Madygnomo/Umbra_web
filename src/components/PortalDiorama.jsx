import React, { useMemo, useRef, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  MeshPortalMaterial,
  useGLTF,
  useTexture,
  Float,
  Sparkles
} from '@react-three/drei';
import * as THREE from 'three';

const SCREEN_HEIGHT_WORLD = 3.1;
const NEAR_PLANE = 0.1;
const FAR_PLANE = 70.0;

// Posiciones de cámara y objetivo por capítulo:
// 0: PORTAL (frontal Off-Axis)
// 1: ARCHIVO (travelling hacia cámara orbital inferior frente a la galería 3D)
// 2: NOSOTROS (órbita 3/4 derecha encuadrando la fisura en el lado izquierdo)
const CHAPTER_CAM = [
  { pos: new THREE.Vector3(0, 0, 3.45), look: new THREE.Vector3(0, 0.02, 0) },
  { pos: new THREE.Vector3(0, -5.2, 4.35), look: new THREE.Vector3(0, -5.2, -1.6) },
  { pos: new THREE.Vector3(2.35, 0.1, 3.55), look: new THREE.Vector3(1.08, 0.02, -0.15) }
];

function computeCardSize(aspect) {
  const ratio = Math.max(0.4, Math.min(2.4, aspect || 16 / 9));
  const isVertical = ratio < 1;
  const maxW = isVertical ? 1.32 : 2.58;
  const maxH = isVertical ? 2.02 : 1.7;

  let w = maxH * ratio;
  let h = maxH;
  if (w > maxW) {
    w = maxW;
    h = maxW / ratio;
  }
  return { cardW: w, cardH: h };
}

function CameraChoreographer({ headTarget, headCurrent, section }) {
  const { camera, size } = useThree();
  const currentPos = useRef(new THREE.Vector3(0, 0, 3.45));
  const currentLook = useRef(new THREE.Vector3(0, 0.02, 0));
  const offAxisWeight = useRef(1);
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const headAlpha = 1 - Math.exp(-8.0 * dt);
    const camAlpha = 1 - Math.exp(-4.2 * dt);

    headCurrent.current.x += (headTarget.current.x - headCurrent.current.x) * headAlpha;
    headCurrent.current.y += (headTarget.current.y - headCurrent.current.y) * headAlpha;
    headCurrent.current.z += (headTarget.current.z - headCurrent.current.z) * headAlpha;

    const hx = headCurrent.current.x;
    const hy = headCurrent.current.y;
    const hz = Math.max(1.8, headCurrent.current.z);

    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.9;
    const cfg = CHAPTER_CAM[section] || CHAPTER_CAM[0];

    if (section === 0) {
      desiredPos.set(hx, hy, hz);
      desiredLook.set(hx, hy, 0);
    } else if (section === 1) {
      const zArchive = isPortrait ? 5.15 : cfg.pos.z;
      desiredPos.set(cfg.pos.x + hx * 0.24, cfg.pos.y + hy * 0.16, zArchive);
      desiredLook.set(cfg.look.x + hx * 0.08, cfg.look.y + hy * 0.06, cfg.look.z);
    } else {
      if (isPortrait) {
        desiredPos.set(0.45 + hx * 0.16, -0.45 + hy * 0.12, 4.15);
        desiredLook.set(0, -0.58, 0);
      } else {
        desiredPos.set(cfg.pos.x + hx * 0.22, cfg.pos.y + hy * 0.16, cfg.pos.z);
        desiredLook.set(cfg.look.x, cfg.look.y, cfg.look.z);
      }
    }

    currentPos.current.lerp(desiredPos, camAlpha);
    currentLook.current.lerp(desiredLook, camAlpha);

    const targetWeight = section === 0 ? 1 : 0;
    offAxisWeight.current += (targetWeight - offAxisWeight.current) * camAlpha;

    camera.position.copy(currentPos.current);
    camera.lookAt(currentLook.current);

    const w = offAxisWeight.current;
    const ez = Math.max(1.8, THREE.MathUtils.lerp(3.45, currentPos.current.z, w));
    const screenH = SCREEN_HEIGHT_WORLD;
    const screenW = screenH * aspect;
    const scale = NEAR_PLANE / ez;

    const shiftX = currentPos.current.x * w;
    const shiftY = currentPos.current.y * w;

    const left = (-screenW * 0.5 - shiftX) * scale;
    const right = (screenW * 0.5 - shiftX) * scale;
    const bottom = (-screenH * 0.5 - shiftY) * scale;
    const top = (screenH * 0.5 - shiftY) * scale;

    camera.projectionMatrix.makePerspective(left, right, top, bottom, NEAR_PLANE, FAR_PLANE);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }, -1);

  return null;
}

function OccludedAlien({ headCurrent }) {
  const { scene } = useGLTF('/models/alien-opt.glb');
  const rootRef = useRef();
  const eyeRef = useRef();

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if (!child.isMesh) return;
      if (child.material) {
        child.material = child.material.clone();
        if (child.material.name === 'Eye_MAT') {
          child.material.emissive = new THREE.Color(0xb255ff);
          child.material.emissiveIntensity = 2.0;
        }
      }
    });
    return copy;
  }, [scene]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const hx = headCurrent.current.x;
    const hy = headCurrent.current.y;

    if (rootRef.current) {
      rootRef.current.position.y = 0.04 + Math.sin(t * 0.85) * 0.04;
      rootRef.current.rotation.y = hx * 0.09 + Math.sin(t * 0.4) * 0.03;
      rootRef.current.rotation.x = -hy * 0.06;
    }
    if (!eyeRef.current && rootRef.current) {
      eyeRef.current = rootRef.current.getObjectByName('Eye_Low');
    }
    if (eyeRef.current) {
      eyeRef.current.rotation.y = hx * 0.25;
      eyeRef.current.rotation.x = -hy * 0.18;
    }
  });

  return (
    <primitive
      ref={rootRef}
      object={cloned}
      position={[0, 0.04, -1.72]}
      scale={3.48}
    />
  );
}

function PortalInterior({ headCurrent }) {
  const [nebulaTex, spaceTex] = useTexture([
    '/textures/nebula-bg.jpg',
    '/textures/space-bg.jpg'
  ]);
  nebulaTex.colorSpace = THREE.SRGBColorSpace;
  spaceTex.colorSpace = THREE.SRGBColorSpace;

  return (
    <>
      <color attach="background" args={['#040610']} />
      <ambientLight intensity={1.1} color="#a4b4e8" />
      <directionalLight position={[1.5, 2.5, 3]} intensity={2.1} color="#dcebff" />
      <pointLight position={[-1.0, 0.5, 0.4]} intensity={14} distance={14} color="#a445ff" />
      <pointLight position={[1.2, -0.3, 0.4]} intensity={9} distance={14} color="#36ddff" />

      <mesh position={[0, 0, -5.8]}>
        <planeGeometry args={[15, 15]} />
        <meshBasicMaterial map={nebulaTex} color="#a9c0f5" />
      </mesh>
      <mesh position={[0, 0, -4.7]}>
        <planeGeometry args={[14, 14]} />
        <meshBasicMaterial
          map={spaceTex}
          color="#9ac0ff"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <Sparkles count={65} scale={[5, 5, 3]} position={[0, 0, -2.5]} size={2.0} speed={0.3} color="#8fe8ff" />
      <OccludedAlien headCurrent={headCurrent} />
    </>
  );
}

function RiftPortal({ headCurrent }) {
  const { scene } = useGLTF('/models/portal-static.glb');

  const crackGeo = useMemo(() => {
    const temp = scene.clone(true);
    temp.rotation.set(Math.PI / 2, 0, 0);
    temp.updateMatrixWorld(true);

    const crack = temp.getObjectByName('Crack_Mesh');
    if (!crack) return null;

    const box = new THREE.Box3().setFromObject(crack);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetH = 2.08;
    const s = targetH / Math.max(0.01, size.y);

    const geo = crack.geometry.clone();
    const bakedMatrix = new THREE.Matrix4()
      .makeTranslation(-center.x * s, -center.y * s + 0.04, -center.z * s)
      .multiply(new THREE.Matrix4().makeScale(s, s, s))
      .multiply(crack.matrixWorld);

    geo.applyMatrix4(bakedMatrix);
    geo.computeBoundingSphere();
    return geo;
  }, [scene]);

  if (!crackGeo) return null;

  return (
    <group>
      <mesh geometry={crackGeo} renderOrder={2}>
        <MeshPortalMaterial resolution={1024} blur={0} worldUnits={false}>
          <PortalInterior headCurrent={headCurrent} />
        </MeshPortalMaterial>
      </mesh>

      <mesh geometry={crackGeo} position={[0, 0, -0.02]} scale={[1.038, 1.038, 1]} renderOrder={1}>
        <meshBasicMaterial
          color="#82d4ff"
          transparent
          opacity={0.82}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={crackGeo} position={[0, 0, -0.045]} scale={[1.1, 1.1, 1]} renderOrder={1}>
        <meshBasicMaterial
          color="#7e38ff"
          transparent
          opacity={0.48}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={crackGeo} position={[0, 0, -0.08]} scale={[1.22, 1.22, 1]} renderOrder={0}>
        <meshBasicMaterial
          color="#4c1d95"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function FloatingCrystal({ url, position, scale, color, emissive, speed, phase }) {
  const { scene } = useGLTF(url);
  const groupRef = useRef();

  const cloned = useMemo(() => {
    const c = scene.clone(true);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.35,
      flatShading: true
    });
    c.traverse((child) => {
      if (child.isMesh) {
        child.material = mat;
      }
    });
    return c;
  }, [scene, color, emissive]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += speed * delta;
      groupRef.current.rotation.x += speed * 0.4 * delta;
    }
  });

  return (
    <Float speed={1.5} rotationIntensity={0.35} floatIntensity={0.28} floatingRange={[-0.08, 0.08]}>
      <primitive
        ref={groupRef}
        object={cloned}
        position={position}
        scale={scale}
        rotation={[phase, phase * 1.4, 0]}
      />
    </Float>
  );
}

// Tarjeta espacial 3D del carrusel:
// - Respeta proporción exacta de fotos (4:3, 16:9) y videos verticales/horizontales (9:16, 16:9)
// - En videos activos en el centro reproduce una vista previa en vivo en silencio sobre el plano 3D
function GalleryCard3D({
  item,
  index,
  slotOffset,
  targetX,
  isVisibleSection,
  lightboxOpen,
  onSelect
}) {
  const posterTexture = useTexture(item.type === 'video' ? item.poster : item.src);
  posterTexture.colorSpace = THREE.SRGBColorSpace;
  posterTexture.anisotropy = 8;

  const groupRef = useRef();
  const matRef = useRef();
  const borderRef = useRef();
  const [hovered, setHovered] = useState(false);
  const [liveVideoTex, setLiveVideoTex] = useState(null);

  const isCenter = slotOffset === 0;
  const shouldPreviewVideo = item.type === 'video' && isCenter && isVisibleSection && !lightboxOpen;

  // Vista previa silenciosa en vivo dentro de la tarjeta 3D cuando el video está en el centro
  useEffect(() => {
    if (!shouldPreviewVideo) {
      setLiveVideoTex(null);
      return;
    }

    let cancelled = false;
    const vid = document.createElement('video');
    vid.src = item.src;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.crossOrigin = 'anonymous';
    vid.preload = 'auto';

    let tex = null;
    const onPlaying = () => {
      if (cancelled) return;
      tex = new THREE.VideoTexture(vid);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      setLiveVideoTex(tex);
    };

    vid.addEventListener('playing', onPlaying, { once: true });
    vid.play().catch(() => {});

    return () => {
      cancelled = true;
      vid.removeEventListener('playing', onPlaying);
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
      if (tex) tex.dispose();
      setLiveVideoTex(null);
    };
  }, [shouldPreviewVideo, item.src]);

  const { cardW, cardH } = useMemo(() => {
    const img = posterTexture?.image;
    const natW = img?.naturalWidth || img?.width;
    const natH = img?.naturalHeight || img?.height;
    const ratio = natW && natH ? natW / natH : item.aspect;
    return computeCardSize(ratio);
  }, [posterTexture, item.aspect]);

  const activeMap = liveVideoTex || posterTexture;

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(0.05, delta);
    const alpha = 1 - Math.exp(-6.5 * dt);

    const absOff = Math.abs(slotOffset);
    const targetZ = isCenter ? 0.52 : -Math.pow(absOff, 1.32) * 0.62;
    const targetY = Math.sin(state.clock.elapsedTime * 0.7 + index * 1.3) * 0.025;
    const targetRotY = -Math.max(-0.78, Math.min(0.78, targetX * 0.1));
    const targetScale = isCenter ? (hovered ? 1.05 : 1.03) : Math.max(0.76, 0.9 - absOff * 0.05);

    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, alpha);
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, alpha);
    groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, alpha);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, alpha);
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, alpha);
    groupRef.current.scale.set(s, s, 1);

    if (matRef.current) {
      const targetOpacity = !isVisibleSection
        ? 0.08
        : isCenter
          ? 1.0
          : absOff <= 2
            ? Math.max(0.24, 0.62 - (absOff - 1) * 0.28)
            : 0.08;
      matRef.current.opacity = THREE.MathUtils.lerp(matRef.current.opacity, targetOpacity, alpha);
    }

    if (borderRef.current) {
      const targetBorderOp = !isVisibleSection ? 0 : isCenter ? (hovered ? 0.85 : 0.48) : absOff <= 2 ? 0.16 : 0.04;
      borderRef.current.opacity = THREE.MathUtils.lerp(borderRef.current.opacity, targetBorderOp, alpha);
    }
  });

  const playTriangleGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.058, -0.072);
    shape.lineTo(-0.058, 0.072);
    shape.lineTo(0.088, 0);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        if (isVisibleSection) onSelect(index);
      }}
      onPointerOver={(e) => {
        if (!isVisibleSection) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Marco hairline sutil ajustado a la proporción real */}
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[cardW + 0.032, cardH + 0.032]} />
        <meshBasicMaterial ref={borderRef} color="#c4b5fd" transparent opacity={0.3} />
      </mesh>

      {/* Imagen o vista previa de video en vivo */}
      <mesh>
        <planeGeometry args={[cardW, cardH]} />
        <meshBasicMaterial
          ref={matRef}
          key={liveVideoTex ? 'live' : 'poster'}
          map={activeMap}
          transparent
          opacity={1}
          toneMapped={false}
        />
      </mesh>

      {/* Indicador minimalista de play en tarjetas de video */}
      {item.type === 'video' && (
        <group position={[0, 0, 0.03]}>
          <mesh>
            <ringGeometry args={[0.17, 0.186, 48]} />
            <meshBasicMaterial
              color="#f4f1e8"
              transparent
              opacity={hovered ? 0.96 : isCenter ? (liveVideoTex ? 0.55 : 0.85) : 0.42}
            />
          </mesh>
          <mesh geometry={playTriangleGeo} position={[0.012, 0, 0.005]}>
            <meshBasicMaterial
              color="#f4f1e8"
              transparent
              opacity={hovered ? 0.98 : isCenter ? (liveVideoTex ? 0.65 : 0.92) : 0.48}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

function SpatialArchiveGallery({ items, activeSlide, isVisibleSection, lightboxOpen, onSelectSlide }) {
  // Calcula posición X exacta según el ancho real de cada tarjeta (vertical 9:16 + horizontal 4:3 / 16:9)
  const layout = useMemo(() => {
    const n = items.length;
    const widths = items.map((it) => computeCardSize(it.aspect).cardW);
    const gap = 0.44;

    const offsets = items.map((_, idx) => {
      let off = idx - activeSlide;
      if (off > n / 2) off -= n;
      if (off < -n / 2) off += n;
      return off;
    });

    const xPositions = new Array(n).fill(0);

    // Lado derecho desde el centro
    let cursor = widths[activeSlide] * 0.5;
    for (let step = 1; step <= Math.floor(n / 2); step++) {
      const idx = (activeSlide + step) % n;
      if (offsets[idx] <= 0) continue;
      const w = widths[idx] * 0.92;
      xPositions[idx] = cursor + gap + w * 0.5;
      cursor += gap + w;
    }

    // Lado izquierdo desde el centro
    cursor = -widths[activeSlide] * 0.5;
    for (let step = 1; step <= Math.floor(n / 2); step++) {
      const idx = (activeSlide - step + n) % n;
      if (offsets[idx] >= 0) continue;
      const w = widths[idx] * 0.92;
      xPositions[idx] = cursor - gap - w * 0.5;
      cursor -= gap + w;
    }

    return { offsets, xPositions };
  }, [items, activeSlide]);

  return (
    <group position={[0, -5.2, -1.6]}>
      <pointLight position={[0, 0.5, -2.5]} intensity={6} distance={14} color="#7c3aed" />
      <pointLight position={[2.8, -0.8, 1.5]} intensity={3} distance={10} color="#38bdf8" />

      {items.map((item, idx) => (
        <GalleryCard3D
          key={item.id}
          item={item}
          index={idx}
          slotOffset={layout.offsets[idx]}
          targetX={layout.xPositions[idx]}
          isVisibleSection={isVisibleSection}
          lightboxOpen={lightboxOpen}
          onSelect={onSelectSlide}
        />
      ))}

      <Sparkles count={75} scale={[10, 4.5, 4]} position={[0, 0, 0.5]} size={1.4} speed={0.18} color="#d8ccff" />
    </group>
  );
}

function OuterSpaceBackdrop() {
  const spaceTex = useTexture('/textures/space-bg.jpg');
  spaceTex.colorSpace = THREE.SRGBColorSpace;

  return (
    <>
      <mesh position={[0, -2.2, -14]}>
        <planeGeometry args={[48, 36]} />
        <meshBasicMaterial map={spaceTex} color="#262b3d" depthWrite={false} />
      </mesh>
      <Sparkles count={140} scale={[9, 9, 5]} position={[0, -1.5, 0.6]} size={1.5} speed={0.16} color="#dceeff" />
    </>
  );
}

export default function PortalDiorama({
  headTarget,
  headCurrent,
  section,
  archiveItems,
  activeSlide,
  lightboxOpen,
  onSelectSlide
}) {
  return (
    <div className="diorama-wrap">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 3.45], fov: 45, near: NEAR_PLANE, far: FAR_PLANE }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#040509']} />
        <fogExp2 attach="fog" args={['#040509', 0.035]} />

        <ambientLight intensity={0.95} color="#98a8d8" />
        <directionalLight position={[1.5, 2.2, 3.5]} intensity={1.9} color="#d9e8ff" />
        <pointLight position={[-1.4, 0.6, 1.5]} intensity={4.5} color="#a445ff" />
        <pointLight position={[1.4, -0.4, 1.5]} intensity={4.0} color="#36ddff" />

        <CameraChoreographer
          headTarget={headTarget}
          headCurrent={headCurrent}
          section={section}
        />

        <Suspense fallback={null}>
          <OuterSpaceBackdrop />
          <RiftPortal headCurrent={headCurrent} />

          {/* Cristales con sus colores originales sin teñir */}
          <FloatingCrystal url="/models/crystal-purple.glb" position={[-1.42, 0.42, 0.55]} scale={0.24} color="#a755ff" emissive="#4b158a" speed={0.35} phase={0.4} />
          <FloatingCrystal url="/models/crystal-cobalto.glb" position={[1.38, 0.38, 0.62]} scale={0.26} color="#2ecbff" emissive="#0a5382" speed={-0.28} phase={1.2} />
          <FloatingCrystal url="/models/crystal-fucsia.glb" position={[-1.58, -0.34, 0.85]} scale={0.28} color="#e242ff" emissive="#6f107a" speed={0.24} phase={2.1} />
          <FloatingCrystal url="/models/crystal-cobalto.glb" position={[1.56, -0.32, 0.78]} scale={0.22} color="#ffb12b" emissive="#804605" speed={-0.32} phase={3.0} />
          <FloatingCrystal url="/models/crystal-purple.glb" position={[0.82, 0.72, 0.42]} scale={0.14} color="#6ae2ff" emissive="#165b75" speed={0.44} phase={4.1} />
          <FloatingCrystal url="/models/crystal-fucsia.glb" position={[-0.88, 0.78, 0.48]} scale={0.13} color="#ffae2e" emissive="#7a4405" speed={-0.40} phase={5.2} />

          {/* Cristales de transición hacia el archivo */}
          <FloatingCrystal url="/models/crystal-purple.glb" position={[-2.2, -2.8, 0.9]} scale={0.18} color="#a755ff" emissive="#4b158a" speed={0.22} phase={1.1} />
          <FloatingCrystal url="/models/crystal-cobalto.glb" position={[2.1, -3.2, 0.6]} scale={0.16} color="#2ecbff" emissive="#0a5382" speed={-0.24} phase={2.7} />

          {/* Capítulo 02: Galería Espacial 3D */}
          <SpatialArchiveGallery
            items={archiveItems}
            activeSlide={activeSlide}
            isVisibleSection={section === 1}
            lightboxOpen={lightboxOpen}
            onSelectSlide={onSelectSlide}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

useGLTF.preload('/models/portal-static.glb');
useGLTF.preload('/models/alien-opt.glb');
useGLTF.preload('/models/crystal-purple.glb');
useGLTF.preload('/models/crystal-cobalto.glb');
useGLTF.preload('/models/crystal-fucsia.glb');
