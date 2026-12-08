import { CANVAS, PITCH, GOAL } from './config.js';

// Precomputed deterministic urban-village skyline buildings ("握手楼")
const BUILDINGS = [
  // Left cluster
  { x: -6, w: 68, h: 114, tone: '#121a2f', accent: '#1b2642', roof: 'tank', cols: 3, rows: 5, seed: 11 },
  { x: 56, w: 74, h: 98, tone: '#172038', accent: '#233152', roof: 'ac', cols: 4, rows: 4, seed: 23 },
  { x: 124, w: 64, h: 118, tone: '#10182b', accent: '#1c2845', roof: 'dish', cols: 3, rows: 5, seed: 37 },
  { x: 184, w: 82, h: 92, tone: '#18223a', accent: '#253357', roof: 'rail', cols: 4, rows: 4, seed: 49 },
  { x: 260, w: 72, h: 108, tone: '#131b30', accent: '#1e2b4a', roof: 'tank', cols: 3, rows: 5, seed: 61 },
  { x: 326, w: 78, h: 86, tone: '#161f36', accent: '#222f50', roof: 'ac', cols: 4, rows: 3, seed: 73 },
  // Center recessed skyline (kept quieter behind broadcast scoreboard)
  { x: 400, w: 92, h: 74, tone: '#101729', accent: '#18233c', roof: 'rail', cols: 4, rows: 3, seed: 89 },
  { x: 488, w: 84, h: 82, tone: '#121a2e', accent: '#1b2743', roof: 'ac', cols: 4, rows: 3, seed: 101 },
  { x: 568, w: 144, h: 70, tone: '#0f1627', accent: '#17223a', roof: 'rail', cols: 6, rows: 2, seed: 113 },
  { x: 708, w: 86, h: 80, tone: '#121a2e', accent: '#1b2743', roof: 'tank', cols: 4, rows: 3, seed: 127 },
  { x: 790, w: 94, h: 74, tone: '#101729', accent: '#18233c', roof: 'ac', cols: 4, rows: 3, seed: 139 },
  // Right cluster
  { x: 880, w: 76, h: 94, tone: '#151e34', accent: '#212e4e', roof: 'rail', cols: 4, rows: 4, seed: 151 },
  { x: 950, w: 74, h: 112, tone: '#11192d', accent: '#1c2947', roof: 'tank', cols: 3, rows: 5, seed: 163 },
  { x: 1018, w: 80, h: 96, tone: '#172139', accent: '#243254', roof: 'dish', cols: 4, rows: 4, seed: 179 },
  { x: 1092, w: 68, h: 118, tone: '#10182b', accent: '#1b2744', roof: 'ac', cols: 3, rows: 5, seed: 191 },
  { x: 1154, w: 74, h: 100, tone: '#162037', accent: '#223052', roof: 'tank', cols: 4, rows: 4, seed: 211 },
  { x: 1222, w: 68, h: 115, tone: '#11192c', accent: '#1c2845', roof: 'rail', cols: 3, rows: 5, seed: 223 },
];

const STARS = Array.from({ length: 36 }, (_, i) => ({
  x: ((i * 197 + 43) % 1250) + 15,
  y: ((i * 61 + 11) % 58) + 6,
  r: (i % 3 === 0 ? 1.4 : 0.9),
  phase: i * 0.9,
}));

const LAUNDRY_LINES = [
  { x1: 58, y1: 42, x2: 186, y2: 52, sag: 12, items: ['#e85d75', '#f4f1de', '#68b0ab', '#ffd166', '#90caf9'] },
  { x1: 188, y1: 60, x2: 330, y2: 68, sag: 10, items: ['#f8edeb', '#f4a261', '#8ecae6', '#e63946'] },
  { x1: 952, y1: 54, x2: 1094, y2: 44, sag: 12, items: ['#ffd166', '#f1faee', '#e76f51', '#74c0fc', '#ffcad4'] },
  { x1: 1096, y1: 62, x2: 1230, y2: 52, sag: 10, items: ['#a8dadc', '#fff1e6', '#e63946', '#ffe066'] },
];

