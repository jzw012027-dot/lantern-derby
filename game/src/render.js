// All drawing: the ground and its crowd, the marked pitch and goals, the players and
// the ball with its shadow, the scoreboard bar with the clock, and the screens and
// banners for kickoff, goals, half time and full time. The match state is only read.

import { CENTRE_CIRCLE, GOAL, PENALTY_BOX, PENALTY_SPOT, PITCH, PLAYER_RADIUS, SIX_YARD, TEAMS, VIEW } from './config.js';
import { PHASE_FULL, PHASE_GOAL, PHASE_HALF, PHASE_KICKOFF, PHASE_TITLE } from './match.js';
import { TEAM_HOME } from './config.js';

const CROWD_COLOURS = ['#e8e3d5', '#d95f4b', '#4b7ad9', '#f2c14e', '#7bc47f', '#e8e3d5', '#9b7bd4', '#e88ca0'];

export class Renderer {
  constructor(ctx, rng) {
    this.ctx = ctx;
    // The crowd is a fixed field of dots in the stands, each with its own colour and
    // bounce phase; a goal raises `excitement` and they all jump together.
    this.crowd = [];
    for (let x = 26; x < VIEW.width - 20; x += 15) {
      for (let y = 76; y < VIEW.height - 16; y += 15) {
        if (x > PITCH.left - 34 && x < PITCH.right + 34 && y > PITCH.top - 34 && y < PITCH.bottom + 34) continue;
        if (y < VIEW.hudHeight + 8) continue;
        this.crowd.push({ x, y, colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], phase: rng() * Math.PI * 2 });
      }
    }
    this.time = 0;
  }

  draw(match, input) {
    this.time += 1 / 60;
    const { ctx } = this;
    this.drawGround(match);
    this.drawPitch();
    this.drawGoals();
    // Players sorted by y so lower ones overlap higher ones, then the ball on top.
    const everyone = [...match.squads[0], ...match.squads[1]].sort((a, b) => a.y - b.y);
    for (const p of everyone) this.drawPlayer(p, match);
    this.drawBall(match.ball);
    this.drawScoreboard(match);
    if (match.phase === PHASE_TITLE) this.drawTitle(match);
    if (match.phase === PHASE_KICKOFF) this.drawCentreBanner('KICK OFF', match.kickoffTeam >= 0 ? '' : '');
    if (match.phase === PHASE_GOAL) this.drawGoalBanner(match);
    if (match.phase === PHASE_HALF) this.drawCentreBanner('HALF TIME', `${TEAMS[0].name} ${match.score[0]} — ${match.score[1]} ${TEAMS[1].name}`);
    if (match.phase === PHASE_FULL) this.drawFullTime(match);
    if (match.paused) this.drawCentreBanner('PAUSED', 'Press P to resume');
    void input;
  }

  drawGround(match) {
    const { ctx } = this;
    ctx.fillStyle = '#2e7d46';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Mowing stripes across the pitch.
    const stripeW = PITCH.width / 12;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#31954f' : '#2b8a44';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW, PITCH.height);
    }
    // Surround: a darker apron, then the crowd.
    ctx.fillStyle = '#256b3a';
    ctx.fillRect(PITCH.left - 30, PITCH.top - 30, PITCH.width + 60, PITCH.height + 60);
    ctx.fillStyle = '#31954f';
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW, PITCH.height);
    }
    const excitement = match.celebration > 0 ? 1 : 0;
    for (const dot of this.crowd) {
      const jump = excitement ? Math.abs(Math.sin(this.time * 10 + dot.phase)) * 5 : Math.sin(this.time * 1.6 + dot.phase) * 0.8;
      ctx.fillStyle = dot.colour;
      ctx.fillRect(dot.x, dot.y - jump, 7, 7);
    }
    // Confetti while a goal is celebrated.
    if (excitement) {
      for (let i = 0; i < 60; i += 1) {
        const fx = ((i * 173.3 + this.time * 90) % VIEW.width);
        const fy = ((i * 97.7 + this.time * 150) % 300) + 60;
        ctx.fillStyle = CROWD_COLOURS[i % CROWD_COLOURS.length];
        ctx.fillRect(fx, fy, 5, 3);
      }
    }
  }

  line(x1, y1, x2, y2) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  drawPitch() {
    const { ctx } = this;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    this.line(PITCH.cx, PITCH.top, PITCH.cx, PITCH.bottom);
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, CENTRE_CIRCLE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [0, 1]) {
      const dir = side === 0 ? 1 : -1;
      const lineX = side === 0 ? PITCH.left : PITCH.right;
      ctx.strokeRect(
        Math.min(lineX, lineX + dir * PENALTY_BOX.depth),
        PITCH.cy - PENALTY_BOX.height / 2,
        PENALTY_BOX.depth,
        PENALTY_BOX.height,
      );
      ctx.strokeRect(
        Math.min(lineX, lineX + dir * SIX_YARD.depth),
        PITCH.cy - SIX_YARD.height / 2,
        SIX_YARD.depth,
        SIX_YARD.height,
      );
      ctx.beginPath();
      ctx.arc(lineX + dir * PENALTY_SPOT, PITCH.cy, 4, 0, Math.PI * 2);
      ctx.fill();
      // Penalty arc.
      ctx.beginPath();
      const start = side === 0 ? -0.93 : Math.PI - 0.93;
      const end = side === 0 ? 0.93 : Math.PI + 0.93;
      ctx.arc(lineX + dir * PENALTY_SPOT, PITCH.cy, 76, start, end, side !== 0);
      ctx.stroke();
      // Corner arcs.
      for (const [cx, cy] of [[PITCH.left, PITCH.top], [PITCH.left, PITCH.bottom], [PITCH.right, PITCH.top], [PITCH.right, PITCH.bottom]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawGoals() {
    const { ctx } = this;
    for (const side of [0, 1]) {
      const x = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1;
      const gx = Math.min(x, x + dir * GOAL.depth);
      // Net: a pale box with a cross-hatch.
      ctx.fillStyle = 'rgba(240,246,250,0.85)';
      ctx.fillRect(gx, PITCH.cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(120,140,160,0.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) this.line(gx + (GOAL.depth / 4) * i, PITCH.cy - GOAL.mouth / 2, gx + (GOAL.depth / 4) * i, PITCH.cy + GOAL.mouth / 2);
      for (let i = 1; i < 5; i += 1) this.line(gx, PITCH.cy - GOAL.mouth / 2 + (GOAL.mouth / 5) * i, gx + GOAL.depth, PITCH.cy - GOAL.mouth / 2 + (GOAL.mouth / 5) * i);
      ctx.fillStyle = '#ffffff';
      for (const py of [PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2]) {
        ctx.beginPath();
        ctx.arc(x, py, GOAL.postRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPlayer(p, match) {
    const { ctx } = this;
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_RADIUS * 0.85, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const diveStretch = p.diveTime > 0 ? 1.5 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.facing + Math.PI / 2);
    ctx.scale(diveStretch, 1);
    // Shorts then shirt, as one readable kit from above.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(0, 5, PLAYER_RADIUS - 2, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.kitDark;
    ctx.fillRect(-PLAYER_RADIUS, -3, PLAYER_RADIUS * 2, 5);
    ctx.restore();
    // Head.
    ctx.fillStyle = team.skin;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 1, 5.6, 0, Math.PI * 2);
    ctx.fill();
    // Number.
    ctx.fillStyle = team.textOnKit;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.number), p.x, p.y + 8);
    // The human's player gets a bright ring and his stamina bar.
    if (match.controlled === p) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 14, p.y - PLAYER_RADIUS - 13, 28, 5);
      ctx.fillStyle = p.stamina > 0.3 ? '#7be382' : '#e8574b';
      ctx.fillRect(p.x - 14, p.y - PLAYER_RADIUS - 13, 28 * p.stamina, 5);
    }
    if (p.isKeeper) {
      ctx.fillStyle = '#111';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER_RADIUS - 4);
    }
  }

  drawBall(ball) {
    const { ctx } = this;
    // Shadow stays on the ground; the ball itself rises when struck with loft.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 5, 8 - Math.min(3, ball.z / 30), 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = Math.min(26, ball.z * 0.16);
    const r = 8 + Math.min(3.4, ball.z / 26);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9ced6';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#2b3242';
    const rot = ball.spin;
    for (let i = 0; i < 3; i += 1) {
      const a = rot + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * r * 0.55, ball.y - lift + Math.sin(a) * r * 0.55, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawScoreboard(match) {
    const { ctx } = this;
    ctx.fillStyle = '#141a26';
    ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillRect(28, 14, 30, 36);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillRect(VIEW.width - 58, 14, 30, 36);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5f2e8';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name}  ${match.score[0]} — ${match.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2 - 60, 43);
    // The clock, in its own box at the right of the score.
    ctx.fillStyle = '#232c40';
    ctx.fillRect(VIEW.width / 2 + 196, 12, 128, 40);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 26px ui-monospace, monospace';
    ctx.fillText(match.clockText(), VIEW.width / 2 + 260, 42);
    ctx.fillStyle = '#9fb2cc';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(match.half === 1 ? '1ST HALF' : '2ND HALF', VIEW.width / 2 + 356, 42);
    ctx.textAlign = 'left';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#9fb2cc';
    ctx.fillText(match.phase === PHASE_TITLE ? '' : `Shots ${match.stats.shots[0]}–${match.stats.shots[1]}`, 76, 40);
  }

  drawCentreBanner(title, sub) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(10,14,22,0.55)';
    ctx.fillRect(0, VIEW.height / 2 - 74, VIEW.width, 148);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 + 4);
    if (sub) {
      ctx.fillStyle = '#f5f2e8';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(sub, VIEW.width / 2, VIEW.height / 2 + 42);
    }
  }

  drawGoalBanner(match) {
    const scorer = TEAMS[match.lastScorer];
    this.drawCentreBanner('GOAL!', `${scorer.fullName} score — ${TEAMS[0].name} ${match.score[0]} — ${match.score[1]} ${TEAMS[1].name}`);
  }

  drawTitle(match) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(10,14,22,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('LANTERN DERBY', VIEW.width / 2, 218);
    ctx.fillStyle = '#f5f2e8';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].fullName}  vs  ${TEAMS[1].fullName} — a full match in four minutes`, VIEW.width / 2, 264);
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillStyle = '#cfe0f4';
    const lines = [
      'Move: WASD or arrow keys — your player is ringed in white',
      'Pass: X · Shoot: Space or click toward goal · Sprint: Shift (watch stamina)',
      'Switch player: C · Pause: P',
      'Two halves, a clock that runs to 90:00, and the crowd is watching.',
    ];
    lines.forEach((text, i) => ctx.fillText(text, VIEW.width / 2, 356 + i * 34));
    ctx.fillStyle = '#7be382';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 540);
    void match;
  }

  drawFullTime(match) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(10,14,22,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.width / 2, 240);
    ctx.fillStyle = '#f5f2e8';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name}  ${match.score[0]} — ${match.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 310);
    const winner = match.winner();
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = '#cfe0f4';
    ctx.fillText(winner === -1 ? 'Honours even — a draw.' : `${TEAMS[winner].fullName} take the derby.`, VIEW.width / 2, 356);
    const totalPossession = match.stats.possession[0] + match.stats.possession[1] || 1;
    const poss = Math.round((match.stats.possession[TEAM_HOME] / totalPossession) * 100);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Shots ${match.stats.shots[0]} — ${match.stats.shots[1]}   ·   On target ${match.stats.onTarget[0]} — ${match.stats.onTarget[1]}   ·   Possession ${poss}% — ${100 - poss}%`, VIEW.width / 2, 404);
    ctx.fillStyle = '#7be382';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to play again', VIEW.width / 2, 470);
  }
}
