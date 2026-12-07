// Striker Cup — entry point: the loop, phase changes, sounds and
// the screenshot hook. One file, one job: wire input, match,
// painter and sound together.

import { SCREEN } from './config.js';
import { createInput, endFrame } from './controls.js';
import { createWorld, startMatch, updateWorld } from './match.js';
import { renderWorld } from './paint.js';
import { crowdCheer, kickThump, unlockAudio, whistleBlast } from './sounds.js';
import { stageShot } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);

// Debug handle for play-testing: the test script reads live state.
window.__world = world;

if (shot) {
  stageShot(world, shot);
}

let last = performance.now();
let elapsed = 0;
let frames = 0;
let prevPhase = world.phase;
let prevHome = world.score.home;
let prevAway = world.score.away;

function frame(now) {
  const rawDt = (now - last) / 1000;
  const dt = rawDt > 0.05 ? 0.05 : rawDt < 0.001 ? 0.001 : rawDt;
  last = now;
  elapsed += dt;

  // Title and full-time wait for a key; play runs on the loop.
  if (world.phase === 'title' && (input.anyPressed || input.clickTarget)) {
    unlockAudio();
    whistleBlast(false);
    startMatch(world);
  } else if (world.phase === 'fulltime' && input.anyPressed) {
    unlockAudio();
    startMatch(world);
  }

  updateWorld(world, input, dt);
  endFrame(input);
  input.anyPressed = false;
  input.clickTarget = world.phase === 'play' ? input.clickTarget : null;

  // Sounds on the moments that matter.
  if (world.score.home !== prevHome || world.score.away !== prevAway) {
    crowdCheer();
    whistleBlast(false);
    prevHome = world.score.home;
    prevAway = world.score.away;
  }
  if (world.phase === 'fulltime' && prevPhase !== 'fulltime') {
    whistleBlast(true);
  }
  if (world.phase === 'play' && prevPhase === 'title') {
    kickThump();
  }
  prevPhase = world.phase;

  renderWorld(ctx, world, elapsed);
  frames += 1;

  // The screenshot script waits for this: staged and painted twice.
  if (shot && frames >= 2) window.__shotReady = true;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
