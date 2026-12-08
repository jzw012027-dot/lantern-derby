// The ball: position, velocity, a little height when a shot is struck hard, and an owner
// while a player dribbles it. Free balls roll with friction, bounce off the goal posts,
// and report when they cross a line so the match can award goals and restarts.

import { BALL, BALL_RADIUS, GOAL, PITCH } from './config.js';

export const LINE_NONE = 0;
export const LINE_GOAL_HOME = 1; // crossed the left line inside the mouth: the away side scored
export const LINE_GOAL_AWAY = 2; // crossed the right line inside the mouth: the home side scored
export const LINE_OUT_LEFT = 3;
export const LINE_OUT_RIGHT = 4;
export const LINE_OUT_TOP = 5;
export const LINE_OUT_BOTTOM = 6;

export class Ball {
  constructor() {
    this.reset(PITCH.cx, PITCH.cy);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the grass, for struck shots
    this.vz = 0;
    this.owner = null; // a Player while dribbled, else null
    this.lastTouch = -1; // team index that played the ball last
    this.spin = 0;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** Strikes the ball toward a point with a flat speed and an optional loft. */
  strike(targetX, targetY, speed, loft = 0) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const length = Math.hypot(dx, dy) || 1;
    this.vx = (dx / length) * speed;
    this.vy = (dy / length) * speed;
    this.vz = loft;
    this.owner = null;
  }

  /** Gives the ball to a player, who dribbles it at his feet. */
  giveTo(player) {
    this.owner = player;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.z = 0;
    this.lastTouch = player.team;
  }

  /**
   * Advances the free ball one step. Returns one of the LINE_* codes when the whole ball
   * crosses a boundary this step, so the caller can stop play.
   */
  step(dt) {
    if (this.owner) {
      const owner = this.owner;
      this.x = owner.x + Math.cos(owner.facing) * BALL.dribbleOffset;
      this.y = owner.y + Math.sin(owner.facing) * BALL.dribbleOffset;
      return LINE_NONE;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= 900 * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = this.vz < -160 ? -this.vz * 0.35 : 0;
      }
    }
    const keep = Math.exp(-BALL.friction * dt);
    this.vx *= keep;
    this.vy *= keep;
    this.spin += this.speed() * dt * 0.05;

    const inMouth = Math.abs(this.y - PITCH.cy) < GOAL.mouth / 2;
    // Posts: bounce off the two goal posts instead of passing through them.
    for (const px of [PITCH.left, PITCH.right]) {
      for (const py of [PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2]) {
        const dx = this.x - px;
        const dy = this.y - py;
        const dist = Math.hypot(dx, dy);
        const min = GOAL.postRadius + BALL_RADIUS;
        if (dist > 0 && dist < min) {
          this.x = px + (dx / dist) * min;
          this.y = py + (dy / dist) * min;
          const dot = (this.vx * dx + this.vy * dy) / dist;
          if (dot < 0) {
            this.vx -= 1.6 * dot * (dx / dist);
            this.vy -= 1.6 * dot * (dy / dist);
          }
        }
      }
    }
    if (this.x - BALL_RADIUS < PITCH.left) return inMouth ? LINE_GOAL_HOME : LINE_OUT_LEFT;
    if (this.x + BALL_RADIUS > PITCH.right) return inMouth ? LINE_GOAL_AWAY : LINE_OUT_RIGHT;
    if (this.y - BALL_RADIUS < PITCH.top) return LINE_OUT_TOP;
    if (this.y + BALL_RADIUS > PITCH.bottom) return LINE_OUT_BOTTOM;
    return LINE_NONE;
  }

  /** Keeps a dead ball inside the pitch after a restart is awarded (nets catch goals). */
  clampInside() {
    this.x = Math.min(PITCH.right - BALL_RADIUS, Math.max(PITCH.left + BALL_RADIUS, this.x));
    this.y = Math.min(PITCH.bottom - BALL_RADIUS, Math.max(PITCH.top + BALL_RADIUS, this.y));
  }
}
