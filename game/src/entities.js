import { TEAMS, PITCH } from './config.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawPassGuide(ctx, ball, t) {
  const g = ball?.passGuide;
  if (!g) return;
  const fromX = g.fromX ?? g.x1 ?? ball.x;
  const fromY = g.fromY ?? g.y1 ?? ball.y;
  const toX = g.toX ?? g.x2;
  const toY = g.toY ?? g.y2;
  if (typeof toX !== 'number' || typeof toY !== 'number') return;

  const alpha = g.alpha ?? 0.9;
  if (alpha <= 0.02) return;

  const isThrough = g.type === 'through';
  const mainColor = isThrough ? '#ffd166' : '#67e8f9';
  const glowColor = isThrough ? 'rgba(255, 209, 102, 0.55)' : 'rgba(103, 232, 249, 0.55)';

  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy);
  if (dist < 18) return;

  const nx = -dy / dist;
  const ny = dx / dist;
  const curveAmt = g.curve ?? (isThrough ? Math.min(28, dist * 0.11) : 0);
  const ctrlX = (fromX + toX) / 2 + nx * curveAmt;
  const ctrlY = (fromY + toY) / 2 + ny * curveAmt;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft outer glow path
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, toX, toY);
  ctx.stroke();

  // Crisp animated dashed trajectory core
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -(t * 58);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, toX, toY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Directional chevrons along the trajectory
  const chevCount = Math.max(2, Math.min(5, Math.floor(dist / 58)));
  for (let i = 1; i <= chevCount; i++) {
    const u = i / (chevCount + 1);
    const px = (1 - u) * (1 - u) * fromX + 2 * (1 - u) * u * ctrlX + u * u * toX;
    const py = (1 - u) * (1 - u) * fromY + 2 * (1 - u) * u * ctrlY + u * u * toY;
    const tx = 2 * (1 - u) * (ctrlX - fromX) + 2 * u * (toX - ctrlX);
    const ty = 2 * (1 - u) * (ctrlY - fromY) + 2 * u * (toY - ctrlY);
    const ang = Math.atan2(ty, tx);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(3, 0);
    ctx.lineTo(-5, 5);
    ctx.stroke();
    ctx.restore();
  }

  // Pulsing target ring at destination
  const pulse = 1 + 0.14 * Math.sin(t * 7);
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(toX, toY, 16 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = isThrough ? 'rgba(255, 209, 102, 0.22)' : 'rgba(103, 232, 249, 0.22)';
  ctx.beginPath();
  ctx.arc(toX, toY, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(toX, toY, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSprintAfterimages(ctx, player) {
  const imgs = player.afterimages;
  if (!imgs || imgs.length === 0) return;
  const isRed = player.team === 'red';
  const color = isRed ? 'rgba(255, 107, 107, ' : 'rgba(96, 165, 250, ';
  const rim = isRed ? 'rgba(255, 209, 102, ' : 'rgba(125, 211, 252, ';

  for (let i = 0; i < imgs.length; i++) {
    const img = imgs[i];
    const frac = (i + 1) / (imgs.length + 1);
    const alpha = (img.alpha ?? frac) * 0.36;
    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.translate(img.x, img.y);
    ctx.rotate(img.facing ?? player.facing ?? 0);
    ctx.fillStyle = `${color}${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `${rim}${(alpha * 1.1).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawControlledRings(ctx, player, state, t) {
  const isControlled = player.isControlled || player.id === state?.controlledId;
  if (!isControlled) return;

  const pulse = 1 + 0.08 * Math.sin(t * 6.5);
  ctx.save();
  ctx.translate(player.x, player.y + 2);

  // Soft outer golden halo
  const halo = ctx.createRadialGradient(0, 0, 14, 0, 0, 29 * pulse);
  halo.addColorStop(0, 'rgba(255, 209, 102, 0.36)');
  halo.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 29 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Crisp selection ring
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21 * pulse, 17 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Aim direction arrow
  let aimAng = player.facing || 0;
  if (state?.aim?.active && typeof state.aim.x === 'number' && typeof state.aim.y === 'number') {
    const dx = state.aim.x - player.x;
    const dy = state.aim.y - player.y;
    if (Math.hypot(dx, dy) > 10) aimAng = Math.atan2(dy, dx);
  }
  ctx.save();
  ctx.rotate(aimAng);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(31, 0);
  ctx.lineTo(22, -5.5);
  ctx.lineTo(24.5, 0);
  ctx.lineTo(22, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Power charge arc when charging a shot/pass
  const charge = state?.charge;
  if (charge?.active && charge.power > 0.01) {
    const p = Math.min(1, charge.power);
    const isShot = charge.type === 'shot';
    const arcColor = isShot ? (p > 0.72 ? '#ff4d4f' : '#ffb703') : '#38bdf8';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();

    ctx.strokeStyle = arcColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI * 0.75, -Math.PI * 0.75 + Math.PI * 1.5 * p);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPlayer(ctx, player, state, t) {
  const teamCfg = TEAMS[player.team] || TEAMS.red;
  const isGK = player.role === 'GK';
  const jersey = isGK ? teamCfg.gkPrimary : teamCfg.primary;
  const trim = isGK ? teamCfg.gkSecondary : teamCfg.secondary;
  const shorts = teamCfg.shorts;

  const speed = Math.hypot(player.vx || 0, player.vy || 0);
  const anim = player.animPhase || 0;
  const stride = speed > 12 ? Math.sin(anim * 10) * 6 : 0;
  const isDiving = (player.diveTimer || 0) > 0;
  const isTackling = (player.tackleTimer || 0) > 0;
  const isStaggered = (player.staggerTimer || 0) > 0;
  const isCelebrating = (player.celebrateTimer || 0) > 0;

  // Draw active ring beneath player
  drawControlledRings(ctx, player, state, t);

  ctx.save();
  ctx.translate(player.x, player.y);

  // Subtle celebration jump lift
  const hopY = isCelebrating ? -Math.abs(Math.sin(t * 7.5 + player.number)) * 7 : 0;

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  if (isDiving) {
    ctx.ellipse(0, 10, 23, 8, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, 9, 15, 7.5, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  // Tackle shock ring
  if (isTackling) {
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 4, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stagger flash ring
  if (isStaggered) {
    ctx.strokeStyle = 'rgba(255, 110, 110, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 2, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Diving Goalkeeper Special Pose
  if (isDiving) {
    const dirY = player.diveDir || -1;
    const faceSign = player.team === 'blue' ? -1 : 1;
    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(dirY > 0 ? Math.PI * 0.34 : -Math.PI * 0.34);

    // Motion streak lines behind flying keeper
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(-26, s * 7);
      ctx.lineTo(-14, s * 7);
      ctx.stroke();
    }

    // Trailing boots & legs
    ctx.fillStyle = shorts;
    drawRoundedRect(ctx, -20, -6, 12, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillRect(-25, -5.5, 6, 4);
    ctx.fillRect(-25, 1.5, 6, 4);

    // Stretched GK torso
    ctx.fillStyle = jersey;
    drawRoundedRect(ctx, -10, -9, 20, 18, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Outstretched arms + bright white padded goalkeeper gloves!
    ctx.strokeStyle = jersey;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.lineTo(24, -7);
    ctx.moveTo(8, 6);
    ctx.lineTo(24, 7);
    ctx.stroke();

    // Bright white gloves
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(26, -7, 4.8, 0, Math.PI * 2);
    ctx.arc(26, 7, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Keeper head
    ctx.fillStyle = '#f3c6a5';
    ctx.beginPath();
    ctx.arc(11, faceSign * 1.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(9.5, faceSign * 1.5, 5.8, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();

    ctx.restore();
    ctx.restore();
    return;
  }

  // Standard 3/4 Top-Down Sculpted Player Pose
  ctx.translate(0, hopY);
  const facing = player.facing || 0;
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);

  // Striding boots & legs (projected along facing direction)
  const perpX = -fy;
  const perpY = fx;
  const kickExt = (player.kickTimer || 0) > 0 ? 7 : 0;

  const leftFootX = perpX * -5.2 + fx * (stride + kickExt);
  const leftFootY = perpY * -5.2 + fy * (stride + kickExt) + 6;
  const rightFootX = perpX * 5.2 - fx * stride;
  const rightFootY = perpY * 5.2 - fy * stride + 6;

  // Socks & cleats
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(leftFootX, leftFootY, 3.6, 0, Math.PI * 2);
  ctx.arc(rightFootX, rightFootY, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(leftFootX + fx * 1.6, leftFootY + fy * 1.6, 3.2, 0, Math.PI * 2);
  ctx.arc(rightFootX + fx * 1.6, rightFootY + fy * 1.6, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Shorts base
  ctx.fillStyle = shorts;
  ctx.beginPath();
  ctx.ellipse(0, 3.5, 11.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Celebration raised arms OR standard athletic arms/shoulders
  if (isCelebrating) {
    ctx.strokeStyle = jersey;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-16, -15);
    ctx.moveTo(10, -2);
    ctx.lineTo(16, -15);
    ctx.stroke();
    ctx.fillStyle = '#f3c6a5';
    ctx.beginPath();
    ctx.arc(-16.5, -16, 3.2, 0, Math.PI * 2);
    ctx.arc(16.5, -16, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wide athletic torso / jersey (oriented subtly with facing, clear broad silhouette!)
  ctx.save();
  ctx.fillStyle = jersey;
  ctx.beginPath();
  ctx.ellipse(0, -2.5, 15.2, 11.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // High-contrast shoulder stripes / kit trim
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.ellipse(-10.8, -3.5, 4.0, 6.8, -0.25, 0, Math.PI * 2);
  ctx.ellipse(10.8, -3.5, 4.0, 6.8, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Crisp silhouette border so Red & Blue kits pop sharply against emerald turf
  ctx.strokeStyle = player.team === 'red' ? '#4a0e17' : '#091b3d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -2.5, 15.2, 11.8, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Goalkeeper bright white gloves at sides
  if (isGK) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(perpX * -12.5 + fx * 4.5, perpY * -12.5 + fy * 4.5 - 1, 4.2, 0, Math.PI * 2);
    ctx.arc(perpX * 12.5 + fx * 4.5, perpY * 12.5 + fy * 4.5 - 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Head + hair slightly offset toward facing direction for lively 3/4 read
  const headX = fx * 2.8;
  const headY = -10.5 + fy * 1.8;
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath();
  ctx.arc(headX, headY, 6.4, 0, Math.PI * 2);
  ctx.fill();

  // Dark hair cap
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(headX - fx * 1.2, headY - 1.2 - fy * 0.8, 6.1, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();

  // Crisp bold jersey number
  ctx.font = '900 12px "Arial", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
  const numText = String(player.number ?? '');
  ctx.strokeText(numText, 0, -1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(numText, 0, -1);

  ctx.restore();

  // Compact stamina bar + subtle tag for active / sprinting / tired players
  const isControlled = player.isControlled || player.id === state?.controlledId;
  const maxStam = player.maxStamina || 100;
  const stamRatio = Math.max(0, Math.min(1, (player.stamina ?? maxStam) / maxStam));
  const showStamina = isControlled || player.sprinting || stamRatio < 0.7;

  if (showStamina && state?.phase !== 'fulltime') {
    const bw = 28;
    const bh = 4;
    const bx = player.x - bw / 2;
    const by = player.y + 18;
    ctx.fillStyle = 'rgba(8, 14, 26, 0.78)';
    drawRoundedRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 2);
    ctx.fill();

    const stamColor = stamRatio > 0.5 ? '#22c55e' : stamRatio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillStyle = stamColor;
    ctx.fillRect(bx, by, bw * stamRatio, bh);
  }

  // Name badge for controlled player or ball carrier
  if ((isControlled || state?.ball?.ownerId === player.id) && state?.phase !== 'fulltime') {
    const label = `${player.number} ${player.name || ''}`.trim();
    ctx.save();
    ctx.font = 'bold 10.5px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    const tw = ctx.measureText(label).width + 10;
    const tx = player.x - tw / 2;
    const ty = player.y - 34;
    ctx.fillStyle = isControlled ? 'rgba(12, 20, 36, 0.86)' : 'rgba(12, 20, 36, 0.68)';
    drawRoundedRect(ctx, tx, ty, tw, 15, 4);
    ctx.fill();
    ctx.strokeStyle = isControlled ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = isControlled ? '#ffe8a3' : '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, player.x, ty + 7.8);
    ctx.restore();
  }
}

function drawBallTrail(ctx, ball) {
  const trail = ball?.trail;
  if (!trail || trail.length < 2) return;

  const isShot = ball.shotType === 'shot' || (ball.z || 0) > 16 || Math.hypot(ball.vx || 0, ball.vy || 0) > 480;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground-projection shadow arc beneath a rising shot so 3D loft reads instantly!
  if (isShot && (ball.z || 0) > 14) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i];
      if (i === 0) ctx.moveTo(p.x, p.y + 3);
      else ctx.lineTo(p.x, p.y + 3);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (let i = 1; i < trail.length; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const frac = i / trail.length;
    const x0 = p0.x;
    const y0 = p0.y - (p0.z || 0) * 0.65;
    const x1 = p1.x;
    const y1 = p1.y - (p1.z || 0) * 0.65;

    // Outer fiery / cyan aura ribbon
    ctx.strokeStyle = isShot
      ? `rgba(255, 145, 36, ${(frac * 0.62).toFixed(2)})`
      : `rgba(103, 232, 249, ${(frac * 0.45).toFixed(2)})`;
    ctx.lineWidth = (isShot ? 16 : 10) * frac;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Inner bright core ribbon
    ctx.strokeStyle = isShot
      ? `rgba(255, 244, 180, ${(frac * 0.88).toFixed(2)})`
      : `rgba(240, 253, 255, ${(frac * 0.72).toFixed(2)})`;
    ctx.lineWidth = (isShot ? 7.5 : 4.2) * frac;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBall(ctx, ball, t) {
  if (!ball) return;
  const z = Math.max(0, ball.z || 0);
  const bx = ball.x;
  const by = ball.y;
  const drawY = by - z * 0.65;
  const baseR = Math.max(9.5, (ball.radius || 8.5) + 1);
  const r = baseR * (1 + Math.min(0.45, z * 0.0058));

  // Ground shadow stays on turf to communicate 3D height immediately!
  const shadowScale = Math.max(0.45, 1 - z * 0.0075);
  const shadowAlpha = Math.max(0.18, 0.48 - z * 0.004);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(bx + 2, by + 3, baseR * 1.15 * shadowScale, baseR * 0.65 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dashed drop line when ball is soaring high so 3D loft is unmistakable
  if (z > 18) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 230, 140, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, drawY + r);
    ctx.stroke();
    ctx.restore();
  }

  // Ball trail behind sphere
  drawBallTrail(ctx, ball);

  // Luminous golden-white visibility halo so ball NEVER gets lost!
  const haloR = r * (z > 14 ? 2.8 : 2.1);
  const halo = ctx.createRadialGradient(bx, drawY, r * 0.4, bx, drawY, haloR);
  if (ball.shotType === 'shot' || z > 16) {
    halo.addColorStop(0, 'rgba(255, 240, 170, 0.78)');
    halo.addColorStop(0.5, 'rgba(255, 165, 50, 0.32)');
    halo.addColorStop(1, 'rgba(255, 165, 50, 0)');
  } else {
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    halo.addColorStop(0.6, 'rgba(255, 235, 160, 0.16)');
    halo.addColorStop(1, 'rgba(255, 235, 160, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(bx, drawY, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Spherical soccer ball body
  ctx.save();
  ctx.translate(bx, drawY);

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.72, '#f1f5f9');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Rotating dark pentagon seams clipped inside ball
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.clip();

  const spin = (ball.spin || 0) + t * 0.2;
  ctx.rotate(spin);
  ctx.fillStyle = '#1e293b';
  // Center pentagon
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.38;
    const py = Math.sin(a) * r * 0.38;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Outer panel accents & seams
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp outer rim
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Bright top-left floodlight specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawEntities(ctx, state) {
  const t = state?.time || 0;
  const players = state?.players || [];
  const ball = state?.ball;

  // 1. Pass trajectory guide on turf
  drawPassGuide(ctx, ball, t);

  // 2. Sprint afterimages beneath players
  for (const p of players) {
    drawSprintAfterimages(ctx, p);
  }

  // 3. Draw players depth-sorted by Y, weaving ground-level ball cleanly
  const sorted = [...players].sort((a, b) => a.y - b.y);
  const ballHigh = (ball?.z || 0) > 12;
  let ballDrawn = false;

  for (const p of sorted) {
    if (!ballHigh && !ballDrawn && ball && ball.y < p.y) {
      drawBall(ctx, ball, t);
      ballDrawn = true;
    }
    drawPlayer(ctx, p, state, t);
  }

  if (!ballDrawn && ball) {
    drawBall(ctx, ball, t);
  }
}
