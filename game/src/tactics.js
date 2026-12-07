// Striker Cup — team brains: pressing, carrying, passing, shooting
// and goalkeeping. One file, one job: for every player the user is
// not driving, decide where to run and when to kick.

import { FIELD, MOUTH, SPOTS } from './config.js';
import { between, clamp, len } from './utils.js';
import { mouthEdges, slidePass, strike } from './physics.js';

// Where a player stands when their side is in shape: their spot in
// the formation, leaning as a whole toward where the ball is.
function shapeSpot(side, roleIndex, ballX) {
  const spot = SPOTS[roleIndex];
  const lean = (ballX - (FIELD.left + FIELD.width / 2)) / FIELD.width;
  const fx = side.attacks > 0 ? spot.x : 1 - spot.x;
  const drift = side.attacks > 0 ? lean * 0.14 : -lean * 0.14;
  return {
    x: FIELD.left + clamp(fx + drift, 0.03, 0.97) * FIELD.width,
    y: FIELD.top + spot.y * FIELD.height,
  };
}

function closest(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = len(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

// The goal a side attacks, and the goal it defends.
function attackGoalX(side) {
  return side.attacks > 0 ? FIELD.left + FIELD.width : FIELD.left;
}
function defendGoalX(side) {
  return side.attacks > 0 ? FIELD.left : FIELD.left + FIELD.width;
}

// The keeper holds his line, slides with the ball, and rushes out
// to smother a shot that is close and travelling fast.
export function keeperSpot(gk, ball, side) {
  const gx = defendGoalX(side);
  const { top, bottom } = mouthEdges();
  const lineX = gx + (side.attacks > 0 ? -24 : 24);
  const closingIn = len(ball.x, ball.y, gx, FIELD.top + FIELD.height / 2) < 330
    && Math.hypot(ball.vx, ball.vy) > 240;
  if (closingIn) {
    return {
      x: clamp(ball.x, Math.min(lineX, gx), Math.max(lineX, gx)),
      y: clamp(ball.y, top - 10, bottom + 10),
    };
  }
  return {
    x: lineX,
    y: clamp(ball.y, top + 18, bottom - 18) * 0.55 + (FIELD.top + FIELD.height / 2) * 0.45,
  };
}

// One AI player's move for this frame. Returns where to run and
// whether to sprint; kicks happen here too, straight into the world.
export function planPlayer(world, p) {
  const ball = world.ball;
  const side = p.team === 'home' ? world.home : world.away;
  const rivals = p.team === 'home' ? world.away.players : world.home.players;
  const mates = side.players;
  const targetGoal = attackGoalX(side);

  if (p.role === 'GK') {
    const spot = keeperSpot(p, ball, side);
    return { x: spot.x, y: spot.y, sprint: false };
  }

  const toBall = len(p.x, p.y, ball.x, ball.y);
  const nearestMate = closest(mates.filter((m) => m.role !== 'GK'), ball.x, ball.y);
  const iAmNearest = nearestMate.player === p;

  // With the ball at their feet: carry it up the pitch, shoot when
  // close, or slip a pass to a mate further forward.
  if (p.hasBall || (toBall < 26 && ball.lastTouch === p.team)) {
    const goalGap = len(ball.x, ball.y, targetGoal, FIELD.top + FIELD.height / 2);
    if (goalGap < 320 && world.kickCooldown <= 0) {
      strike(ball, ball.x, ball.y, targetGoal, world.rng);
      world.kickCooldown = 0.55;
      world.kickGracePlayer = p;
      world.kickGraceUntil = world.clock + 0.3;
      world.shots[p.team] += 1;
      ball.lastTouch = p.team;
      p.hasBall = false;
      return { x: ball.x, y: ball.y, sprint: false };
    }
    if (goalGap < 560 && world.rng() < 0.015 && world.kickCooldown <= 0) {
      const ahead = mates
        .filter((m) => m !== p && m.role !== 'GK')
        .sort((a, b) => (p.team === 'home' ? b.x - a.x : a.x - b.x))[0];
      if (ahead) {
        slidePass(ball, ball.x, ball.y, ahead.x, ahead.y);
        world.kickCooldown = 0.55;
        world.kickGracePlayer = p;
        world.kickGraceUntil = world.clock + 0.3;
        ball.lastTouch = p.team;
        p.hasBall = false;
      }
    }
    // Carry toward goal, drifting away from the nearest rival.
    const foe = closest(rivals, ball.x, ball.y);
    const dodgeX = foe.player ? (ball.x - foe.player.x) * 0.4 : 0;
    const dodgeY = foe.player ? (ball.y - foe.player.y) * 0.4 : 0;
    return {
      x: ball.x + (targetGoal - ball.x) * 0.35 + dodgeX,
      y: clamp(ball.y + dodgeY, FIELD.top + 30, FIELD.top + FIELD.height - 30),
      sprint: goalGap < 420,
    };
  }

  // Without the ball: the nearest mate hunts it, the rest hold a
  // shape that leans toward it.
  if (iAmNearest && ball.lastTouch !== p.team) {
    return { x: ball.x, y: ball.y, sprint: toBall > 130 };
  }
  const spot = shapeSpot(side, p.roleIndex, ball.x);
  // A striker runs in behind while a mate carries the ball.
  if (p.role === 'FW' && ball.lastTouch === p.team) {
    return { x: spot.x + (p.team === 'home' ? 90 : -90), y: spot.y, sprint: false };
  }
  return { x: spot.x, y: spot.y, sprint: false };
}

// The home outfield player nearest the ball is the one the user drives.
export function pickDriver(homePlayers, ball) {
  const outfield = homePlayers.filter((p) => p.role !== 'GK');
  return closest(outfield, ball.x, ball.y).player;
}

// Crowd colours, drawn once per match from the seeded generator.
export function crowdPalette(rng) {
  const shades = ['#f5f5f5', '#ffd21f', '#e23b2e', '#2563eb', '#22c55e', '#f97316', '#a855f7', '#111827'];
  const colours = [];
  for (let i = 0; i < 400; i++) colours.push(shades[Math.floor(rng() * shades.length)]);
  return colours;
}

// One spectator's dot in the stands ringing the pitch.
export function crowdSeat(i, rng) {
  const edge = i % 4;
  if (edge === 0) return { x: between(rng, FIELD.left, FIELD.left + FIELD.width), y: between(rng, 34, 78) };
  if (edge === 1) return { x: between(rng, FIELD.left, FIELD.left + FIELD.width), y: between(rng, FIELD.top + FIELD.height + 16, FIELD.top + FIELD.height + 58) };
  if (edge === 2) return { x: between(rng, 22, 72), y: between(rng, FIELD.top, FIELD.top + FIELD.height) };
  return { x: between(rng, FIELD.left + FIELD.width + 22, FIELD.left + FIELD.width + 72), y: between(rng, FIELD.top, FIELD.top + FIELD.height) };
}
