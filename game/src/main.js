/**
 * Entry bootstrap for "灯光球场五人制：红坊 vs 蓝巷".
 * Wires deterministic PRNG (?seed=...), screenshot preset mode (?shot=...),
 * fixed-timestep simulation loop, procedural audio, input controller,
 * renderer, and automated playtest verification handle (`window.__SOCCER_GAME__`).
 */

import { CANVAS } from './config.js';
import { createAudioEngine } from './audio.js';
import { createInputController } from './input.js';
import {
  createMatchState,
  fastForwardToFulltime,
  recordGoal,
  resetMatchForRematch,
  startKickoff,
  stepMatch,
} from './match.js';
import { createRandom } from './random.js';
import { renderFrame } from './renderer.js';
import { applyShotPreset } from './shots.js';

const FIXED_DT = 1 / 60;
const MAX_FRAME_DT = 0.05;

function parseQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const rawSeed = params.get('seed');
  const seed = rawSeed !== null && rawSeed !== '' ? rawSeed : '1';
  return { shot, seed };
}

function snapshotState(state) {
  return {
    phase: state.phase,
    half: state.half,
    clock: Number(state.clock.toFixed(2)),
    elapsedTotal: Number(state.elapsedTotal.toFixed(2)),
    score: { ...state.score },
    penaltyScore: { ...state.penaltyScore },
    controlledId: state.controlledId,
    paused: state.paused,
    shotMode: state.shotMode,
    crowdWave: Number(state.crowdWave.toFixed(2)),
    mvp: state.mvp ? { ...state.mvp } : null,
    ball: {
      x: Number(state.ball.x.toFixed(1)),
      y: Number(state.ball.y.toFixed(1)),
      z: Number(state.ball.z.toFixed(1)),
      ownerId: state.ball.ownerId,
    },
    stats: {
      red: { ...state.stats.red },
      blue: { ...state.stats.blue },
    },
    players: state.players.map((p) => ({
      id: p.id,
      team: p.team,
      role: p.role,
      number: p.number,
      name: p.name,
      x: Number(p.x.toFixed(1)),
      y: Number(p.y.toFixed(1)),
      stamina: Number(p.stamina.toFixed(1)),
      isControlled: p.isControlled,
      goals: p.goals,
      assists: p.assists,
    })),
  };
}

function bootstrap() {
  const canvas = document.getElementById('gameCanvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #gameCanvas element');
  }
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }

  const { shot, seed } = parseQueryParams();
  const rng = createRandom(seed);
  const audio = createAudioEngine();
  const state = createMatchState(rng);

  // Deterministic screenshot preset mode: freeze frame immediately with zero clock drift
  if (shot) {
    state.shotMode = shot;
    audio.setMuted(true);
    applyShotPreset(state, shot, rng);
    renderFrame(ctx, state);
    document.documentElement.dataset.shotReady = shot;
    window.__SOCCER_GAME__ = {
      getState: () => snapshotState(state),
      triggerKickoff: () => {},
      fastForwardToFulltime: () => {},
      scoreTestGoal: () => {},
    };
    return;
  }

  const input = createInputController(canvas, () => audio.unlock());

  // Expose minimal verification handle for automated playtests while keeping real input primary
  window.__SOCCER_GAME__ = {
    getState: () => snapshotState(state),
    triggerKickoff: () => {
      startKickoff(state, audio);
      renderFrame(ctx, state);
    },
    fastForwardToFulltime: () => {
      fastForwardToFulltime(state, rng, audio);
      renderFrame(ctx, state);
    },
    scoreTestGoal: (team = 'red') => {
      const targetTeam = team === 'blue' ? 'blue' : 'red';
      if (state.phase === 'kickoff') startKickoff(state, audio);
      recordGoal(state, targetTeam, rng, audio);
      renderFrame(ctx, state);
    },
    resetRematch: () => {
      resetMatchForRematch(state);
      renderFrame(ctx, state);
    },
  };

  let accumulator = 0;
  let lastTimestamp = performance.now();

  function frame(now) {
    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    accumulator += rawDt;

    while (accumulator >= FIXED_DT) {
      const sample = input.sample(FIXED_DT);
      stepMatch(state, sample, FIXED_DT, rng, audio);
      accumulator -= FIXED_DT;
    }

    renderFrame(ctx, state);
    requestAnimationFrame(frame);
  }

  renderFrame(ctx, state);
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
