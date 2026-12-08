// Lantern Derby — shared constants: canvas, pitch geometry, teams, match timing.
// Everything the other modules agree on lives here, so tuning the game is a one-file job.

export const VIEW = { width: 1280, height: 800, hudHeight: 64 };

// The pitch line rectangle in canvas pixels. Play happens inside it; the goals sit on its
// left and right edges, centred on the halfway height.
export const PITCH = {
  left: 90,
  right: 1190,
  top: 126,
  bottom: 734,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get cx() { return (this.left + this.right) / 2; },
  get cy() { return (this.top + this.bottom) / 2; },
};

export const GOAL = { mouth: 164, depth: 30, postRadius: 5 };
export const PENALTY_BOX = { depth: 300, height: 392 };
export const SIX_YARD = { depth: 128, height: 224 };
export const PENALTY_SPOT = 208;
export const CENTRE_CIRCLE = 94;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

// A full match is 240 real seconds for 90 match minutes, in two halves.
export const MATCH_REAL_SECONDS = 240;
export const MATCH_MINUTES = 90;
export const HALF_REAL_SECONDS = MATCH_REAL_SECONDS / 2;

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

// Two original clubs: the amber Lanterns (the player's side) and the teal Harbor XI.
export const TEAMS = [
  {
    name: 'LANTERNS',
    fullName: 'Lantern Athletic',
    kit: '#f6a21c',
    kitDark: '#c67f0e',
    shorts: '#26324a',
    skin: '#f2c79b',
    textOnKit: '#26324a',
  },
  {
    name: 'HARBOR',
    fullName: 'Harbor XI',
    kit: '#17b3a6',
    kitDark: '#0e857c',
    shorts: '#f4f1e6',
    skin: '#8a5a3b',
    textOnKit: '#083f3a',
  },
];

// Formation spots as fractions of the pitch (x from own goal, y across), per role.
// The goalkeeper is index 0; the rest line up as two defenders, two midfielders, one forward.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.47, y: 0.38 },
  { role: 'MF', x: 0.47, y: 0.64 },
  { role: 'FW', x: 0.68, y: 0.50 },
];

export const PLAYER = {
  walkSpeed: 238,
  sprintSpeed: 326,
  aiSpeed: 224,
  keeperSpeed: 265,
  reach: 17, // distance at which a player can take or play the ball
  tackleRange: 21,
};

export const BALL = {
  friction: 0.55, // fraction of speed kept per second is exp(-friction)
  passSpeed: 520,
  shotSpeed: 900,
  dribbleOffset: 17,
};
