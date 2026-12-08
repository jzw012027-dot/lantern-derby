// The twelve players: one class, a formation to hold, and the decisions every
// computer-controlled player makes — chase or hold, dribble or pass, when to shoot,
// how the goalkeeper guards his line. The human drives one home player through the
// same body (see match.js), so the rules of movement are shared.

import { BALL, FORMATION, GOAL, PITCH, PLAYER, PLAYER_RADIUS, TEAM_HOME } from './config.js';
import { range } from './random.js';

let nextId = 1;

export class Player {
  constructor(team, index, attacksRight) {
    this.id = nextId;
    nextId += 1;
    this.team = team;
    this.index = index;
    this.role = FORMATION[index].role;
    this.number = index + 1;
    this.attacksRight = attacksRight; // flips at half time
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = attacksRight ? 0 : Math.PI;
    this.stamina = 1;
    this.kickCooldown = 0;
    this.tackleCooldown = 0;
    this.diveTime = 0; // goalkeeper: seconds left of a dive
    this.homeX = 0;
    this.homeY = 0;
    this.placeAtFormation(0, 0);
  }

  get isKeeper() {
    return this.role === 'GK';
  }

  /** The formation spot in pitch pixels for the side this player currently attacks. */
  formationSpot(ballX) {
    const spot = FORMATION[this.index];
    const fx = this.attacksRight ? spot.x : 1 - spot.x;
    // The whole formation breathes toward the ball a little, more for midfielders.
    const shift = this.isKeeper ? 0 : (ballX - PITCH.cx) / PITCH.width * 0.16;
    const x = PITCH.left + PITCH.width * Math.min(0.97, Math.max(0.03, fx + shift * (this.attacksRight ? 1 : -1) * (this.attacksRight ? 1 : 1)));
    const y = PITCH.top + PITCH.height * spot.y;
    return { x, y };
  }

  placeAtFormation(ballX = PITCH.cx, jitter = 0, rng = null) {
    const spot = this.formationSpot(ballX);
    this.homeX = spot.x;
    this.homeY = spot.y;
    this.x = spot.x + (rng && jitter ? range(rng, -jitter, jitter) : 0);
    this.y = spot.y + (rng && jitter ? range(rng, -jitter, jitter) : 0);
    this.vx = 0;
    this.vy = 0;
  }

  /** Moves toward a point at up to `speed`, arriving without jitter. Returns distance left. */
  moveToward(dt, tx, ty, speed) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      this.vx = 0;
      this.vy = 0;
      return dist;
    }
    const step = Math.min(dist, speed * dt);
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    this.vx = (dx / dist) * speed;
    this.vy = (dy / dist) * speed;
    this.facing = Math.atan2(dy, dx);
    return dist - step;
  }

  clampToPitch() {
    this.x = Math.min(PITCH.right - PLAYER_RADIUS, Math.max(PITCH.left + PLAYER_RADIUS, this.x));
    this.y = Math.min(PITCH.bottom - PLAYER_RADIUS, Math.max(PITCH.top + PLAYER_RADIUS, this.y));
  }

  distanceTo(x, y) {
    return Math.hypot(x - this.x, y - this.y);
  }
}

/** Builds both squads. Home attacks right in the first half, away attacks left. */
export function buildSquads() {
  nextId = 1;
  const squads = [[], []];
  for (let team = 0; team < 2; team += 1) {
    const attacksRight = team === TEAM_HOME;
    for (let index = 0; index < FORMATION.length; index += 1) {
      squads[team].push(new Player(team, index, attacksRight));
    }
  }
  return squads;
}

/** The goal a team attacks, as a point on the goal line. */
export function targetGoal(team, squads) {
  const sample = squads[team][0];
  return { x: sample.attacksRight ? PITCH.right : PITCH.left, y: PITCH.cy };
}

/** The goal a team defends. */
export function ownGoal(team, squads) {
  const sample = squads[team][0];
  return { x: sample.attacksRight ? PITCH.left : PITCH.right, y: PITCH.cy };
}

/**
 * Decides and moves one computer-controlled player for a step. `ctx` carries the ball,
 * both squads, the seeded rng, the human's controlled player (who is skipped here) and
 * the sound bank for kicks. Tackles and interceptions are resolved by the match, which
 * owns possession; this function only moves bodies and plays the ball when its owner
 * is a computer player.
 */
export function stepComputerPlayer(player, dt, ctx) {
  const { ball, squads, rng } = ctx;
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  player.diveTime = Math.max(0, player.diveTime - dt);
  const staminaRate = player.stamina < 0.25 ? 0.82 : 1;
  const baseSpeed = (player.isKeeper ? PLAYER.keeperSpeed : PLAYER.aiSpeed) * staminaRate;

  if (player.isKeeper) {
    stepKeeper(player, dt, ctx, baseSpeed);
    return;
  }

  const owner = ball.owner;
  if (owner === player) {
    dribbleAndDecide(player, dt, ctx, baseSpeed);
    return;
  }

  const myTeamHasBall = owner !== null && owner.team === player.team;
  const loose = owner === null;
  if (myTeamHasBall) {
    // Support: hold a formation spot pushed toward the attack, open for a pass.
    const spot = player.formationSpot(ball.x);
    const push = player.attacksRight ? 46 : -46;
    player.moveToward(dt, spot.x + (player.role === 'FW' ? push : push * 0.4), spot.y, baseSpeed * 0.72);
    player.facing = Math.atan2(ball.y - player.y, ball.x - player.x);
    return;
  }

  // Without the ball: the nearest outfield player presses, the next shades the passing
  // lane, everyone else falls back to formation.
  const mates = squads[player.team].filter((p) => !p.isKeeper);
  const sorted = [...mates].sort((a, b) => a.distanceTo(ball.x, ball.y) - b.distanceTo(ball.x, ball.y));
  const pressRank = sorted.indexOf(player);
  if ((loose || owner !== null) && pressRank === 0) {
    player.moveToward(dt, ball.x, ball.y, baseSpeed * (loose ? 0.98 : 1.04));
    return;
  }
  if (!loose && pressRank === 1 && owner) {
    const laneX = (ball.x + player.x) / 2;
    const laneY = (ball.y + ownGoal(player.team, squads).y) / 2;
    player.moveToward(dt, laneX, laneY + (player.y - ball.y) * 0.2, baseSpeed * 0.8);
    return;
  }
  const spot = player.formationSpot(ball.x);
  player.moveToward(dt, spot.x, spot.y, baseSpeed * 0.78);
  player.facing = Math.atan2(ball.y - player.y, ball.x - player.x);
}

