/**
 * Shared constants, pitch geometry, physics tuning, and 5-a-side rosters
 * for "灯光球场五人制：红坊 vs 蓝巷".
 */

export const CANVAS = { width: 1280, height: 720 };

export const PITCH = { x: 130, y: 162, w: 1020, h: 468, cx: 640, cy: 396 };

export const GOAL = { depth: 46, width: 152, height: 68, topY: 320, bottomY: 472 };

export const PENALTY = { w: 148, h: 260, topY: 266, bottomY: 526, spotOffset: 112 };

export const MATCH_RULES = {
  halfDuration: 120,
  goalPauseSec: 2.3,
  halftimePauseSec: 2.6,
  maxPenalties: 5,
};

export const PHYSICS = {
  ballRadius: 8.5,
  playerRadius: 15,
  gravity: 780,
  groundFriction: 0.985,
  airDrag: 0.996,
  bounceRestitution: 0.62,
  cageRestitution: 0.72,
  magnusFactor: 0.0022,
  baseSpeed: 218,
  sprintSpeed: 312,
  tiredSpeed: 154,
  dribbleSpeedFactor: 0.91,
  staminaDrainPerSec: 34,
  staminaRegenPerSec: 17,
  tiredThreshold: 22,
  passBaseSpeed: 470,
  throughBaseSpeed: 560,
  shotMinSpeed: 540,
  shotMaxSpeed: 840,
  shotRiseMin: 185,
  shotRiseMax: 335,
  tackleRange: 34,
  tackleCooldown: 0.85,
};

export const TEAMS = {
  red: {
    id: 'red',
    name: '红坊',
    fullName: '红坊队',
    badge: '红',
    primary: '#e63946',
    secondary: '#ffd166',
    shorts: '#4a0e17',
    gkPrimary: '#f4a261',
    gkSecondary: '#2b2d42',
  },
  blue: {
    id: 'blue',
    name: '蓝巷',
    fullName: '蓝巷队',
    badge: '蓝',
    primary: '#1d78f2',
    secondary: '#e8f4ff',
    shorts: '#0d234a',
    gkPrimary: '#2ec4b6',
    gkSecondary: '#0b2027',
  },
};

export const ROSTERS = {
  red: [
    { role: 'GK', number: 1, name: '陈稳', relX: 0.055, relY: 0.50 },
    { role: 'DEF', number: 4, name: '赵铁', relX: 0.24, relY: 0.30 },
    { role: 'DEF', number: 5, name: '周磊', relX: 0.24, relY: 0.70 },
    { role: 'MID', number: 7, name: '林燃', relX: 0.41, relY: 0.38 },
    { role: 'FWD', number: 9, name: '阿明', relX: 0.46, relY: 0.62 },
  ],
  blue: [
    { role: 'GK', number: 1, name: '吴涛', relX: 0.945, relY: 0.50 },
    { role: 'DEF', number: 3, name: '孙航', relX: 0.76, relY: 0.30 },
    { role: 'DEF', number: 6, name: '郑凯', relX: 0.76, relY: 0.70 },
    { role: 'MID', number: 8, name: '许枫', relX: 0.59, relY: 0.38 },
    { role: 'FWD', number: 10, name: '高远', relX: 0.54, relY: 0.62 },
  ],
};
