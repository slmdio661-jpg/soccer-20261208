import { PITCH } from './config.js';

function getOrderedTeam(state, team) {
  const list = (state.players || []).filter((p) => p.team === team);
  const gk = list.find((p) => p.role === 'GK') || list[0];
  const rest = list.filter((p) => p !== gk);
  const mid = rest.find((p) => p.role === 'MID' || p.number === 7 || p.number === 8) || rest[2] || rest[0];
  const fwd = rest.find((p) => p.role === 'FWD' || p.number === 9 || p.number === 10) || rest[3] || rest[1];
  const defs = rest.filter((p) => p !== mid && p !== fwd);
  return {
    gk,
    def1: defs[0] || rest[0],
    def2: defs[1] || rest[1],
    mid,
    fwd,
  };
}

function resetPlayerTransient(p) {
  p.vx = 0;
  p.vy = 0;
  p.sprinting = false;
  p.isControlled = false;
  p.animPhase = 0;
  p.kickTimer = 0;
  p.tackleTimer = 0;
  p.staggerTimer = 0;
  p.diveDir = 0;
  p.diveTimer = 0;
  p.celebrateTimer = 0;
  p.afterimages = [];
  p.maxStamina = p.maxStamina || 100;
  p.stamina = p.maxStamina;
}

function placePlayer(p, x, y, facing, extras = {}) {
  if (!p) return;
  resetPlayerTransient(p);
  p.x = x;
  p.y = y;
  p.facing = facing;
  Object.assign(p, extras);
}

function buildCurvedTrail(x0, y0, z0, x1, y1, z1, ctrlX, ctrlY, ctrlZ, steps = 14) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const inv = 1 - u;
    pts.push({
      x: inv * inv * x0 + 2 * inv * u * ctrlX + u * u * x1,
      y: inv * inv * y0 + 2 * inv * u * ctrlY + u * u * y1,
      z: inv * inv * z0 + 2 * inv * u * ctrlZ + u * u * z1,
    });
  }
  return pts;
}

function makeAfterimages(x, y, dx, dy, facing, count = 4) {
  const arr = [];
  for (let i = count; i >= 1; i--) {
    arr.push({
      x: x - dx * i * 11,
      y: y - dy * i * 11,
      facing,
      alpha: 1 - i / (count + 1.2),
    });
  }
  return arr;
}

function seedConfetti(rng) {
  const rand =
    rng && typeof rng.next === 'function'
      ? () => rng.next()
      : typeof rng === 'function'
        ? rng
        : (() => {
            let s = 20261208;
            return () => {
              s = (s * 1664525 + 1013904223) >>> 0;
              return s / 4294967296;
            };
          })();

  const colors = ['#ffd166', '#ff4d5a', '#38bdf8', '#ffe8a3', '#ffffff', '#f97316'];
  const particles = [];

  // Perimeter celebratory confetti & golden lantern sparks (kept clear of center card)
  for (let i = 0; i < 64; i++) {
    let px = 90 + rand() * 1100;
    let py = 128 + rand() * 520;
    if (px > 400 && px < 880 && py > 224 && py < 502) {
      py = i % 2 === 0 ? 132 + rand() * 82 : 512 + rand() * 135;
    }
    particles.push({
      kind: i % 4 === 0 ? 'spark' : 'confetti',
      x: px,
      y: py,
      vx: (rand() - 0.5) * 30,
      vy: 15 + rand() * 30,
      size: i % 4 === 0 ? 2.4 + rand() * 2 : 3.5 + rand() * 2.5,
      color: colors[i % colors.length],
      rot: rand() * Math.PI * 2,
      vrot: (rand() - 0.5) * 8,
      alpha: 0.88,
      life: 1.5,
      maxLife: 2.0,
    });
  }
  return particles;
}

