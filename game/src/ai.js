/**
 * 5-a-side tactical AI for both teams and both goalkeepers.
 * Drives off-ball attacking runs, triangle passing lanes, pressing & lane cover,
 * opportunistic rising shots, and predictive diving goalkeeper saves.
 */

import { GOAL, PENALTY, PHYSICS, PITCH } from './config.js';
import {
  clamp,
  dist,
  executePass,
  executeShot,
  executeTackle,
  findBestPassTarget,
  normalize,
  stepPlayerMovement,
} from './physics.js';

function nearestOpponentDistance(state, player) {
  let minD = Infinity;
  let nearest = null;
  for (const opp of state.players) {
    if (opp.team === player.team) continue;
    const d = dist(player.x, player.y, opp.x, opp.y);
    if (d < minD) {
      minD = d;
      nearest = opp;
    }
  }
  return { distance: minD, opponent: nearest };
}

function findOutfieldSortedByBall(state, team, excludeId = null) {
  const ball = state.ball;
  return state.players
    .filter((p) => p.team === team && p.role !== 'GK' && p.id !== excludeId)
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
}

function updateGoalkeeperAI(gk, state, dt, rng, audio) {
  const ball = state.ball;
  const isRed = gk.team === 'red';
  const goalLineX = isRed ? PITCH.x : PITCH.x + PITCH.w;
  const outSign = isRed ? 1 : -1;

  // Distribute promptly when holding the ball
  if (ball.ownerId === gk.id) {
    stepPlayerMovement(gk, 0, 0, false, state, dt);
    if (gk.kickTimer <= 0) {
      const aimX = outSign;
      const aimY = rng.range(-0.45, 0.45);
      const aim = normalize(aimX, aimY, outSign, 0);
      executePass(state, gk, aim.dx, aim.dy, false, rng, audio);
    }
    return;
  }

  // Anticipate incoming fast shots and launch dramatic diving save
  const shotSpeed = Math.hypot(ball.vx, ball.vy);
  const incomingTowardGoal = isRed ? ball.vx < -240 : ball.vx > 240;
  if (!ball.ownerId && incomingTowardGoal && shotSpeed > 260 && gk.diveTimer <= 0) {
    const timeToLine = (goalLineX + outSign * 26 - ball.x) / (ball.vx || 1);
    if (timeToLine > 0.04 && timeToLine < 0.72) {
      const predictedY = ball.y + ball.vy * timeToLine;
      if (predictedY >= GOAL.topY - 26 && predictedY <= GOAL.bottomY + 26) {
        const deltaY = predictedY - gk.y;
        if (Math.abs(deltaY) > 22) {
          gk.diveDir = deltaY > 0 ? 1 : -1;
          gk.diveTimer = 0.56;
          gk.vy = gk.diveDir * 295;
          gk.vx = outSign * 38;
          gk.facing = isRed ? 0 : Math.PI;
          stepPlayerMovement(gk, 0, 0, false, state, dt);
          return;
        }
      }
    }
  }

  // Standard arc positioning along goal mouth
  const ballDistFromGoal = Math.abs(ball.x - goalLineX);
  const stepOut = clamp(68 - ballDistFromGoal * 0.11, 22, 58);
  const targetX = goalLineX + outSign * stepOut;
  const goalBias = clamp((ball.y - PITCH.cy) * 0.52, -(GOAL.width * 0.42), GOAL.width * 0.42);
  const targetY = clamp(PITCH.cy + goalBias, GOAL.topY + 14, GOAL.bottomY - 14);

  // Rush loose slow ball inside penalty box
  const ballInBox = isRed
    ? ball.x < PITCH.x + PENALTY.w - 14 && ball.y > PENALTY.topY && ball.y < PENALTY.bottomY
    : ball.x > PITCH.x + PITCH.w - PENALTY.w + 14 && ball.y > PENALTY.topY && ball.y < PENALTY.bottomY;

  let dx = targetX - gk.x;
  let dy = targetY - gk.y;
  let wantsSprint = false;
  if (!ball.ownerId && ballInBox && shotSpeed < 160 && dist(gk.x, gk.y, ball.x, ball.y) < 120) {
    dx = ball.x - gk.x;
    dy = ball.y - gk.y;
    wantsSprint = true;
  }

  const move = normalize(dx, dy, 0, 0);
  const moveScale = move.len > 10 ? 1 : move.len / 10;
  stepPlayerMovement(gk, move.dx * moveScale, move.dy * moveScale, wantsSprint, state, dt);
  if (move.len <= 12) {
    gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
  }
}

