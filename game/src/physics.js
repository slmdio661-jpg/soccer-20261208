/**
 * Core 3D ball kinematics, player locomotion, stamina fatigue, smart passing,
 * curled rising shots, tackling, cage-wall rebounds, goalpost clangs, and goal detection.
 */

import { GOAL, PENALTY, PHYSICS, PITCH } from './config.js';

const MAX_PARTICLES = 160;
const POST_RADIUS = 7.5;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function normalize(dx, dy, fallbackX = 1, fallbackY = 0) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return { dx: fallbackX, dy: fallbackY, len: 0 };
  return { dx: dx / len, dy: dy / len, len };
}

export function spawnParticles(state, x, y, count, color, kind, rng, speedScale = 1) {
  for (let i = 0; i < count; i += 1) {
    if (state.particles.length >= MAX_PARTICLES) {
      state.particles.shift();
    }
    const angle = rng.range(0, Math.PI * 2);
    const speed = rng.range(38, 175) * speedScale;
    const maxLife = kind === 'confetti' ? rng.range(0.9, 1.8) : rng.range(0.24, 0.56);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (kind === 'confetti' ? rng.range(40, 110) : 0),
      color,
      size: kind === 'confetti' ? rng.range(3.5, 6.2) : rng.range(2.2, 4.4),
      life: maxLife,
      maxLife,
      kind,
    });
  }
}

export function updateParticles(state, dt) {
  const drag = Math.pow(0.92, dt * 60);
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    if (p.kind === 'confetti') {
      p.vy += 120 * dt;
    }
  }
}

export function setCommentary(state, text, subtext = '', tone = 'info', duration = 2.4) {
  state.commentary = {
    text,
    subtext,
    timer: duration,
    tone,
  };
}

export function recordBallTouch(state, player) {
  const ball = state.ball;
  if (ball.lastTouchPlayerId !== player.id) {
    if (ball.lastTouchTeam === player.team) {
      ball.prevTouchPlayerId = ball.lastTouchPlayerId;
    } else {
      ball.prevTouchPlayerId = null;
    }
    ball.lastTouchPlayerId = player.id;
    ball.lastTouchTeam = player.team;
  }
}

/**
 * Finds the best teammate inside the aimed cone for a crisp ground pass or leading through-ball.
 */
export function findBestPassTarget(state, passer, aimDx, aimDy, isThrough = false) {
  const minDot = isThrough ? 0.16 : 0.24;
  const attackingSign = passer.team === 'red' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;

  for (const mate of state.players) {
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    if (isThrough && mate.role === 'GK') continue;

    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 42 || d > 580) continue;

    const dot = (dx * aimDx + dy * aimDy) / d;
    if (dot < minDot) continue;

    // Measure defender pressure around target
    let nearestOpp = 240;
    for (const opp of state.players) {
      if (opp.team === passer.team) continue;
      const od = dist(mate.x, mate.y, opp.x, opp.y);
      if (od < nearestOpp) nearestOpp = od;
    }

    const forwardGain = (mate.x - passer.x) * attackingSign;
    const idealDistBonus = 1 - Math.abs(d - (isThrough ? 245 : 175)) / 380;
    const score =
      dot * 3.1 +
      idealDistBonus * 1.1 +
      Math.min(nearestOpp, 150) / 140 +
      (isThrough ? clamp(forwardGain / 220, -0.6, 1.35) : clamp(forwardGain / 340, -0.25, 0.55));

    if (score > bestScore) {
      bestScore = score;
      let leadX = mate.x;
      let leadY = mate.y;
      if (isThrough) {
        const leadTime = clamp(d / PHYSICS.throughBaseSpeed, 0.16, 0.52);
        leadX = clamp(
          mate.x + mate.vx * leadTime + attackingSign * 58,
          PITCH.x + 28,
          PITCH.x + PITCH.w - 28,
        );
        leadY = clamp(
          mate.y + mate.vy * leadTime * 0.85,
          PITCH.y + 28,
          PITCH.y + PITCH.h - 28,
        );
      } else {
        leadX = clamp(mate.x + mate.vx * 0.16, PITCH.x + 24, PITCH.x + PITCH.w - 24);
        leadY = clamp(mate.y + mate.vy * 0.16, PITCH.y + 24, PITCH.y + PITCH.h - 24);
      }
      best = { targetPlayer: mate, leadX, leadY, distance: d };
    }
  }

  return best;
}

