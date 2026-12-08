// Harbor City Kickoff: the match itself — players, ball, clock, goals and AI.
// One file, one job: the rules and the physics. Drawing lives in render.js.
import { CONFIG } from './config.js';

const P = CONFIG.pitch;
const GOAL = CONFIG.goal;
const TOP = P.margin;
const BOTTOM = P.margin + P.height;
const LEFT = P.margin;
const RIGHT = P.margin + P.width;
const GOAL_TOP = P.margin + P.height / 2 - GOAL.mouth / 2;
const GOAL_BOTTOM = P.margin + P.height / 2 + GOAL.mouth / 2;

export function makePlayer(team, index, formation) {
  const spot = CONFIG.formation[index];
  const attackingRight = team === 'home';
  const x = attackingRight
    ? LEFT + spot.x * P.width
    : RIGHT - spot.x * P.width;
  const y = TOP + spot.y * P.height;
  return {
    team,
    index,
    role: spot.role,
    home: { x, y },
    x,
    y,
    vx: 0,
    vy: 0,
    stamina: CONFIG.player.staminaMax,
    kickCooldown: 0,
    tackleCooldown: 0,
    hasBall: false,
    target: null, // AI steering target {x, y}
    dive: 0, // goalkeeper dive timer
  };
}

export function createMatch(seed = 7) {
  const state = {
    phase: 'title', // title | kickoff | play | goal | fulltime | paused
    phaseBeforePause: 'play',
    seed,
    clock: CONFIG.match.durationSeconds,
    score: { home: 0, away: 0 },
    phaseTime: 0, // seconds spent in the current phase
    lastScorer: null,
    goalMessage: '',
    events: [], // { time, text } match feed, newest last
    ball: { x: LEFT + P.width / 2, y: TOP + P.height / 2, vx: 0, vy: 0, lastTouch: null },
    players: [],
    activeIndex: 4, // the outfield player the human controls
    shotHold: 0, // seconds Space has been held
    shotCharging: false,
    crowdExcitement: 0,
    crowdJump: 0, // 0..1 crowd bounce after a goal
    winner: null,
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
    onEvent: null, // (kind, detail) -> audio + feed hook, set by main.js
  };
  for (let i = 0; i < 5; i++) state.players.push(makePlayer('home', i, CONFIG.formation));
  for (let i = 0; i < 5; i++) state.players.push(makePlayer('away', i, CONFIG.formation));
  return state;
}

function log(state, text) {
  const last = state.events[state.events.length - 1];
  // Don't spam the feed with the same line over and over.
  if (last && last.text === text && last.time - state.clock < 8) return;
  state.events.push({ time: state.clock, text });
  if (state.events.length > 6) state.events.shift();
}

export function emit(state, kind, detail) {
  if (typeof state.onEvent === 'function') state.onEvent(kind, detail);
}

export function resetPositions(state, kickoffTeam) {
  for (const player of state.players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.hasBall = false;
    player.target = null;
    player.dive = 0;
  }
  state.ball.x = LEFT + P.width / 2;
  state.ball.y = TOP + P.height / 2;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.lastTouch = null;
  // The kickoff team's forward starts on the ball.
  const taker = state.players.find(
    (p) => p.team === kickoffTeam && p.role === 'FW',
  );
  if (taker) {
    taker.x = LEFT + P.width / 2 + (kickoffTeam === 'home' ? -28 : 28);
    taker.y = TOP + P.height / 2;
    taker.hasBall = true;
    state.ball.lastTouch = taker;
  }
  state.activeIndex = 4;
  state.shotHold = 0;
  state.shotCharging = false;
}

export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.clock = CONFIG.match.durationSeconds;
  state.stats = { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 };
  state.events = [];
  state.winner = null;
  state.lastScorer = null;
  state.crowdJump = 0;
  resetPositions(state, 'home');
  state.phase = 'kickoff';
  state.phaseTime = 0;
  log(state, 'Kick-off! Azure Harbor start the match.');
  emit(state, 'whistle', { long: false });
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.phaseTime = 0;
  const { home, away } = state.score;
  state.winner = home === away ? 'draw' : home > away ? 'home' : 'away';
  log(state, `Full time: Azure Harbor ${home} - ${away} Coral Rovers.`);
  emit(state, 'whistle', { long: true });
  emit(state, 'crowd', { level: 0.06 });
}

