export class ArrestSystem {
  constructor() {
    this.captured = false;
    this.captureTimer = 0;
    this.captureHold = 2.5; // seconds near police on foot
    this.gameOver = false;
  }
  reset() { this.captured = false; this.captureTimer = 0; this.gameOver = false; }
  update(dt, player, policeSystem) {
    if (this.gameOver) return;
    if (player.hidden) { this.captureTimer = Math.max(0, this.captureTimer - dt * 3); return; }
    if (!player.onFoot) { this.captureTimer = Math.max(0, this.captureTimer - dt * 2); return; }
    if (policeSystem.wantedLevel <= 0) { this.captureTimer = Math.max(0, this.captureTimer - dt * 2); return; }
    let near = false;
    for (const car of policeSystem.cars) {
      const dx = car.mesh.position.x - player.group.position.x;
      const dz = car.mesh.position.z - player.group.position.z;
      if (dx*dx + dz*dz < 36) { near = true; break; }
    }
    if (near) this.captureTimer += dt;
    else this.captureTimer = Math.max(0, this.captureTimer - dt * 1.5);
    if (this.captureTimer >= this.captureHold) {
      this.captured = true;
      this.gameOver = true;
    }
  }
  getProgress() { return Math.min(1, this.captureTimer / this.captureHold); }
}