/**
 * Updates the subtle tactical pass guide while the human player carries the ball.
 */
export function updatePassGuide(state, controlled, aimDx, aimDy) {
  const ball = state.ball;
  if (ball.ownerId === controlled.id) {
    const isThroughPreview = state.charge.active && state.charge.type === 'through';
    const candidate = findBestPassTarget(state, controlled, aimDx, aimDy, isThroughPreview);
    if (candidate) {
      ball.passGuide = {
        fromX: controlled.x,
        fromY: controlled.y,
        toX: candidate.leadX,
        toY: candidate.leadY,
        type: isThroughPreview ? 'through' : 'pass',
        targetId: candidate.targetPlayer.id,
        alpha: 0.45,
      };
    } else {
      ball.passGuide = null;
    }
  } else if (ball.passGuide && ball.passGuide.alpha > 0) {
    ball.passGuide.alpha = Math.max(0, ball.passGuide.alpha - 0.04);
    if (ball.passGuide.alpha <= 0.01) {
      ball.passGuide = null;
    }
  }
}

export function executePass(state, passer, aimDx, aimDy, isThrough, rng, audio) {
  const ball = state.ball;
  const tiredScale = passer.stamina < PHYSICS.tiredThreshold ? 0.74 : 1.0;
  const candidate = findBestPassTarget(state, passer, aimDx, aimDy, isThrough);

  let dirX = aimDx;
  let dirY = aimDy;
  let speed = (isThrough ? PHYSICS.throughBaseSpeed : PHYSICS.passBaseSpeed) * tiredScale;
  let targetX = clamp(passer.x + aimDx * 220, PITCH.x + 24, PITCH.x + PITCH.w - 24);
  let targetY = clamp(passer.y + aimDy * 220, PITCH.y + 24, PITCH.y + PITCH.h - 24);

  if (candidate) {
    const vec = normalize(candidate.leadX - passer.x, candidate.leadY - passer.y, aimDx, aimDy);
    dirX = vec.dx;
    dirY = vec.dy;
    targetX = candidate.leadX;
    targetY = candidate.leadY;
    const distScale = clamp(vec.len / (isThrough ? 235 : 195), 0.72, 1.24);
    speed = (isThrough ? PHYSICS.throughBaseSpeed : PHYSICS.passBaseSpeed) * distScale * tiredScale;
  }

  recordBallTouch(state, passer);
  ball.ownerId = null;
  ball.x = passer.x + dirX * 16;
  ball.y = passer.y + dirY * 16;
  ball.z = 2;
  ball.vx = dirX * speed;
  ball.vy = dirY * speed;
  ball.vz = isThrough ? 68 : 26;
  ball.spin = isThrough ? (dirY >= 0 ? 18 : -18) : 0;
  ball.shotType = isThrough ? 'through' : 'pass';
  ball.passGuide = {
    fromX: passer.x,
    fromY: passer.y,
    toX: targetX,
    toY: targetY,
    type: isThrough ? 'through' : 'pass',
    targetId: candidate ? candidate.targetPlayer.id : null,
    alpha: 0.9,
  };

  passer.facing = Math.atan2(dirY, dirX);
  passer.kickTimer = 0.26;
  passer.passes += 1;
  state.stats[passer.team].passes += 1;

  spawnParticles(state, ball.x, ball.y, 4, '#a8e6cf', 'turf', rng, 0.45);
  if (audio) audio.playPass(isThrough);

  // Seamless receiver switch for human Red team
  if (passer.team === 'red' && candidate && candidate.targetPlayer.role !== 'GK') {
    switchControlledPlayer(state, candidate.targetPlayer.id);
  }
}

