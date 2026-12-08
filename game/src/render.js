// Harbor City Kickoff: everything the eye sees — pitch, crowd, players, HUD.
// One file, one job: drawing. The rules live in world.js.
import { CONFIG } from './config.js';
import { LEFT, RIGHT, TOP, BOTTOM, GOAL_TOP, GOAL_BOTTOM, formatClock } from './world.js';

const P = CONFIG.pitch;
const GOAL = CONFIG.goal;
const VIEW_W = 1280;
const VIEW_H = 800;

// The view is wider than the pitch so the stands and the scoreboard fit.
export function viewScale(canvasWidth, canvasHeight) {
  return Math.min(canvasWidth / VIEW_W, canvasHeight / VIEW_H);
}

export function screenToWorld(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = viewScale(rect.width, rect.height);
  const offsetX = (rect.width - VIEW_W * scale) / 2;
  const offsetY = (rect.height - VIEW_H * scale) / 2;
  return {
    x: (clientX - rect.left - offsetX) / scale,
    y: (clientY - rect.top - offsetY) / scale,
  };
}

function drawPitch(ctx, state, t) {
  // Surroundings: dark stands with a dotted crowd.
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const jump = state.crowdJump * 6;
  for (let row = 0; row < CONFIG.crowd.rows; row++) {
    for (let i = 0; i < CONFIG.crowd.perRow; i++) {
      const x = 24 + (i / (CONFIG.crowd.perRow - 1)) * (VIEW_W - 48);
      const yTop = 26 + row * 11;
      const yBottom = VIEW_H - 26 - row * 11;
      const wave = Math.sin(i * 0.7 + t * 2 + row) * 1.5;
      const excited = state.crowdExcitement > 0.3;
      const bounce = excited ? Math.abs(Math.sin(i * 1.3 + t * 9)) * jump : 0;
      const palette = ['#e8d44d', '#e4572e', '#7fb3e8', '#f2f2f2', '#5ec98a'];
      const color = palette[(i * 7 + row * 3) % palette.length];
      ctx.fillStyle = color;
      ctx.fillRect(x - 2, yTop + wave - bounce, 4, 6);
      ctx.fillRect(x - 2, yBottom - wave - bounce, 4, 6);
    }
  }
  // Advertising boards (kept blank: the scoreboard sits above the top one).
  ctx.fillStyle = '#0b1524';
  ctx.fillRect(LEFT - 14, TOP - 14, P.width + 28, 14);
  ctx.fillRect(LEFT - 14, BOTTOM, P.width + 28, 14);

  // Grass: alternating mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359636';
    ctx.fillRect(LEFT + (i * P.width) / stripes, TOP, P.width / stripes, P.height);
  }
  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(LEFT, TOP, P.width, P.height);
  ctx.beginPath();
  ctx.moveTo(LEFT + P.width / 2, TOP);
  ctx.lineTo(LEFT + P.width / 2, BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(LEFT + P.width / 2, TOP + P.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(LEFT + P.width / 2, TOP + P.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? LEFT : RIGHT;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? x0 : x0 - 168,
      TOP + P.height / 2 - 150,
      168,
      300,
    );
    ctx.strokeRect(
      side === 0 ? x0 : x0 - 62,
      TOP + P.height / 2 - 84,
      62,
      168,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 112, TOP + P.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 112, TOP + P.height / 2, 62, -Math.PI / 3.2, Math.PI / 3.2);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [LEFT, TOP, 0],
    [RIGHT, TOP, Math.PI / 2],
    [RIGHT, BOTTOM, Math.PI],
    [LEFT, BOTTOM, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // Goals: white frames with a net grid, mouths open to the pitch.
  for (const side of [0, 1]) {
    const gx = side === 0 ? LEFT - GOAL.width : RIGHT;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(gx, GOAL_TOP, GOAL.width, GOAL.mouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, GOAL_TOP, GOAL.width, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.width * i) / 4, GOAL_TOP);
      ctx.lineTo(gx + (GOAL.width * i) / 4, GOAL_BOTTOM);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, GOAL_TOP + (GOAL.mouth * i) / 6);
      ctx.lineTo(gx + GOAL.width, GOAL_TOP + (GOAL.mouth * i) / 6);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, state, player, t) {
  const team = CONFIG.teams[player.team];
  const isActive = state.players[state.activeIndex] === player && player.team === 'home';
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 13, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: a circle with a trim ring and the shirt number.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, CONFIG.player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const number = player.role === 'GK' ? 1 : player.index + 1;
  ctx.fillText(String(number), player.x, player.y + 0.5);
  // Role tag for the keeper.
  if (player.role === 'GK') {
    ctx.fillStyle = team.dark;
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('GK', player.x, player.y - 26);
  }
  // The human-controlled player gets a ring and a direction tick.
  if (isActive && state.phase === 'play') {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, CONFIG.player.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - CONFIG.player.radius - 14);
    ctx.lineTo(player.x - 6, player.y - CONFIG.player.radius - 5);
    ctx.lineTo(player.x + 6, player.y - CONFIG.player.radius - 5);
    ctx.closePath();
    ctx.fill();
  }
  // Stamina bar under the active player.
  if (isActive && state.phase === 'play') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(player.x - 20, player.y + 24, 40, 5);
    ctx.fillStyle = player.stamina > 30 ? '#7be382' : '#ff9a3d';
    ctx.fillRect(player.x - 20, player.y + 24, 40 * (player.stamina / 100), 5);
  }
  // Shot-charge ring while Space is held.
  if (isActive && state.shotCharging && player.hasBall) {
    const frac = state.shotHold / CONFIG.shoot.holdMax;
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, CONFIG.player.radius + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, state, t) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const spin = t * (speed / 40);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 8, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, CONFIG.ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches, rotating with the ball's speed so it reads at speed.
  ctx.fillStyle = '#222';
  for (let i = 0; i < 5; i++) {
    const a = spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6, ball.y + Math.sin(a) * 6, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const home = CONFIG.teams.home;
  const away = CONFIG.teams.away;
  const x = VIEW_W / 2 - 190;
  const y = 8;
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, 380, 44, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = home.color;
  ctx.fillText('●', x + 12, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${home.short} ${state.score.home}`, x + 32, y + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = away.color;
  ctx.fillText('●', x + 368, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.score.away} ${away.short}`, x + 348, y + 22);
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px system-ui, monospace';
  ctx.fillStyle = state.clock <= 30 && state.phase === 'play' ? '#ff6b5e' : '#ffd23f';
  ctx.fillText(formatClock(state.clock), VIEW_W / 2, y + 22);
  // First-to-3 marker.
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('first to 3 or 3:00', VIEW_W / 2, y + 58);
}

