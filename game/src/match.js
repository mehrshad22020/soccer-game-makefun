// Striker Cup — match state and rules.
//
// A five-a-side match: Ember Foxes against Azure Sharks, one 90-second game.
// This module owns the world object (teams, players, ball, clock, score),
// the kickoff, the per-frame update, and every restart the laws of the
// game can produce: goals, throw-ins, goal kicks and corners.

import { BALL_SIZE, FIELD, FOXES, MATCH_LEN, NUMBERS, SHARKS, SHOT_POWER, SPOTS } from './config.js';
import { clamp, makeRng } from './utils.js';
import { ballDistance, lineStatus, rollBall, slidePass, steerPlayer, strike, touchBall } from './physics.js';
import { crowdPalette, crowdSeat, pickDriver, planPlayer } from './tactics.js';
import { moveVector } from './controls.js';

// How close the driven player must be to loose-kick the ball, and how low
// the ball must be for a kick to connect.
const KICK_RANGE = 46;
const BALL_LOW = 26;
// Beyond this distance a player is no longer carrying the ball.
const GRAB_RANGE = 60;
// How far ahead of the driven player the steering target sits.
const STEER_AHEAD = 120;
// A click target is done once the player gets this close to it.
const CLICK_CLOSE = 8;
// Cooldown after any kick, and the short grace that stops the kicker from
// instantly winning the ball back.
const KICK_COOLDOWN = 0.5;
const GRACE_TIME = 0.3;
// How far the kicking forward stands from his formation spot at kickoff.
const KICKOFF_STEP = 34;
// How long each break in play lasts.
const GOAL_BREAK = 2.5;
const RESTART_BREAK = 1.0;

// The match minute: the clock floored, plus one, never past 90.
export function minuteOf(world) {
  return Math.min(MATCH_LEN, Math.floor(world.clock) + 1);
}

// The clock as it appears on the scoreboard, for example "47'".
export function clockText(world) {
  return minuteOf(world) + "'";
}

// Build one team from its definition: five players on the formation spots,
// the away side mirrored, keepers in their own shirt, everyone facing the
// goal they attack.
function buildTeam(def, flip) {
  const players = SPOTS.map((spot, i) => {
    const fx = flip ? 1 - spot.x : spot.x;
    return {
      team: def.id,
      role: spot.role,
      roleIndex: i,
      number: NUMBERS[i],
      x: FIELD.left + fx * FIELD.width,
      y: FIELD.top + spot.y * FIELD.height,
      vx: 0,
      vy: 0,
      facing: def.attacks > 0 ? 0 : Math.PI,
      stamina: 100,
      hasBall: false,
      shirt: spot.role === 'GK' ? def.keeper : def.shirt,
      trim: def.trim,
    };
  });
  return { ...def, players };
}

// A fresh world: title screen, ball on the centre spot, crowd in the stands.
export function createWorld(seed) {
  const rng = makeRng(seed);
  const home = buildTeam(FOXES, false);
  const away = buildTeam(SHARKS, true);
  const world = {
    rng,
    seed,
    phase: 'title',
    clock: 0,
    score: { home: 0, away: 0 },
    scorers: [],
    shots: { home: 0, away: 0 },
    home,
    away,
    ball: {
      x: FIELD.left + FIELD.width / 2,
      y: FIELD.top + FIELD.height / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      lastTouch: 'home',
    },
    controlled: null,
    banner: null,
    kickCooldown: 0,
    kickGracePlayer: null,
    kickGraceUntil: -1,
    restartTimer: 0,
    crowdExcitement: 0.15,
    crowdColors: crowdPalette(rng),
    crowdSpots: [],
    goalFlash: 0,
    lastGoalTeam: null,
    _prevTouch: 'home',
  };
  for (let i = 0; i < 400; i++) world.crowdSpots.push(crowdSeat(i, rng));
  world.controlled = pickDriver(home.players, world.ball);
  return world;
}

// Put a banner up for a while. `until` is an absolute clock time so the
// banner reads the same however the match clock is behaving.
export function showBanner(world, text, sub, duration) {
  world.banner = { text, sub, until: world.clock + duration, shownAt: world.clock, age: 0 };
}
export const setBanner = showBanner;

