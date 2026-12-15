import * as THREE from 'three';

// Utilitários de mesh para personagens e veículos
export function createBox(w,h,d,color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({ color }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function createCylinder(rt,rb,h,seg,color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), new THREE.MeshLambertMaterial({ color }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function createSphere(r,seg,color) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r,seg,seg), new THREE.MeshLambertMaterial({ color }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
