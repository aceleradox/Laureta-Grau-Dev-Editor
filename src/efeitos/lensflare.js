import * as THREE from 'three';

export const lensflareConfig = { enabled: true, opacity: 0.55, scale: 120 };

let flareTexture = null;

// Textura procedural (canvas) em vez de SVG: evita avisos de WebGL
// "texSubImage2D: bad image data" e "Texture is immutable", principalmente no Electron.
function getFlareTexture() {
  if (flareTexture) return flareTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.16, 'rgba(255,246,205,0.88)');
  glow.addColorStop(0.42, 'rgba(255,196,105,0.32)');
  glow.addColorStop(1, 'rgba(255,128,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  flareTexture = new THREE.CanvasTexture(canvas);
  flareTexture.needsUpdate = true;
  return flareTexture;
}

export function createLensflare() {
  const mat = new THREE.SpriteMaterial({
    map: getFlareTexture(),
    transparent: true,
    opacity: lensflareConfig.opacity,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(lensflareConfig.scale, lensflareConfig.scale, 1);
  sprite.position.set(120, 80, -120);
  return sprite;
}
