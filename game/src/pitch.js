import { PITCH, GOAL, PENALTY } from './config.js';

function drawPerimeterBoards(ctx) {
  const boardY = PITCH.y - 17;
  const boardH = 14;
  const totalW = PITCH.w;

  // Base dark board backing
  ctx.fillStyle = '#0e1626';
  ctx.fillRect(PITCH.x, boardY, totalW, boardH);

  const panels = [
    { x: PITCH.x, w: 300, bg: '#7f1d27', accent: '#ffd166', text: '红坊夜赛  ·  街灯球场' },
    { x: PITCH.x + 306, w: 408, bg: '#152542', accent: '#ffe066', text: '城中村灯光五人制  ·  20:00 烟火开波' },
    { x: PITCH.x + 720, w: 300, bg: '#123e82', accent: '#bae6fd', text: '蓝巷夜赛  ·  五人铁笼' },
  ];

  for (const p of panels) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(p.x, boardY, p.w, boardH);

    // Subtle top/bottom glowing rim strips
    ctx.fillStyle = p.accent;
    ctx.fillRect(p.x, boardY, p.w, 1.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(p.x, boardY + boardH - 1.5, p.w, 1.5);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9.5px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x + p.w / 2, boardY + boardH / 2 + 0.5);
  }
}

function drawGoalBase(ctx, side, ripple, hitY, t) {
  const isLeft = side === 'left';
  const lineX = isLeft ? PITCH.x : PITCH.x + PITCH.w;
  const backX = isLeft ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w + GOAL.depth;
  const dir = isLeft ? -1 : 1;
  const topY = GOAL.topY;
  const botY = GOAL.bottomY;
  const insetY = 8; // 3D perspective taper toward back ground bar

  // Dark shaded interior goal floor
  const floorGrad = ctx.createLinearGradient(lineX, 0, backX, 0);
  floorGrad.addColorStop(0, 'rgba(8, 28, 18, 0.72)');
  floorGrad.addColorStop(1, 'rgba(6, 14, 24, 0.88)');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(backX, topY + insetY);
  ctx.lineTo(backX, botY - insetY);
  ctx.lineTo(lineX, botY);
  ctx.closePath();
  ctx.fill();

  // Subtle goal mouth threshold shadow on turf
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(isLeft ? lineX : lineX - 6, topY, 6, botY - topY);

  // Compute dynamic net ripple bulge
  const rAmp = Math.max(0, ripple || 0);
  const centerHit = typeof hitY === 'number' ? Math.max(topY + 12, Math.min(botY - 12, hitY)) : (topY + botY) / 2;
  const bulgeAt = (y) => {
    if (rAmp <= 0.001) return 0;
    const dist = Math.abs(y - centerHit) / (GOAL.width * 0.65);
    const falloff = Math.max(0, 1 - dist * dist);
    const wave = 0.65 + 0.35 * Math.sin(t * 28 + y * 0.12);
    return dir * rAmp * 16 * falloff * wave;
  };

  // Back & side ground net frame
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(backX, topY + insetY);
  ctx.lineTo(backX, botY - insetY);
  ctx.lineTo(lineX, botY);
  ctx.stroke();

  // Back wall diagonal diamond net mesh (clearly visible inside goal box)
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 242, 255, 0.42)';
  ctx.lineWidth = 1;

  // Vertical/longitudinal net cords along depth
  const depthSteps = 5;
  for (let i = 1; i < depthSteps; i++) {
    const u = i / depthSteps;
    const nx = lineX + (backX - lineX) * u;
    const ny1 = topY + insetY * u;
    const ny2 = botY - insetY * u;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const sy = ny1 + ((ny2 - ny1) * s) / 12;
      const bx = nx + bulgeAt(sy) * u;
      if (s === 0) ctx.moveTo(bx, sy);
      else ctx.lineTo(bx, sy);
    }
    ctx.stroke();
  }

  // Horizontal net cords across goal width
  const horizSteps = 12;
  for (let i = 1; i < horizSteps; i++) {
    const v = i / horizSteps;
    const yFront = topY + (botY - topY) * v;
    const yBack = topY + insetY + (botY - topY - insetY * 2) * v;
    const bBack = bulgeAt(yBack);
    ctx.beginPath();
    ctx.moveTo(lineX, yFront);
    ctx.quadraticCurveTo(
      (lineX + backX) / 2 + bBack * 0.55,
      (yFront + yBack) / 2,
      backX + bBack,
      yBack
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawGoalTopOverlay(ctx, side, ripple, hitY, t) {
  const isLeft = side === 'left';
  const lineX = isLeft ? PITCH.x : PITCH.x + PITCH.w;
  const backX = isLeft ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w + GOAL.depth;
  const dir = isLeft ? -1 : 1;
  const topY = GOAL.topY;
  const botY = GOAL.bottomY;
  const liftY = -12; // 3D elevated crossbar & upper roof perspective shift
  const insetY = 6;

  const rAmp = Math.max(0, ripple || 0);
  const centerHit = typeof hitY === 'number' ? Math.max(topY + 12, Math.min(botY - 12, hitY)) : (topY + botY) / 2;
  const bulgeAt = (y) => {
    if (rAmp <= 0.001) return 0;
    const dist = Math.abs(y - centerHit) / (GOAL.width * 0.65);
    const falloff = Math.max(0, 1 - dist * dist);
    const wave = 0.65 + 0.35 * Math.sin(t * 28 + y * 0.12);
    return dir * rAmp * 16 * falloff * wave;
  };

  // Translucent roof net overlay (shows 3D height when ball/GK are inside goal)
  ctx.save();
  ctx.strokeStyle = 'rgba(241, 247, 255, 0.34)';
  ctx.lineWidth = 0.9;
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const y1 = topY + (botY - topY) * v;
    const y2 = topY + insetY + (botY - topY - insetY * 2) * v;
    ctx.beginPath();
    ctx.moveTo(lineX + dir * 2, y1 + liftY * 0.35);
    ctx.lineTo(backX + bulgeAt(y2) * 0.85, y2 + liftY * 0.15);
    ctx.stroke();
  }
  ctx.restore();

  // Back top stanchion frame (cool metallic steel)
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(backX + dir * 2, topY + insetY + liftY * 0.2);
  ctx.lineTo(backX + dir * 2, botY - insetY + liftY * 0.2);
  ctx.lineTo(lineX, botY);
  ctx.stroke();

  // Rear vertical stanchions connecting roof to ground
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(backX, topY + insetY);
  ctx.lineTo(backX + dir * 2, topY + insetY + liftY * 0.2);
  ctx.moveTo(backX, botY - insetY);
  ctx.lineTo(backX + dir * 2, botY - insetY + liftY * 0.2);
  ctx.stroke();

  // Main bright metallic crossbar along the goal line (elevated slightly in 3D)
  ctx.save();
  ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
  ctx.shadowBlur = 7;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lineX, topY);
  ctx.lineTo(lineX, botY);
  ctx.stroke();

  // Metallic core highlight along crossbar
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lineX + dir * 1.2, topY);
  ctx.lineTo(lineX + dir * 1.2, botY);
  ctx.stroke();
  ctx.restore();

  // Crisp 3D circular goalposts at topY and botY
  for (const py of [topY, botY]) {
    // Post ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(lineX + dir * 3, py + 3, 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Post cap
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, py, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Specular glint
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(lineX - 1.5, py - 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPitch(ctx, state) {
  const { x, y, w, h, cx, cy } = PITCH;
  const t = state?.time || 0;

  // Deep dark turf apron border framing the pitch
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#0c4329';
  ctx.fillRect(x - 12, y - 8, w + 24, h + 16);
  ctx.restore();

  // Alternating vibrant mowed synthetic turf stripes
  const stripes = 12;
  const stripeW = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#146e44' : '#1a8252';
    ctx.fillRect(x + i * stripeW, y, stripeW + 0.6, h);
  }

  // Subtle horizontal cross-cut sheen for authentic synthetic pitch weave
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let sy = y; sy < y + h; sy += 26) {
    ctx.fillRect(x, sy, w, 12);
  }

  // Warm floodlight radial pool brightening center pitch & subtle edge vignette
  const lightPool = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.62);
  lightPool.addColorStop(0, 'rgba(190, 255, 200, 0.14)');
  lightPool.addColorStop(0.5, 'rgba(255, 232, 160, 0.04)');
  lightPool.addColorStop(0.85, 'rgba(4, 24, 16, 0.14)');
  lightPool.addColorStop(1, 'rgba(4, 16, 12, 0.34)');
  ctx.fillStyle = lightPool;
  ctx.fillRect(x, y, w, h);

  // Subtle team-side color glow behind left (Red) and right (Blue) touchline edge
  const redSide = ctx.createLinearGradient(x, 0, x + 70, 0);
  redSide.addColorStop(0, 'rgba(230, 57, 70, 0.1)');
  redSide.addColorStop(1, 'rgba(230, 57, 70, 0)');
  ctx.fillStyle = redSide;
  ctx.fillRect(x, y, 70, h);

  const blueSide = ctx.createLinearGradient(x + w, 0, x + w - 70, 0);
  blueSide.addColorStop(0, 'rgba(29, 120, 242, 0.1)');
  blueSide.addColorStop(1, 'rgba(29, 120, 242, 0)');
  ctx.fillStyle = blueSide;
  ctx.fillRect(x + w - 70, y, 70, h);

  // Crisp bright white painted pitch markings
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 252, 248, 0.92)';
  ctx.fillStyle = 'rgba(245, 252, 248, 0.94)';
  ctx.lineWidth = 2.8;
  ctx.shadowColor = 'rgba(220, 255, 235, 0.35)';
  ctx.shadowBlur = 4;

  // Outer pitch boundary
  ctx.strokeRect(x, y, w, h);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Left penalty box & 6-yard goal area
  ctx.strokeRect(x, PENALTY.topY, PENALTY.w, PENALTY.h);
  const goalBoxW = 54;
  const goalBoxH = 176;
  ctx.strokeRect(x, cy - goalBoxH / 2, goalBoxW, goalBoxH);

  // Left penalty spot & arc
  const leftSpotX = x + PENALTY.spotOffset;
  ctx.beginPath();
  ctx.arc(leftSpotX, cy, 3.8, 0, Math.PI * 2);
  ctx.fill();

  const arcAngle = Math.acos((PENALTY.w - PENALTY.spotOffset) / 62);
  ctx.beginPath();
  ctx.arc(leftSpotX, cy, 62, -arcAngle, arcAngle);
  ctx.stroke();

  // Right penalty box & 6-yard goal area
  ctx.strokeRect(x + w - PENALTY.w, PENALTY.topY, PENALTY.w, PENALTY.h);
  ctx.strokeRect(x + w - goalBoxW, cy - goalBoxH / 2, goalBoxW, goalBoxH);

  // Right penalty spot & arc
  const rightSpotX = x + w - PENALTY.spotOffset;
  ctx.beginPath();
  ctx.arc(rightSpotX, cy, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(rightSpotX, cy, 62, Math.PI - arcAngle, Math.PI + arcAngle);
  ctx.stroke();

  // Four corner arcs
  const cr = 15;
  ctx.beginPath();
  ctx.arc(x, y, cr, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w, y, cr, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w, y + h, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y + h, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Original perimeter boards along top touchline
  drawPerimeterBoards(ctx);

  // Goal interiors & rear nets (rendered underneath entities so players/ball enter cleanly)
  const ripple = state?.netRipple || { left: 0, right: 0, hitY: cy };
  drawGoalBase(ctx, 'left', ripple.left, ripple.hitY, t);
  drawGoalBase(ctx, 'right', ripple.right, ripple.hitY, t);
}

export function drawGoalsOverlay(ctx, state) {
  const t = state?.time || 0;
  const ripple = state?.netRipple || { left: 0, right: 0, hitY: PITCH.cy };
  drawGoalTopOverlay(ctx, 'left', ripple.left, ripple.hitY, t);
  drawGoalTopOverlay(ctx, 'right', ripple.right, ripple.hitY, t);
}
