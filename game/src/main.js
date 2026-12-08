// Harbor City Kickoff: the entry point — canvas, loop, screens and sound hooks.
// One file, one job: wiring the match to the browser.
import { createMatch, startMatch, update, formatClock } from './world.js';
import { render, viewScale, screenToWorld, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const audio = new AudioEngine();
const input = new Input(canvas);

let state;
let paused = false;
if (shotName) {
  // Screenshot mode: stage the scene, render it once, and stop the clock.
  state = stageShot(shotName, seed);
  state.onEvent = null;
} else {
  state = createMatch(seed);
  state.onEvent = (kind) => {
    audio.ensure();
    if (kind === 'kick') audio.kick(0.6);
    else if (kind === 'whistle') audio.whistle(false);
    else if (kind === 'goal') {
      audio.whistle(false);
      audio.horn();
      audio.cheer();
    } else if (kind === 'crowd') audio.setCrowd(0.035);
  };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
}

function fitCanvas() {
  // Keep the 1280x800 view fitted inside the window, letterboxed.
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  resize();
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

function worldPosFromClick(click) {
  const rect = canvas.getBoundingClientRect();
  return screenToWorld(canvas, rect.left + click.x, rect.top + click.y);
}

let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;

  if (!shotName) {
    if (input.wasPressed('m')) {
      audio.ensure();
      audio.setMuted(!audio.muted);
    }
    if (input.wasPressed('p') && (state.phase === 'play' || state.phase === 'paused')) {
      if (state.phase === 'play') {
        state.phaseBeforePause = 'play';
        state.phase = 'paused';
      } else {
        state.phase = state.phaseBeforePause;
      }
    }
    if (input.wasPressed('enter')) {
      audio.ensure();
      if (state.phase === 'title' || state.phase === 'fulltime') startMatch(state);
    }
    if (state.phase === 'title' && input.consumeClick()) {
      audio.ensure();
      startMatch(state);
    }
    if (state.phase !== 'paused') {
      update(state, input, worldPosFromClick, dt);
    }
    input.endFrame();
    // Screen-reader status line, updated a few times a second.
    if (Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2)) {
      status.textContent =
        state.phase === 'play'
          ? `Azure Harbor ${state.score.home}, Coral Rovers ${state.score.away}, ${formatClock(state.clock)} left.`
          : state.phase === 'fulltime'
            ? `Full time. Azure Harbor ${state.score.home}, Coral Rovers ${state.score.away}.`
            : 'Harbor City Kickoff. Press Enter to start.';
    }
  }

  render(ctx, state, elapsed);
  if (!shotName) requestAnimationFrame(frame);
}

// Exposed for play-testing and verification, not part of the game.
window.__match = state;

if (shotName) {
  render(ctx, state, 12);
  document.title = `Harbor City Kickoff — ${shotName} shot`;
} else {
  requestAnimationFrame(frame);
}
