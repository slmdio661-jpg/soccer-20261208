/**
 * Match state factory, kickoff & halftime transitions, goal/MVP tracking,
 * golden-goal overtime & penalty tiebreak resolution, and main simulation step.
 */

import { MATCH_RULES, PHYSICS, PITCH, ROSTERS, TEAMS } from './config.js';
import { updateAllAI } from './ai.js';
import {
  clamp,
  dist,
  executePass,
  executeShot,
  executeTackle,
  normalize,
  resolvePlayerSeparations,
  setCommentary,
  spawnParticles,
  stepBallPhysics,
  stepPlayerMovement,
  switchControlledPlayer,
  switchToNearestRedTeammate,
  updateParticles,
  updatePassGuide,
} from './physics.js';

const GOLDEN_GOAL_MAX_SEC = 60;

function buildPlayers() {
  const players = [];
  for (const teamId of ['red', 'blue']) {
    for (const slot of ROSTERS[teamId]) {
      const homeX = PITCH.x + PITCH.w * slot.relX;
      const homeY = PITCH.y + PITCH.h * slot.relY;
      const id = `${teamId}-${slot.number}`;
      players.push({
        id,
        team: teamId,
        role: slot.role,
        number: slot.number,
        name: slot.name,
        x: homeX,
        y: homeY,
        vx: 0,
        vy: 0,
        facing: teamId === 'red' ? 0 : Math.PI,
        homeX,
        homeY,
        stamina: 100,
        maxStamina: 100,
        sprinting: false,
        isControlled: id === 'red-7',
        animPhase: 0,
        kickTimer: 0,
        tackleTimer: 0,
        staggerTimer: 0,
        diveDir: 0,
        diveTimer: 0,
        celebrateTimer: 0,
        afterimages: [],
        goals: 0,
        assists: 0,
        passes: 0,
        shots: 0,
        steals: 0,
        saves: 0,
      });
    }
  }
  return players;
}

export function createMatchState() {
  const players = buildPlayers();
  const state = {
    phase: 'kickoff',
    half: 1,
    halfDuration: MATCH_RULES.halfDuration,
    clock: MATCH_RULES.halfDuration,
    elapsedTotal: 0,
    phaseTimer: 0,
    kickoffTeam: 'red',
    score: { red: 0, blue: 0 },
    penaltyScore: { red: 0, blue: 0 },
    players,
    ball: {
      x: PITCH.cx,
      y: PITCH.cy,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      radius: PHYSICS.ballRadius,
      ownerId: null,
      lastTouchTeam: null,
      lastTouchPlayerId: null,
      prevTouchPlayerId: null,
      shotType: null,
      trail: [],
      passGuide: null,
    },
    controlledId: 'red-7',
    aim: { x: PITCH.cx + 180, y: PITCH.cy, active: false },
    charge: { active: false, type: 'shot', power: 0 },
    netRipple: { left: 0, right: 0, hitY: PITCH.cy },
    crowdWave: 0.15,
    crowdPhase: 0,
    particles: [],
    commentary: {
      text: '灯光球场夜战：红坊 vs 蓝巷',
      subtext: '按 空格/回车/点击 开球 · WASD移动 · 左键传球/蓄力射门 · 右键直塞',
      timer: 5.0,
      tone: 'info',
    },
    goalEvents: [],
    stats: {
      red: { shots: 0, onTarget: 0, passes: 0, steals: 0, possession: 0 },
      blue: { shots: 0, onTarget: 0, passes: 0, steals: 0, possession: 0 },
    },
    mvp: null,
    shotMode: null,
    paused: false,
    time: 0,
  };

  resetPositionsForKickoff(state, 'red');
  return state;
}

export function resetPositionsForKickoff(state, kickoffTeam) {
  state.kickoffTeam = kickoffTeam;

  for (const p of state.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'red' ? 0 : Math.PI;
    p.sprinting = false;
    p.kickTimer = 0;
    p.tackleTimer = 0;
    p.staggerTimer = 0;
    p.diveDir = 0;
    p.diveTimer = 0;
    p.celebrateTimer = 0;
    p.afterimages = [];
    p.stamina = Math.min(p.maxStamina, Math.max(p.stamina, 82));

    // Place kickoff taker beside the center spot; keep defending team outside center circle
    if (kickoffTeam === 'red' && p.id === 'red-7') {
      p.x = PITCH.cx - 24;
      p.y = PITCH.cy;
    } else if (kickoffTeam === 'blue' && p.id === 'blue-10') {
      p.x = PITCH.cx + 24;
      p.y = PITCH.cy;
    } else if (kickoffTeam === 'red' && p.team === 'blue' && p.x < PITCH.cx + 88) {
      p.x = PITCH.cx + 96;
    } else if (kickoffTeam === 'blue' && p.team === 'red' && p.x > PITCH.cx - 88) {
      p.x = PITCH.cx - 96;
    }
  }

  const ball = state.ball;
  ball.x = PITCH.cx;
  ball.y = PITCH.cy;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.ownerId = null;
  ball.shotType = null;
  ball.trail = [];
  ball.passGuide = null;

  state.charge = { active: false, type: 'shot', power: 0 };
  switchControlledPlayer(state, 'red-7');
}