function scoreGoal(state, team) {
  state.score[team] += 1;
  state.lastScorer = team;
  const name = team === 'home' ? 'Azure Harbor' : 'Coral Rovers';
  state.goalMessage = `GOAL! ${name} score — ${state.score.home} : ${state.score.away}`;
  log(state, `GOAL — ${name} make it ${state.score.home}-${state.score.away}.`);
  state.phase = 'goal';
  state.phaseTime = 0;
  state.crowdJump = 1;
  state.crowdExcitement = 1;
  emit(state, 'goal', { team });
  if (
    state.score.home >= CONFIG.match.firstToGoals ||
    state.score.away >= CONFIG.match.firstToGoals
  ) {
    // A third goal ends the match after the celebration.
    state.goalMessage += ' — that seals it!';
  }
}

// --- Ball and player physics -------------------------------------------------

function clampToPitch(player) {
  player.x = Math.max(LEFT + 14, Math.min(RIGHT - 14, player.x));
  player.y = Math.max(TOP + 14, Math.min(BOTTOM - 14, player.y));
}

function movePlayer(state, player, dt, dirX, dirY, sprinting) {
  const cfg = CONFIG.player;
  const speed = sprinting && player.stamina > 1 ? cfg.sprintSpeed : cfg.walkSpeed;
  player.vx += dirX * cfg.accel * dt;
  player.vy += dirY * cfg.accel * dt;
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.vx *= Math.pow(cfg.friction, dt * 60);
  player.vy *= Math.pow(cfg.friction, dt * 60);
  if (sprinting && (dirX !== 0 || dirY !== 0)) {
    player.stamina = Math.max(0, player.stamina - cfg.staminaDrain * dt);
  } else {
    player.stamina = Math.min(cfg.staminaMax, player.stamina + cfg.staminaRegen * dt);
  }
  clampToPitch(player);
}

function kickBall(state, player, dirX, dirY, speed) {
  const len = Math.hypot(dirX, dirY) || 1;
  state.ball.vx = (dirX / len) * speed;
  state.ball.vy = (dirY / len) * speed;
  state.ball.lastTouch = player;
  player.hasBall = false;
  player.kickCooldown = CONFIG.player.kickCooldown;
  emit(state, 'kick', { power: speed / CONFIG.shoot.maxSpeed });
}

function shootAtGoal(state, player, power) {
  const attackingRight = player.team === 'home';
  const goalX = attackingRight ? RIGHT + GOAL.width : LEFT - GOAL.width;
  const goalY = TOP + P.height / 2 + (player.y - (TOP + P.height / 2)) * 0.15;
  const speed =
    CONFIG.shoot.minSpeed + (CONFIG.shoot.maxSpeed - CONFIG.shoot.minSpeed) * power;
  kickBall(state, player, goalX - player.x, goalY - player.y, speed);
  if (player.team === 'home') state.stats.homeShots += 1;
  else state.stats.awayShots += 1;
}

function passBall(state, player, target) {
  const leadX = target.x + target.vx * CONFIG.pass.lead;
  const leadY = target.y + target.vy * CONFIG.pass.lead;
  kickBall(state, player, leadX - player.x, leadY - player.y, CONFIG.pass.speed);
  if (player.team === 'home') state.stats.homePasses += 1;
  else state.stats.awayPasses += 1;
}

