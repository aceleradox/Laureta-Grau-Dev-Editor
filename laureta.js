import * as THREE from 'three';
import { resolveGraphicsSettings } from './src/game/graphicsCompat.js';
export let config = { graphics: { pixelRatio: 0.45, shadows: false, antialias: false, renderDistance: 85, fog: true } };

export async function initLaureta() {
    try {
        const res = await fetch('laureta.sub15');
        if (res.ok) config = await res.json();
    } catch(e) {}

    // Une laureta.sub15 + compatibilidade + save ANTES de criar o WebGL:
    // antialias e resolução não podem ser alterados depois que o contexto existe.
    const { compat, settings } = resolveGraphicsSettings(config);
    const graphics = settings;
    Object.assign(config.graphics, graphics);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    if (graphics.fog) scene.fog = new THREE.Fog(0x87CEEB, 20, graphics.renderDistance);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, graphics.renderDistance + 120);
    const renderer = new THREE.WebGLRenderer({ antialias: !!graphics.antialias, powerPreference: "high-performance" });

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(graphics.pixelRatio);
    renderer.shadowMap.enabled = !!graphics.shadows;
    document.body.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.6); scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 0.8);
    sun.position.set(10, 20, 10);
    sun.castShadow = !!graphics.shadows;
    // Tamanho do mapa de sombra configurável (laureta.sub15 / menu de opções).
    const shadowMapSize = Math.max(256, Math.min(2048, Number(graphics.shadowMapSize) || 512));
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.05;
    sun.shadow.camera.left = -60;
    sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 250;
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun);

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    return { scene, camera, renderer, graphics, compat };
}