// Place everyone for a kickoff: formation spots, a floor under stamina,
// the kicking forward a step toward the centre, the ball still on the spot.
export function placeKickoff(world, teamId) {
  const kicking = teamId === 'away' ? world.away : world.home;
  for (const team of [world.home, world.away]) {
    for (const p of team.players) {
      const spot = SPOTS[p.roleIndex];
      const fx = team.id === 'away' ? 1 - spot.x : spot.x;
      p.x = FIELD.left + fx * FIELD.width;
      p.y = FIELD.top + spot.y * FIELD.height;
      p.vx = 0;
      p.vy = 0;
      p.facing = team.attacks > 0 ? 0 : Math.PI;
      p.stamina = Math.max(p.stamina, 55);
      p.hasBall = false;
    }
  }
  const forward = kicking.players.find((p) => p.role === 'FW');
  if (forward) forward.x -= KICKOFF_STEP * kicking.attacks;
  world.ball.x = FIELD.left + FIELD.width / 2;
  world.ball.y = FIELD.top + FIELD.height / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.lastTouch = kicking.id;
  world.kickCooldown = 0;
  world.kickGracePlayer = null;
  world.kickGraceUntil = -1;
  world._prevTouch = kicking.id;
  world.controlled = pickDriver(world.home.players, world.ball);
  world.phase = 'play';
}

// Start a fresh match: blank score, blank scorers, home to kick off.
export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.scorers = [];
  world.shots = { home: 0, away: 0 };
  world.clock = 0;
  world.goalFlash = 0;
  world.lastGoalTeam = null;
  world.restartTimer = 0;
  world.crowdExcitement = 0.15;
  placeKickoff(world, 'home');
  world.phase = 'play';
  showBanner(world, 'KICK OFF!', `${world.home.name} vs ${world.away.name} — ${MATCH_LEN} seconds`, 1.6);
}

// A goal: the crowd erupts, the scorer is written down, play stops for the
// celebration while the other side gets ready to kick off.
function onGoal(world, teamId) {
  const team = teamId === 'home' ? world.home : world.away;
  world.score[teamId] += 1;
  world.crowdExcitement = 1;
  world.goalFlash = 1;
  world.scorers.push(`${minuteOf(world)}' ${team.name}`);
  world.lastGoalTeam = teamId;
  world.phase = 'goal';
  world.restartTimer = GOAL_BREAK;
  showBanner(world, 'GOAL!', `${team.name} score — ${world.score.home} : ${world.score.away}`, GOAL_BREAK);
}

// Put the ball back for a throw-in, a goal kick or a corner, and hand it to
// the side that takes it: the nearest outfield player steps up beside it.
function onRestart(world, status) {
  const ball = world.ball;
  const centreX = FIELD.left + FIELD.width / 2;
  const centreY = FIELD.top + FIELD.height / 2;
  const left = FIELD.left;
  const right = FIELD.left + FIELD.width;
  const top = FIELD.top;
  const bottom = FIELD.top + FIELD.height;
  let taker;
  let text;

  if (status === 'over-top' || status === 'over-bottom') {
    text = 'THROW-IN';
    const topSide = status === 'over-top';
    ball.y = topSide ? top + BALL_SIZE + 2 : bottom - BALL_SIZE - 2;
    ball.x = clamp(ball.x, left + BALL_SIZE, right - BALL_SIZE);
    taker = ball.lastTouch === 'home' ? world.away : world.home;
  } else {
    const rightSide = status === 'behind-right';
    const attacking = rightSide ? world.home : world.away;
    const defending = rightSide ? world.away : world.home;
    if (ball.lastTouch === attacking.id) {
      text = 'GOAL KICK';
      ball.x = rightSide ? right - 90 : left + 90;
      ball.y = centreY;
      taker = defending;
    } else {
      text = 'CORNER';
      ball.x = rightSide ? right - 26 : left + 26;
      ball.y = ball.y < centreY ? top + 26 : bottom - 26;
      taker = attacking;
    }
  }

  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = taker.id;

  let best = null;
  let bestD = Infinity;
  for (const p of taker.players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    const dx = centreX - ball.x;
    const dy = centreY - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    best.x = ball.x + (dx / d) * 20;
    best.y = ball.y + (dy / d) * 20;
    best.vx = 0;
    best.vy = 0;
    best.hasBall = true;
  }

  world.kickCooldown = 0;
  world.kickGracePlayer = null;
  world.kickGraceUntil = -1;
  world.phase = 'restart';
  world.restartTimer = RESTART_BREAK;
  showBanner(world, text, `${taker.name} ball`, RESTART_BREAK);
}

