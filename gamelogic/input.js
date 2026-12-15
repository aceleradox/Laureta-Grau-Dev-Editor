export class Input {
  constructor() {
    this.keys = new Set();
    this.state = { forward:false, back:false, left:false, right:false, brake:false, boost:false, wheelie:false };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }
  update() {
    const k = this.keys;
    this.state.forward = k.has('KeyW') || k.has('ArrowUp');
    this.state.back = k.has('KeyS') || k.has('ArrowDown');
    this.state.left = k.has('KeyA') || k.has('ArrowLeft');
    this.state.right = k.has('KeyD') || k.has('ArrowRight');
    this.state.brake = k.has('Space');
    this.state.boost = k.has('ShiftLeft') || k.has('ShiftRight');
    this.state.wheelie = k.has('KeyE');
    return this.state;
  }
  pressed(code) { return this.keys.has(code); }
}
