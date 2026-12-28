/**
 * UMBRA — Motor Diorama 3D (Pass-Through Portal + Stencil Occlusion + Off-Axis Camera)
 * Usa los modelos optimizados reales de Unity (alien-opt.glb, portal-static.glb, crystal-*.glb).
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createHeadTracker } from './head-tracker.js';

const SCREEN_HEIGHT_WORLD = 3.1;
const NEAR_PLANE = 0.1;
const FAR_PLANE = 60.0;

function initFlyerUI() {
    const flyer = document.getElementById('missionFlyer');
    const btnOpen = document.getElementById('btnOpenFlyer');
    const btnClose = document.getElementById('btnCloseFlyer');
    const video = document.getElementById('trailerVideo');
    const placeholder = document.getElementById('trailerPlaceholder');

    function openFlyer() {
        if (!flyer) return;
        flyer.classList.add('is-open');
        flyer.setAttribute('aria-hidden', 'false');
    }

    function closeFlyer() {
        if (!flyer) return;
        flyer.classList.remove('is-open');
        flyer.setAttribute('aria-hidden', 'true');
        if (video && !video.paused) video.pause();
    }

    if (btnOpen) btnOpen.addEventListener('click', openFlyer);
    if (btnClose) btnClose.addEventListener('click', closeFlyer);
    if (flyer) {
        flyer.addEventListener('click', (e) => {
            if (e.target === flyer) closeFlyer();
        });
    }
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeFlyer();
    });

    if (video && placeholder) {
        video.addEventListener('loadeddata', () => {
            video.classList.add('is-ready');
            placeholder.style.display = 'none';
        });
    }
}

function updateOffAxisCamera(camera, head, aspect) {
    const screenH = SCREEN_HEIGHT_WORLD;
    const screenW = screenH * aspect;
    const ex = head.x;
    const ey = head.y;
    const ez = Math.max(1.5, head.z);

    camera.position.set(ex, ey, ez);
    camera.rotation.set(0, 0, 0);

    const scale = NEAR_PLANE / ez;
    const left = (-screenW * 0.5 - ex) * scale;
    const right = (screenW * 0.5 - ex) * scale;
    const bottom = (-screenH * 0.5 - ey) * scale;
    const top = (screenH * 0.5 - ey) * scale;

    camera.projectionMatrix.makePerspective(left, right, top, bottom, NEAR_PLANE, FAR_PLANE);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function applyStencilInsideMaterial(mat) {
    mat.stencilWrite = false;
    mat.stencilRef = 1;
    mat.stencilFunc = THREE.EqualStencilFunc;
    mat.stencilFail = THREE.KeepStencilOp;
    mat.stencilZFail = THREE.KeepStencilOp;
    mat.stencilZPass = THREE.KeepStencilOp;
}

function initDiorama() {
    const canvas = document.getElementById('diorama-canvas');
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        stencil: true,
        powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.sortObjects = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040508);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, NEAR_PLANE, FAR_PLANE);
    const headTracker = createHeadTracker({
        videoEl: document.getElementById('tracker-video'),
        toggleBtn: document.getElementById('btnCamTrack')
    });

    // =========================================================================
    // ILUMINACIÓN CINEMATOGRÁFICA
    // =========================================================================
    const ambient = new THREE.AmbientLight(0x8c98c8, 0.95);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xd9e8ff, 1.9);
    keyLight.position.set(1.5, 2.2, 3.5);
    scene.add(keyLight);

    const purpleRim = new THREE.PointLight(0xa445ff, 9.0, 14, 1.6);
    purpleRim.position.set(-0.8, 0.6, -0.7);
    scene.add(purpleRim);

    const cyanRim = new THREE.PointLight(0x36ddff, 7.5, 14, 1.6);
    cyanRim.position.set(1.2, -0.3, -0.6);
    scene.add(cyanRim);

    const texLoader = new THREE.TextureLoader();
    const spaceTex = texLoader.load('public/textures/space-bg.jpg');
    spaceTex.colorSpace = THREE.SRGBColorSpace;

    const nebulaTex = texLoader.load('public/textures/nebula-bg.jpg');
    nebulaTex.colorSpace = THREE.SRGBColorSpace;

    // =========================================================================
    // CAPA 0 (renderOrder = 0): ESPACIO EXTERIOR ATENUADO (FUERA DEL PORTAL)
    // =========================================================================
    const outerSpaceGeo = new THREE.PlaneGeometry(34, 22);
    const outerSpaceMat = new THREE.MeshBasicMaterial({
        map: spaceTex,
        color: 0x353b4d,
        depthWrite: false,
        depthTest: false
    });
    const outerSpacePlane = new THREE.Mesh(outerSpaceGeo, outerSpaceMat);
    outerSpacePlane.position.set(0, 0, -9.0);
    outerSpacePlane.renderOrder = 0;
    scene.add(outerSpacePlane);

    // =========================================================================
    // CAPA 2 (renderOrder = 2): MUNDO INTERIOR OCLUIDO POR STENCIL (Z < 0)
    // =========================================================================
    const interiorGroup = new THREE.Group();
    scene.add(interiorGroup);

    // Nebulosa interior del portal
    const innerNebulaGeo = new THREE.PlaneGeometry(14, 14);
    const innerNebulaMat = new THREE.MeshBasicMaterial({
        map: nebulaTex,
        color: 0xb7d4ff,
        depthWrite: true,
        depthTest: true
    });
    applyStencilInsideMaterial(innerNebulaMat);
    const innerNebula = new THREE.Mesh(innerNebulaGeo, innerNebulaMat);
    innerNebula.position.set(0, 0, -5.8);
    innerNebula.renderOrder = 2;
    interiorGroup.add(innerNebula);

    // Estrellas interiores en profundidad media
    const innerSpaceGeo = new THREE.PlaneGeometry(13, 13);
    const innerSpaceMat = new THREE.MeshBasicMaterial({
        map: spaceTex,
        color: 0x8fb4ff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true
    });
    applyStencilInsideMaterial(innerSpaceMat);
    const innerSpace = new THREE.Mesh(innerSpaceGeo, innerSpaceMat);
    innerSpace.position.set(0, 0, -4.6);
    innerSpace.renderOrder = 2;
    interiorGroup.add(innerSpace);

    // =========================================================================
    // CARGA DE MODELOS GLB REALES DE UNITY
    // =========================================================================
    const loader = new GLTFLoader();
    let alienRoot = null;
    let alienEye = null;
    const floatingCrystals = [];

    // 1. Portal Static -> Stencil Mask + Borde Luminoso + Marco Fracturado
    loader.load('public/models/portal-static.glb', (gltf) => {
        const portal = gltf.scene;
        portal.rotation.x = Math.PI / 2; // De plano XZ a vertical XY
        portal.updateMatrixWorld(true);

        const crackMesh = portal.getObjectByName('Crack_Mesh');
        if (crackMesh) {
            const box = new THREE.Box3().setFromObject(crackMesh);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            const targetH = 2.08;
            const uniformScale = targetH / Math.max(0.01, size.y);

            const wrapper = new THREE.Group();
            portal.position.set(-center.x * uniformScale, -center.y * uniformScale + 0.04, -center.z * uniformScale);
            portal.scale.setScalar(uniformScale);
            wrapper.add(portal);
            scene.add(wrapper);

            const frameMat = new THREE.MeshStandardMaterial({
                color: 0x161923,
                roughness: 0.58,
                metalness: 0.72
            });

            portal.traverse((child) => {
                if (!child.isMesh) return;
                if (child.name === 'Crack_Mesh') {
                    // Escritor de mascara Stencil (no dibuja color, abre el hueco en el stencil)
                    child.material = new THREE.MeshBasicMaterial({
                        colorWrite: false,
                        depthWrite: false,
                        depthTest: false,
                        side: THREE.DoubleSide,
                        stencilWrite: true,
                        stencilRef: 1,
                        stencilFunc: THREE.AlwaysStencilFunc,
                        stencilFail: THREE.KeepStencilOp,
                        stencilZFail: THREE.KeepStencilOp,
                        stencilZPass: THREE.ReplaceStencilOp
                    });
                    child.renderOrder = 1;

                    // Doble halo luminoso alrededor del borde exterior de Crack_Mesh (NotEqualStencil)
                    const rimInner = new THREE.Mesh(
                        child.geometry,
                        new THREE.MeshBasicMaterial({
                            color: 0x4ee6ff,
                            transparent: true,
                            opacity: 0.92,
                            blending: THREE.AdditiveBlending,
                            depthWrite: false,
                            depthTest: false,
                            side: THREE.DoubleSide,
                            stencilWrite: false,
                            stencilRef: 1,
                            stencilFunc: THREE.NotEqualStencilFunc
                        })
                    );
                    rimInner.position.copy(child.position);
                    rimInner.rotation.copy(child.rotation);
                    rimInner.scale.copy(child.scale).multiplyScalar(1.042);
                    rimInner.renderOrder = 3;
                    child.parent.add(rimInner);

                    const rimOuter = new THREE.Mesh(
                        child.geometry,
                        new THREE.MeshBasicMaterial({
                            color: 0x8b44ff,
                            transparent: true,
                            opacity: 0.45,
                            blending: THREE.AdditiveBlending,
                            depthWrite: false,
                            depthTest: false,
                            side: THREE.DoubleSide,
                            stencilWrite: false,
                            stencilRef: 1,
                            stencilFunc: THREE.NotEqualStencilFunc
                        })
                    );
                    rimOuter.position.copy(child.position);
                    rimOuter.rotation.copy(child.rotation);
                    rimOuter.scale.copy(child.scale).multiplyScalar(1.11);
                    rimOuter.renderOrder = 3;
                    child.parent.add(rimOuter);
                } else {
                    child.material = frameMat;
                    child.renderOrder = 3;
                }
            });
        }
    });

    // 2. Alien Optimizado a gran escala detrás del portal (Ocluido, solo asoma ojo y torso)
    loader.load('public/models/alien-opt.glb', (gltf) => {
        alienRoot = gltf.scene;
        alienRoot.position.set(0, 0.04, -1.65);
        // Escala colosal para que el portal oculte los extremos y revele el ojo + torso central
        alienRoot.scale.set(4);

        alienRoot.traverse((child) => {
            if (!child.isMesh) return;
            child.renderOrder = 2;
            if (child.name === 'Eye_Low') {
                alienEye = child;
            }
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
                if (!m) return;
                applyStencilInsideMaterial(m);
                m.depthTest = true;
                m.depthWrite = true;
                if (m.name === 'Eye_MAT') {
                    m.emissive = new THREE.Color(0xb255ff);
                    m.emissiveIntensity = 1.65;
                }
            });
        });

        interiorGroup.add(alienRoot);
    });

    // 3. Cristales Fracturados en Primer Plano (Z > 0, fuera de la mascara)
    const crystalLayouts = [
        { url: 'public/models/crystal-purple.glb', pos: [-1.42, 0.42, 0.55], scale: 0.24, color: 0xa755ff, emissive: 0x4b158a, speed: 0.35 },
        { url: 'public/models/crystal-cobalto.glb', pos: [1.38, 0.38, 0.62], scale: 0.26, color: 0x2ecbff, emissive: 0x0a5382, speed: -0.28 },
        { url: 'public/models/crystal-fucsia.glb', pos: [-1.58, -0.34, 0.85], scale: 0.28, color: 0xe242ff, emissive: 0x6f107a, speed: 0.24 },
        { url: 'public/models/crystal-cobalto.glb', pos: [1.56, -0.32, 0.78], scale: 0.22, color: 0xffb12b, emissive: 0x804605, speed: -0.32 },
        { url: 'public/models/crystal-purple.glb', pos: [0.82, 0.72, 0.42], scale: 0.14, color: 0x6ae2ff, emissive: 0x165b75, speed: 0.44 },
        { url: 'public/models/crystal-fucsia.glb', pos: [-0.88, 0.78, 0.48], scale: 0.13, color: 0xffae2e, emissive: 0x7a4405, speed: -0.40 }
    ];

    crystalLayouts.forEach((cfg, idx) => {
        loader.load(cfg.url, (gltf) => {
            const group = gltf.scene;
            group.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
            group.scale.setScalar(cfg.scale);
            group.rotation.set(idx * 0.7, idx * 1.1, idx * 0.4);

            const shardMat = new THREE.MeshStandardMaterial({
                color: cfg.color,
                emissive: cfg.emissive,
                emissiveIntensity: 0.85,
                roughness: 0.18,
                metalness: 0.35,
                flatShading: true
            });

            group.traverse((c) => {
                if (c.isMesh) {
                    c.material = shardMat;
                    c.renderOrder = 3;
                }
            });

            scene.add(group);
            floatingCrystals.push({
                mesh: group,
                baseY: cfg.pos[1],
                phase: idx * 1.35,
                speed: cfg.speed
            });
        });
    });

    // =========================================================================
    // PARTÍCULAS ESTELARES EN PARALAJE FRONTAL (Z > 0)
    // =========================================================================
    const starCount = 160;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        starPositions[i * 3] = (Math.random() - 0.5) * 6.5;
        starPositions[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
        starPositions[i * 3 + 2] = 0.18 + Math.random() * 1.45;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
        color: 0xdceeff,
        size: 0.022,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
    });
    const foregroundStars = new THREE.Points(starGeo, starMat);
    foregroundStars.renderOrder = 3;
    scene.add(foregroundStars);

    // =========================================================================
    // BUCLE DE RENDERIZADO
    // =========================================================================
    let lastTime = performance.now();

    function animate(now) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const elapsed = now * 0.001;

        const head = headTracker.update(dt);
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        updateOffAxisCamera(camera, head, aspect);

        // Movimiento orgánico del Alien detrás del portal
        if (alienRoot) {
            alienRoot.position.y = 0.04 + Math.sin(elapsed * 0.9) * 0.045;
            alienRoot.rotation.y = head.x * 0.09 + Math.sin(elapsed * 0.45) * 0.04;
            alienRoot.rotation.x = -head.y * 0.06;
        }
        if (alienEye) {
            alienEye.rotation.y = head.x * 0.25;
            alienEye.rotation.x = -head.y * 0.18;
        }

        // Flotación y giro de cristales en primer plano
        for (const item of floatingCrystals) {
            item.mesh.position.y = item.baseY + Math.sin(elapsed * 1.1 + item.phase) * 0.08;
            item.mesh.rotation.y += item.speed * dt;
            item.mesh.rotation.x += item.speed * 0.45 * dt;
        }

        // Deriva sutil de partículas
        foregroundStars.rotation.z = elapsed * 0.015;

        renderer.render(scene, camera);
        requestAnimationFrame(animate);
    }

    window.addEventListener('resize', () => {
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    requestAnimationFrame(animate);
}

window.addEventListener('DOMContentLoaded', () => {
    initFlyerUI();
    initDiorama();
});