// One frame of the match.
export function updateWorld(world, input, dt) {
  if (!dt || dt <= 0) dt = 1 / 60;

  world.kickCooldown = Math.max(0, world.kickCooldown - dt);
  world.goalFlash = Math.max(0, world.goalFlash - dt * 0.5);
  world.crowdExcitement += (0.12 - world.crowdExcitement) * Math.min(1, dt * 2);
  if (world.banner) world.banner.age += dt;

  // Before kickoff the ball just sits on the spot; at full time nothing moves.
  if (world.phase === 'title') {
    rollBall(world.ball, dt);
    return;
  }
  if (world.phase === 'fulltime') return;

  // A goal or a restart: wait the break out, then get going again. After a
  // goal the side that conceded kicks off; after a restart play resumes
  // where the ball was put.
  if (world.phase === 'goal' || world.phase === 'restart') {
    world.restartTimer -= dt;
    rollBall(world.ball, dt);
    if (world.restartTimer <= 0) {
      if (world.phase === 'goal') {
        placeKickoff(world, world.lastGoalTeam === 'home' ? 'away' : 'home');
      }
      world.phase = 'play';
    }
    return;
  }

  // Open play.
  world.clock += dt;
  if (world.clock >= MATCH_LEN) {
    world.clock = MATCH_LEN;
    world.phase = 'fulltime';
    world.banner = null;
    return;
  }

  const ball = world.ball;
  const home = world.home;
  const away = world.away;

  // When possession changes sides, control jumps to the home player nearest
  // the ball so the user is always in the hunt.
  if (ball.lastTouch !== world._prevTouch) {
    world._prevTouch = ball.lastTouch;
    world.controlled = pickDriver(home.players, ball);
  }

  // Switch the driven player to the next home outfield player.
  if (input.switchPressed) {
    const outfield = home.players.filter((p) => p.role !== 'GK');
    const idx = outfield.indexOf(world.controlled);
    world.controlled = outfield[(idx + 1) % outfield.length] || outfield[0];
  }

  const ctrl = world.controlled;
  const inRange = ballDistance(ball, ctrl.x, ctrl.y) <= KICK_RANGE;
  const lowEnough = ball.z < BALL_LOW;

  // Shoot at the far goal: the strike is aimed away from our own goal line,
  // which sends the ball up the pitch toward the goal we attack.
  if (input.shootPressed && world.kickCooldown <= 0 && inRange && lowEnough) {
    strike(ball, FIELD.left, FIELD.top + FIELD.height / 2, SHOT_POWER, world.rng);
    world.kickCooldown = KICK_COOLDOWN;
    world.shots.home += 1;
    ball.lastTouch = 'home';
    ctrl.hasBall = false;
    world.kickGracePlayer = ctrl;
    world.kickGraceUntil = world.clock + GRACE_TIME;
  } else if (input.passPressed && world.kickCooldown <= 0 && inRange && lowEnough) {
    // Slide it to the furthest-forward teammate.
    let mate = null;
    for (const p of home.players) {
      if (p === ctrl) continue;
      if (!mate || p.x > mate.x) mate = p;
    }
    if (mate) {
      slidePass(ball, ctrl.x, ctrl.y, mate.x, mate.y);
      world.kickCooldown = KICK_COOLDOWN;
      ball.lastTouch = 'home';
      ctrl.hasBall = false;
      world.kickGracePlayer = ctrl;
      world.kickGraceUntil = world.clock + GRACE_TIME;
    }
  }

  // Drive the user: held keys steer toward a point ahead, a click sends the
  // player running to that spot, and no input holds them still.
  const mv = moveVector(input);
  const sprinting = input.keys.has('sprint');
  if (mv.x !== 0 || mv.y !== 0) {
    input.clickTarget = null;
    steerPlayer(ctrl, ctrl.x + mv.x * STEER_AHEAD, ctrl.y + mv.y * STEER_AHEAD, dt, sprinting);
  } else if (input.clickTarget) {
    const d = Math.hypot(input.clickTarget.x - ctrl.x, input.clickTarget.y - ctrl.y);
    if (d < CLICK_CLOSE) {
      input.clickTarget = null;
    } else {
      steerPlayer(ctrl, input.clickTarget.x, input.clickTarget.y, dt, sprinting);
    }
  } else {
    steerPlayer(ctrl, ctrl.x, ctrl.y, dt, false);
  }

  // Everyone else plays to the tactics board.
  for (const team of [home, away]) {
    for (const p of team.players) {
      if (p === world.controlled) continue;
      const plan = planPlayer(world, p);
      if (plan) steerPlayer(p, plan.x, plan.y, dt, plan.sprint);
    }
  }

  // Ball contact: the kicker gets a short grace, anyone close enough takes
  // the ball, and a player who has drifted away from it loses it.
  const everyone = [...home.players, ...away.players];
  for (const p of everyone) {
    if (p === world.kickGracePlayer && world.clock < world.kickGraceUntil) continue;
    if (touchBall(p, ball)) {
      p.hasBall = true;
    } else if (ballDistance(ball, p.x, p.y) > GRAB_RANGE) {
      p.hasBall = false;
    }
  }

  rollBall(ball, dt);

  const status = lineStatus(ball);
  if (status === 'goal-home') onGoal(world, 'home');
  else if (status === 'goal-away') onGoal(world, 'away');
  else if (status !== 'in') onRestart(world, status);
}