function drawFeed(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '12px system-ui, sans-serif';
  state.events.slice(-4).forEach((event, i) => {
    const y = BOTTOM - 84 + i * 16;
    ctx.fillStyle = 'rgba(8,14,24,0.6)';
    ctx.fillRect(14, y - 8, 330, 15);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`${formatClock(event.time)}  ${event.text}`, 20, y);
  });
}

function drawControls(ctx, state) {
  const lines = [
    'WASD / arrows — move    SPACE (hold) — shoot    X / click — pass',
    'SHIFT — sprint (stamina)    P — pause    M — mute    ENTER — start / restart',
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '12px system-ui, sans-serif';
  lines.forEach((line, i) => {
    const y = VIEW_H - 34 + i * 15;
    ctx.fillStyle = 'rgba(8,14,24,0.6)';
    const w = ctx.measureText(line).width + 16;
    ctx.fillRect(VIEW_W / 2 - w / 2, y - 8, w, 15);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(line, VIEW_W / 2, y);
  });
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5,10,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 110);
  ctx.fillStyle = '#ffffff';
  lines.forEach((line, i) => {
    ctx.font = i === 0 ? 'bold 22px system-ui, sans-serif' : '16px system-ui, sans-serif';
    ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 46 + i * 32);
  });
}

export function render(ctx, state, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx, state, t);
  for (const player of state.players) drawPlayer(ctx, state, player, t);
  drawBall(ctx, state, t);
  drawScoreboard(ctx, state);
  drawFeed(ctx, state);
  drawControls(ctx, state);

  if (state.phase === 'title') {
    overlay(ctx, 'HARBOR CITY KICKOFF', [
      'Azure Harbor vs Coral Rovers — 5-a-side, first to 3 or 3:00',
      'You are Azure Harbor (blue). The yellow ring is your player.',
      'Press ENTER or click to kick off',
    ], '#ffd23f');
  } else if (state.phase === 'kickoff') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('KICK-OFF', VIEW_W / 2, 150);
  } else if (state.phase === 'goal') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(state.goalMessage, VIEW_W / 2, 150);
  } else if (state.phase === 'paused') {
    overlay(ctx, 'PAUSED', ['Press P to resume', 'M — mute · ENTER — restart the match'], '#ffffff');
  } else if (state.phase === 'fulltime') {
    const { home, away } = state.score;
    const title =
      state.winner === 'draw'
        ? 'FULL TIME — DRAW'
        : state.winner === 'home'
          ? 'FULL TIME — AZURE HARBOR WIN'
          : 'FULL TIME — CORAL ROVERS WIN';
    overlay(ctx, title, [
      `Azure Harbor ${home} — ${away} Coral Rovers`,
      `Shots ${state.stats.homeShots} : ${state.stats.awayShots}   Passes ${state.stats.homePasses} : ${state.stats.awayPasses}`,
      'Press ENTER to play again',
    ], '#ffd23f');
  }
}

export { VIEW_W, VIEW_H };