function updateRedTeammateAI(player, rankIndex, state, dt) {
  const ball = state.ball;
  const owner = ball.ownerId ? state.players.find((p) => p.id === ball.ownerId) : null;
  const redHasBall = owner && owner.team === 'red';
  const blueHasBall = owner && owner.team === 'blue';

  let targetX = player.homeX;
  let targetY = player.homeY;
  let wantsSprint = false;

  if (redHasBall) {
    // Intelligent attacking support runs & passing triangles
    const carrier = owner;
    const laneOffset = player.role === 'FWD' ? 195 : player.role === 'MID' ? 95 : -105;
    targetX = clamp(
      Math.max(player.homeX + 85, carrier.x + laneOffset),
      PITCH.x + 95,
      PITCH.x + PITCH.w - 75,
    );

    if (player.role === 'FWD') {
      // Drift into opposite vertical channel from carrier to open a clean through-ball lane
      const openLaneY = carrier.y < PITCH.cy ? PITCH.cy + 108 : PITCH.cy - 108;
      targetY = clamp(openLaneY + Math.sin(state.time * 1.9 + player.number) * 32, PITCH.y + 48, PITCH.y + PITCH.h - 48);
      wantsSprint = dist(player.x, player.y, targetX, targetY) > 95 && player.stamina > 38;
    } else if (player.role === 'MID') {
      const supportY = carrier.y < PITCH.cy ? carrier.y + 122 : carrier.y - 122;
      targetY = clamp(supportY, PITCH.y + 52, PITCH.y + PITCH.h - 52);
    } else {
      // Defenders push up to offer recycle angle while guarding transitions
      targetX = clamp(Math.min(carrier.x - 110, PITCH.cx + 95), PITCH.x + 125, PITCH.cx + 95);
      targetY = clamp(player.homeY + (ball.y - PITCH.cy) * 0.25, PITCH.y + 50, PITCH.y + PITCH.h - 50);
    }
  } else if (blueHasBall) {
    // Compact defensive shape & lane shadowing
    const shiftX = (ball.x - PITCH.cx) * 0.42;
    const shiftY = (ball.y - PITCH.cy) * 0.36;
    targetX = clamp(player.homeX + shiftX - 55, PITCH.x + 90, PITCH.cx + 120);
    targetY = clamp(player.homeY + shiftY, PITCH.y + 42, PITCH.y + PITCH.h - 42);

    if (rankIndex === 0) {
      // Shadow passing lane between carrier and Red goal without overriding human player
      targetX = clamp(ball.x - 68, PITCH.x + 95, PITCH.x + PITCH.w - 90);
      targetY = clamp((ball.y + PITCH.cy) * 0.5, PITCH.y + 42, PITCH.y + PITCH.h - 42);
      wantsSprint = dist(player.x, player.y, targetX, targetY) > 110 && player.stamina > 42;
    }
  } else {
    // Loose ball: closest AI teammate only chases if noticeably closer than human
    const controlled = state.players.find((p) => p.id === state.controlledId);
    const myDist = dist(player.x, player.y, ball.x, ball.y);
    const humanDist = controlled ? dist(controlled.x, controlled.y, ball.x, ball.y) : Infinity;

    if (rankIndex === 0 && myDist + 55 < humanDist) {
      targetX = ball.x;
      targetY = ball.y;
      wantsSprint = myDist > 60 && player.stamina > 34;
    } else {
      targetX = clamp(player.homeX + (ball.x - PITCH.cx) * 0.45, PITCH.x + 90, PITCH.x + PITCH.w - 90);
      targetY = clamp(player.homeY + (ball.y - PITCH.cy) * 0.35, PITCH.y + 46, PITCH.y + PITCH.h - 46);
    }
  }

  const vec = normalize(targetX - player.x, targetY - player.y, 0, 0);
  const scale = vec.len > 14 ? 1 : vec.len / 14;
  stepPlayerMovement(player, vec.dx * scale, vec.dy * scale, wantsSprint, state, dt);
}

