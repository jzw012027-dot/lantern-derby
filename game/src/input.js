// Keyboard and mouse state for the one human player. The match reads this every step:
// arrows or WASD move, X passes, Space shoots, Shift sprints, C switches the controlled
// player, P pauses and Enter starts or restarts. The mouse aims: a click shoots at the
// pointer, and the pointer's direction is where passes and shots go when it has moved.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, moved: false, clicked: false };
    this.passPressed = false;
    this.shootPressed = false;
    this.switchPressed = false;
    this.pausePressed = false;
    this.confirmPressed = false;

    addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      if (event.repeat) return;
      this.keys.add(event.code);
      if (event.code === 'KeyX' || event.code === 'KeyJ') this.passPressed = true;
      if (event.code === 'Space' || event.code === 'KeyK') this.shootPressed = true;
      if (event.code === 'KeyC') this.switchPressed = true;
      if (event.code === 'KeyP') this.pausePressed = true;
      if (event.code === 'Enter') this.confirmPressed = true;
    });
    addEventListener('keyup', (event) => this.keys.delete(event.code));
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.moved = true;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) this.mouse.clicked = true;
    });
  }

  /** Movement direction the human asks for, as a unit vector (or a zero vector). */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  /** Reads and clears the one-shot button presses at the end of a step. */
  consume() {
    const out = {
      pass: this.passPressed,
      shoot: this.shootPressed || this.mouse.clicked,
      switchPlayer: this.switchPressed,
      pause: this.pausePressed,
      confirm: this.confirmPressed,
    };
    this.passPressed = false;
    this.shootPressed = false;
    this.mouse.clicked = false;
    this.switchPressed = false;
    this.pausePressed = false;
    this.confirmPressed = false;
    return out;
  }
}