export function executeShot(state, shooter, aimDx, aimDy, power, rng, audio) {
  const ball = state.ball;
  const clampedPower = clamp(power, 0.15, 1.0);
  const tiredScale = shooter.stamina < PHYSICS.tiredThreshold ? 0.74 : 1.0;

  // Blend slight natural aim assist toward opponent goal mouth if aiming roughly goalward
  const goalX = shooter.team === 'red' ? PITCH.x + PITCH.w : PITCH.x;
  const toGoal = normalize(goalX - shooter.x, PITCH.cy - shooter.y, aimDx, aimDy);
  const aimDot = aimDx * toGoal.dx + aimDy * toGoal.dy;

  let dirX = aimDx;
  let dirY = aimDy;
  if (aimDot > 0.45) {
    const assist = 0.14;
    const blended = normalize(dirX * (1 - assist) + toGoal.dx * assist, dirY * (1 - assist) + toGoal.dy * assist, dirX, dirY);
    dirX = blended.dx;
    dirY = blended.dy;
  }

  const speed =
    (PHYSICS.shotMinSpeed + (PHYSICS.shotMaxSpeed - PHYSICS.shotMinSpeed) * clampedPower) *
    tiredScale;
  const rise =
    (PHYSICS.shotRiseMin + (PHYSICS.shotRiseMax - PHYSICS.shotRiseMin) * clampedPower) *
    tiredScale;

  // Finesse curl: bends inward toward the far post
  const lateralOffset = PITCH.cy - shooter.y;
  const curlSign = shooter.team === 'red' ? (lateralOffset >= 0 ? 1 : -1) : lateralOffset >= 0 ? -1 : 1;
  const spin = curlSign * (28 + clampedPower * 54);

  recordBallTouch(state, shooter);
  ball.ownerId = null;
  ball.x = shooter.x + dirX * 17;
  ball.y = shooter.y + dirY * 17;
  ball.z = 4;
  ball.vx = dirX * speed;
  ball.vy = dirY * speed;
  ball.vz = rise;
  ball.spin = spin;
  ball.shotType = clampedPower > 0.58 ? 'curled' : 'shot';
  ball.passGuide = null;

  shooter.facing = Math.atan2(dirY, dirX);
  shooter.kickTimer = 0.34;
  shooter.shots += 1;
  state.stats[shooter.team].shots += 1;

  // Check if shot line projects onto target goal mouth
  if ((shooter.team === 'red' && dirX > 0.25) || (shooter.team === 'blue' && dirX < -0.25)) {
    const tGoal = (goalX - ball.x) / (ball.vx || 1);
    const projY = ball.y + ball.vy * tGoal;
    if (tGoal > 0 && projY >= GOAL.topY - 14 && projY <= GOAL.bottomY + 14) {
      state.stats[shooter.team].onTarget += 1;
    }
  }

  const sparkColor = clampedPower > 0.65 ? '#ffd166' : '#ffffff';
  spawnParticles(state, ball.x, ball.y, clampedPower > 0.6 ? 10 : 6, sparkColor, 'spark', rng, 0.9);
  if (audio) audio.playKick(clampedPower, clampedPower > 0.58);

  if (clampedPower >= 0.72) {
    setCommentary(
      state,
      `${shooter.name} 暴力弧线抽射！`,
      shooter.team === 'red' ? '红坊队势大力沉' : '蓝巷队远程发炮',
      'highlight',
      1.6,
    );
  }
}

