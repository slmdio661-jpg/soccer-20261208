import { CANVAS, TEAMS } from './config.js';

const FONT_UI = '"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif';
const FONT_NUM = '"JetBrains Mono", "SFMono-Regular", "Consolas", "Arial", monospace';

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

function formatClock(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function getDisplayClock(state) {
  if (!state) return '00:00';
  if (state.phase === 'kickoff' && (state.half || 1) === 1 && !(state.elapsedTotal > 0)) {
    return '00:00';
  }
  if (typeof state.elapsedTotal === 'number' && !Number.isNaN(state.elapsedTotal)) {
    return formatClock(state.elapsedTotal);
  }
  const halfDur = state.halfDuration || 120;
  const half = state.half || 1;
  const rem = typeof state.clock === 'number' ? state.clock : halfDur;
  const elapsed = (half - 1) * halfDur + Math.max(0, halfDur - rem);
  return formatClock(elapsed);
}

function getPhaseLabel(state) {
  const phase = state?.phase || 'kickoff';
  if (phase === 'fulltime') return '终场';
  if (phase === 'halftime') return '中场';
  if (phase === 'golden_goal') return '金球加时';
  if (phase === 'penalties') return '点球决战';
  return (state?.half || 1) >= 2 ? '下半场' : '上半场';
}

function drawBroadcastScoreboard(ctx, state) {
  const w = 484;
  const h = 54;
  const x = (CANVAS.width - w) / 2;
  const y = 11;

  const scoreRed = state?.score?.red ?? 0;
  const scoreBlue = state?.score?.blue ?? 0;
  const phaseLabel = getPhaseLabel(state);
  const clockStr = getDisplayClock(state);

  ctx.save();
  // Soft drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;

  // Main obsidian glass housing
  const bgGrad = ctx.createLinearGradient(x, y, x, y + h);
  bgGrad.addColorStop(0, 'rgba(15, 24, 44, 0.96)');
  bgGrad.addColorStop(1, 'rgba(8, 13, 26, 0.96)');
  ctx.fillStyle = bgGrad;
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Gold outer trim
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Team accent color strips along left & right wings
  ctx.save();
  drawRoundedRect(ctx, x + 1, y + 1, w - 2, h - 2, 11);
  ctx.clip();

  const redWing = ctx.createLinearGradient(x, y, x + 178, y);
  redWing.addColorStop(0, 'rgba(230, 57, 70, 0.42)');
  redWing.addColorStop(1, 'rgba(230, 57, 70, 0.04)');
  ctx.fillStyle = redWing;
  ctx.fillRect(x, y, 178, h);

  const blueWing = ctx.createLinearGradient(x + w, y, x + w - 178, y);
  blueWing.addColorStop(0, 'rgba(29, 120, 242, 0.42)');
  blueWing.addColorStop(1, 'rgba(29, 120, 242, 0.04)');
  ctx.fillStyle = blueWing;
  ctx.fillRect(x + w - 178, y, 178, h);

  // Top subtle specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(x, y, w, h * 0.45);
  ctx.restore();

  // Left Team Shield Badge ("红")
  const badgeR = 16;
  const redBadgeX = x + 28;
  const badgeY = y + h / 2;
  ctx.fillStyle = TEAMS.red.primary;
  ctx.beginPath();
  ctx.arc(redBadgeX, badgeY, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = TEAMS.red.secondary;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 15px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS.red.badge, redBadgeX, badgeY + 0.5);

  // Left Team Name
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 19px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.red.name, redBadgeX + 24, badgeY + 1);

  // Left Score Digit
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 32px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(scoreRed), x + 150, badgeY + 1);

  // Center Clock Pod
  const podW = 136;
  const podH = 44;
  const podX = CANVAS.width / 2 - podW / 2;
  const podY = y + 5;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.92)';
  drawRoundedRect(ctx, podX, podY, podW, podH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Half / Phase label
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 11px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(phaseLabel, CANVAS.width / 2, podY + 12);

  // Glowing Monospace Match Clock
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 22px ${FONT_NUM}`;
  ctx.fillText(clockStr, CANVAS.width / 2, podY + 31);

  // Right Score Digit
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 32px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(scoreBlue), x + w - 150, badgeY + 1);

  // Right Team Name
  const blueBadgeX = x + w - 28;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 19px ${FONT_UI}`;
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.blue.name, blueBadgeX - 24, badgeY + 1);

  // Right Team Shield Badge ("蓝")
  ctx.fillStyle = TEAMS.blue.primary;
  ctx.beginPath();
  ctx.arc(blueBadgeX, badgeY, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = TEAMS.blue.secondary;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 15px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText(TEAMS.blue.badge, blueBadgeX, badgeY + 0.5);

  // Penalty shootout sub-pill when active
  if (state?.phase === 'penalties' && state?.penaltyScore) {
    const pText = `点球  ${state.penaltyScore.red} - ${state.penaltyScore.blue}`;
    ctx.fillStyle = 'rgba(15, 24, 44, 0.92)';
    drawRoundedRect(ctx, CANVAS.width / 2 - 64, y + h + 4, 128, 20, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffe8a3';
    ctx.font = `bold 11px ${FONT_UI}`;
    ctx.fillText(pText, CANVAS.width / 2, y + h + 14.5);
  }

  ctx.restore();
}

function drawBottomTacticalBar(ctx, state) {
  const barX = 18;
  const barY = 684;
  const barW = CANVAS.width - 36;
  const barH = 30;

  ctx.save();
  ctx.fillStyle = 'rgba(9, 15, 28, 0.92)';
  drawRoundedRect(ctx, barX, barY, barW, barH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const players = state?.players || [];
  const active = players.find((p) => p.isControlled || p.id === state?.controlledId) || players.find((p) => p.team === 'red' && p.role !== 'GK');

  // Active player pill
  const tagX = barX + 10;
  const tagY = barY + 5;
  ctx.fillStyle = TEAMS.red.primary;
  drawRoundedRect(ctx, tagX, tagY, 20, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 11px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(active?.number ?? 7), tagX + 10, tagY + 10.5);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 12.5px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillText(active?.name || '林燃', tagX + 27, barY + barH / 2 + 0.5);

  // Stamina Gauge
  const maxStam = active?.maxStamina || 100;
  const stamRatio = Math.max(0, Math.min(1, (active?.stamina ?? maxStam) / maxStam));
  const stamLabelX = barX + 102;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `bold 11px ${FONT_UI}`;
  ctx.fillText('体力', stamLabelX, barY + barH / 2 + 0.5);

  const gX = stamLabelX + 30;
  const gY = barY + 10;
  const gW = 112;
  const gH = 10;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  drawRoundedRect(ctx, gX, gY, gW, gH, 5);
  ctx.fill();

  const stamGrad = ctx.createLinearGradient(gX, 0, gX + gW, 0);
  if (stamRatio > 0.45) {
    stamGrad.addColorStop(0, '#10b981');
    stamGrad.addColorStop(1, '#34d399');
  } else if (stamRatio > 0.22) {
    stamGrad.addColorStop(0, '#d97706');
    stamGrad.addColorStop(1, '#fbbf24');
  } else {
    stamGrad.addColorStop(0, '#dc2626');
    stamGrad.addColorStop(1, '#f87171');
  }
  ctx.fillStyle = stamGrad;
  if (stamRatio > 0.01) {
    drawRoundedRect(ctx, gX, gY, Math.max(8, gW * stamRatio), gH, 5);
    ctx.fill();
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `bold 11px ${FONT_NUM}`;
  ctx.fillText(`${Math.round(stamRatio * 100)}%`, gX + gW + 8, barY + barH / 2 + 0.5);

  // Power Gauge
  const powLabelX = gX + gW + 52;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `bold 11px ${FONT_UI}`;
  ctx.fillText('蓄力', powLabelX, barY + barH / 2 + 0.5);

  const pX = powLabelX + 30;
  const pW = 86;
  const power = state?.charge?.active ? Math.max(0, Math.min(1, state.charge.power || 0)) : 0;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  drawRoundedRect(ctx, pX, gY, pW, gH, 5);
  ctx.fill();

  if (power > 0.01) {
    const pGrad = ctx.createLinearGradient(pX, 0, pX + pW, 0);
    pGrad.addColorStop(0, '#38bdf8');
    pGrad.addColorStop(0.55, '#fbbf24');
    pGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = pGrad;
    drawRoundedRect(ctx, pX, gY, Math.max(8, pW * power), gH, 5);
    ctx.fill();
  }

  // Right-aligned crisp single-line control legend
  const controls = 'WASD/方向 移动  ·  Shift 冲刺  ·  左键/J 传球  ·  右键/K 直塞  ·  长按/L 射门  ·  Q 切人  ·  T 拼抢';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.88)';
  ctx.font = `11.5px ${FONT_UI}`;
  ctx.textAlign = 'right';
  ctx.fillText(controls, barX + barW - 14, barY + barH / 2 + 0.5);

  ctx.restore();
}

function drawKickoffBanner(ctx, state) {
  const t = state?.time || 0;
  const pulse = 0.86 + 0.14 * Math.sin(t * 4);
  const w = 446;
  const h = 30;
  const x = (CANVAS.width - w) / 2;
  const y = 73;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(11, 19, 34, 0.88)';
  drawRoundedRect(ctx, x, y, w, h, 15);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = `rgba(255, 209, 102, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffe8a3';
  ctx.font = `bold 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('灯光球场五人制：红坊 vs 蓝巷   ·   按 空格 / 回车 开球', CANVAS.width / 2, y + h / 2 + 0.5);
  ctx.restore();
}

function drawHalftimeCard(ctx, state) {
  const w = 360;
  const h = 128;
  const x = (CANVAS.width - w) / 2;
  const y = 330;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgba(10, 17, 32, 0.92)';
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 16px ${FONT_UI}`;
  ctx.fillText('中场休息 · 半场战报', CANVAS.width / 2, y + 26);

  const sr = state?.score?.red ?? 0;
  const sb = state?.score?.blue ?? 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 24px ${FONT_UI}`;
  ctx.fillText(`红坊  ${sr}  –  ${sb}  蓝巷`, CANVAS.width / 2, y + 60);

  const stR = state?.stats?.red || { shots: 0, passes: 0 };
  const stB = state?.stats?.blue || { shots: 0, passes: 0 };
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `12px ${FONT_UI}`;
  ctx.fillText(`射门 ${stR.shots} : ${stB.shots}    |    传球 ${stR.passes} : ${stB.passes}`, CANVAS.width / 2, y + 88);

  ctx.fillStyle = '#ffe8a3';
  ctx.font = `bold 12px ${FONT_UI}`;
  ctx.fillText('按 空格 / 回车 进入下半场', CANVAS.width / 2, y + 110);
  ctx.restore();
}

function drawFulltimeCard(ctx, state) {
  // Compact translucent dark-glass card cleanly centered in middle third
  // Leaves BOTH left & right goals, players, the ball at y=566, and top scoreboard 100% unobstructed!
  const w = 456;
  const h = 252;
  const x = (CANVAS.width - w) / 2;
  const y = 236;

  const sr = state?.score?.red ?? 0;
  const sb = state?.score?.blue ?? 0;
  const durStr = getDisplayClock(state);
  const redWins = sr > sb;
  const blueWins = sb > sr;
  const winnerText = redWins ? '红坊队获胜' : blueWins ? '蓝巷队获胜' : '握手言和';
  const winnerAccent = redWins ? '#ff6b6b' : blueWins ? '#60a5fa' : '#ffd166';

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;

  const cardGrad = ctx.createLinearGradient(x, y, x, y + h);
  cardGrad.addColorStop(0, 'rgba(13, 22, 42, 0.93)');
  cardGrad.addColorStop(1, 'rgba(8, 13, 26, 0.95)');
  ctx.fillStyle = cardGrad;
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.88)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top header ribbon
  ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
  drawRoundedRect(ctx, x + 8, y + 8, w - 16, 30, 8);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 14.5px ${FONT_UI}`;
  ctx.fillText(`终场哨响  ·  ${winnerText}`, CANVAS.width / 2, y + 23.5);

  // Score + duration hero line
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 26px ${FONT_UI}`;
  ctx.fillText(`红坊  ${sr}  –  ${sb}  蓝巷`, CANVAS.width / 2 - 42, y + 60);

  // Match duration pill
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  drawRoundedRect(ctx, x + w - 108, y + 48, 92, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe8a3';
  ctx.font = `bold 12px ${FONT_NUM}`;
  ctx.fillText(`用时 ${durStr}`, x + w - 62, y + 60.5);

  // Divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 82);
  ctx.lineTo(x + w - 18, y + 82);
  ctx.stroke();

  // Left column: Goal events (scorers & assists)
  const leftColX = x + 20;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 11.5px ${FONT_UI}`;
  ctx.fillText('进球与助攻', leftColX, y + 96);

  const events = (state?.goalEvents || []).slice(0, 5);
  ctx.font = `11.5px ${FONT_UI}`;
  if (events.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('双方严防死守，常规时间无进球', leftColX, y + 118);
  } else {
    events.forEach((ev, idx) => {
      const ey = y + 114 + idx * 18;
      const isR = ev.team === 'red';
      ctx.fillStyle = isR ? '#ff6b6b' : '#60a5fa';
      ctx.beginPath();
      ctx.arc(leftColX + 4, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();

      const minTxt = ev.minuteText || '';
      const assistTxt = ev.assisterName ? ` (助:${ev.assisterName})` : '';
      const line = `${minTxt} ${ev.scorerNumber ?? ''}号${ev.scorerName || ''}${assistTxt}`.trim();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(line, leftColX + 12, ey + 0.5);
    });
  }

  // Vertical divider between columns
  const midDivX = x + 244;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(midDivX, y + 88);
  ctx.lineTo(midDivX, y + 208);
  ctx.stroke();

  // Right column: Match Stats + MVP badge
  const rightColX = midDivX + 14;
  const rightColW = x + w - rightColX - 18;
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 11.5px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillText('全场技术统计', rightColX, y + 96);

  const stR = state?.stats?.red || { shots: 0, onTarget: 0, passes: 0, steals: 0, possession: 50 };
  const stB = state?.stats?.blue || { shots: 0, onTarget: 0, passes: 0, steals: 0, possession: 50 };
  const totalPoss = (stR.possession || 0) + (stB.possession || 0);
  const possR = totalPoss > 0 ? Math.round((stR.possession / totalPoss) * 100) : 50;
  const possB = 100 - possR;

  const statRows = [
    ['射门', stR.shots, stB.shots],
    ['传球', stR.passes, stB.passes],
    ['抢断', stR.steals, stB.steals],
    ['控球', `${possR}%`, `${possB}%`],
  ];

  statRows.forEach(([label, rv, bv], idx) => {
    const ry = y + 114 + idx * 16;
    ctx.fillStyle = '#ff8787';
    ctx.font = `bold 11.5px ${FONT_NUM}`;
    ctx.textAlign = 'left';
    ctx.fillText(String(rv), rightColX + 4, ry);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `11px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, rightColX + rightColW / 2, ry);

    ctx.fillStyle = '#74c0fc';
    ctx.font = `bold 11.5px ${FONT_NUM}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(bv), rightColX + rightColW - 4, ry);
  });

  // MVP Spotlight Box
  const mvp = state?.mvp;
  const mvpY = y + 174;
  ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
  drawRoundedRect(ctx, rightColX, mvpY, rightColW, 34, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 10.5px ${FONT_UI}`;
  ctx.fillText('★ 全场最佳 MVP', rightColX + 8, mvpY + 11);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11.5px ${FONT_UI}`;
  const mvpLabel = mvp
    ? `${mvp.number}号 ${mvp.name} · ${mvp.reason || '关键先生'}`
    : '7号 林燃 · 组织核心';
  ctx.fillText(mvpLabel, rightColX + 8, mvpY + 25);

  // Bottom restart button pill
  const btnW = 196;
  const btnH = 26;
  const btnX = CANVAS.width / 2 - btnW / 2;
  const btnY = y + h - 34;
  ctx.fillStyle = winnerAccent;
  drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 13);
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.font = `900 12.5px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('按 回车 / 空格 再来一局', CANVAS.width / 2, btnY + btnH / 2 + 0.5);

  ctx.restore();
}

function drawPauseBadge(ctx) {
  const w = 240;
  const h = 58;
  const x = (CANVAS.width - w) / 2;
  const y = 365;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 17, 32, 0.92)';
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 16px ${FONT_UI}`;
  ctx.fillText('比赛暂停', CANVAS.width / 2, y + 22);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `12px ${FONT_UI}`;
  ctx.fillText('按 P / Esc 继续比赛', CANVAS.width / 2, y + 43);
  ctx.restore();
}

export function drawHud(ctx, state) {
  drawBroadcastScoreboard(ctx, state);
  drawBottomTacticalBar(ctx, state);

  const phase = state?.phase;
  if (phase === 'kickoff') {
    drawKickoffBanner(ctx, state);
  } else if (phase === 'halftime') {
    drawHalftimeCard(ctx, state);
  } else if (phase === 'fulltime') {
    drawFulltimeCard(ctx, state);
  }

  if (state?.paused && phase !== 'fulltime') {
    drawPauseBadge(ctx);
  }
}
