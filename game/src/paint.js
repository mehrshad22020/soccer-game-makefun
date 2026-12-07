// Striker Cup — canvas renderer.
//
// Draws the whole picture in a fixed order: stands and crowd, the pitch,
// the goals, the players, the ball, the goal flash, the scoreboard, the
// help bar, the banner, and the title and full-time screens on top.

import { BALL_SIZE, FIELD, MATCH_LEN, MOUTH, NET, PLAYER_SIZE, SCREEN } from './config.js';
import { clockText, minuteOf } from './match.js';

export { minuteOf };

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Dark text on a light shirt (the yellow keeper), white everywhere else.
function inkOn(shirt) {
  const hex = String(shirt).replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return light > 0.7 ? '#16211a' : '#ffffff';
}

// The stands: dark green all round, with the crowd hopping in their seats.
// The hop grows with the crowd's excitement, up to seven pixels.
function drawStands(ctx, world, time) {
  ctx.fillStyle = '#0c2f1a';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  for (let i = 0; i < world.crowdSpots.length; i++) {
    const spot = world.crowdSpots[i];
    const hop = Math.abs(Math.sin(time * 7 + i * 1.31)) * 7 * world.crowdExcitement;
    ctx.fillStyle = world.crowdColors[i] || '#f5f5f5';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y - hop, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The pitch: twelve mowing stripes, white markings, both boxes, the spots,
// the penalty arcs and the corner arcs.
function drawPitch(ctx) {
  const { left, top, width, height } = FIELD;
  const stripes = 12;
  const sw = width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#35b45c' : '#2ca653';
    ctx.fillRect(left + i * sw, top, sw + 1, height);
  }

  const cx = left + width / 2;
  const cy = top + height / 2;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#ffffff';

  ctx.strokeRect(left, top, width, height);
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, top + height);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeRect(left, top + 96, 168, height - 192);
  ctx.strokeRect(left + width - 168, top + 96, 168, height - 192);
  ctx.strokeRect(left, top + 176, 66, height - 352);
  ctx.strokeRect(left + width - 66, top + 176, 66, height - 352);

  ctx.beginPath();
  ctx.arc(left + 116, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(left + width - 116, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(left + 116, cy, 62, -0.58, 0.58);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left + width - 116, cy, 62, Math.PI - 0.58, Math.PI + 0.58);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(left, top, 16, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left + width, top, 16, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left + width, top + height, 16, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left, top + height, 16, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();
}

// Both goals: translucent netting with a grid, white posts and crossbar.
function drawGoals(ctx) {
  const { left, top, width, height } = FIELD;
  const mouthTop = top + (height - MOUTH) / 2;
  const mouthBottom = mouthTop + MOUTH;
  const right = left + width;
  const ends = [
    { netX: left - NET, lineX: left },
    { netX: right, lineX: right },
  ];
  for (const { netX, lineX } of ends) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(netX, mouthTop, NET, MOUTH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const x = netX + (NET / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x, mouthTop);
      ctx.lineTo(x, mouthBottom);
      ctx.stroke();
    }
    for (let j = 1; j <= 8; j++) {
      const y = mouthTop + (MOUTH / 9) * j;
      ctx.beginPath();
      ctx.moveTo(netX, y);
      ctx.lineTo(netX + NET, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lineX, mouthTop);
    ctx.lineTo(lineX, mouthBottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, mouthTop, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lineX, mouthBottom, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One player: shadow, shirt with trim ring and facing tick, number, and a
// red stamina arc when they are running on empty. The driven player gets a
// white ring and a bobbing yellow arrow overhead.
function drawPlayer(ctx, world, p, time) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 11, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (world.controlled === p) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 4) * 3;
    const ay = p.y - 30 + bob;
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath();
    ctx.moveTo(p.x, ay + 8);
    ctx.lineTo(p.x - 7, ay - 4);
    ctx.lineTo(p.x + 7, ay - 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = p.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_SIZE, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_SIZE, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.facing) * PLAYER_SIZE, p.y + Math.sin(p.facing) * PLAYER_SIZE);
  ctx.stroke();

  ctx.fillStyle = inkOn(p.shirt);
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);

  if (p.stamina < 25) {
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_SIZE + 4, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
}

// Players lowest on the screen draw last, so the nearer ones overlap.
function drawPlayers(ctx, world, time) {
  const players = [...world.home.players, ...world.away.players].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, world, p, time);
}

// The ball: a shadow on the grass, then the ball itself lifted by its
// height and grown a touch so a rising shot reads at speed.
function drawBall(ctx, world) {
  const b = world.ball;
  const lift = b.z || 0;
  const shade = Math.max(0.4, 1 - lift / 400);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.3 * shade})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 10 * shade, 4 * shade, 0, 0, Math.PI * 2);
  ctx.fill();

  const r = BALL_SIZE + lift * 0.02;
  const by = b.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(b.x, by, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x - r * 0.55, by - r * 0.4, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + r * 0.5, by + r * 0.45, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

// The scoreboard: a dark board with a coloured dot and name each side, the
// score in the middle, a yellow clock chip beside it, and a small label
// underneath.
function drawScoreboard(ctx, world) {
  const bw = 560;
  const bh = 56;
  const bx = (SCREEN.width - bw) / 2;
  const by = 14;
  const midY = by + bh / 2;

  ctx.fillStyle = 'rgba(8, 14, 10, 0.88)';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();

  ctx.textBaseline = 'middle';

  ctx.fillStyle = world.home.shirt;
  ctx.beginPath();
  ctx.arc(bx + 22, midY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(world.home.name, bx + 36, midY);

  ctx.fillStyle = world.away.shirt;
  ctx.beginPath();
  ctx.arc(bx + bw - 22, midY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(world.away.name, bx + bw - 36, midY);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home} : ${world.score.away}`, 605, midY);

  const chipX = 655;
  const chipW = 76;
  ctx.fillStyle = '#ffd21f';
  roundRect(ctx, chipX, by + 10, chipW, bh - 20, 8);
  ctx.fill();
  ctx.fillStyle = '#16211a';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(world.phase === 'fulltime' ? 'FT' : clockText(world), chipX + chipW / 2, midY);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`STRIKER CUP  ·  ${MATCH_LEN}-SECOND MATCH  ·  FIRST TO THE WHISTLE`, SCREEN.width / 2, by + bh + 16);
}

// The help bar near the bottom: the controls, and the driven player's
// stamina — green while they have plenty, red when they are running low.
function drawHelpBar(ctx, world) {
  const bw = 900;
  const bh = 36;
  const bx = (SCREEN.width - bw) / 2;
  const by = SCREEN.height - 44;

  ctx.fillStyle = 'rgba(8, 14, 10, 0.88)';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8f0ea';
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    'WASD / ARROWS move      SPACE shoot      X pass      SHIFT sprint      TAB switch player      CLICK run there',
    bx + 16,
    by + bh / 2,
  );

  const stamina = world.controlled ? world.controlled.stamina : 100;
  ctx.fillStyle = '#9fb3a5';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('STAMINA', bx + bw - 150, by + bh / 2);

  const barX = bx + bw - 140;
  const barW = 130;
  const barY = by + bh / 2 - 6;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRect(ctx, barX, barY, barW, 12, 6);
  ctx.fill();
  if (stamina > 0) {
    ctx.fillStyle = stamina >= 25 ? '#22c55e' : '#e23b2e';
    roundRect(ctx, barX, barY, Math.max(6, (barW * stamina) / 100), 12, 6);
    ctx.fill();
  }
}

// A banner pops in over 0.18 seconds and stays for its own length: 2.5 for
// a goal, 1.6 for kickoff, 1.0 for a restart.
function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const duration = b.until - b.shownAt;
  if (!(b.age < duration)) return;

  const isGoal = b.text === 'GOAL!';
  const w = isGoal ? 460 : 620;
  const h = 104;
  const pop = Math.min(1, b.age / 0.18);

  ctx.save();
  ctx.translate(SCREEN.width / 2, 300);
  ctx.scale(pop, pop);
  ctx.globalAlpha = Math.min(1, pop * 1.2);
  ctx.fillStyle = 'rgba(8, 14, 10, 0.92)';
  roundRect(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isGoal ? '#ffd21f' : '#ffffff';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(b.text, 0, -16);
  ctx.fillStyle = '#dfe8e0';
  ctx.font = `18px ${FONT}`;
  ctx.fillText(b.sub || '', 0, 26);
  ctx.restore();
}

// The title screen: name, fixture, the idea of the game, the controls, and
// a pulsing invitation to kick off.
function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(5, 10, 7, 0.78)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd21f';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('STRIKER CUP', SCREEN.width / 2, 210);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${world.home.name} vs ${world.away.name}`, SCREEN.width / 2, 285);

  ctx.fillStyle = '#dfe8e0';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`Five-a-side football · ${MATCH_LEN} seconds · most goals wins`, SCREEN.width / 2, 330);

  ctx.fillStyle = '#ffffff';
  ctx.font = `18px ${FONT}`;
  ctx.fillText('WASD / ARROWS move   ·   SPACE shoot   ·   X pass', SCREEN.width / 2, 400);
  ctx.fillText('SHIFT sprint   ·   TAB switch player   ·   CLICK run there', SCREEN.width / 2, 430);

  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.fillStyle = '#ffd21f';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press ENTER to kick off', SCREEN.width / 2, 505);
  ctx.globalAlpha = 1;
}