function nearestTeammate(state, player, excludeSelf = true) {
  let best = null;
  let bestDist = Infinity;
  for (const other of state.players) {
    if (other.team !== player.team) continue;
    if (excludeSelf && other === player) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

// --- AI ----------------------------------------------------------------------

function aiThink(state, player, dt) {
  const ball = state.ball;
  const attackingRight = player.team === 'home';
  const goalX = attackingRight ? RIGHT : LEFT;
  const ownGoalX = attackingRight ? LEFT : RIGHT;
  const distToBall = Math.hypot(ball.x - player.x, ball.y - player.y);
  const holder = state.players.find((p) => p.hasBall);
  const myTeamHasBall = holder && holder.team === player.team;

  // Goalkeeper: hold the line, shuffle with the ball, dive at close shots.
  if (player.role === 'GK') {
    const guardX = ownGoalX + (attackingRight ? 26 : -26);
    const targetY = TOP + P.height / 2 + (ball.y - (TOP + P.height / 2)) * 0.42;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 500 && Math.abs(ball.x - ownGoalX) < 260 && player.dive <= 0) {
      player.dive = 0.45;
    }
    if (player.dive > 0) {
      player.dive -= dt;
      return { x: 0, y: Math.sign(ball.y - player.y) * 1.4 };
    }
    return { x: (guardX - player.x) / 40, y: (targetY - player.y) / 40 };
  }

  // If I have the ball: dribble upfield, shoot in range, pass when pressed.
  if (player.hasBall) {
    const distToGoal = Math.hypot(goalX - player.x, TOP + P.height / 2 - player.y);
    const nearestOpponent = state.players
      .filter((p) => p.team !== player.team)
      .reduce((best, p) => {
        const d = Math.hypot(p.x - player.x, p.y - player.y);
        return !best || d < best.d ? { p, d } : best;
      }, null);
    if (distToGoal < 300) {
      shootAtGoal(state, player, 0.65 + Math.min(0.35, (300 - distToGoal) / 600));
      return { x: 0, y: 0 };
    }
    if (nearestOpponent && nearestOpponent.d < 55 && player.kickCooldown <= 0 && Math.random() < 0.5) {
      const mate = nearestTeammate(state, player);
      if (mate) passBall(state, player, mate);
      return { x: 0, y: 0 };
    }
    const dirX = (attackingRight ? 1 : -1) * 0.8;
    const dirY = Math.sign(TOP + P.height / 2 - player.y) * 0.35;
    return { x: dirX, y: dirY };
  }

  // My team has the ball: support — push up, spread out, stay onside-ish.
  if (myTeamHasBall) {
    const lane = (player.index - 1) * 0.22 + 0.28; // spread across the pitch
    const targetX = attackingRight
      ? Math.min(RIGHT - 60, ball.x + 140)
      : Math.max(LEFT + 60, ball.x - 140);
    const targetY = TOP + P.height * lane + (ball.y - (TOP + P.height / 2)) * 0.2;
    return { x: (targetX - player.x) / 60, y: (targetY - player.y) / 60 };
  }

  // Defending: the closest outfield player presses the ball, the rest mark space.
  const closest = state.players
    .filter((p) => p.team === player.team && p.role !== 'GK')
    .reduce((best, p) => {
      const d = Math.hypot(ball.x - p.x, ball.y - p.y);
      return !best || d < best.d ? { p, d } : best;
    }, null);
  if (closest && closest.p === player) {
    return { x: (ball.x - player.x) / 50, y: (ball.y - player.y) / 50 };
  }
  // Fall back between the ball and our goal.
  const midX = (ball.x + ownGoalX) / 2;
  const midY = (ball.y + (TOP + P.height / 2)) / 2;
  return { x: (midX - player.x) / 80, y: (midY - player.y) / 80 };
}

// --- Possession and goals ----------------------------------------------------

function updateBall(state, dt) {
  const ball = state.ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(CONFIG.ball.friction, dt * 60);
  ball.vy *= Math.pow(CONFIG.ball.friction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < CONFIG.ball.restSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Side walls and the back of each goal bounce; the goal mouths are open.
  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
  if (ball.y < TOP + CONFIG.ball.radius) {
    ball.y = TOP + CONFIG.ball.radius;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y > BOTTOM - CONFIG.ball.radius) {
    ball.y = BOTTOM - CONFIG.ball.radius;
    ball.vy = -Math.abs(ball.vy);
  }
  if (!inMouth) {
    if (ball.x < LEFT + CONFIG.ball.radius) {
      ball.x = LEFT + CONFIG.ball.radius;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x > RIGHT - CONFIG.ball.radius) {
      ball.x = RIGHT - CONFIG.ball.radius;
      ball.vx = -Math.abs(ball.vx);
    }
  }
  // Behind the goal line, inside the mouth: a goal.
  if (ball.x < LEFT - GOAL.width + 6 && inMouth) scoreGoal(state, 'away');
  else if (ball.x > RIGHT + GOAL.width - 6 && inMouth) scoreGoal(state, 'home');
  // A ball that rolls behind the goal but outside the mouth bounces back.
  if (ball.x < LEFT - GOAL.width) {
    ball.x = LEFT - GOAL.width;
    ball.vx = Math.abs(ball.vx);
  }
  if (ball.x > RIGHT + GOAL.width) {
    ball.x = RIGHT + GOAL.width;
    ball.vx = -Math.abs(ball.vx);
  }

  // A loose ball is won by the first player who reaches it.
  if (!state.players.some((p) => p.hasBall)) {
    for (const player of state.players) {
      const d = Math.hypot(ball.x - player.x, ball.y - player.y);
      if (d < CONFIG.player.radius + CONFIG.ball.radius + 2) {
        if (player.kickCooldown <= 0) {
          player.hasBall = true;
          ball.lastTouch = player;
          ball.vx = 0;
          ball.vy = 0;
        }
        break;
      }
    }
  }
  // The ball rides with its holder.
  const holder = state.players.find((p) => p.hasBall);
  if (holder) {
    const dirX = holder.vx;
    const dirY = holder.vy;
    const len = Math.hypot(dirX, dirY);
    const offX = len > 10 ? (dirX / len) * 24 : 24;
    const offY = len > 10 ? (dirY / len) * 24 : 0;
    ball.x = holder.x + offX;
    ball.y = holder.y + offY;
    ball.vx = 0;
    ball.vy = 0;
  }
}

// --- Human control -----------------------------------------------------------

export function activePlayer(state) {
  return state.players[state.activeIndex];
}

// Switch control to the home outfield player nearest the ball.
function autoSwitch(state) {
  let best = null;
  let bestDist = Infinity;
  for (let i = 1; i < 5; i++) {
    const p = state.players[i];
    const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  if (best !== null) state.activeIndex = best;
}

export function humanAction(state, input, worldPos, dt) {
  const player = activePlayer(state);
  if (!player) return;
  const move = input.moveVector();
  const sprinting = input.down('shift');
  movePlayer(state, player, dt, move.x, move.y, sprinting);

  if (player.hasBall) {
    // Space: hold to charge a shot, release to shoot at the Rovers' goal.
    if (input.down(' ')) {
      state.shotCharging = true;
      state.shotHold = Math.min(CONFIG.shoot.holdMax, state.shotHold + dt);
    } else if (state.shotCharging) {
      shootAtGoal(state, player, 0.35 + (state.shotHold / CONFIG.shoot.holdMax) * 0.65);
      state.shotCharging = false;
      state.shotHold = 0;
    }
    // X or a mouse click: pass. A click passes toward the click; X finds a mate.
    if (input.wasPressed('x')) {
      const mate = nearestTeammate(state, player);
      if (mate) passBall(state, player, mate);
    }
    const click = input.consumeClick();
    if (click && worldPos) {
      const target = { x: worldPos(click).x, y: worldPos(click).y, vx: 0, vy: 0 };
      passBall(state, player, target);
    }
  } else {
    state.shotCharging = false;
    state.shotHold = 0;
    input.consumeClick();
  }
  // Steal: run into the ball carrier to win it back. Any outfield player can
  // do it, human or AI; the cooldown keeps it from flip-flopping every frame.
  const holder = state.players.find((p) => p.hasBall);
  if (holder) {
    for (const player of state.players) {
      if (player.team === holder.team || player.role === 'GK') continue;
      if (player.tackleCooldown > 0) continue;
      const d = Math.hypot(holder.x - player.x, holder.y - player.y);
      if (d < CONFIG.player.radius * 2 + 4) {
        holder.hasBall = false;
        player.hasBall = true;
        player.tackleCooldown = CONFIG.player.tackleCooldown;
        state.ball.lastTouch = player;
        if (player.team === 'home') log(state, 'Azure Harbor win it back!');
        emit(state, 'kick', { power: 0.3 });
        break;
      }
    }
  }
}

// --- Main update ---------------------------------------------------------------

export function update(state, input, worldPos, dt) {
  state.phaseTime += dt;
  if (state.phase === 'title' || state.phase === 'fulltime') return;
  if (state.phase === 'kickoff') {
    if (state.phaseTime >= CONFIG.match.kickoffPause) {
      state.phase = 'play';
      state.phaseTime = 0;
    }
    return;
  }
  if (state.phase === 'goal') {
    state.crowdJump = Math.max(0, state.crowdJump - dt * 0.5);
    if (state.phaseTime >= CONFIG.match.celebrateSeconds) {
      if (
        state.score.home >= CONFIG.match.firstToGoals ||
        state.score.away >= CONFIG.match.firstToGoals
      ) {
        endMatch(state);
      } else {
        const conceding = state.lastScorer === 'home' ? 'away' : 'home';
        resetPositions(state, conceding);
        state.phase = 'kickoff';
        state.phaseTime = 0;
        emit(state, 'whistle', { long: false });
      }
    }
    return;
  }
  if (state.phase !== 'play') return;

  // The clock runs only while the ball is in play.
  state.clock = Math.max(0, state.clock - dt);
  if (state.clock <= 0) {
    endMatch(state);
    return;
  }

  for (const player of state.players) {
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  }

  // Human player, then the AI for everyone else.
  humanAction(state, input, worldPos, dt);
  for (let i = 0; i < state.players.length; i++) {
    if (i === state.activeIndex) continue;
    const player = state.players[i];
    const dir = aiThink(state, player, dt);
    const len = Math.hypot(dir.x, dir.y);
    const nx = len > 1 ? dir.x / len : dir.x;
    const ny = len > 1 ? dir.y / len : dir.y;
    const sprinting = player.hasBall && len > 0.6;
    movePlayer(state, player, dt, nx, ny, sprinting);
  }

  // Control follows the ball: the holder on our team, else the nearest defender.
  const homeHolder = state.players.find((p) => p.hasBall && p.team === 'home');
  if (homeHolder) {
    state.activeIndex = state.players.indexOf(homeHolder);
  } else {
    autoSwitch(state);
  }

  updateBall(state, dt);
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.2);
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export { LEFT, RIGHT, TOP, BOTTOM, GOAL_TOP, GOAL_BOTTOM };