/** The goalkeeper: guards a point on a small arc, rushes a loose ball close to his box, dives at shots. */
function stepKeeper(player, dt, ctx, baseSpeed) {
  const { ball, squads } = ctx;
  const goal = ownGoal(player.team, squads);
  const ballComing = ball.owner === null && ball.speed() > 320 &&
    ((goal.x === PITCH.left && ball.vx < 0) || (goal.x === PITCH.right && ball.vx > 0));

  if (ball.owner === player) return; // the match restarts play for him
  if (player.diveTime > 0) return; // committed: the dive carries him

  if (ball.owner !== null && ball.owner.team !== player.team && player.distanceTo(ball.owner.x, ball.owner.y) < 150) {
    // A carrier has dribbled into the area: come out and challenge him.
    player.moveToward(dt, ball.owner.x, ball.owner.y, baseSpeed * 1.15);
    return;
  }

  if (ballComing) {
    // Step out to meet the shot's line and get a body behind it.
    const timeToLine = Math.abs((goal.x - ball.x) / (ball.vx || 1));
    const meetY = ball.y + ball.vy * Math.min(timeToLine, 0.5);
    player.moveToward(dt, goal.x + (goal.x === PITCH.left ? 26 : -26), meetY, baseSpeed * 1.25);
    if (player.distanceTo(ball.x, ball.y) < 120 && ball.z < 46) player.diveTime = 0.32;
    return;
  }
  if (ball.owner === null && player.distanceTo(ball.x, ball.y) < 120 && ball.speed() < 200) {
    player.moveToward(dt, ball.x, ball.y, baseSpeed);
    return;
  }
  // Default: an arc a little off the line, tracking the ball's height on the pitch.
  const guardY = PITCH.cy + (ball.y - PITCH.cy) * 0.42;
  const guardX = goal.x + (goal.x === PITCH.left ? 30 : -30);
  player.moveToward(dt, guardX, Math.max(PITCH.cy - GOAL.mouth / 2, Math.min(PITCH.cy + GOAL.mouth / 2, guardY)), baseSpeed);
  player.facing = Math.atan2(ball.y - player.y, ball.x - player.x);
}

/** A computer ball carrier: dribbles at goal, passes under pressure, shoots in range. */
function dribbleAndDecide(player, dt, ctx, baseSpeed) {
  const { ball, squads, rng, sounds } = ctx;
  const goal = targetGoal(player.team, squads);
  const distGoal = player.distanceTo(goal.x, goal.y);
  const opponents = squads[1 - player.team];
  const nearestFoe = Math.min(...opponents.map((p) => p.distanceTo(player.x, player.y)));

  player.moveToward(dt, goal.x, goal.y + Math.sin(player.id * 7.3) * 60, baseSpeed * 0.96);
  // Weave a little when a defender closes in.
  if (nearestFoe < 90) player.y += Math.sin(player.id * 13.7) * 34 * dt * 3;

  if (player.kickCooldown > 0) return;
  const shootRange = 340;
  const shootChance = distGoal < 200 ? 0.09 : 0.02 + (shootRange - distGoal) / shootRange * 0.03;
  if (distGoal < shootRange && rng() < shootChance) {
    // Aim error grows with distance, so long shots can bend wide of the posts.
    const err = 14 + distGoal * 0.10;
    const aimY = PITCH.cy + range(rng, -GOAL.mouth / 2 - err, GOAL.mouth / 2 + err);
    const loft = distGoal > 210 ? range(rng, 130, 230) : range(rng, 0, 60);
    ball.strike(goal.x, aimY, 780 + rng() * 140, loft);
    ball.lastTouch = player.team;
    ball.shotBy = player.team;
    player.kickCooldown = 0.7;
    ctx.onShot(player.team, ball.z > 40);
    sounds.kick(0.9);
    return;
  }
  if (nearestFoe < 74 && rng() < 0.08) {
    const mate = bestPassTarget(player, squads, rng);
    if (mate) {
      ball.strike(mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25, 470 + rng() * 90, 0);
      ball.lastTouch = player.team;
      player.kickCooldown = 0.55;
      sounds.kick(0.45);
    }
  }
}

/** The teammate most worth a pass: forward of the ball and not tightly marked. */
export function bestPassTarget(player, squads, rng) {
  const goal = targetGoal(player.team, squads);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of squads[player.team]) {
    if (mate === player || mate.isKeeper) continue;
    const forwardGain = (goal.x - mate.x) * (player.attacksRight ? -1 : 1) * -1; // smaller = closer to goal
    const distToGoal = mate.distanceTo(goal.x, goal.y);
    const nearestFoe = Math.min(...squads[1 - player.team].map((p) => p.distanceTo(mate.x, mate.y)));
    const score = -distToGoal + nearestFoe * 1.4 + rng() * 30 + (forwardGain > 0 ? 0 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