export function executeTackle(state, player, dirX, dirY, rng, audio) {
  if (player.tackleTimer > 0 || player.staggerTimer > 0 || player.stamina < 8) return false;

  const vec = normalize(dirX, dirY, Math.cos(player.facing), Math.sin(player.facing));
  player.facing = Math.atan2(vec.dy, vec.dx);
  player.vx = vec.dx * (PHYSICS.sprintSpeed * 1.18);
  player.vy = vec.dy * (PHYSICS.sprintSpeed * 1.18);
  player.tackleTimer = PHYSICS.tackleCooldown;
  player.stamina = Math.max(0, player.stamina - 12);

  spawnParticles(state, player.x, player.y, 7, '#64b878', 'turf', rng, 0.7);
  if (audio) audio.playTackle();

  const ball = state.ball;
  const ballDist = dist(player.x, player.y, ball.x, ball.y);
  const reach = PHYSICS.tackleRange + 14;

  if (ball.z < 24 && ballDist <= reach) {
    const prevOwner = ball.ownerId
      ? state.players.find((p) => p.id === ball.ownerId)
      : null;

    if (!prevOwner || prevOwner.team !== player.team) {
      if (prevOwner) {
        prevOwner.staggerTimer = 0.54;
        prevOwner.vx *= 0.25;
        prevOwner.vy *= 0.25;
      }
      recordBallTouch(state, player);
      ball.ownerId = player.id;
      ball.vx = vec.dx * 160;
      ball.vy = vec.dy * 160;
      ball.vz = 0;
      ball.spin = 0;
      ball.shotType = null;

      player.steals += 1;
      state.stats[player.team].steals += 1;

      spawnParticles(state, ball.x, ball.y, 8, '#ffd166', 'spark', rng, 0.65);
      setCommentary(state, `${player.name} 精准铲断！`, '干净利落的抢断反击', 'info', 1.4);

      if (player.team === 'red' && player.role !== 'GK') {
        switchControlledPlayer(state, player.id);
      }
      return true;
    }
  }
  return false;
}

export function switchControlledPlayer(state, newId) {
  state.controlledId = newId;
  for (const p of state.players) {
    p.isControlled = p.id === newId;
  }
}

export function switchToNearestRedTeammate(state) {
  const ball = state.ball;
  let best = null;
  let bestDist = Infinity;

  for (const p of state.players) {
    if (p.team !== 'red' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y) + (p.id === state.controlledId ? 45 : 0);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    switchControlledPlayer(state, best.id);
  }
}

export function stepPlayerMovement(player, desiredDirX, desiredDirY, wantsSprint, state, dt) {
  // Decay timers
  if (player.kickTimer > 0) player.kickTimer = Math.max(0, player.kickTimer - dt);
  if (player.tackleTimer > 0) player.tackleTimer = Math.max(0, player.tackleTimer - dt);
  if (player.staggerTimer > 0) player.staggerTimer = Math.max(0, player.staggerTimer - dt);
  if (player.diveTimer > 0) {
    player.diveTimer = Math.max(0, player.diveTimer - dt);
    if (player.diveTimer === 0) player.diveDir = 0;
  }
  if (player.celebrateTimer > 0) {
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
  }

  // Decay sprint afterimages
  for (let i = player.afterimages.length - 1; i >= 0; i -= 1) {
    player.afterimages[i].alpha -= dt * 3.1;
    if (player.afterimages[i].alpha <= 0) {
      player.afterimages.splice(i, 1);
    }
  }

  const moveMag = Math.hypot(desiredDirX, desiredDirY);
  const isMoving = moveMag > 0.08;
  const hasBall = state.ball.ownerId === player.id;

  // Stamina drain vs recovery
  const canSprint = wantsSprint && isMoving && player.stamina > 2 && player.staggerTimer <= 0;
  player.sprinting = canSprint;
  if (canSprint) {
    player.stamina = Math.max(0, player.stamina - PHYSICS.staminaDrainPerSec * dt);
  } else {
    const regenRate = isMoving ? PHYSICS.staminaRegenPerSec * 0.72 : PHYSICS.staminaRegenPerSec;
    player.stamina = Math.min(player.maxStamina, player.stamina + regenRate * dt);
  }

  // Speed cap with fatigue and dribbling penalty
  let maxSpeed = PHYSICS.baseSpeed;
  if (player.stamina < PHYSICS.tiredThreshold) {
    maxSpeed = PHYSICS.tiredSpeed;
  } else if (canSprint) {
    maxSpeed = PHYSICS.sprintSpeed;
  }
  if (hasBall) {
    maxSpeed *= PHYSICS.dribbleSpeedFactor;
  }
  if (player.role === 'GK') {
    maxSpeed *= 0.94;
  }

  if (player.staggerTimer > 0) {
    const damp = Math.pow(0.84, dt * 60);
    player.vx *= damp;
    player.vy *= damp;
  } else if (player.diveTimer > 0.18) {
    // Diving GK glides along dive impulse
    const damp = Math.pow(0.93, dt * 60);
    player.vx *= damp;
    player.vy *= damp;
  } else if (player.tackleTimer > PHYSICS.tackleCooldown - 0.19) {
    // Active tackle slide momentum
    const damp = Math.pow(0.92, dt * 60);
    player.vx *= damp;
    player.vy *= damp;
  } else {
    const targetVx = isMoving ? (desiredDirX / moveMag) * maxSpeed : 0;
    const targetVy = isMoving ? (desiredDirY / moveMag) * maxSpeed : 0;
    const accel = isMoving ? 14.5 : 11.5;
    const blend = Math.min(1, accel * dt);
    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Keep players inside the cage walls (GKs stay near penalty area)
  const r = PHYSICS.playerRadius;
  if (player.role === 'GK') {
    const minX = player.team === 'red' ? PITCH.x + 16 : PITCH.x + PITCH.w - PENALTY.w + 8;
    const maxX = player.team === 'red' ? PITCH.x + PENALTY.w - 8 : PITCH.x + PITCH.w - 16;
    player.x = clamp(player.x, minX, maxX);
    player.y = clamp(player.y, PENALTY.topY + 12, PENALTY.bottomY - 12);
  } else {
    player.x = clamp(player.x, PITCH.x + r, PITCH.x + PITCH.w - r);
    player.y = clamp(player.y, PITCH.y + r, PITCH.y + PITCH.h - r);
  }

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 18 && player.diveTimer <= 0) {
    player.facing = Math.atan2(player.vy, player.vx);
    player.animPhase += (speed / 36) * dt;
  } else {
    player.animPhase += dt * 1.4;
  }

  // Emit crisp sprint afterimage trail
  if (canSprint && speed > 245 && (player.afterimages.length === 0 || dist(player.x, player.y, player.afterimages[player.afterimages.length - 1].x, player.afterimages[player.afterimages.length - 1].y) > 15)) {
    player.afterimages.push({ x: player.x, y: player.y, alpha: 0.48 });
    if (player.afterimages.length > 5) {
      player.afterimages.shift();
    }
  }
}

