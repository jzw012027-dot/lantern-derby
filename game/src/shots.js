// The screenshot scenes behind ?shot=title|attack|goal|end&seed=N. Each builds a real
// match, places it in a believable moment with the seeded rng, and lets the game's own
// step and renderer produce the frame — the same code a player sees, frozen for the
// camera. `attack` runs the live simulation briefly so bodies lean into the play.

import { MATCH_REAL_SECONDS, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';
import { Match, PHASE_FULL, PHASE_GOAL, PHASE_PLAY } from './match.js';
import { SoundBank } from './audio.js';

const STILL_INPUT = {
  consume: () => ({ pass: false, shoot: false, switchPlayer: false, pause: false, confirm: false }),
  moveVector: () => ({ x: 0, y: 0 }),
  sprinting: () => false,
  mouse: { x: 0, y: 0, moved: false },
};

function minutesToClock(minutes, seconds) {
  return ((minutes * 60 + seconds) / (90 * 60)) * MATCH_REAL_SECONDS;
}

function scatterToFormation(match, ballX) {
  for (const squad of match.squads) {
    for (const p of squad) p.placeAtFormation(ballX, 10, match.rng);
  }
}

/** Builds the named scene and returns the match, ready to draw. */
export function stageShot(name, rng) {
  const match = new Match(rng, new SoundBank());
  if (name === 'attack') {
    match.phase = PHASE_PLAY;
    match.halfDone = true; // 63:24 is second-half time; the break is already taken
    match.clock = minutesToClock(63, 24);
    match.score = [1, 0];
    match.stats.shots = [4, 2];
    match.stats.onTarget = [2, 1];
    const ballX = PITCH.right - 300;
    scatterToFormation(match, ballX);
    const carrier = match.squads[TEAM_HOME][5]; // the home forward
    carrier.x = ballX;
    carrier.y = PITCH.cy - 46;
    carrier.facing = 0;
    match.ball.reset(carrier.x + 18, carrier.y);
    match.ball.giveTo(carrier);
    match.controlled = carrier;
    // A midfielder trails the move; two Harbor defenders close the carrier down.
    const support = match.squads[TEAM_HOME][3];
    support.x = ballX - 150;
    support.y = PITCH.cy + 70;
    const df1 = match.squads[TEAM_AWAY][1];
    df1.x = ballX + 120;
    df1.y = PITCH.cy - 90;
    const df2 = match.squads[TEAM_AWAY][2];
    df2.x = ballX + 170;
    df2.y = PITCH.cy + 30;
    // Let the live rules run a moment so the scene breathes.
    for (let i = 0; i < 24; i += 1) match.step(1 / 60, STILL_INPUT);
    match.clock = minutesToClock(63, 24); // the camera cares about the shown time
    return match;
  }
  if (name === 'goal') {
    match.phase = PHASE_GOAL;
    match.halfDone = true;
    match.phaseTime = 2.4;
    match.celebration = 2.4;
    match.lastScorer = TEAM_HOME;
    match.clock = minutesToClock(78, 5);
    match.score = [2, 0];
    match.stats.shots = [6, 3];
    match.stats.onTarget = [3, 1];
    scatterToFormation(match, PITCH.right - 200);
    const scorer = match.squads[TEAM_HOME][5];
    scorer.x = PITCH.right - 90;
    scorer.y = PITCH.cy + 26;
    scorer.facing = 0;
    match.ball.reset(PITCH.right - 12, PITCH.cy + 8);
    match.ball.owner = null;
    return match;
  }
  if (name === 'end') {
    match.phase = PHASE_FULL;
    match.clock = MATCH_REAL_SECONDS;
    match.score = [2, 1];
    match.stats = { shots: [7, 5], onTarget: [4, 2], possession: [148, 92] };
    scatterToFormation(match, PITCH.cx);
    return match;
  }
  // title (and anything unknown): the teams lined up under the title screen.
  scatterToFormation(match, PITCH.cx);
  match.ball.reset(PITCH.cx, PITCH.cy);
  return match;
}
