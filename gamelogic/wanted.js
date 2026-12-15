export class WantedSystem {
  constructor() {
    this.level = 0;
    this.timer = 0;
  }
  add(n = 1) {
    this.level = Math.min(5, this.level + n);
    this.timer = 30;
    return this.level;
  }
  update(dt) {
    if (this.level <= 0) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.level = Math.max(0, this.level - 1);
      this.timer = this.level > 0 ? 25 : 0;
    }
  }
  reset() { this.level = 0; this.timer = 0; }
}
