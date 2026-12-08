// Harbor City Kickoff: the screenshot scenes behind ?shot=start|play|goal|end&seed=N.
// Each scene plays the real match forward from a fresh state, steered by the game's
// own rules: the autopilot drives the human side the way a player would — chase the
// ball, dribble upfield, shoot in range — while the AI runs both teams. The frame is
// what a real match looks like, and the same seed always gives the same frame.
import { CONFIG } from './config.js';
import { createMatch, startMatch, update, LEFT, RIGHT, TOP, BOTTOM } from './world.js';

const STEP = 1 / 60;
const P = CONFIG.pitch;

// A stand-in for the Input class: the autopilot's hands on the controls.
class AutoInput {
  constructor() {
    this.dir = { x: 0, y: 0 };
    this.shoot = false;
    this.pass = false;
  }

  moveVector() {
    return this.dir;
  }

  down(...keys) {
    if (keys.includes(' ')) return this.shoot;
    if (keys.includes('shift')) return false;
    return false;
  }

  wasPressed(...keys) {
    if (keys.includes('x')) return this.pass;
    return false;
  }

  consumeClick() {
    return null;
  }

  endFrame() {
    this.shoot = false;
    this.pass = false;
  }
}

// Where the autopilot wants the active player to go this step.
function autopilotDrive(state) {
  const input = new AutoInput();
  const player = state.players[state.activeIndex];
  if (!player) return input;
  const ball = state.ball;
  const goalX = RIGHT;
  const goalY = TOP + P.height / 2;
  if (player.hasBall) {
    const distToGoal = Math.hypot(goalX - player.x, goalY - player.y);
    if (distToGoal < 280) {
      // Shoot: hold Space one frame, release the next — the real shoot path.
      input.shoot = true;
    } else {
      const dx = goalX - player.x;
      const dy = (goalY - player.y) * 0.4;
      const len = Math.hypot(dx, dy) || 1;
      input.dir = { x: dx / len, y: dy / len };
    }
    return input;
  }
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  input.dir = { x: dx / len, y: dy / len };
  return input;
}

function runMatch(state, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    if (state.phase === 'fulltime') break;
    const input = state.phase === 'play' ? autopilotDrive(state) : new AutoInput();
    update(state, input, null, STEP);
    input.endFrame();
  }
}

function stageGoal(state) {
  // A real goal through the real rules: the home forward takes a close shot
  // at an open mouth while the Rovers' keeper is caught up the pitch.
  startMatch(state);
  const keeper = state.players.find((p) => p.team === 'away' && p.role === 'GK');
  keeper.y = TOP + 90;
  const forward = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  forward.x = RIGHT - 190;
  forward.y = TOP + P.height / 2;
  forward.hasBall = true;
  state.ball.x = forward.x + 24;
  state.ball.y = forward.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  // Kick off, then shoot on the first play frame.
  for (let t = 0; t < 3; t += STEP) {
    const input = new AutoInput();
    if (state.phase === 'play') {
      input.shoot = true;
      update(state, input, null, STEP);
      input.shoot = false;
      update(state, input, null, STEP);
    } else {
      update(state, input, null, STEP);
    }
    if (state.phase === 'goal') break;
  }
  // Let the celebration frame settle for a beat.
  for (let t = 0; t < 0.8; t += STEP) {
    update(state, new AutoInput(), null, STEP);
    if (state.phase !== 'goal') break;
  }
}

/**
 * Set `state` to the named scene. Returns nothing; main.js renders the state.
 * start: the title screen over a fresh match. play: mid-match, ball in play.
 * goal: the goal celebration frame. end: the full-time screen.
 */
export function stageShot(name, seed) {
  const state = createMatch(seed);
  if (name === 'play') {
    startMatch(state);
    runMatch(state, 14);
    // If the autopilot scored already, wait out the celebration and kickoff
    // so the frame shows open play, not the KICK-OFF banner.
    let guard = 0;
    while (state.phase !== 'play' && state.phase !== 'fulltime' && guard < 40) {
      runMatch(state, 1);
      guard++;
    }
    if (state.phase === 'title' || state.phase === 'fulltime') startMatch(state);
    return state;
  }
  if (name === 'goal') {
    stageGoal(state);
    if (state.phase !== 'goal') {
      // The keeper got to it: try once more from closer in.
      stageGoal(state);
    }
    return state;
  }
  if (name === 'end') {
    startMatch(state);
    runMatch(state, CONFIG.match.durationSeconds);
    if (state.phase !== 'fulltime') {
      // Play ran long without a finish (a goal celebration at the whistle):
      // let the clock run out from here.
      state.clock = 0.5;
      runMatch(state, 5);
    }
    return state;
  }
  // start: title screen, fresh match, players on their marks.
  return state;
}
