// Striker Cup — how bodies move on the pitch.
// This file owns running, the ball's flight, and what happens when a
// player meets the ball or the ball meets a line.

import {
  BALL_SIZE, DRIBBLE_SLOW, DRAIN, FIELD, GRAVITY, JOG, MOUTH, NET,
  PASS_BASE, PASS_MAX, PASS_PER_PIXEL, PLAYER_SIZE, REFILL,
  REFILL_TIRED, ROLL, SHOT_LIFT_HIGH, SHOT_LIFT_LOW, SHOT_POWER,
  SPRINT, TIRED_BELOW, TIRED_PACE,
} from './config.js';
import { between, clamp, len } from './utils.js';

// The goal mouth's top and bottom edges, in pitch coordinates.
export function mouthEdges() {
  const top = FIELD.top + (FIELD.height - MOUTH) / 2;
  return { top, bottom: top + MOUTH };
}

// Steer a player toward a point. Sprinting costs stamina; a tired
// player jogs slowly until the tank comes back; carrying the ball
// is slower than running free.
export function steerPlayer(p, tx, ty, dt, wantSprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const tired = p.stamina < TIRED_BELOW;
  let pace = JOG;
  if (wantSprint && p.stamina > 0 && !tired) {
    pace = SPRINT;
    p.stamina = Math.max(0, p.stamina - DRAIN * dt);
  } else {
    p.stamina = Math.min(100, p.stamina + (tired ? REFILL_TIRED : REFILL) * dt);
  }
  if (tired) pace = TIRED_PACE;
  if (p.hasBall) pace *= DRIBBLE_SLOW;
  const step = Math.min(1, (pace * dt) / d);
  const inv = 1 / Math.max(dt, 0.001);
  p.vx = dx * step * inv;
  p.vy = dy * step * inv;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = Math.atan2(dy, dx);
  keepOnPitch(p);
}

export function keepOnPitch(p) {
  p.x = clamp(p.x, FIELD.left + PLAYER_SIZE, FIELD.left + FIELD.width - PLAYER_SIZE);
  p.y = clamp(p.y, FIELD.top + PLAYER_SIZE, FIELD.top + FIELD.height - PLAYER_SIZE);
}

// Roll the ball, wear its speed down with friction, and bring a
// rising shot back to the grass under gravity.
export function rollBall(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const drag = Math.pow(ROLL, dt);
  b.vx *= drag;
  b.vy *= drag;
  if (Math.hypot(b.vx, b.vy) < 6) {
    b.vx = 0;
    b.vy = 0;
  }
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= GRAVITY * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
}

// A player meeting the ball: a soft touch keeps it at their feet, a
// hard run knocks it away. A ball high in the air sails over heads.
// Returns true when the player touched the ball.
export function touchBall(p, b) {
  const dx = b.x - p.x;
  const dy = b.y - p.y;
  const d = Math.hypot(dx, dy);
  const reach = PLAYER_SIZE + BALL_SIZE;
  if (d >= reach || b.z > 26) return false;
  const runSpeed = Math.hypot(p.vx, p.vy);
  const ballSpeed = Math.hypot(b.vx, b.vy);
  if (runSpeed < 230 && ballSpeed < 280) {
    // Dribbling: the ball rides just ahead of the player's feet.
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    b.x = p.x + fx * reach;
    b.y = p.y + fy * reach;
    b.vx = p.vx * 1.05;
    b.vy = p.vy * 1.05;
    b.lastTouch = p.team;
    return true;
  }
  // Knocked away: along the line from player to ball, plus momentum.
  const nx = d > 0.01 ? dx / d : 1;
  const ny = d > 0.01 ? dy / d : 0;
  const shove = Math.max(60, runSpeed * 1.15);
  b.vx = nx * shove + p.vx * 0.45;
  b.vy = ny * shove + p.vy * 0.45;
  b.x = p.x + nx * reach;
  b.y = p.y + ny * reach;
  b.lastTouch = p.team;
  return true;
}

// Strike at a goal: pick a spot inside the mouth, drive the ball at
// it, and lift it off the grass so the shot visibly rises.
export function strike(b, fromX, fromY, goalX, rng) {
  const { top, bottom } = mouthEdges();
  const aimY = (top + bottom) / 2 + (rng() - 0.5) * MOUTH * 0.55;
  const dx = goalX - fromX;
  const dy = aimY - fromY;
  const d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * SHOT_POWER;
  b.vy = (dy / d) * SHOT_POWER;
  b.vz = between(rng, SHOT_LIFT_LOW, SHOT_LIFT_HIGH);
  b.z = Math.max(b.z, 2);
}

// Slide a pass along the ground to a teammate: harder the further
// they are, capped so it never rockets.
export function slidePass(b, fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const power = Math.min(PASS_MAX, PASS_BASE + d * PASS_PER_PIXEL);
  b.vx = (dx / d) * power;
  b.vy = (dy / d) * power;
  b.vz = 0;
}

// Where the ball stands against the lines. 'goal-home' means the
// ball crossed the right-hand line inside the mouth — the goal the
// home side attacks — and the other way round for 'goal-away'.
export function lineStatus(b) {
  const { top, bottom } = mouthEdges();
  const inMouth = b.y > top && b.y < bottom;
  if (b.x < FIELD.left - BALL_SIZE) return inMouth ? 'goal-away' : 'behind-left';
  if (b.x > FIELD.left + FIELD.width + BALL_SIZE) return inMouth ? 'goal-home' : 'behind-right';
  if (b.y < FIELD.top - BALL_SIZE) return 'over-top';
  if (b.y > FIELD.top + FIELD.height + BALL_SIZE) return 'over-bottom';
  return 'in';
}

// Convenience for the AI: how far the ball is from a point.
export function ballDistance(b, x, y) {
  return len(b.x, b.y, x, y);
}
