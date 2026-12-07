// Striker Cup — staged screenshot scenes (?shot=kickoff|play|goal|end).
// One file, one job: set up a real, reachable match state per scene.
// Every scene is the game's own code running: the loop keeps stepping
// after staging, so each frame is a genuine render.

import { FIELD } from './config.js';
import { showBanner, startMatch } from './match.js';

function moveTo(w, team, roleIndex, fx, fy) {
  const p = w[team].players[roleIndex];
  p.x = FIELD.left + fx * FIELD.width;
  p.y = FIELD.top + fy * FIELD.height;
  p.vx = 0;
  p.vy = 0;
  p.stamina = 100;
  return p;
}

export function stageShot(w, shot) {
  if (shot === 'kickoff') {
    startMatch(w);
    w.clock = 0;
    w.banner = { text: 'KICK OFF!', sub: 'Ember Foxes vs Azure Sharks — 90 seconds', until: 1.6, shownAt: 0, age: 0 };
    return;
  }

  if (shot === 'play') {
    startMatch(w);
    w.clock = 46; // 47th minute
    w.score = { home: 1, away: 0 };
    w.scorers = ["12' Ember Foxes"];
    w.shots = { home: 5, away: 3 };
    // A midfield tussle: the driven striker runs at the defence.
    // No banner here — this is the 47th minute, not a kick-off.
    w.banner = null;
    w.ball.x = FIELD.left + FIELD.width * 0.58;
    w.ball.y = FIELD.top + FIELD.height * 0.44;
    w.ball.vx = 120;
    w.ball.vy = 40;
    w.ball.lastTouch = 'home';
    const fw = moveTo(w, 'home', 4, 0.55, 0.46);
    fw.hasBall = true;
    w.controlled = fw;
    moveTo(w, 'home', 3, 0.46, 0.62);
    moveTo(w, 'home', 1, 0.38, 0.26);
    moveTo(w, 'away', 1, 0.62, 0.3);
    moveTo(w, 'away', 2, 0.64, 0.68);
    moveTo(w, 'away', 3, 0.72, 0.5);
    moveTo(w, 'away', 4, 0.8, 0.42);
    return;
  }

  if (shot === 'goal') {
    startMatch(w);
    w.clock = 71; // 72nd minute
    w.score = { home: 2, away: 1 };
    w.scorers = ["12' Ember Foxes", "54' Azure Sharks", "72' Ember Foxes"];
    w.shots = { home: 9, away: 7 };
    // The ball is in the net and the crowd is on its feet.
    w.ball.x = FIELD.left + FIELD.width + 18;
    w.ball.y = FIELD.top + FIELD.height * 0.5;
    w.ball.vx = 60;
    w.ball.vy = 0;
    w.ball.z = 0;
    w.ball.lastTouch = 'home';
    w.phase = 'goal';
    w.restartTimer = 2.5;
    w.crowdExcitement = 1;
    w.goalFlash = 1;
    w.lastGoalTeam = 'home';
    w.banner = { text: 'GOAL!', sub: 'Ember Foxes score — 2 : 1', until: 74, shownAt: 71, age: 0 };
    const fw = moveTo(w, 'home', 4, 0.86, 0.38);
    fw.facing = 0;
    moveTo(w, 'home', 3, 0.78, 0.6);
    moveTo(w, 'away', 0, 0.96, 0.62); // beaten keeper
    moveTo(w, 'away', 1, 0.88, 0.7);
    return;
  }

  if (shot === 'end') {
    startMatch(w);
    w.clock = 90;
    w.score = { home: 3, away: 2 };
    w.scorers = ["12' Ember Foxes", "54' Azure Sharks", "72' Ember Foxes", "81' Azure Sharks", "88' Ember Foxes"];
    w.shots = { home: 12, away: 9 };
    w.phase = 'fulltime';
    w.banner = null;
    return;
  }
}