export function resetMatchForRematch(state) {
  const fresh = createMatchState();
  Object.assign(state, fresh);
}

export function startKickoff(state, audio) {
  if (state.phase === 'kickoff') {
    state.phase = state.half === 3 ? 'golden_goal' : 'playing';
    if (audio) audio.playWhistle('kickoff');
    setCommentary(
      state,
      state.half === 3 ? '金球加时开球！' : state.half === 2 ? '下半场哨响！' : '主裁判哨响，比赛开始！',
      state.kickoffTeam === 'red' ? '红坊队率先开球进攻' : '蓝巷队中圈开球',
      'info',
      2.2,
    );
  }
}

function formatMinuteText(state) {
  const halfElapsed =
    state.half === 3 ? Math.floor(state.clock) : Math.max(0, Math.floor(state.halfDuration - state.clock));
  const totalSec = (state.half - 1) * state.halfDuration + halfElapsed;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const label = state.half === 3 ? '加时' : state.half === 2 ? '下' : '上';
  return `${label} ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeMVP(state) {
  const winner =
    state.score.red !== state.score.blue
      ? state.score.red > state.score.blue
        ? 'red'
        : 'blue'
      : state.penaltyScore.red >= state.penaltyScore.blue
        ? 'red'
        : 'blue';

  let best = state.players[0];
  let bestScore = -Infinity;

  for (const p of state.players) {
    const score =
      p.goals * 45 +
      p.assists * 28 +
      p.saves * 22 +
      p.steals * 14 +
      p.passes * 3 +
      p.shots * 4 +
      (p.team === winner ? 12 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  let reason = '全场节奏掌控者';
  if (best.goals >= 2) {
    reason = `${best.goals}球${best.assists > 0 ? `${best.assists}助` : ''} · 火力全开`;
  } else if (best.goals === 1 && best.assists >= 1) {
    reason = `1球${best.assists}助 · 传射建功`;
  } else if (best.goals === 1) {
    reason = '关键破门 · 一锤定音';
  } else if (best.saves >= 2) {
    reason = `${best.saves}次神扑 · 门前铁闸`;
  } else if (best.steals >= 2) {
    reason = `${best.steals}次抢断 · 防线中坚`;
  } else if (best.passes >= 5) {
    reason = `${best.passes}次妙传 · 中场引擎`;
  }

  state.mvp = {
    name: best.name,
    number: best.number,
    team: best.team,
    reason,
  };
  return state.mvp;
}

export function finishMatch(state, audio) {
  state.phase = 'fulltime';
  state.phaseTimer = 0;
  state.charge = { active: false, type: 'shot', power: 0 };
  computeMVP(state);
  state.crowdWave = 1.0;

  if (audio) audio.playWhistle('fulltime');

  const redWon =
    state.score.red > state.score.blue ||
    (state.score.red === state.score.blue && state.penaltyScore.red > state.penaltyScore.blue);
  const blueWon =
    state.score.blue > state.score.red ||
    (state.score.red === state.score.blue && state.penaltyScore.blue > state.penaltyScore.red);

  const headline = redWon
    ? '全场比赛结束 · 红坊队获胜！'
    : blueWon
      ? '全场比赛结束 · 蓝巷队获胜！'
      : '全场比赛结束 · 握手言和！';
  setCommentary(state, headline, '按 空格 / 回车 / 点击 再战一场', 'goal', 6.0);
}

function resolvePenaltyTiebreak(state, rng, audio) {
  // Deterministic 5-round + sudden-death shootout so every match reaches a decisive winner
  let redP = 0;
  let blueP = 0;
  for (let round = 0; round < MATCH_RULES.maxPenalties; round += 1) {
    if (rng.chance(0.74)) redP += 1;
    if (rng.chance(0.7)) blueP += 1;
  }
  while (redP === blueP) {
    const r = rng.chance(0.72);
    const b = rng.chance(0.68);
    if (r) redP += 1;
    if (b) blueP += 1;
  }
  state.penaltyScore = { red: redP, blue: blueP };
  finishMatch(state, audio);
  setCommentary(
    state,
    `点球大战 ${redP}:${blueP} 分出胜负！`,
    redP > blueP ? '红坊队点球绝杀夺冠！' : '蓝巷队点球惊险胜出！',
    'goal',
    6.0,
  );
}

export function recordGoal(state, scoringTeam, rng, audio) {
  state.score[scoringTeam] += 1;
  const ball = state.ball;

  // Identify scorer & assister
  let scorer =
    ball.lastTouchTeam === scoringTeam && ball.lastTouchPlayerId
      ? state.players.find((p) => p.id === ball.lastTouchPlayerId)
      : null;

  if (!scorer) {
    const attackers = state.players
      .filter((p) => p.team === scoringTeam && p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    scorer = attackers[0] ?? state.players.find((p) => p.team === scoringTeam);
  }

  let assister =
    ball.prevTouchPlayerId && ball.prevTouchPlayerId !== scorer?.id
      ? state.players.find((p) => p.id === ball.prevTouchPlayerId && p.team === scoringTeam)
      : null;

  if (scorer) scorer.goals += 1;
  if (assister) assister.assists += 1;

  for (const p of state.players) {
    if (p.team === scoringTeam) {
      p.celebrateTimer = MATCH_RULES.goalPauseSec;
    }
  }

  state.goalEvents.push({
    team: scoringTeam,
    scorerName: scorer ? scorer.name : TEAMS[scoringTeam].name,
    scorerNumber: scorer ? scorer.number : 9,
    assisterName: assister ? assister.name : null,
    minuteText: formatMinuteText(state),
  });

  state.crowdWave = 1.0;
  const goalX = scoringTeam === 'red' ? PITCH.x + PITCH.w : PITCH.x;
  const teamColor = TEAMS[scoringTeam].primary;
  const accentColor = TEAMS[scoringTeam].secondary;
  spawnParticles(state, goalX, ball.y, 26, teamColor, 'confetti', rng, 1.35);
  spawnParticles(state, goalX, ball.y, 18, accentColor, 'confetti', rng, 1.2);
  if (scorer) {
    spawnParticles(state, scorer.x, scorer.y, 16, accentColor, 'spark', rng, 1.0);
  }

  if (audio) {
    audio.playGoalCheer();
    audio.playWhistle('goal');
  }

  const teamLabel = TEAMS[scoringTeam].fullName;
  const scorerLine = scorer ? `${scorer.number}号 ${scorer.name} 破门得分！` : `${teamLabel}破门！`;
  const assistLine = assister ? `助攻：${assister.number}号 ${assister.name}` : `${teamLabel}精彩配合得分`;

  if (state.phase === 'golden_goal') {
    finishMatch(state, audio);
    setCommentary(state, `金球绝杀！${scorerLine}`, assistLine, 'goal', 6.0);
    return;
  }

  state.phase = 'goal';
  state.phaseTimer = MATCH_RULES.goalPauseSec;
  state.kickoffTeam = scoringTeam === 'red' ? 'blue' : 'red';
  setCommentary(state, `球进了！${scorerLine}`, assistLine, 'goal', MATCH_RULES.goalPauseSec);
}

function resolveHumanAim(controlled, input) {
  if (input.aimActive) {
    const v = normalize(input.aimX - controlled.x, input.aimY - controlled.y, Math.cos(controlled.facing), Math.sin(controlled.facing));
    if (v.len > 10) return { dx: v.dx, dy: v.dy };
  }
  if (Math.hypot(input.moveX, input.moveY) > 0.1) {
    return { dx: input.moveX, dy: input.moveY };
  }
  return { dx: Math.cos(controlled.facing), dy: Math.sin(controlled.facing) };
}

function handleHumanActions(state, controlled, input, rng, audio) {
  const ball = state.ball;
  const hasBall = ball.ownerId === controlled.id;
  const aim = resolveHumanAim(controlled, input);

  for (const action of input.actions) {
    if (action.type === 'switch') {
      switchToNearestRedTeammate(state);
      continue;
    }

    if (action.type === 'tackle') {
      if (!hasBall) {
        const dir = normalize(ball.x - controlled.x, ball.y - controlled.y, aim.dx, aim.dy);
        executeTackle(state, controlled, dir.dx, dir.dy, rng, audio);
      }
      continue;
    }

    if (action.type === 'pass' || action.type === 'click' || action.type === 'space') {
      if (hasBall) {
        executePass(state, controlled, aim.dx, aim.dy, false, rng, audio);
      } else {
        // When defending, quick tap tackles if close, else switches to nearest Red teammate
        if (dist(controlled.x, controlled.y, ball.x, ball.y) <= PHYSICS.tackleRange + 24) {
          const dir = normalize(ball.x - controlled.x, ball.y - controlled.y, aim.dx, aim.dy);
          executeTackle(state, controlled, dir.dx, dir.dy, rng, audio);
        } else if (action.type === 'click') {
          switchToNearestRedTeammate(state);
        }
      }
      continue;
    }

    if (action.type === 'through') {
      if (hasBall) {
        executePass(state, controlled, aim.dx, aim.dy, true, rng, audio);
      } else {
        switchToNearestRedTeammate(state);
      }
      continue;
    }

    if (action.type === 'shot') {
      if (hasBall) {
        executeShot(state, controlled, aim.dx, aim.dy, action.power ?? 0.65, rng, audio);
      } else if (dist(controlled.x, controlled.y, ball.x, ball.y) <= PHYSICS.tackleRange + 22) {
        const dir = normalize(ball.x - controlled.x, ball.y - controlled.y, aim.dx, aim.dy);
        executeTackle(state, controlled, dir.dx, dir.dy, rng, audio);
      }
    }
  }
}

export function stepMatch(state, input, dt, rng, audio) {
  // Handle global toggle actions first (pause / mute)
  for (const action of input.actions) {
    if (action.type === 'pause' && state.phase !== 'fulltime') {
      state.paused = !state.paused;
    } else if (action.type === 'mute' && audio) {
      audio.toggleMute();
    }
  }

  state.aim = { x: input.aimX, y: input.aimY, active: input.aimActive };

  if (state.paused) return;

  state.time += dt;
  state.crowdPhase += dt * (2.2 + state.crowdWave * 5.5);
  state.crowdWave = Math.max(0.08, state.crowdWave - dt * 0.42);
  state.netRipple.left = Math.max(0, state.netRipple.left - dt * 1.4);
  state.netRipple.right = Math.max(0, state.netRipple.right - dt * 1.4);
  if (state.commentary.timer > 0) {
    state.commentary.timer = Math.max(0, state.commentary.timer - dt);
  }

  updateParticles(state, dt);

  const hasConfirm = input.actions.some(
    (a) => a.type === 'confirm' || a.type === 'space' || a.type === 'click',
  );

  // Phase: Kickoff waiting screen
  if (state.phase === 'kickoff') {
    state.charge = { active: false, type: 'shot', power: 0 };
    const startedByMovement = Math.hypot(input.moveX, input.moveY) > 0.25;
    if (hasConfirm || startedByMovement) {
      startKickoff(state, audio);
    }
    return;
  }

  // Phase: Fulltime summary screen
  if (state.phase === 'fulltime') {
    state.charge = { active: false, type: 'shot', power: 0 };
    if (hasConfirm) {
      resetMatchForRematch(state);
      startKickoff(state, audio);
    }
    return;
  }

  // Phase: Halftime intermission
  if (state.phase === 'halftime') {
    state.charge = { active: false, type: 'shot', power: 0 };
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0 || hasConfirm) {
      state.half = 2;
      state.clock = state.halfDuration;
      resetPositionsForKickoff(state, 'blue');
      state.phase = 'playing';
      if (audio) audio.playWhistle('kickoff');
      setCommentary(state, '下半场开始！', '蓝巷队中圈开球，红坊队严阵以待', 'info', 2.2);
    }
    return;
  }

  // Phase: Goal celebration pause
  if (state.phase === 'goal') {
    state.charge = { active: false, type: 'shot', power: 0 };
    state.phaseTimer -= dt;
    stepBallPhysics(state, dt, rng, audio);
    for (const p of state.players) {
      if (p.celebrateTimer > 0) {
        p.celebrateTimer = Math.max(0, p.celebrateTimer - dt);
        p.animPhase += dt * 9;
      }
    }
    if (state.phaseTimer <= 0) {
      resetPositionsForKickoff(state, state.kickoffTeam);
      state.phase = 'playing';
      if (audio) audio.playWhistle('kickoff');
    }
    return;
  }

  // Active play ('playing' or 'golden_goal')
  const controlled = state.players.find((p) => p.id === state.controlledId) ?? state.players[3];
  const hasBall = state.ball.ownerId === controlled.id;
  state.charge = hasBall ? { ...input.charge } : { active: false, type: 'shot', power: 0 };

  // Human control
  stepPlayerMovement(controlled, input.moveX, input.moveY, input.sprinting, state, dt);
  handleHumanActions(state, controlled, input, rng, audio);

  // Update AI for all other 9 players
  updateAllAI(state, dt, rng, audio);

  // Resolve body separations & 3D ball physics
  resolvePlayerSeparations(state);
  const ballResult = stepBallPhysics(state, dt, rng, audio);

  // Update subtle pass guide preview
  const refreshedControlled =
    state.players.find((p) => p.id === state.controlledId) ?? controlled;
  const aim = resolveHumanAim(refreshedControlled, input);
  updatePassGuide(state, refreshedControlled, aim.dx, aim.dy);

  // Track possession
  const possTeam = state.ball.ownerId
    ? state.players.find((p) => p.id === state.ball.ownerId)?.team
    : state.ball.lastTouchTeam;
  if (possTeam === 'red' || possTeam === 'blue') {
    state.stats[possTeam].possession += dt;
  }

  // Goal scored!
  if (ballResult.goalTeam) {
    recordGoal(state, ballResult.goalTeam, rng, audio);
    return;
  }

  // Advance match clock
  state.elapsedTotal += dt;
  if (state.phase === 'playing') {
    state.clock = Math.max(0, state.clock - dt);
    if (state.clock <= 0) {
      if (state.half === 1) {
        state.phase = 'halftime';
        state.phaseTimer = MATCH_RULES.halftimePauseSec;
        if (audio) audio.playWhistle('halftime');
        setCommentary(
          state,
          `上半场结束 · 红坊 ${state.score.red} : ${state.score.blue} 蓝巷`,
          '稍作调整，准备下半场决战',
          'info',
          MATCH_RULES.halftimePauseSec,
        );
      } else if (state.score.red !== state.score.blue) {
        finishMatch(state, audio);
      } else {
        // Tied after 2 halves -> Golden Goal Overtime!
        state.half = 3;
        state.clock = 0;
        resetPositionsForKickoff(state, 'red');
        state.phase = 'golden_goal';
        if (audio) audio.playWhistle('kickoff');
        setCommentary(
          state,
          '常规时间战平！进入金球加时！',
          '先破门者直接夺冠！',
          'highlight',
          3.2,
        );
      }
    }
  } else if (state.phase === 'golden_goal') {
    state.clock += dt;
    if (state.clock >= GOLDEN_GOAL_MAX_SEC) {
      resolvePenaltyTiebreak(state, rng, audio);
    }
  }
}

export function fastForwardToFulltime(state, rng, audio) {
  if (state.score.red === 0 && state.score.blue === 0) {
    state.score.red = 2;
    state.score.blue = 1;
    const red7 = state.players.find((p) => p.id === 'red-7');
    const red9 = state.players.find((p) => p.id === 'red-9');
    const blue10 = state.players.find((p) => p.id === 'blue-10');
    if (red7) {
      red7.goals += 1;
      red7.assists += 1;
      red7.passes += 8;
    }
    if (red9) {
      red9.goals += 1;
      red9.shots += 3;
    }
    if (blue10) {
      blue10.goals += 1;
      blue10.shots += 2;
    }
    state.stats.red.shots = Math.max(state.stats.red.shots, 6);
    state.stats.red.onTarget = Math.max(state.stats.red.onTarget, 4);
    state.stats.red.passes = Math.max(state.stats.red.passes, 18);
    state.stats.red.steals = Math.max(state.stats.red.steals, 5);
    state.stats.red.possession = Math.max(state.stats.red.possession, 134);
    state.stats.blue.shots = Math.max(state.stats.blue.shots, 4);
    state.stats.blue.onTarget = Math.max(state.stats.blue.onTarget, 2);
    state.stats.blue.passes = Math.max(state.stats.blue.passes, 14);
    state.stats.blue.steals = Math.max(state.stats.blue.steals, 4);
    state.stats.blue.possession = Math.max(state.stats.blue.possession, 106);
    state.goalEvents = [
      { team: 'red', scorerName: '阿明', scorerNumber: 9, assisterName: '林燃', minuteText: '上 01:14' },
      { team: 'blue', scorerName: '高远', scorerNumber: 10, assisterName: '许枫', minuteText: '下 02:38' },
      { team: 'red', scorerName: '林燃', scorerNumber: 7, assisterName: '赵铁', minuteText: '下 03:46' },
    ];
  } else if (state.score.red === state.score.blue) {
    resolvePenaltyTiebreak(state, rng, audio);
    return;
  }
  state.half = 2;
  state.clock = 0;
  finishMatch(state, audio);
}
