// 秋山线 — 数值与调校。所有物理量使用 SI 单位，显示时再换算。

export const TRAIN = {
  massKg: 235_000,
  rotatingMassFactor: 1.06,
  lengthM: 100.0,
  carCount: 4,
  carLengthM: 24.6,
  carGapM: 0.7,
  widthM: 3.1,
  maxSpeedKmh: 160,
  maxSpeed: 160 / 3.6,
  powerW: 2_600_000,
  maxTractiveN: 190_000,
  tractionNotches: 8,
  brakeNotches: 7,
  // Davis 近似：R(v) = a + b v + c v² （N，整列车）
  resistance: { a: 4_200, b: 42, c: 4.2 },
  serviceBrakeDecel: 1.05,      // m/s²，满 7 档
  emergencyBrakeDecel: 1.5,     // m/s²
  tractionLagSec: 1.3,
  brakeBuildSec: 0.85,
  brakeReleaseSec: 1.55,
  emergencyBuildSec: 0.32,
  regenEfficiency: 0.55,
  wheelRadiusM: 0.46,
  brakePipeNormalKpa: 600,
  brakePipeServiceDropKpa: 170,
  brakeCylinderMaxKpa: 380,
  brakeCylinderEmergencyKpa: 450,
  minDwellSec: 8,
  maxDwellSec: 90,
};

export const ROUTE = {
  // [x, z, y]：环湖一圈，顺时针
  points: [
    [0, -1105, 12],
    [546, -962, 18],
    [988, -546, 22],
    [1144, -26, 16],
    [1014, 494, 8],
    [624, 884, 4],
    [78, 1118, 2],
    [-546, 1014, 6],
    [-988, 598, 12],
    [-1170, 52, 20],
    [-1066, -546, 24],
    [-598, -988, 16],
  ],
  stationDefs: [
    { key: 'qingchuan', name: '青川', en: 'QINGCHUAN', t: 0.025 },
    { key: 'chaba', name: '茶畑', en: 'CHABA', t: 0.145 },
    { key: 'yunling', name: '云岭', en: 'YUNLING', t: 0.285 },
    { key: 'hupan', name: '湖畔', en: 'HUPAN', t: 0.545 },
    { key: 'xiqiao', name: '溪桥', en: 'XIQIAO', t: 0.690 },
    { key: 'songgu', name: '松谷', en: 'SONGGU', t: 0.835 },
  ],
  baseLimitKmh: 120,
  stationApproachM: 520,      // 进站限速区起点（停车标之前）
  stationDepartureM: 180,     // 出站限速区终点（停车标之后）
  stationLimitKmh: 80,
  approachSignalBeforeM: 520,
  departureSignalAfterM: 28,
  platformBehindM: 116,
  platformAheadM: 16,
  stopZoneM: 45,
  targetAverageKmh: 72,
  scheduleDwellSec: 22,
  overspeedToleranceKmh: 2,
  overspeedPenaltyKmh: 5,
};

// 特色限速区（相对线路长度比例）
export const SPEED_FEATURES = [
  { key: 'curve-west', t: 0.420, halfM: 190, limitKmh: 80, label: '弯道限速' },
  { key: 'tunnel', t: 0.640, halfM: 105, limitKmh: 60, label: '隧道限速' },
  { key: 'curve-south', t: 0.905, halfM: 175, limitKmh: 70, label: '小半径曲线' },
];

export const TUNNEL = { t: 0.640, halfM: 105 };

export const TUNING = {
  camera: {
    cabEye: [0.28, 2.38, 2.62],
    fovBase: 62,
    fovSpeedGain: 7,
    maxYaw: 1.15,
    maxPitch: 0.62,
    lookSensitivity: 0.0024,
    swayGain: 1.0,
  },
  scoring: {
    stop: [
      { maxError: 0.5, score: 100, label: '完美停车' },
      { maxError: 2.0, score: 82, label: '停车精准' },
      { maxError: 5.0, score: 58, label: '停车良好' },
      { maxError: 12.0, score: 30, label: '停车偏差' },
      { maxError: 999, score: 8, label: '未对准停车标' },
    ],
    punctuality: [
      { maxDelta: 8, score: 100, label: '分秒不差' },
      { maxDelta: 20, score: 82, label: '准点' },
      { maxDelta: 40, score: 56, label: '稍有偏差' },
      { maxDelta: 80, score: 28, label: '晚点' },
      { maxDelta: 99999, score: 8, label: '严重晚点' },
    ],
    overspeedEventPenalty: 7,
    emergencyPenalty: 18,
    missedStopPenalty: 45,
    comfortGoodJerk: 0.9,
  },
  quality: {
    high: { dpr: 2, shadowMap: 2048, shadows: true, trees: 2000, antialias: true },
    balanced: { dpr: 1.5, shadowMap: 1024, shadows: true, trees: 1100, antialias: true },
    low: { dpr: 1, shadowMap: 0, shadows: false, trees: 500, antialias: false },
  },
  colors: {
    amber: 0xf2b64b,
    green: 0x63d79b,
    red: 0xff6a55,
    skyHaze: 0xf0b184,
  },
};