function updateBlueTeamAI(player, rankIndex, state, dt, rng, audio) {
  const ball = state.ball;
  const owner = ball.ownerId ? state.players.find((p) => p.id === ball.ownerId) : null;
  const blueHasBall = owner && owner.team === 'blue';
  const redHasBall = owner && owner.team === 'red';

  // Case 1: This Blue player is carrying the ball
  if (ball.ownerId === player.id) {
    const goalX = PITCH.x;
    const distToGoal = dist(player.x, player.y, goalX, PITCH.cy);
    const pressure = nearestOpponentDistance(state, player);

    // Shoot when within range and good angle
    if (player.kickTimer <= 0 && distToGoal < 365 && player.x < PITCH.cx + 25) {
      const shootChance = distToGoal < 235 ? 0.14 : 0.055;
      if (rng.chance(shootChance * dt * 60)) {
        const cornerY = player.y < PITCH.cy ? GOAL.bottomY - 26 : GOAL.topY + 26;
        const aim = normalize(goalX - player.x, cornerY - player.y + rng.range(-18, 18), -1, 0);
        const power = clamp(0.48 + (distToGoal / 460) * 0.42 + rng.range(-0.08, 0.1), 0.38, 0.92);
        executeShot(state, player, aim.dx, aim.dy, power, rng, audio);
        return;
      }
    }

    // Pass when pressed or when an open forward teammate offers a great lane
    if (player.kickTimer <= 0 && (pressure.distance < 82 || rng.chance(0.022 * dt * 60))) {
      const aim = normalize(-1, (PITCH.cy - player.y) * 0.0025 + rng.range(-0.4, 0.4), -1, 0);
      const isThrough = player.x > PITCH.x + 260 && rng.chance(0.45);
      const target = findBestPassTarget(state, player, aim.dx, aim.dy, isThrough);
      if (target && target.targetPlayer.x < player.x + 70) {
        executePass(state, player, aim.dx, aim.dy, isThrough, rng, audio);
        return;
      }
    }

    // Dribble purposefully toward Red's goal, weaving gently away from closest Red defender
    let steerX = goalX + 75 - player.x;
    let steerY = PITCH.cy - player.y;
    if (pressure.opponent && pressure.distance < 110) {
      const away = normalize(player.x - pressure.opponent.x, player.y - pressure.opponent.y, 0, 1);
      steerX += away.dx * 110;
      steerY += away.dy * 155;
    }
    const move = normalize(steerX, steerY, -1, 0);
    const wantsSprint = pressure.distance > 90 && player.stamina > 36 && distToGoal > 180;
    stepPlayerMovement(player, move.dx, move.dy, wantsSprint, state, dt);
    return;
  }

  let targetX = player.homeX;
  let targetY = player.homeY;
  let wantsSprint = false;

  if (blueHasBall) {
    // Off-ball Blue attacking runs
    const carrier = owner;
    const forwardBias = player.role === 'FWD' ? -185 : player.role === 'MID' ? -90 : 95;
    targetX = clamp(carrier.x + forwardBias, PITCH.x + 95, PITCH.x + PITCH.w - 95);
    if (player.role === 'FWD') {
      targetY = clamp(carrier.y < PITCH.cy ? PITCH.cy + 105 : PITCH.cy - 105, PITCH.y + 48, PITCH.y + PITCH.h - 48);
      wantsSprint = dist(player.x, player.y, targetX, targetY) > 100 && player.stamina > 38;
    } else {
      targetY = clamp(player.homeY + (ball.y - PITCH.cy) * 0.3, PITCH.y + 48, PITCH.y + PITCH.h - 48);
    }
  } else if (redHasBall) {
    if (rankIndex === 0) {
      // Primary presser closes down ball carrier
      targetX = ball.x + 14;
      targetY = ball.y;
      const d = dist(player.x, player.y, ball.x, ball.y);
      wantsSprint = d > 68 && player.stamina > 35;

      // Attempt fair timed tackle when within range
      if (d <= PHYSICS.tackleRange + 6 && player.tackleTimer <= 0 && rng.chance(0.08 * dt * 60)) {
        const lunge = normalize(ball.x - player.x, ball.y - player.y, -1, 0);
        executeTackle(state, player, lunge.dx, lunge.dy, rng, audio);
        return;
      }
    } else if (rankIndex === 1) {
      // Secondary defender cuts passing lane toward nearest forward Red runner
      const redRunners = state.players.filter(
        (p) => p.team === 'red' && p.role !== 'GK' && p.id !== ball.ownerId,
      );
      let threat = redRunners[0];
      for (const r of redRunners) {
        if (!threat || r.x > threat.x) threat = r;
      }
      if (threat) {
        targetX = clamp((ball.x + threat.x) * 0.52 + 24, PITCH.x + 140, PITCH.x + PITCH.w - 95);
        targetY = clamp((ball.y + threat.y) * 0.52, PITCH.y + 46, PITCH.y + PITCH.h - 46);
      }
    } else {
      // Deep defenders hold compact shape near Blue's penalty arc
      const shiftX = (ball.x - PITCH.cx) * 0.38;
      const shiftY = (ball.y - PITCH.cy) * 0.34;
      targetX = clamp(player.homeX + shiftX + 35, PITCH.cx - 80, PITCH.x + PITCH.w - 95);
      targetY = clamp(player.homeY + shiftY, PITCH.y + 46, PITCH.y + PITCH.h - 46);
    }
  } else {
    // Loose ball recovery
    if (rankIndex === 0) {
      targetX = ball.x + ball.vx * 0.14;
      targetY = ball.y + ball.vy * 0.14;
      wantsSprint = player.stamina > 32;
    } else {
      targetX = clamp(player.homeX + (ball.x - PITCH.cx) * 0.38, PITCH.x + 110, PITCH.x + PITCH.w - 95);
      targetY = clamp(player.homeY + (ball.y - PITCH.cy) * 0.32, PITCH.y + 46, PITCH.y + PITCH.h - 46);
    }
  }

  const vec = normalize(targetX - player.x, targetY - player.y, 0, 0);
  const scale = vec.len > 14 ? 1 : vec.len / 14;
  stepPlayerMovement(player, vec.dx * scale, vec.dy * scale, wantsSprint, state, dt);
}

/**
 * Updates AI for all 9 non-human-controlled players each frame.
 */
export function updateAllAI(state, dt, rng, audio) {
  const redAI = findOutfieldSortedByBall(state, 'red', state.controlledId);
  const blueAI = findOutfieldSortedByBall(state, 'blue', null);

  const redRank = new Map(redAI.map((p, i) => [p.id, i]));
  const blueRank = new Map(blueAI.map((p, i) => [p.id, i]));

  for (const player of state.players) {
    if (player.id === state.controlledId) continue;

    if (player.role === 'GK') {
      updateGoalkeeperAI(player, state, dt, rng, audio);
    } else if (player.team === 'red') {
      updateRedTeammateAI(player, redRank.get(player.id) ?? 2, state, dt);
    } else {
      updateBlueTeamAI(player, blueRank.get(player.id) ?? 2, state, dt, rng, audio);
    }
  }
}
