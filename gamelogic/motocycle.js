// Configuração e comportamento de motocicletas
export const MOTORCYCLE_PHYSICS = {
  wheelieMinKmh: 20,
  wheelieMaxAngle: 0.72,
  skidLeanMax: 0.55,
  skidMinKmh: 25,
  highSpeedTurnDamp: 0.65
};

export function getBikeById(bikes, id) {
  return bikes.find(b => b.id === id);
}

export function bikeSpeedFactor(bike, maxRef = 320) {
  return Math.min(1, (bike.maxSpeed || 100) / maxRef);
}