const STALLS = [
  { x: 12, y: 88, w: 124, h: 52, sign: '老街烧烤', signBg: '#9b1d20', signText: '#ffe599', awningA: '#c9342b', awningB: '#f4e8d1', glow: '#ff922b' },
  { x: 142, y: 92, w: 120, h: 48, sign: '阿强牛杂', signBg: '#b8530b', signText: '#fff3bf', awningA: '#d97706', awningB: '#fef3c7', glow: '#ffb703' },
  { x: 1018, y: 92, w: 120, h: 48, sign: '冰粉凉茶', signBg: '#0f6a5c', signText: '#e6fcf5', awningA: '#168aad', awningB: '#e0fbfc', glow: '#ffd166' },
  { x: 1144, y: 88, w: 124, h: 52, sign: '夜宵炒粉', signBg: '#a4161a', signText: '#ffea00', awningA: '#d62828', awningB: '#fae1dd', glow: '#ff8800' },
];

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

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

function drawSkyAndHorizon(ctx, t) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 162);
  skyGrad.addColorStop(0, '#070b17');
  skyGrad.addColorStop(0.55, '#111b33');
  skyGrad.addColorStop(0.86, '#1f2842');
  skyGrad.addColorStop(1, '#312b38');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS.width, 166);

  // Warm sodium-vapor urban horizon glow
  const leftHaze = ctx.createRadialGradient(165, 130, 12, 165, 130, 260);
  leftHaze.addColorStop(0, 'rgba(255, 164, 58, 0.34)');
  leftHaze.addColorStop(0.55, 'rgba(255, 118, 46, 0.12)');
  leftHaze.addColorStop(1, 'rgba(255, 118, 46, 0)');
  ctx.fillStyle = leftHaze;
  ctx.fillRect(0, 0, 440, 166);

  const rightHaze = ctx.createRadialGradient(1115, 130, 12, 1115, 130, 260);
  rightHaze.addColorStop(0, 'rgba(255, 164, 58, 0.34)');
  rightHaze.addColorStop(0.55, 'rgba(255, 118, 46, 0.12)');
  rightHaze.addColorStop(1, 'rgba(255, 118, 46, 0)');
  ctx.fillStyle = rightHaze;
  ctx.fillRect(840, 0, 440, 166);

  // Subtle stars high in the night sky
  for (const s of STARS) {
    const twinkle = 0.35 + 0.45 * Math.sin(t * 1.8 + s.phase);
    ctx.fillStyle = `rgba(225, 238, 255, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(ctx, t) {
  const baseLine = 136;

  // Distant hazy urban tower silhouettes behind main buildings
  ctx.fillStyle = '#0c1324';
  const farBlocks = [
    [18, 124, 54], [96, 132, 46], [238, 126, 62], [358, 110, 58],
    [872, 114, 54], [984, 128, 60], [1116, 130, 52], [1192, 122, 58],
  ];
  for (const [bx, bh, bw] of farBlocks) {
    ctx.fillRect(bx, baseLine - bh, bw, bh);
  }

  for (const b of BUILDINGS) {
    const topY = baseLine - b.h;
    // Main building volume
    ctx.fillStyle = b.tone;
    ctx.fillRect(b.x, topY, b.w, b.h);

    // Subtle rooftop concrete ledge & side highlight
    ctx.fillStyle = b.accent;
    ctx.fillRect(b.x, topY, b.w, 3);
    ctx.fillRect(b.x, topY, 2, b.h);

    // Rooftop details (water tank, AC units, satellite dish, railing)
    if (b.roof === 'tank') {
      ctx.fillStyle = '#1e2b47';
      ctx.fillRect(b.x + 12, topY - 12, 18, 12);
      ctx.fillStyle = '#2d3f63';
      ctx.fillRect(b.x + 10, topY - 14, 22, 3);
      // Tiny rooftop warning/porch light
      const blink = 0.55 + 0.45 * Math.sin(t * 2.2 + b.seed);
      ctx.fillStyle = `rgba(255, 110, 90, ${blink.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x + b.w - 8, topY - 4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.roof === 'dish') {
      ctx.strokeStyle = '#324466';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w * 0.65, topY);
      ctx.lineTo(b.x + b.w * 0.65, topY - 9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x + b.w * 0.65, topY - 10, 6, Math.PI * 0.15, Math.PI * 1.15);
      ctx.stroke();
    } else if (b.roof === 'rail') {
      ctx.strokeStyle = '#263554';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(b.x + 3, topY - 5);
      ctx.lineTo(b.x + b.w - 3, topY - 5);
      ctx.stroke();
      for (let rx = b.x + 6; rx < b.x + b.w - 3; rx += 10) {
        ctx.beginPath();
        ctx.moveTo(rx, topY);
        ctx.lineTo(rx, topY - 5);
        ctx.stroke();
      }
    } else if (b.roof === 'ac') {
      ctx.fillStyle = '#243250';
      ctx.fillRect(b.x + b.w - 22, topY - 8, 14, 8);
      ctx.fillStyle = '#151e34';
      ctx.fillRect(b.x + b.w - 19, topY - 6, 6, 4);
    }

    // Lit apartment windows & balconies
    const padX = 8;
    const padY = 10;
    const cellW = (b.w - padX * 2) / b.cols;
    const cellH = Math.min(18, (b.h - 24) / Math.max(1, b.rows));

    for (let r = 0; r < b.rows; r++) {
      for (let c = 0; c < b.cols; c++) {
        const wx = b.x + padX + c * cellW + 2;
        const wy = topY + padY + r * cellH;
        const ww = Math.max(6, cellW - 5);
        const wh = Math.max(7, cellH - 6);
        if (wy + wh > baseLine - 16) continue;

        const rnd = hash01(b.seed * 13 + r * 31 + c * 7);
        const inCenterZone = b.x + b.w > 410 && b.x < 870;
        const litProb = inCenterZone ? 0.28 : 0.62;

        if (rnd < litProb) {
          let winColor = '#ffd27d';
          if (rnd < 0.14) winColor = '#ffb347';
          else if (rnd > litProb - 0.12) winColor = '#93c5fd'; // TV/fluorescent glow
          ctx.fillStyle = winColor;
          ctx.globalAlpha = inCenterZone ? 0.55 : 0.88;
          ctx.fillRect(wx, wy, ww, wh);
          ctx.globalAlpha = 1;

          // Subtle window mullion / balcony bar
          ctx.fillStyle = 'rgba(15, 22, 40, 0.45)';
          ctx.fillRect(wx, wy + wh * 0.52, ww, 1);
          if (rnd > 0.25 && rnd < 0.42) {
            // Tiny exterior AC unit beside window
            ctx.fillStyle = '#253454';
            ctx.fillRect(wx + ww + 1, wy + wh - 4, 3, 4);
          }
        } else {
          ctx.fillStyle = '#0b1120';
          ctx.fillRect(wx, wy, ww, wh);
        }
      }
    }
  }
}