export function resolvePlayerSeparations(state) {
  const minDist = PHYSICS.playerRadius * 2 - 2;
  const players = state.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < minDist) {
        const push = (minDist - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function handlePostCollision(state, postX, postY, rng, audio) {
  const ball = state.ball;
  if (ball.z > GOAL.height + 6) return false;
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const d = Math.hypot(dx, dy);
  const minD = ball.radius + POST_RADIUS;
  if (d > 0.001 && d < minD) {
    const nx = dx / d;
    const ny = dy / d;
    ball.x = postX + nx * minD;
    ball.y = postY + ny * minD;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx = (ball.vx - 2 * dot * nx) * 0.78;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.78;
      ball.spin *= -0.5;
      spawnParticles(state, postX, postY, 12, '#ffe066', 'spark', rng, 1.15);
      if (audio) audio.playPostClang(clamp(Math.hypot(ball.vx, ball.vy) / 520, 0.35, 1));
      setCommentary(state, '哐当！皮球砸中门柱！', '差之毫厘的绝佳机会', 'highlight', 1.6);
    }
    return true;
  }
  return false;
}

/**
 * Advances 3D ball kinematics, cage-wall bounces, goalposts, GK saves, pickups, and goal detection.
 */
export function stepBallPhysics(state, dt, rng, audio) {
  const ball = state.ball;

  // Dribbling attached to owner
  if (ball.ownerId) {
    const owner = state.players.find((p) => p.id === ball.ownerId);
    if (!owner || owner.staggerTimer > 0) {
      ball.ownerId = null;
    } else {
      const lead = 16.5;
      ball.x = clamp(owner.x + Math.cos(owner.facing) * lead, PITCH.x + ball.radius, PITCH.x + PITCH.w - ball.radius);
      ball.y = clamp(owner.y + Math.sin(owner.facing) * lead, PITCH.y + ball.radius, PITCH.y + PITCH.h - ball.radius);
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.vz = 0;
      ball.spin *= 0.8;
      ball.shotType = null;
      if (ball.trail.length > 0) ball.trail.shift();

      // Close-quarters body steal if opponent blocks cleanly
      for (const opp of state.players) {
        if (opp.team === owner.team || opp.staggerTimer > 0 || opp.kickTimer > 0) continue;
        const d = dist(opp.x, opp.y, ball.x, ball.y);
        if (d < 19 && opp.tackleTimer > PHYSICS.tackleCooldown - 0.28) {
          owner.staggerTimer = 0.42;
          recordBallTouch(state, opp);
          ball.ownerId = opp.id;
          opp.steals += 1;
          state.stats[opp.team].steals += 1;
          spawnParticles(state, ball.x, ball.y, 6, '#ffd166', 'spark', rng, 0.55);
          if (opp.team === 'red' && opp.role !== 'GK') {
            switchControlledPlayer(state, opp.id);
          }
          break;
        }
      }

      return { goalTeam: null, savedBy: null };
    }
  }

  // Free ball flight & Magnus curve
  const prevX = ball.x;
  const speedXY = Math.hypot(ball.vx, ball.vy);
  if (Math.abs(ball.spin) > 0.5 && speedXY > 40) {
    const magnus = ball.spin * PHYSICS.magnusFactor * 60;
    const ax = -ball.vy * magnus;
    const ay = ball.vx * magnus;
    ball.vx += ax * dt;
    ball.vy += ay * dt;
    ball.spin *= Math.pow(0.982, dt * 60);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= PHYSICS.gravity * dt;

  // Ground bounce
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -72) {
      const impact = clamp(Math.abs(ball.vz) / 360, 0.15, 0.95);
      ball.vz = -ball.vz * PHYSICS.bounceRestitution;
      if (audio) audio.playBounce(impact);
      spawnParticles(state, ball.x, ball.y, 3, '#72c484', 'turf', rng, 0.35);
    } else {
      ball.vz = 0;
    }
  }

  // Surface drag vs air drag
  const friction = ball.z <= 1 ? PHYSICS.groundFriction : PHYSICS.airDrag;
  const dragFactor = Math.pow(friction, dt * 60);
  ball.vx *= dragFactor;
  ball.vy *= dragFactor;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
    ball.spin = 0;
  }

  // Update visual trail
  const curSpeed = Math.hypot(ball.vx, ball.vy);
  if (curSpeed > 210 || ball.z > 10) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, speed: curSpeed });
    if (ball.trail.length > 16) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  // Goalpost 3D collisions
  handlePostCollision(state, PITCH.x, GOAL.topY, rng, audio);
  handlePostCollision(state, PITCH.x, GOAL.bottomY, rng, audio);
  handlePostCollision(state, PITCH.x + PITCH.w, GOAL.topY, rng, audio);
  handlePostCollision(state, PITCH.x + PITCH.w, GOAL.bottomY, rng, audio);

  // Top & bottom cage walls
  const r = ball.radius;
  if (ball.y < PITCH.y + r) {
    ball.y = PITCH.y + r;
    ball.vy = Math.abs(ball.vy) * PHYSICS.cageRestitution;
    if (curSpeed > 130) {
      if (audio) audio.playCageHit(clamp(curSpeed / 540, 0.2, 0.9));
      spawnParticles(state, ball.x, PITCH.y + 2, 5, '#cbd5e1', 'spark', rng, 0.55);
    }
  } else if (ball.y > PITCH.y + PITCH.h - r) {
    ball.y = PITCH.y + PITCH.h - r;
    ball.vy = -Math.abs(ball.vy) * PHYSICS.cageRestitution;
    if (curSpeed > 130) {
      if (audio) audio.playCageHit(clamp(curSpeed / 540, 0.2, 0.9));
      spawnParticles(state, ball.x, PITCH.y + PITCH.h - 2, 5, '#cbd5e1', 'spark', rng, 0.55);
    }
  }

  const inGoalY = ball.y > GOAL.topY + 3 && ball.y < GOAL.bottomY - 3;

  // Left goal line / left cage wall
  if (ball.x < PITCH.x + r) {
    if (inGoalY) {
      // Crossbar check
      if (prevX >= PITCH.x && ball.z >= GOAL.height - 9 && ball.z <= GOAL.height + 12) {
        ball.x = PITCH.x + r;
        ball.vx = Math.abs(ball.vx) * 0.72;
        ball.vz = Math.abs(ball.vz) * 0.45 + 60;
        spawnParticles(state, PITCH.x, ball.y, 10, '#ffe066', 'spark', rng, 1.0);
        if (audio) audio.playPostClang(0.85);
        setCommentary(state, '横梁救险！', '皮球擦着横梁弹出！', 'highlight', 1.6);
      } else if (ball.z > GOAL.height + 12) {
        // Hits high cage netting above goal
        ball.x = PITCH.x + r;
        ball.vx = Math.abs(ball.vx) * PHYSICS.cageRestitution;
        if (audio) audio.playCageHit(0.5);
      } else if (ball.x < PITCH.x - 4 && (state.phase === 'playing' || state.phase === 'golden_goal')) {
        // Blue scores in left goal!
        state.netRipple.left = 1.0;
        state.netRipple.hitY = clamp(ball.y, GOAL.topY + 10, GOAL.bottomY - 10);
        ball.vx *= 0.32;
        ball.vy *= 0.35;
        return { goalTeam: 'blue', savedBy: null };
      } else {
        // Contain inside left goal net during goal celebration
        ball.x = Math.max(PITCH.x - GOAL.depth + r, ball.x);
        ball.y = clamp(ball.y, GOAL.topY + r, GOAL.bottomY - r);
      }
    } else {
      ball.x = PITCH.x + r;
      ball.vx = Math.abs(ball.vx) * PHYSICS.cageRestitution;
      if (curSpeed > 130) {
        if (audio) audio.playCageHit(clamp(curSpeed / 540, 0.2, 0.9));
        spawnParticles(state, PITCH.x + 2, ball.y, 5, '#cbd5e1', 'spark', rng, 0.55);
      }
    }
  }

  // Right goal line / right cage wall
  if (ball.x > PITCH.x + PITCH.w - r) {
    if (inGoalY) {
      if (prevX <= PITCH.x + PITCH.w && ball.z >= GOAL.height - 9 && ball.z <= GOAL.height + 12) {
        ball.x = PITCH.x + PITCH.w - r;
        ball.vx = -Math.abs(ball.vx) * 0.72;
        ball.vz = Math.abs(ball.vz) * 0.45 + 60;
        spawnParticles(state, PITCH.x + PITCH.w, ball.y, 10, '#ffe066', 'spark', rng, 1.0);
        if (audio) audio.playPostClang(0.85);
        setCommentary(state, '击中横梁！', '距离破门只差几厘米！', 'highlight', 1.6);
      } else if (ball.z > GOAL.height + 12) {
        ball.x = PITCH.x + PITCH.w - r;
        ball.vx = -Math.abs(ball.vx) * PHYSICS.cageRestitution;
        if (audio) audio.playCageHit(0.5);
      } else if (ball.x > PITCH.x + PITCH.w + 4 && (state.phase === 'playing' || state.phase === 'golden_goal')) {
        // Red scores in right goal!
        state.netRipple.right = 1.0;
        state.netRipple.hitY = clamp(ball.y, GOAL.topY + 10, GOAL.bottomY - 10);
        ball.vx *= 0.32;
        ball.vy *= 0.35;
        return { goalTeam: 'red', savedBy: null };
      } else {
        ball.x = Math.min(PITCH.x + PITCH.w + GOAL.depth - r, ball.x);
        ball.y = clamp(ball.y, GOAL.topY + r, GOAL.bottomY - r);
      }
    } else {
      ball.x = PITCH.x + PITCH.w - r;
      ball.vx = -Math.abs(ball.vx) * PHYSICS.cageRestitution;
      if (curSpeed > 130) {
        if (audio) audio.playCageHit(clamp(curSpeed / 540, 0.2, 0.9));
        spawnParticles(state, PITCH.x + PITCH.w - 2, ball.y, 5, '#cbd5e1', 'spark', rng, 0.55);
      }
    }
  }

  // Only allow saves / pickups during active play
  if (state.phase !== 'playing' && state.phase !== 'golden_goal') {
    return { goalTeam: null, savedBy: null };
  }

  // Goalkeeper diving save check first
  for (const gk of state.players) {
    if (gk.role !== 'GK' || gk.kickTimer > 0) continue;
    const isDiving = gk.diveTimer > 0.08;
    const reach = isDiving ? 34 : 25;
    const maxZ = isDiving ? 66 : 52;
    if (ball.z <= maxZ && dist(gk.x, gk.y, ball.x, ball.y) <= reach) {
      const headingTowardOwnGoal =
        (gk.team === 'red' && ball.vx < -140) || (gk.team === 'blue' && ball.vx > 140);

      recordBallTouch(state, gk);
      if (headingTowardOwnGoal && curSpeed > 320) {
        gk.saves += 1;
        if (audio) audio.playSave();
        spawnParticles(state, ball.x, ball.y, 11, '#7ce8ff', 'spark', rng, 0.95);
        setCommentary(state, `${gk.name} 飞身神扑！`, '门前惊险化解危机', 'highlight', 1.7);

        if (curSpeed > 560) {
          // Dramatic parry wide out of danger
          const outSign = gk.team === 'red' ? 1 : -1;
          const deflectY = (ball.y >= PITCH.cy ? 1 : -1) * rng.range(160, 260);
          ball.vx = outSign * rng.range(240, 340);
          ball.vy = deflectY;
          ball.vz = rng.range(75, 130);
          ball.spin = 0;
          ball.shotType = null;
          gk.kickTimer = 0.26;
        } else {
          // Clean catch
          ball.ownerId = gk.id;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          ball.spin = 0;
          ball.shotType = null;
          gk.kickTimer = 0.32;
        }
        return { goalTeam: null, savedBy: gk };
      }

      // Routine GK pickup
      ball.ownerId = gk.id;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.spin = 0;
      ball.shotType = null;
      gk.kickTimer = 0.28;
      return { goalTeam: null, savedBy: null };
    }
  }

  // Outfield player trap / interception
  if (ball.z <= 28) {
    let bestTrapper = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.role === 'GK' || p.staggerTimer > 0) continue;
      // Short grace period so kicker does not instantly re-trap their own shot/pass
      if (p.kickTimer > 0.08 && ball.lastTouchPlayerId === p.id) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const trapRadius = p.tackleTimer > PHYSICS.tackleCooldown - 0.25 ? 27 : 22;
      if (d <= trapRadius && d < bestD) {
        bestD = d;
        bestTrapper = p;
      }
    }

    if (bestTrapper) {
      // Deflection if shot is screaming fast right at a defender
      if (curSpeed > 660 && ball.lastTouchTeam !== bestTrapper.team) {
        const block = normalize(ball.x - bestTrapper.x, ball.y - bestTrapper.y, 1, 0);
        ball.vx = block.dx * 220;
        ball.vy = block.dy * 220;
        ball.vz = 90;
        ball.spin = 0;
        recordBallTouch(state, bestTrapper);
        bestTrapper.steals += 1;
        state.stats[bestTrapper.team].steals += 1;
        spawnParticles(state, ball.x, ball.y, 7, '#ffffff', 'spark', rng, 0.7);
        if (audio) audio.playBounce(0.75);
      } else {
        if (ball.lastTouchTeam && ball.lastTouchTeam !== bestTrapper.team && curSpeed > 180) {
          bestTrapper.steals += 1;
          state.stats[bestTrapper.team].steals += 1;
        }
        recordBallTouch(state, bestTrapper);
        ball.ownerId = bestTrapper.id;
        ball.vx = bestTrapper.vx;
        ball.vy = bestTrapper.vy;
        ball.vz = 0;
        ball.spin = 0;
        ball.shotType = null;
        if (bestTrapper.team === 'red') {
          switchControlledPlayer(state, bestTrapper.id);
        }
      }
    }
  }

  return { goalTeam: null, savedBy: null };
}
