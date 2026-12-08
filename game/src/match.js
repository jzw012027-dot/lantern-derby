// The match itself: phases (title, kickoff, play, a goal celebration, half time, full
// time), the clock and the score, possession and tackles, restarts for every way the
// ball leaves play, and the human's control of the home side. Rendering reads this
// state; nothing here draws.

import { Ball, LINE_GOAL_AWAY, LINE_GOAL_HOME, LINE_NONE, LINE_OUT_BOTTOM, LINE_OUT_LEFT, LINE_OUT_RIGHT, LINE_OUT_TOP } from './ball.js';
import { BALL, GOAL, HALF_REAL_SECONDS, MATCH_REAL_SECONDS, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';
import { bestPassTarget, buildSquads, ownGoal, stepComputerPlayer, targetGoal } from './players.js';
import { range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_HALF = 'half';
export const PHASE_FULL = 'full';

export class Match {
  constructor(rng, sounds) {
    this.rng = rng;
    this.sounds = sounds;
    this.ball = new Ball();
    this.squads = buildSquads();
    this.phase = PHASE_TITLE;
    this.paused = false;
    this.clock = 0; // real seconds of play elapsed
    this.phaseTime = 0;
    this.score = [0, 0];
    this.stats = { shots: [0, 0], onTarget: [0, 0], possession: [0, 0] };
    this.controlled = null; // the home Player the human drives
    this.switchCooldown = 0;
    this.freeTimer = 0; // grace period after a kick before anyone can collect
    this.celebration = 0; // seconds of crowd excitement left after a goal
    this.lastScorer = -1;
    this.halfDone = false;
    this.kickoffTeam = TEAM_HOME;
    this.keeperHold = 0;
    this.pickHuman();
  }

  get half() {
    return this.clock < HALF_REAL_SECONDS ? 1 : 2;
  }

  /** Match clock as it shows on the scoreboard: 0:00 up to 90:00. */
  clockText() {
    const matchSeconds = Math.min(90 * 60, (this.clock / MATCH_REAL_SECONDS) * 90 * 60);
    const mm = Math.floor(matchSeconds / 60);
    const ss = Math.floor(matchSeconds % 60);
    return `${mm}:${String(ss).padStart(2, '0')}`;
  }

  winner() {
    if (this.score[0] === this.score[1]) return -1;
    return this.score[0] > this.score[1] ? TEAM_HOME : TEAM_AWAY;
  }

  pickHuman() {
    const home = this.squads[TEAM_HOME].filter((p) => !p.isKeeper);
    const nearest = [...home].sort((a, b) => a.distanceTo(this.ball.x, this.ball.y) - b.distanceTo(this.ball.x, this.ball.y))[0];
    this.controlled = nearest;
  }

  /** Starts (or restarts) the match from the title or full-time screen. */
  startMatch() {
    this.score = [0, 0];
    this.stats = { shots: [0, 0], onTarget: [0, 0], possession: [0, 0] };
    this.clock = 0;
    this.halfDone = false;
    this.kickoffTeam = TEAM_HOME;
    this.squads = buildSquads();
    this.setupKickoff(TEAM_HOME);
    this.sounds.whistle(1);
  }

  /** Everyone to formation, the ball at the centre spot with the kicking-off side. */
  setupKickoff(teamWithBall) {
    for (const squad of this.squads) for (const p of squad) p.placeAtFormation(PITCH.cx, 4, this.rng);
    this.ball.reset(PITCH.cx, PITCH.cy);
    const taker = this.squads[teamWithBall].find((p) => p.role === 'FW') ?? this.squads[teamWithBall][5];
    taker.x = PITCH.cx + (taker.attacksRight ? -16 : 16);
    taker.y = PITCH.cy;
    this.ball.giveTo(taker);
    this.phase = PHASE_KICKOFF;
    this.phaseTime = 0.9;
    this.pickHuman();
  }

  swapSides() {
    for (const squad of this.squads) for (const p of squad) p.attacksRight = !p.attacksRight;
  }

  step(dt, input) {
    const buttons = input ? input.consume() : { pass: false, shoot: false, switchPlayer: false, pause: false, confirm: false };
    this.celebration = Math.max(0, this.celebration - dt);
    if (buttons.pause && (this.phase === PHASE_PLAY || this.phase === PHASE_KICKOFF)) this.paused = !this.paused;
    if (this.paused) return;

    if (this.phase === PHASE_TITLE || this.phase === PHASE_FULL) {
      if (buttons.confirm) {
        this.sounds.unlock();
        this.startMatch();
      }
      this.idlePlayers(dt);
      return;
    }
    if (this.phase === PHASE_KICKOFF || this.phase === PHASE_GOAL || this.phase === PHASE_HALF) {
      this.phaseTime -= dt;
      this.idlePlayers(dt);
      if (this.phaseTime <= 0) {
        if (this.phase === PHASE_HALF) {
          this.swapSides();
          this.setupKickoff(TEAM_AWAY);
        } else if (this.phase === PHASE_GOAL) {
          this.setupKickoff(1 - this.lastScorer);
        } else {
          this.phase = PHASE_PLAY;
          this.sounds.whistle(1);
        }
      }
      return;
    }
    this.playStep(dt, input, buttons);
  }

  /** During menus and breaks the players stroll back to their formation spots. */
  idlePlayers(dt) {
    for (const squad of this.squads) {
      for (const p of squad) {
        const spot = p.formationSpot(this.ball.x);
        p.moveToward(dt, spot.x, spot.y, 60);
      }
    }
    if (this.ball.owner === null) this.ball.step(dt);
  }

  playStep(dt, input, buttons) {
    this.clock += dt;
    this.freeTimer = Math.max(0, this.freeTimer - dt);
    this.switchCooldown = Math.max(0, this.switchCooldown - dt);
    if (this.ball.owner) this.stats.possession[this.ball.owner.team] += dt;

    const ctx = {
      ball: this.ball,
      squads: this.squads,
      rng: this.rng,
      sounds: this.sounds,
      onShot: (team) => { this.stats.shots[team] += 1; },
    };

    this.controlHuman(dt, input, buttons, ctx);
    for (const squad of this.squads) {
      for (const p of squad) {
        if (p === this.controlled) continue;
        stepComputerPlayer(p, dt, ctx);
      }
    }
    this.resolvePossession(dt);
    this.resolveKeeperBall(dt);

    const line = this.ball.step(dt);
    if (line !== LINE_NONE) this.handleLine(line);
    for (const squad of this.squads) for (const p of squad) p.clampToPitch();

    if (this.phase !== PHASE_PLAY) return;
    if (!this.halfDone && this.clock >= HALF_REAL_SECONDS) {
      this.halfDone = true;
      this.phase = PHASE_HALF;
      this.phaseTime = 2.6;
      this.sounds.whistle(2);
    } else if (this.clock >= MATCH_REAL_SECONDS) {
      this.phase = PHASE_FULL;
      this.sounds.whistle(3);
    }
  }

  /** The human's player: movement, sprinting and stamina, passing and shooting. */
  controlHuman(dt, input, buttons, ctx) {
    const me = this.controlled;
    if (!me || this.ball.owner === this.squads[TEAM_HOME][0]) return;
    me.kickCooldown = Math.max(0, me.kickCooldown - dt);
    me.tackleCooldown = Math.max(0, me.tackleCooldown - dt);

    if (buttons.switchPlayer && this.ball.owner !== me && this.switchCooldown <= 0) {
      const home = this.squads[TEAM_HOME].filter((p) => !p.isKeeper && p !== me);
      const nearest = [...home].sort((a, b) => a.distanceTo(this.ball.x, this.ball.y) - b.distanceTo(this.ball.x, this.ball.y))[0];
      this.controlled = nearest;
      this.switchCooldown = 0.4;
      return;
    }

    const move = input ? input.moveVector() : { x: 0, y: 0 };
    const wantSprint = input && input.sprinting() && (move.x !== 0 || move.y !== 0) && me.stamina > 0.05;
    const speed = PLAYER.walkSpeed * (wantSprint ? PLAYER.sprintSpeed / PLAYER.walkSpeed : 1) * (me.stamina < 0.2 ? 0.85 : 1);
    if (move.x !== 0 || move.y !== 0) {
      me.x += move.x * speed * dt;
      me.y += move.y * speed * dt;
      me.facing = Math.atan2(move.y, move.x);
      me.stamina = Math.max(0, me.stamina - (wantSprint ? 0.30 : 0.045) * dt);
    } else {
      me.stamina = Math.min(1, me.stamina + 0.06 * dt);
    }
    for (const squad of this.squads) for (const p of squad) {
      if (p !== me && !this.ball.owner) p.stamina = Math.min(1, p.stamina + 0.05 * dt);
    }

    if (this.ball.owner !== me || me.kickCooldown > 0) return;
    // Aim: at the mouse when it has moved, else along movement or facing.
    const aim = input && input.mouse.moved
      ? { x: input.mouse.x, y: input.mouse.y }
      : { x: me.x + Math.cos(me.facing) * 200, y: me.y + Math.sin(me.facing) * 200 };

    if (buttons.pass) {
      const mate = this.passTargetToward(aim);
      if (mate) {
        this.ball.strike(mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3, BALL.passSpeed, 0);
        this.ball.lastTouch = TEAM_HOME;
        this.freeTimer = 0.22;
        me.kickCooldown = 0.45;
        this.sounds.kick(0.45);
      }
    } else if (buttons.shoot) {
      const goal = targetGoal(TEAM_HOME, this.squads);
      const aimY = input && input.mouse.moved ? Math.max(PITCH.cy - GOAL.mouth / 2 + 10, Math.min(PITCH.cy + GOAL.mouth / 2 - 10, aim.y)) : PITCH.cy + range(this.rng, -40, 40);
      const dist = me.distanceTo(goal.x, goal.y);
      const loft = dist > 230 ? 200 : 40;
      this.ball.strike(goal.x, aimY, 860, loft);
      this.ball.lastTouch = TEAM_HOME;
      this.ball.shotBy = TEAM_HOME;
      this.freeTimer = 0.22;
      me.kickCooldown = 0.6;
      this.stats.shots[TEAM_HOME] += 1;
      this.sounds.kick(0.95);
    }
  }

  /** The home teammate whose direction best matches the aim and who is open. */
  passTargetToward(aim) {
    const me = this.controlled;
    const ax = aim.x - me.x;
    const ay = aim.y - me.y;
    const aLen = Math.hypot(ax, ay) || 1;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.squads[TEAM_HOME]) {
      if (mate === me || mate.isKeeper) continue;
      const dx = mate.x - me.x;
      const dy = mate.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      const dot = (dx / d) * (ax / aLen) + (dy / d) * (ay / aLen);
      const score = dot * 2 - d / 900;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return bestScore > 0.1 ? best : bestPassTarget(me, this.squads, this.rng);
  }

  /** Free balls are collected; owners can be tackled by a close, ready opponent. */
  resolvePossession(dt) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      for (const squad of this.squads) {
        for (const foe of squad) {
          if (foe.team === owner.team) continue;
          // A keeper may challenge a carrier who has dribbled into his area; other
          // keepers stay home. Everyone else tackles as usual.
          if (foe.isKeeper) {
            const goal = ownGoal(foe.team, this.squads);
            if (owner.distanceTo(goal.x, goal.y) > 300) continue; // too far out to be his business
          }
          foe.tackleCooldown = Math.max(0, foe.tackleCooldown - dt);
          const reach = foe.isKeeper ? PLAYER.tackleRange + 9 : PLAYER.tackleRange;
          if (foe.tackleCooldown <= 0 && foe.distanceTo(owner.x, owner.y) < reach) {
            foe.tackleCooldown = foe.isKeeper ? 0.8 : 0.95;
            if (this.rng() < (foe.isKeeper ? 0.72 : 0.5)) {
              ball.owner = null;
              ball.vx = range(this.rng, -70, 70);
              ball.vy = range(this.rng, -70, 70);
              ball.x = owner.x;
              ball.y = owner.y;
              this.freeTimer = 0.3;
              owner.stamina = Math.max(0, owner.stamina - 0.05);
            }
          }
        }
      }
      return;
    }
    if (this.freeTimer > 0) return;
    // A keeper's save is a reaction, not a collection: a shot inside his reach and
    // below crossbar height is his however fast it travels, and a dive widens the reach.
    for (const squad of this.squads) {
      const keeper = squad[0];
      const reach = keeper.diveTime > 0 ? 64 : 42;
      if (keeper.distanceTo(ball.x, ball.y) < reach && ball.z < 118) {
        if (ball.shotBy !== undefined && ball.shotBy !== keeper.team) this.stats.onTarget[ball.shotBy] += 1;
        ball.shotBy = undefined;
        ball.giveTo(keeper);
        this.keeperHold = 0.85;
        return;
      }
    }
    let best = null;
    let bestDist = Infinity;
    for (const squad of this.squads) {
      for (const p of squad) {
        if (p.isKeeper) continue;
        const limit = PLAYER.reach + 4;
        const d = p.distanceTo(ball.x, ball.y);
        if (d < limit && ball.speed() < 330 && ball.z < 52 && d < bestDist) {
          best = p;
          bestDist = d;
        }
      }
    }
    if (best) {
      if (ball.shotBy !== undefined && ball.shotBy !== best.team && best.isKeeper) this.stats.onTarget[ball.shotBy] += 1;
      ball.shotBy = undefined;
      ball.giveTo(best);
      if (best.isKeeper) this.keeperHold = 0.85;
      if (best.team === TEAM_HOME && best !== this.controlled && !best.isKeeper && this.switchCooldown <= 0) {
        this.controlled = best;
      }
    }
  }

  /** A keeper who collected the ball launches it upfield after a short hold. */
  resolveKeeperBall(dt) {
    const ball = this.ball;
    if (!ball.owner || !ball.owner.isKeeper) return;
    this.keeperHold -= dt;
    if (this.keeperHold > 0) return;
    const keeper = ball.owner;
    const mates = this.squads[keeper.team].filter((p) => !p.isKeeper);
    const target = mates[Math.floor(this.rng() * 3) + 2] ?? mates[0];
    ball.strike(target.x, target.y, 640, 260);
    ball.lastTouch = keeper.team;
    this.freeTimer = 0.25;
    keeper.kickCooldown = 0.6;
    this.sounds.kick(0.7);
  }

  /** Goals and restarts for every way the ball can leave play. */
  handleLine(line) {
    const ball = this.ball;
    if (line === LINE_GOAL_HOME || line === LINE_GOAL_AWAY) {
      const scorer = line === LINE_GOAL_AWAY ? TEAM_HOME : TEAM_AWAY;
      this.score[scorer] += 1;
      if (ball.shotBy === scorer) this.stats.onTarget[scorer] += 1;
      ball.shotBy = undefined;
      ball.owner = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.clampInside();
      this.lastScorer = scorer;
      this.phase = PHASE_GOAL;
      this.phaseTime = 2.4;
      this.celebration = 2.4;
      this.sounds.goalCheer();
      this.sounds.whistle(1);
      return;
    }
    if (line === LINE_OUT_TOP || line === LINE_OUT_BOTTOM) {
      const other = 1 - ball.lastTouch;
      const y = line === LINE_OUT_TOP ? PITCH.top + 6 : PITCH.bottom - 6;
      this.throwIn(other, Math.min(PITCH.right - 30, Math.max(PITCH.left + 30, ball.x)), y);
      return;
    }
    // Over a goal line: a corner when the defenders touched it last, else a goal kick.
    const attackingTeam = line === LINE_OUT_RIGHT ? TEAM_HOME : TEAM_AWAY;
    // Which team attacks this end depends on the half; use the squads' direction.
    const homeAttacksThisEnd = (line === LINE_OUT_RIGHT) === this.squads[TEAM_HOME][0].attacksRight;
    const attacker = homeAttacksThisEnd ? TEAM_HOME : TEAM_AWAY;
    if (ball.lastTouch === attacker) {
      const keeper = this.squads[1 - attacker][0];
      ball.reset(ownGoal(1 - attacker, this.squads).x + (keeper.attacksRight ? -70 : 70), PITCH.cy + 40);
      ball.giveTo(keeper);
      this.keeperHold = 0.6;
    } else {
      const cornerX = line === LINE_OUT_RIGHT ? PITCH.right - 14 : PITCH.left + 14;
      const cornerY = ball.y < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14;
      this.throwIn(attacker, cornerX, cornerY);
    }
    void attackingTeam;
  }

  /** Places the nearest player of `team` at the spot with the ball (throw-ins and corners). */
  throwIn(team, x, y) {
    const mates = this.squads[team].filter((p) => !p.isKeeper);
    const nearest = [...mates].sort((a, b) => a.distanceTo(x, y) - b.distanceTo(x, y))[0];
    nearest.x = x;
    nearest.y = y;
    this.ball.reset(x, y);
    this.ball.giveTo(nearest);
    this.freeTimer = 0.3;
    if (team === TEAM_HOME && !nearest.isKeeper) this.controlled = nearest;
  }
}