export function applyShotPreset(state, shotName, rng) {
  const red = getOrderedTeam(state, 'red');
  const blue = getOrderedTeam(state, 'blue');

  // Common clean resets
  state.shotMode = shotName || 'kickoff';
  state.paused = false;
  state.netRipple = { left: 0, right: 0, hitY: PITCH.cy };
  state.charge = { active: false, type: 'shot', power: 0 };
  state.aim = { x: PITCH.cx + 120, y: PITCH.cy, active: false };
  state.commentary = { text: '', subtext: '', timer: 0, tone: 'info' };
  state.particles = [];
  state.mvp = null;
  state.crowdWave = 0.2;
  state.crowdPhase = 0;
  state.ball.passGuide = null;
  state.ball.trail = [];
  state.ball.ownerId = null;
  state.ball.shotType = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.z = 0;

  if (shotName === 'kickoff') {
    state.phase = 'kickoff';
    state.half = 1;
    state.halfDuration = 120;
    state.clock = 120;
    state.elapsedTotal = 0;
    state.score = { red: 0, blue: 0 };
    state.time = 4.2;
    state.crowdWave = 0.22;

    // Symmetrical 5v5 night-cage kickoff formation
    placePlayer(red.gk, 178, 396, 0);
    placePlayer(red.def1, 342, 314, 0.14);
    placePlayer(red.def2, 342, 478, -0.14);
    placePlayer(red.mid, 554, 336, 0.36, { isControlled: true });
    placePlayer(red.fwd, 610, 396, 0);

    placePlayer(blue.gk, 1102, 396, Math.PI);
    placePlayer(blue.def1, 938, 314, Math.PI - 0.14);
    placePlayer(blue.def2, 938, 478, Math.PI + 0.14);
    placePlayer(blue.mid, 744, 336, Math.PI - 0.32);
    placePlayer(blue.fwd, 728, 444, Math.PI + 0.32);

    if (red.mid) {
      state.controlledId = red.mid.id;
      red.mid.isControlled = true;
    }

    state.ball.x = PITCH.cx;
    state.ball.y = PITCH.cy;
    state.ball.z = 0;
    state.ball.spin = 0.4;
    state.aim = { x: PITCH.cx + 90, y: PITCH.cy, active: true };
    return state;
  }

  if (shotName === 'buildup') {
    state.phase = 'playing';
    state.half = 1;
    state.halfDuration = 120;
    state.clock = 48;
    state.elapsedTotal = 72;
    state.score = { red: 1, blue: 1 };
    state.time = 12.6;
    state.crowdWave = 0.35;

    // Red #7 林燃 releasing diagonal through-ball to sprinting Red #9 阿明!
    placePlayer(red.gk, 186, 396, 0);
    placePlayer(red.def1, 434, 344, 0.12, { vx: 72, vy: -12, animPhase: 1.4, stamina: 84 });
    placePlayer(red.def2, 694, 520, -0.18, { vx: 135, vy: -24, animPhase: 3.1, stamina: 76 });
    placePlayer(red.mid, 592, 444, -0.62, {
      isControlled: true,
      vx: 92,
      vy: -56,
      animPhase: 2.3,
      kickTimer: 0.24,
      stamina: 64,
    });
    placePlayer(red.fwd, 832, 272, -0.14, {
      vx: 225,
      vy: -32,
      sprinting: true,
      animPhase: 4.5,
      stamina: 56,
      afterimages: makeAfterimages(832, 272, 0.96, -0.22, -0.14, 4),
    });

    placePlayer(blue.gk, 1094, 382, Math.PI + 0.12);
    placePlayer(blue.def1, 872, 342, -1.95, {
      vx: -38,
      vy: -130,
      sprinting: true,
      animPhase: 1.8,
      stamina: 68,
      afterimages: makeAfterimages(872, 342, -0.25, -0.95, -1.95, 3),
    });
    placePlayer(blue.def2, 648, 434, 2.85, { vx: -115, vy: 28, animPhase: 2.7, stamina: 72 });
    placePlayer(blue.mid, 758, 392, -0.82, { vx: 110, vy: -118, animPhase: 3.8, stamina: 62 });
    placePlayer(blue.fwd, 534, 318, 0.48, { vx: 80, vy: 36, animPhase: 0.9, stamina: 88 });

    if (red.mid) state.controlledId = red.mid.id;

    state.aim = { x: 894, y: 256, active: true };
    state.charge = { active: false, type: 'pass', power: 0 };

    // Ball mid-pass with glowing curved through-ball trajectory & pulsing target ring
    state.ball.x = 736;
    state.ball.y = 342;
    state.ball.z = 7;
    state.ball.vx = 365;
    state.ball.vy = -225;
    state.ball.spin = 4.2;
    state.ball.shotType = 'through';
    state.ball.trail = buildCurvedTrail(602, 436, 2, 736, 342, 7, 666, 378, 9, 10);
    state.ball.passGuide = {
      type: 'through',
      fromX: 598,
      fromY: 440,
      toX: 894,
      toY: 258,
      curve: -20,
      alpha: 0.94,
    };

    state.particles = [
      { kind: 'ring', x: 600, y: 440, size: 12, color: '#67e8f9', life: 0.35, maxLife: 0.5, alpha: 0.8 },
      { kind: 'spark', x: 616, y: 428, size: 2.8, color: '#ffe066', life: 0.4, maxLife: 0.5, alpha: 0.9 },
      { kind: 'spark', x: 634, y: 414, size: 2.2, color: '#67e8f9', life: 0.4, maxLife: 0.5, alpha: 0.85 },
      { kind: 'dust', x: 814, y: 280, size: 5.5, color: 'rgba(226, 232, 240, 0.5)', life: 0.35, maxLife: 0.5, alpha: 0.7 },
    ];

    state.commentary = {
      text: '手术刀直塞！',
      subtext: '7号林燃精准斜传撕开蓝巷防线',
      timer: 3.0,
      tone: 'pass',
    };
    return state;
  }

  if (shotName === 'shot') {
    state.phase = 'playing';
    state.half = 2;
    state.halfDuration = 120;
    state.clock = 38;
    state.elapsedTotal = 202;
    state.score = { red: 2, blue: 1 };
    state.time = 26.4;
    state.crowdWave = 0.88;

    // Dramatic curling top-corner rising shot & diving keeper!
    placePlayer(red.gk, 188, 396, 0);
    placePlayer(red.def1, 516, 408, 0.05, { stamina: 76 });
    placePlayer(red.def2, 842, 526, -0.58, { vx: 110, vy: -45, animPhase: 3.4, stamina: 65 });
    placePlayer(red.mid, 784, 330, 0.14, { vx: 80, vy: 12, animPhase: 2.1, stamina: 60 });
    placePlayer(red.fwd, 908, 452, -0.48, {
      isControlled: true,
      vx: 55,
      vy: -20,
      kickTimer: 0.32,
      animPhase: 1.9,
      stamina: 52,
      afterimages: makeAfterimages(908, 452, 0.88, -0.42, -0.48, 3),
    });

    // Blue GK #1 吴涛 mid-air outstretched dive toward upper-right corner!
    placePlayer(blue.gk, 1114, 392, Math.PI, {
      diveDir: -1,
      diveTimer: 0.45,
      stamina: 78,
    });
    placePlayer(blue.def1, 968, 434, 2.75, {
      tackleTimer: 0.25,
      vx: -90,
      vy: 28,
      stamina: 58,
    });
    placePlayer(blue.def2, 928, 344, 0.35, { vx: 70, vy: 22, animPhase: 1.5, stamina: 64 });
    placePlayer(blue.mid, 772, 462, 0.08, { vx: 145, vy: -14, animPhase: 4.1, stamina: 54 });
    placePlayer(blue.fwd, 624, 362, 0.18, { vx: 65, vy: 12, animPhase: 0.7, stamina: 74 });

    if (red.fwd) state.controlledId = red.fwd.id;

    state.aim = { x: 1152, y: 342, active: true };
    state.charge = { active: true, type: 'shot', power: 0.92 };

    // Soaring 3D rising curling ball headed for top-right corner
    state.ball.x = 1076;
    state.ball.y = 362;
    state.ball.z = 54;
    state.ball.vx = 620;
    state.ball.vy = -215;
    state.ball.vz = 95;
    state.ball.spin = 11.4;
    state.ball.shotType = 'shot';
    state.ball.trail = buildCurvedTrail(918, 446, 4, 1076, 362, 54, 1006, 428, 34, 16);

    state.particles = [
      { kind: 'ring', x: 916, y: 448, size: 15, color: '#ffb703', life: 0.32, maxLife: 0.5, alpha: 0.9 },
      { kind: 'spark', x: 952, y: 432, size: 3.6, color: '#ffe066', life: 0.45, maxLife: 0.5, alpha: 0.95 },
      { kind: 'spark', x: 988, y: 416, size: 3.2, color: '#ff9f1c', life: 0.42, maxLife: 0.5, alpha: 0.9 },
      { kind: 'spark', x: 1024, y: 392, size: 3.5, color: '#ffffff', life: 0.45, maxLife: 0.5, alpha: 0.92 },
      { kind: 'spark', x: 1054, y: 372, size: 3.0, color: '#ffd166', life: 0.45, maxLife: 0.5, alpha: 0.95 },
      { kind: 'dust', x: 1114, y: 414, size: 9, color: 'rgba(226, 232, 240, 0.55)', life: 0.4, maxLife: 0.5, alpha: 0.75 },
      { kind: 'dust', x: 1106, y: 424, size: 7, color: 'rgba(203, 213, 225, 0.48)', life: 0.35, maxLife: 0.5, alpha: 0.65 },
      { kind: 'dust', x: 974, y: 442, size: 6.5, color: 'rgba(226, 232, 240, 0.45)', life: 0.35, maxLife: 0.5, alpha: 0.6 },
    ];

    state.commentary = {
      text: '世界波轰门！',
      subtext: '9号阿明弧线爆射直挂死角',
      timer: 3.2,
      tone: 'shot',
    };
    return state;
  }

  // 'fulltime' (终场结果)
  state.phase = 'fulltime';
  state.half = 2;
  state.halfDuration = 120;
  state.clock = 0;
  state.elapsedTotal = 240;
  state.score = { red: 3, blue: 2 };
  state.time = 40.8;
  state.crowdWave = 1.0;
  state.netRipple = { left: 0, right: 0.38, hitY: 362 };

  // Celebratory Red players & Blue players cleanly flanking the compact central card (x: 414..866, y: 236..488)
  placePlayer(red.gk, 224, 396, 0, { celebrateTimer: 6.0 });
  placePlayer(red.def1, 328, 336, 0.25, { celebrateTimer: 6.0 });
  placePlayer(red.def2, 932, 468, -2.5, { celebrateTimer: 6.0 });
  placePlayer(red.mid, 342, 464, -0.2, { isControlled: true, celebrateTimer: 6.0 });
  placePlayer(red.fwd, 948, 356, 2.7, { celebrateTimer: 6.0 });

  placePlayer(blue.gk, 1074, 396, Math.PI, { stamina: 42 });
  placePlayer(blue.def1, 998, 286, 2.4, { stamina: 36 });
  placePlayer(blue.def2, 982, 532, -2.3, { stamina: 38 });
  placePlayer(blue.mid, 362, 558, 0.3, { stamina: 40 });
  placePlayer(blue.fwd, 296, 256, 0.6, { stamina: 44 });

  if (red.mid) state.controlledId = red.mid.id;

  // Match ball resting clearly in open green turf BELOW the full-time card!
  state.ball.x = PITCH.cx;
  state.ball.y = 566;
  state.ball.z = 0;
  state.ball.spin = 1.2;

  state.goalEvents = [
    { team: 'red', scorerNumber: 7, scorerName: '林燃', assisterName: '阿明', minuteText: '00:46' },
    { team: 'blue', scorerNumber: 10, scorerName: '高远', assisterName: '许枫', minuteText: '01:08' },
    { team: 'red', scorerNumber: 9, scorerName: '阿明', assisterName: '林燃', minuteText: '02:19' },
    { team: 'blue', scorerNumber: 8, scorerName: '许枫', assisterName: '高远', minuteText: '03:04' },
    { team: 'red', scorerNumber: 9, scorerName: '阿明', assisterName: '林燃', minuteText: '03:41' },
  ];

  state.stats = {
    red: { shots: 11, onTarget: 7, passes: 34, steals: 9, possession: 54 },
    blue: { shots: 8, onTarget: 5, passes: 29, steals: 7, possession: 46 },
  };

  state.mvp = {
    name: '林燃',
    number: 7,
    team: 'red',
    reason: '1球2助 · 组织核心',
  };

  state.particles = seedConfetti(rng);
  return state;
}
