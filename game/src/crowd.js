import { CANVAS } from './config.js';

function hash01(n) {
  const s = Math.sin(n * 91.3 + 17.7) * 43758.5453;
  return s - Math.floor(s);
}

const JACKETS = ['#334155', '#475569', '#2b2d42', '#3a506b', '#5c4b51', '#3d405b', '#4a4e69', '#264653'];
const RED_FANS = ['#e63946', '#d62828', '#ff6b6b', '#f4a261'];
const BLUE_FANS = ['#1d78f2', '#2563eb', '#38bdf8', '#2ec4b6'];

function buildFanRow(xs, baseY, rowSeed, bias) {
  return xs.map((x, i) => {
    const r = hash01(rowSeed * 101 + i * 19);
    const r2 = hash01(rowSeed * 211 + i * 31);
    const isRed = bias === 'red' ? r < 0.72 : bias === 'blue' ? r < 0.22 : r < 0.5;
    const wearsTeam = r2 < 0.55;
    const jacket = wearsTeam
      ? (isRed ? RED_FANS[i % RED_FANS.length] : BLUE_FANS[i % BLUE_FANS.length])
      : JACKETS[i % JACKETS.length];
    return {
      x,
      y: baseY + (i % 2 === 0 ? -1.5 : 1.5),
      jacket,
      scarf: isRed ? '#ff4d5a' : '#38bdf8',
      hasScarf: r2 < 0.62,
      hasLight: hash01(rowSeed * 307 + i * 43) < 0.22,
      phase: i * 0.65 + rowSeed,
      isRed,
    };
  });
}

function rangeXs(start, end, step) {
  const arr = [];
  for (let x = start; x <= end; x += step) arr.push(x);
  return arr;
}

const BACK_FANS = [
  ...buildFanRow(rangeXs(280, 412, 16), 132, 1, 'red'),
  ...buildFanRow(rangeXs(430, 620, 18), 134, 2, 'red'),
  ...buildFanRow(rangeXs(660, 850, 18), 134, 3, 'blue'),
  ...buildFanRow(rangeXs(868, 1000, 16), 132, 4, 'blue'),
];

const FRONT_FANS = [
  ...buildFanRow(rangeXs(114, 174, 19), 662, 5, 'red'),
  ...buildFanRow(rangeXs(374, 626, 20), 662, 6, 'red'),
  ...buildFanRow(rangeXs(654, 906, 20), 662, 7, 'blue'),
  ...buildFanRow(rangeXs(1106, 1166, 19), 662, 8, 'blue'),
];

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

