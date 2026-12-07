// Striker Cup — the numbers every part of the game shares.
// One place to tune the feel of the match: change a value here and
// the physics, the AI and the pictures all follow it.

export const SCREEN = { width: 1280, height: 720 };

// The pitch sits inside the stands, with room for the scoreboard above.
export const FIELD = { left: 96, top: 96, width: 1088, height: 528 };
export const MOUTH = 168; // goal opening, in pixels
export const NET = 36; // how far the net sticks out behind the line

export const MATCH_LEN = 90; // seconds of real time in one match

export const BALL_SIZE = 9;
export const PLAYER_SIZE = 15;

// How running feels: a jog, a sprint, and what happens when the tank
// runs dry. Sprinting is quicker but eats stamina; below the tired
// line a player can only jog until the tank recovers.
export const JOG = 260;
export const SPRINT = 340;
export const TIRED_PACE = 185;
export const DRIBBLE_SLOW = 0.88;
export const DRAIN = 26; // stamina per second while sprinting
export const REFILL = 11; // stamina per second while jogging
export const REFILL_TIRED = 6;
export const TIRED_BELOW = 25;

// The ball: how hard it is struck, how high a shot climbs, how fast
// it slows on the grass, and how hard gravity pulls it back down.
export const SHOT_POWER = 720;
export const SHOT_LIFT_LOW = 240;
export const SHOT_LIFT_HIGH = 330;
export const PASS_BASE = 300;
export const PASS_PER_PIXEL = 0.55;
export const PASS_MAX = 520;
export const ROLL = 0.42; // rolling friction, per second
export const GRAVITY = 900;

export const FOXES = {
  id: 'home',
  name: 'Ember Foxes',
  short: 'EMB',
  shirt: '#e23b2e',
  trim: '#ffffff',
  keeper: '#ffd21f',
  attacks: 1, // attacks the right-hand goal
};

export const SHARKS = {
  id: 'away',
  name: 'Azure Sharks',
  short: 'AZU',
  shirt: '#2563eb',
  trim: '#bfe0ff',
  keeper: '#7c3aed',
  attacks: -1, // attacks the left-hand goal
};

// Where each shirt starts, as a share of the pitch: keeper, two
// defenders, a midfielder and a striker. The away side mirrors these.
export const SPOTS = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.24 },
  { role: 'DF', x: 0.26, y: 0.76 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const NUMBERS = [1, 4, 5, 8, 9];