function drawLaundryLines(ctx, t) {
  for (let li = 0; li < LAUNDRY_LINES.length; li++) {
    const line = LAUNDRY_LINES[li];
    const midX = (line.x1 + line.x2) / 2;
    const midY = (line.y1 + line.y2) / 2 + line.sag;

    ctx.strokeStyle = 'rgba(180, 196, 224, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.quadraticCurveTo(midX, midY, line.x2, line.y2);
    ctx.stroke();

    const count = line.items.length;
    for (let i = 0; i < count; i++) {
      const u = (i + 1) / (count + 1);
      const px = (1 - u) * (1 - u) * line.x1 + 2 * (1 - u) * u * midX + u * u * line.x2;
      const py = (1 - u) * (1 - u) * line.y1 + 2 * (1 - u) * u * midY + u * u * line.y2;
      const sway = Math.sin(t * 1.9 + li * 2.1 + i * 1.3) * 2.2;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(sway * 0.05);
      ctx.fillStyle = line.items[i];
      ctx.globalAlpha = 0.85;
      if (i % 2 === 0) {
        // Hanging tee shirt silhouette
        ctx.fillRect(-5, 1, 10, 11);
        ctx.fillRect(-8, 1, 3, 5);
        ctx.fillRect(5, 1, 3, 5);
      } else {
        // Hanging towel
        ctx.fillRect(-4, 1, 8, 13);
      }
      ctx.restore();
    }
  }
}