function drawFan(ctx, fan, waveAmp, t, isFront) {
  const wave = waveAmp > 0.02
    ? Math.max(0, Math.sin(t * 7.2 - fan.x * 0.015 + fan.phase * 0.35)) * waveAmp
    : 0;
  const idleBob = Math.sin(t * 2.2 + fan.phase) * 0.9;
  const jump = wave * 8.5 + idleBob;
  const fx = fan.x;
  const fy = fan.y - jump;
  const scale = isFront ? 1.08 : 0.92;

  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);

  // Cheering raised arms & waving scarf during crowd wave
  if (wave > 0.32) {
    const reachY = isFront ? -7 - wave * 2.2 : -8 - wave * 2.6;
    ctx.strokeStyle = fan.jacket;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.5, 1);
    ctx.lineTo(-6.8, reachY);
    ctx.moveTo(4.5, 1);
    ctx.lineTo(6.8, reachY);
    ctx.stroke();

    if (fan.hasScarf) {
      const sway = Math.sin(t * 14 + fan.phase) * 2.8;
      ctx.strokeStyle = fan.scarf;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-7, reachY - 0.5);
      ctx.quadraticCurveTo(sway, reachY - 3.6 - wave * 2.2, 7, reachY - 0.5);
      ctx.stroke();
    }
  }

  // Shoulders / jacket torso
  ctx.fillStyle = fan.jacket;
  ctx.beginPath();
  ctx.ellipse(0, 4, 7.2, 6, 0, Math.PI, Math.PI * 2);
  ctx.fillRect(-7.2, 4, 14.4, 7);
  ctx.fill();

  // Scarf across collar
  if (fan.hasScarf) {
    ctx.fillStyle = fan.scarf;
    ctx.fillRect(-5, 1.5, 10, 2.5);
  }

  // Head
  ctx.fillStyle = isFront ? '#1c1917' : '#e7bc91';
  ctx.beginPath();
  ctx.arc(0, -3, 4.3, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(0, -4, 4.2, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();

  // Tiny warm glowstick / cheering phone light
  if (fan.hasLight) {
    const lx = 6.5;
    const ly = wave > 0.28 ? -10 - wave * 2 : -1;
    const glow = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, 8);
    glow.addColorStop(0, fan.isRed ? 'rgba(255, 224, 130, 0.95)' : 'rgba(186, 230, 253, 0.95)');
    glow.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawCrowdBack(ctx, state) {
  const t = state?.time || 0;
  const wave = Math.max(0, Math.min(1.2, state?.crowdWave || 0));

  for (const fan of BACK_FANS) {
    drawFan(ctx, fan, wave, t, false);
  }
}

export function drawCrowdFront(ctx, state) {
  const t = state?.time || 0;
  const wave = Math.max(0, Math.min(1.2, state?.crowdWave || 0));

  for (const fan of FRONT_FANS) {
    drawFan(ctx, fan, wave, t, true);
  }
}

function drawCommentaryRibbon(ctx, state) {
  const comm = state?.commentary;
  if (!comm || !comm.text || (comm.timer !== undefined && comm.timer <= 0)) return;
  // Don't double-clutter if fulltime card is open
  if (state?.phase === 'fulltime') return;

  const text = comm.text;
  const sub = comm.subtext || '';
  const full = sub ? `${text}  ·  ${sub}` : text;

  ctx.save();
  ctx.font = 'bold 13px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  const textW = ctx.measureText(full).width;
  const boxW = Math.min(540, Math.max(220, textW + 44));
  const boxH = 28;
  const bx = (CANVAS.width - boxW) / 2;
  const by = 74;

  let accent = '#ffd166';
  let bg = 'rgba(12, 20, 36, 0.88)';
  if (comm.tone === 'goal') {
    accent = '#ffbe0b';
    bg = 'rgba(120, 24, 34, 0.92)';
  } else if (comm.tone === 'shot') {
    accent = '#ff9f1c';
    bg = 'rgba(30, 22, 16, 0.9)';
  } else if (comm.tone === 'save') {
    accent = '#2ec4b6';
    bg = 'rgba(12, 34, 42, 0.9)';
  }

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 14);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Live pulse dot
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(bx + 15, by + boxH / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff9eb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(full, CANVAS.width / 2 + 5, by + boxH / 2 + 0.5);
  ctx.restore();
}

export function drawParticlesAndCommentary(ctx, state) {
  const particles = state?.particles || [];
  const t = state?.time || 0;

  ctx.save();
  for (const p of particles) {
    const lifeFrac = p.maxLife ? Math.max(0, Math.min(1, p.life / p.maxLife)) : (p.alpha ?? 0.9);
    const alpha = (p.alpha ?? 1) * lifeFrac;
    if (alpha <= 0.01) continue;

    ctx.globalAlpha = alpha;
    const size = p.size ?? p.r ?? 3.5;
    const kind = p.kind || p.type || 'spark';

    if (kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot ?? (p.x * 0.05)) + t * (p.vrot ?? 4));
      ctx.fillStyle = p.color || '#ffd166';
      ctx.fillRect(-size, -size * 0.55, size * 2, size * 1.1);
      ctx.restore();
    } else if (kind === 'ring') {
      ctx.strokeStyle = p.color || '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size * (1.8 - lifeFrac * 0.8), 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'spark') {
      ctx.fillStyle = p.color || '#ffe066';
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Turf / dust / ember / generic particle
      ctx.fillStyle = p.color || 'rgba(226, 232, 240, 0.7)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  drawCommentaryRibbon(ctx, state);
}