// The full-time screen: the result, the score, who scored, the shot
// counts, and the way back in.
function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(5, 10, 7, 0.8)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd21f';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText('FULL TIME', SCREEN.width / 2, 170);

  const { home, away } = world.score;
  const result = home === away ? 'DRAW' : `${home > away ? world.home.name : world.away.name} WIN`;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(result, SCREEN.width / 2, 235);

  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(`${home} : ${away}`, SCREEN.width / 2, 315);

  ctx.fillStyle = '#dfe8e0';
  ctx.font = `19px ${FONT}`;
  const scorers = world.scorers.length ? world.scorers.join('  •  ') : 'No goals, a goalless classic';
  ctx.fillText(scorers, SCREEN.width / 2, 385);

  ctx.font = `17px ${FONT}`;
  ctx.fillText(
    `Shots — ${world.home.name} ${world.shots.home}  ·  ${world.away.name} ${world.shots.away}`,
    SCREEN.width / 2,
    425,
  );

  ctx.fillStyle = '#ffd21f';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Press R for a rematch', SCREEN.width / 2, 495);
}

// Draw one frame.
export function renderWorld(ctx, world, t) {
  const time = t || 0;
  drawStands(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world, time);
  drawBall(ctx, world);

  if (world.goalFlash > 0) {
    ctx.fillStyle = `rgba(255, 210, 31, ${0.12 * world.goalFlash})`;
    ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  }

  drawScoreboard(ctx, world);
  drawHelpBar(ctx, world);
  drawBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world, time);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
}