function drawNightMarketStalls(ctx, t) {
  for (let idx = 0; idx < STALLS.length; idx++) {
    const s = STALLS[idx];

    // Warm ambient glow pool around stall
    const glowGrad = ctx.createRadialGradient(s.x + s.w / 2, s.y + 28, 6, s.x + s.w / 2, s.y + 28, 86);
    glowGrad.addColorStop(0, 'rgba(255, 175, 64, 0.38)');
    glowGrad.addColorStop(0.6, 'rgba(255, 120, 40, 0.14)');
    glowGrad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(s.x - 45, s.y - 30, s.w + 90, s.h + 64);

    // Stall interior counter
    ctx.fillStyle = '#24191b';
    ctx.fillRect(s.x + 4, s.y + 18, s.w - 8, s.h - 18);

    // Warm lit interior back wall
    const backGrad = ctx.createLinearGradient(0, s.y + 18, 0, s.y + s.h);
    backGrad.addColorStop(0, 'rgba(255, 196, 107, 0.55)');
    backGrad.addColorStop(1, 'rgba(130, 56, 28, 0.45)');
    ctx.fillStyle = backGrad;
    ctx.fillRect(s.x + 8, s.y + 20, s.w - 16, 18);

    // Countertop & tiny food/grill highlights
    ctx.fillStyle = '#4a352f';
    ctx.fillRect(s.x + 2, s.y + 37, s.w - 4, 8);
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(s.x + 14, s.y + 34, 18, 3);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(s.x + 42, s.y + 34, 22, 3);

    // Rising food steam wisps
    for (let w = 0; w < 3; w++) {
      const sx = s.x + 24 + w * 32;
      const phase = (t * 0.7 + idx * 0.9 + w * 0.5) % 1;
      const sy = s.y + 33 - phase * 24;
      const drift = Math.sin(t * 2.5 + w * 2 + idx) * 4;
      ctx.fillStyle = `rgba(255, 245, 225, ${((1 - phase) * 0.24).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx + drift, sy, 3.5 + phase * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Striped canvas awning
    const stripes = 8;
    const sw = s.w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? s.awningA : s.awningB;
      ctx.fillRect(s.x + i * sw, s.y + 8, sw + 0.5, 12);
      // Scalloped hem
      ctx.beginPath();
      ctx.arc(s.x + i * sw + sw / 2, s.y + 20, sw / 2, 0, Math.PI);
      ctx.fill();
    }

    // Glowing stall signboard above awning
    const signW = 76;
    const signH = 16;
    const signX = s.x + (s.w - signW) / 2;
    const signY = s.y - 7;
    ctx.save();
    ctx.shadowColor = s.glow;
    ctx.shadowBlur = 10;
    ctx.fillStyle = s.signBg;
    drawRoundedRect(ctx, signX, signY, signW, signH, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = s.signText;
    ctx.font = 'bold 10px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.sign, signX + signW / 2, signY + signH / 2 + 0.5);

    // Hanging glowing paper lanterns along eaves
    const lanternCount = 4;
    for (let li = 0; li < lanternCount; li++) {
      const lx = s.x + 15 + li * ((s.w - 30) / (lanternCount - 1));
      const sway = Math.sin(t * 2.2 + idx * 1.7 + li) * 1.4;
      const ly = s.y + 24;

      // Lantern warm halo
      const lGlow = ctx.createRadialGradient(lx + sway, ly, 1, lx + sway, ly, 16);
      lGlow.addColorStop(0, 'rgba(255, 190, 75, 0.72)');
      lGlow.addColorStop(0.5, 'rgba(255, 95, 50, 0.25)');
      lGlow.addColorStop(1, 'rgba(255, 95, 50, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(lx + sway, ly, 16, 0, Math.PI * 2);
      ctx.fill();

      // Lantern body
      ctx.fillStyle = li % 2 === 0 ? '#ef233c' : '#ff9f1c';
      ctx.beginPath();
      ctx.ellipse(lx + sway, ly, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.ellipse(lx + sway, ly, 2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Gold cap & tassel
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(lx + sway - 2.5, ly - 6, 5, 1.5);
      ctx.fillRect(lx + sway - 0.6, ly + 5.5, 1.2, 3.5);
    }
  }
}

function drawCourtApronAndCage(ctx) {
  // Asphalt / concrete surrounding court apron
  const apronGrad = ctx.createLinearGradient(0, 134, 0, CANVAS.height);
  apronGrad.addColorStop(0, '#171f2e');
  apronGrad.addColorStop(0.18, '#131b29');
  apronGrad.addColorStop(0.82, '#111824');
  apronGrad.addColorStop(1, '#0a0f18');
  ctx.fillStyle = apronGrad;
  ctx.fillRect(0, 134, CANVAS.width, CANVAS.height - 134);

  // Subtle asphalt street markings / alley curbs
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.fillRect(0, 134, CANVAS.width, 2);
  ctx.fillRect(0, 634, CANVAS.width, 2);

  // Outer cage perimeter curb around pitch + goal aprons
  const cageLeft = 64;
  const cageRight = CANVAS.width - 64;
  const cageTop = 144;
  const cageBottom = 644;

  ctx.strokeStyle = '#2d3c57';
  ctx.lineWidth = 3;
  ctx.strokeRect(cageLeft, cageTop, cageRight - cageLeft, cageBottom - cageTop);

  // Top chain-link fence wire mesh (subtle cross-hatching above top boards, never covering pitch)
  ctx.save();
  ctx.beginPath();
  ctx.rect(cageLeft, 114, cageRight - cageLeft, 34);
  ctx.clip();
  ctx.strokeStyle = 'rgba(170, 195, 230, 0.14)';
  ctx.lineWidth = 1;
  for (let x = cageLeft - 40; x < cageRight + 40; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 114);
    ctx.lineTo(x + 34, 148);
    ctx.moveTo(x + 34, 114);
    ctx.lineTo(x, 148);
    ctx.stroke();
  }
  ctx.restore();

  // Top steel rail & fence posts
  ctx.strokeStyle = '#475b7d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cageLeft, 114);
  ctx.lineTo(cageRight, 114);
  ctx.stroke();

  ctx.fillStyle = '#334461';
  for (let px = cageLeft; px <= cageRight; px += 116) {
    ctx.fillRect(px - 2, 112, 4, 38);
  }

  // Side cage chain-link strips (strictly outside goal areas so goals remain crystal clear)
  const drawSideMesh = (sx, w) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, cageTop, w, GOAL.topY - cageTop - 8);
    ctx.rect(sx, GOAL.bottomY + 8, w, cageBottom - GOAL.bottomY - 8);
    ctx.clip();
    ctx.strokeStyle = 'rgba(160, 185, 220, 0.11)';
    ctx.lineWidth = 1;
    for (let y = cageTop - 20; y < cageBottom + 20; y += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + w, y + w);
      ctx.moveTo(sx + w, y);
      ctx.lineTo(sx, y + w);
      ctx.stroke();
    }
    ctx.restore();
  };
  drawSideMesh(cageLeft, 16);
  drawSideMesh(cageRight - 16, 16);

  // Team substitute benches along lower touchline apron
  drawBench(ctx, 186, 646, 164, 24, '#e63946', '红坊替补席');
  drawBench(ctx, 930, 646, 164, 24, '#1d78f2', '蓝巷替补席');
}

function drawBench(ctx, x, y, w, h, teamColor, label) {
  ctx.fillStyle = '#1b2436';
  drawRoundedRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = '#334566';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing team LED accent strip along top edge
  ctx.fillStyle = teamColor;
  ctx.fillRect(x + 4, y + 2, w - 8, 3);

  // Seated bench slats & label
  ctx.fillStyle = 'rgba(220, 232, 250, 0.65)';
  ctx.font = 'bold 10px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 2);
}

function drawFloodlightTowers(ctx) {
  const towers = [
    { baseX: 112, baseY: 148, headX: 118, headY: 52, dir: 1 },
    { baseX: 1168, baseY: 148, headX: 1162, headY: 52, dir: -1 },
  ];

  for (const tw of towers) {
    // Steel pole
    ctx.strokeStyle = '#53688a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tw.baseX, tw.baseY);
    ctx.lineTo(tw.headX, tw.headY);
    ctx.stroke();

    // Cross brace
    ctx.strokeStyle = '#738bb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tw.headX - 18, tw.headY);
    ctx.lineTo(tw.headX + 18, tw.headY);
    ctx.stroke();

    // Lamp housing
    ctx.fillStyle = '#1d273b';
    drawRoundedRect(ctx, tw.headX - 20, tw.headY - 12, 40, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#8da4c7';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Glowing LED / halide lamp bank bulbs
    for (let i = 0; i < 4; i++) {
      const bx = tw.headX - 14 + i * 9.3;
      const by = tw.headY - 5;
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Lower corner floodlight bollards
  const lowerPosts = [
    { x: 96, y: 644 },
    { x: 1184, y: 644 },
  ];
  for (const p of lowerPosts) {
    ctx.fillStyle = '#2f3f5c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe8a3';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawEnvironmentBack(ctx, state) {
  const t = state?.time || 0;
  drawSkyAndHorizon(ctx, t);
  drawSkyline(ctx, t);
  drawLaundryLines(ctx, t);
  drawCourtApronAndCage(ctx);
  drawNightMarketStalls(ctx, t);
  drawFloodlightTowers(ctx);
}

export function drawFloodlightGlow(ctx, state) {
  const t = state?.time || 0;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Volumetric golden-white cones from top-left and top-right floodlights
  const drawBeam = (ox, oy, tx1, ty1, tx2, ty2, intensity) => {
    const grad = ctx.createRadialGradient(ox, oy, 8, ox, oy, 560);
    grad.addColorStop(0, `rgba(255, 240, 195, ${intensity})`);
    grad.addColorStop(0.28, `rgba(255, 218, 138, ${intensity * 0.42})`);
    grad.addColorStop(0.7, `rgba(255, 198, 102, ${intensity * 0.1})`);
    grad.addColorStop(1, 'rgba(255, 198, 102, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tx1, ty1);
    ctx.lineTo(tx2, ty2);
    ctx.closePath();
    ctx.fill();
  };

  drawBeam(118, 52, 560, 175, 210, 580, 0.15);
  drawBeam(1162, 52, 1070, 580, 720, 175, 0.15);

  // Subtle upward beams from lower corner floodlights
  drawBeam(96, 644, 180, 290, 500, 620, 0.08);
  drawBeam(1184, 644, 780, 620, 1100, 290, 0.08);

  // Star-burst halos around the top floodlight banks
  const lamps = [
    { x: 118, y: 50 },
    { x: 1162, y: 50 },
  ];
  for (const lamp of lamps) {
    const pulse = 1 + 0.04 * Math.sin(t * 3.1 + lamp.x);
    const halo = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 68 * pulse);
    halo.addColorStop(0, 'rgba(255, 250, 224, 0.85)');
    halo.addColorStop(0.22, 'rgba(255, 224, 140, 0.42)');
    halo.addColorStop(0.6, 'rgba(255, 180, 80, 0.1)');
    halo.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 68 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp cross flare rays
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lamp.x - 36, lamp.y);
    ctx.lineTo(lamp.x + 36, lamp.y);
    ctx.moveTo(lamp.x, lamp.y - 22);
    ctx.lineTo(lamp.x, lamp.y + 22);
    ctx.stroke();
  }

  // Subtle floating warm dust motes catching the floodlight beams near corners
  for (let i = 0; i < 14; i++) {
    const isLeft = i < 7;
    const base = isLeft ? 130 + i * 38 : 920 + (i - 7) * 38;
    const mx = base + Math.sin(t * 0.7 + i * 2.1) * 14;
    const my = 150 + ((i * 53 + t * 8) % 130);
    const alpha = 0.14 + 0.12 * Math.sin(t * 2.4 + i);
    ctx.fillStyle = `rgba(255, 236, 179, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
