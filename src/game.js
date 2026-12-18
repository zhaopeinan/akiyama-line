import { ROUTE, TRAIN, TUNING } from './tuning.js';
import { formatClock } from './ui.js';
import { CAMPAIGN_LEVELS, CAMPAIGN_STORAGE_KEY } from './campaign.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const ACHIEVEMENTS = {
  first_lap: { name: '初次环线', desc: '完成一次环线运行' },
  s_grade: { name: '教科书司机', desc: '获得 S 级评价' },
  perfect_stop: { name: '毫米级停车', desc: '停车误差不超过 0.5 m' },
  rain_master: { name: '雨中稳稳', desc: '完成秋雨挑战' },
  express: { name: '急行准点', desc: '完成急行服务' },
  no_emergency: { name: '零紧急制动', desc: '全程未使用紧急制动完成环线' },
  all_stops: { name: '站站停准', desc: '所有停靠站均成功停车' },
  night_owl: { name: '夜行司机', desc: '完成深夜回送' },
  passenger_star: { name: '乘客好评', desc: '班次平均乘客满意度达到 95%' },
  shunter: { name: '调车员', desc: '完成一次松谷调车作业' },
  weekly_champion: { name: '每周之星', desc: '完成一次每周挑战' },
  freight_delivery: { name: '货运达人', desc: '达成一次货运合同' },
  master_mechanic: { name: '保养大师', desc: '完成一次车辆保养' },
  campaign_first: { name: '第一步', desc: '完成第一个成长关卡' },
  campaign_all: { name: '秋山线毕业', desc: '完成全部 10 个成长关卡' },
  branch_runner: { name: '支线司机', desc: '完成一次松谷支线任务' },
  freight_loader: { name: '装卸一体', desc: '完成一次装货与卸货交付' },
  codex_collector: { name: '秋山图鉴', desc: '翻开完整的秋山线图鉴' },
  medal_collector: { name: '奖章收藏家', desc: '在全部六个车站留下至少一枚奖章' },
  gold_line: { name: '黄金线路', desc: '在全部六个车站拿到金牌' },
};

const ACHIEVEMENT_CATEGORY = {
  line: ['first_lap', 's_grade', 'perfect_stop', 'rain_master', 'express', 'no_emergency', 'all_stops', 'night_owl', 'passenger_star', 'medal_collector', 'gold_line'],
  freight: ['shunter', 'freight_delivery', 'freight_loader', 'branch_runner'],
  career: ['weekly_champion', 'master_mechanic', 'campaign_first', 'campaign_all'],
  codex: ['codex_collector'],
};

const CODEX_ENTRIES = [
  { id: 'vehicle-transperth', tag: 'VEHICLE', title: 'Transperth A-series', desc: '四节编组通勤电车，本线主力。' },
  { id: 'vehicle-branch', tag: 'VEHICLE', title: '松谷支线货列', desc: '两节编组，往返松谷与矿口。', hint: '在松谷道岔进入支线。' },
  { id: 'line-main', tag: 'LINE', title: '秋山环线', desc: '六站环湖线，黄昏 16:20 起行。' },
  { id: 'line-branch', tag: 'LINE', title: '松谷支线', desc: '松谷—矿口单线，430 m。', hint: '在松谷道岔进入支线。' },
  { id: 'cargo-container', tag: 'CARGO', title: '集装箱', desc: '标准货柜，装卸 8 / 6 秒。', hint: '完成一次集装箱装货。' },
  { id: 'cargo-coil', tag: 'CARGO', title: '钢卷', desc: '重货，装卸 10 / 8 秒，冲击阈值更低。', hint: '完成一次钢卷装货。' },
  { id: 'cargo-precision', tag: 'CARGO', title: '精密设备', desc: '轻货，装卸 12 / 10 秒，禁止冲击。', hint: '完成一次精密设备装货。' },
];

const CODEX_REWARDS = [
  { count: 3, credits: 80, label: '初识秋山' },
  { count: 6, credits: 160, label: '线路熟客' },
  { count: 9, credits: 260, label: '货运档案' },
  { count: 13, credits: 500, label: '秋山全书' },
];

const TUTORIAL_STEPS = [
  { title: '按住 W 起步', text: '按住 W 增加牵引；速度到 5 km/h 左右松开。S 减小牵引。' },
  { title: '看信号，提前制动', text: '右上角是信号与限速；接近车站时按 A 制动，D 缓解。停车误差尽量小于 0.5 m。' },
  { title: '停稳后开门', text: '列车停稳后按 T 开门；乘客上下车时注意左侧停站时间。' },
  { title: '关门出发', text: '上下客完成后按 T 关门，再按 W 起步。随时按 ? 查看提示。' },
];

const BRANCH_CARGO = [
  { name: '矿石', bonus: 180, unloadSec: 5, codex: 'cargo-coil' },
  { name: '矿用设备', bonus: 220, unloadSec: 6, codex: 'cargo-precision' },
];

const WEEKLY_GOALS = [
  { id: 'services', label: '完成 10 个班次', target: 10, reward: 400 },
  { id: 'cleanStops', label: '完成 20 次干净停站', target: 20, reward: 500 },
  { id: 'credits', label: '赚取 ¥3000', target: 3000, reward: 600 },
];

const DAILY_GOALS = [
  { id: 'services', label: '完成 2 个班次', target: 2, reward: 120 },
  { id: 'cleanStops', label: '完成 5 次干净停站', target: 5, reward: 150 },
  { id: 'credits', label: '赚取 ¥600', target: 600, reward: 200 },
];

const GOAL_HISTORY_LIMIT = 60;

const MEDAL_THRESHOLDS = [{ key: 'gold', max: 0.45 }, { key: 'silver', max: 0.9 }, { key: 'bronze', max: 1.5 }];

const MEDAL_REWARDS = [
  { id: 'medal-3', label: '集齐 3 枚奖章', credits: 150, metric: 'recorded', target: 3 },
  { id: 'medal-6', label: '六站均有奖章', credits: 300, metric: 'recorded', target: 6 },
  { id: 'gold-6', label: '六站全部金牌', credits: 500, metric: 'gold', target: 6 },
];

const STREAK_REWARDS = [
  { days: 3, credits: 100 },
  { days: 7, credits: 250 },
  { days: 14, credits: 400 },
  { days: 30, credits: 800 },
];

const STATION_BASE_DEMAND = { qingchuan: 95, chaba: 35, yunling: 80, hupan: 55, xiqiao: 25, songgu: 68 };
const TRAIN_CAPACITY = 520;
const CAREER_RANKS = [
  { xp: 0, title: '见习司机' },
  { xp: 400, title: '副司机' },
  { xp: 1000, title: '司机' },
  { xp: 2000, title: '高级司机' },
  { xp: 3500, title: '指导司机' },
];
const CAREER_SHIFT_SCENARIOS = ['loop', 'rain', 'express'];
const CAREER_PAY = { loop: 220, rain: 280, night: 320, express: 320, fog: 300 };
const CAREER_CONTRACTS = {
  loop: { label: '本班滞留 ≤ 8 人', bonus: 120, penalty: 60, check: (r) => r.leftBehindTotal <= 8 },
  rain: { label: '零紧急制动', bonus: 120, penalty: 60, check: (r) => r.emergencies === 0 },
  express: { label: '平均准点 ≥ 70 分', bonus: 140, penalty: 70, check: (r) => r.puncAvg >= 70 },
  night: { label: '乘客满意 ≥ 90%', bonus: 140, penalty: 70, check: (r) => r.passengerAvg >= 90 },
  fog: { label: '零超速', bonus: 130, penalty: 65, check: (r) => r.overspeedEvents === 0 },
};
const CAREER_BADGES = {
  storm_runner: { name: '雷雨先锋', desc: '完成一次金牌雷雨专列' },
  night_rescue: { name: '雾夜救援者', desc: '完成一次深夜浓雾救援专列' },
};
const LEADERBOARD_LABELS = {
  loop: '黄昏环线',
  express: '急行服务',
  rain: '秋雨挑战',
  night: '深夜回送',
  fog: '浓雾环线',
  shunt: '松谷调车',
  daily: '每日挑战',
  weekly: '每周挑战',
  'special-storm': '金牌专列 · 雷雨',
  'special-night-fog': '金牌专列 · 夜雾救援',
};
const CAREER_UPGRADES = {
  eco: { name: '节能运行包', cost: 400, desc: '每班耗电成本 -30%，提高净收入' },
  brakes: { name: '强化制动片', cost: 650, desc: '常用制动建立快 18%，制动力 +6%' },
  traction: { name: '牵引优化', cost: 800, desc: '最大牵引力 +6%，坡道起步更从容' },
  suspension: { name: '舒适悬挂', cost: 700, desc: '乘客舒适惩罚 -35%，不良操纵更宽容' },
};
const SHUNT_CARGO_TYPES = [
  { name: '集装箱', massKg: 35000, damageLimit: 10, bonus: 120, penalty: 40, loadSec: 8, unloadSec: 6, impactLimit: 0.7 },
  { name: '钢卷', massKg: 45000, damageLimit: 6, bonus: 160, penalty: 50, loadSec: 10, unloadSec: 8, impactLimit: 0.45 },
  { name: '精密设备', massKg: 20000, damageLimit: 4, bonus: 100, penalty: 35, loadSec: 12, unloadSec: 10, impactLimit: 0.3 },
];

const INCIDENT_DEFS = {
  signal: {
    title: '信号机故障 · 红灯',
    body: '前方区间信号机失去显示，调度电台询问你的处置方式。',
    options: [
      { label: '等待调度修复', detail: '延误约 35 秒 · 无安全处罚', delay: 35, penalty: 0, satisfaction: 0, result: '调度确认故障，等待 35 秒后放行。' },
      { label: '请求越行许可，限速通过', detail: '限速 40 km/h 70 秒 · 延误 5 秒 · 安全罚款 12 分', delay: 5, penalty: 12, satisfaction: -4, limitKmh: 40, limitSec: 70, danger: true, result: '列车以 40 km/h 越过故障信号，调度记录一次安全风险。' },
    ],
  },
  traction: {
    title: '牵引变流器过热',
    body: '牵引系统温度持续升高，继续满功率运行可能触发保护。',
    options: [
      { label: '降功率运行', detail: '功率限制 45 秒 · 维护罚款 8 分', delay: 0, penalty: 8, satisfaction: 0, derateSec: 45, result: '列车降功率运行 45 秒，变流器温度回落。' },
      { label: '停车冷却 25 秒', detail: '延误约 25 秒 · 无罚款 · 乘客满意 +1', delay: 25, penalty: 0, satisfaction: 1, result: '列车停车冷却，重新启动后继续运行。' },
    ],
  },
  passenger: {
    title: '乘客突发不适',
    body: '车厢内有乘客突发不适，乘务员请求你的决定。',
    options: [
      { label: '最近站临时停车', detail: '延误约 30 秒 · 乘客满意 -2', delay: 30, penalty: 0, satisfaction: -2, result: '列车在最近站临时停车，乘客得到帮助。' },
      { label: '广播寻医，继续运行', detail: '延误 0 秒 · 乘客满意 -10 · 服务罚款 5 分', delay: 0, penalty: 5, satisfaction: -10, danger: true, result: '乘务员广播寻医，列车继续运行。' },
    ],
  },
  crossing: {
    title: '道口障碍物',
    body: '前方道口有车辆滞留，栏杆已放下。',
    options: [
      { label: '紧急制动确认', detail: '施加紧急制动 · 无罚款 · 乘客满意 -2', delay: 20, penalty: 0, satisfaction: -2, emergency: true, result: '列车在道口前紧急制动，确认障碍清除后继续。' },
      { label: '鸣笛并低速通过', detail: '延误 0 秒 · 安全罚款 15 分 · 乘客满意 -8', delay: 0, penalty: 15, satisfaction: -8, danger: true, result: '列车鸣笛低速通过道口，调度记录一次风险操作。' },
    ],
  },
  catenary: {
    title: '接触网跳闸',
    body: '前方接触网失电，列车失去牵引。调度询问你的处置方式。',
    options: [
      { label: '降弓重启，惰行通过', detail: '牵引中断 25 秒 · 乘客满意 -2', delay: 0, penalty: 0, satisfaction: -2, tractionCutSec: 25, result: '受电弓重新升起，牵引中断约 25 秒。' },
      { label: '等待救援供电', detail: '延误约 70 秒 · 乘客满意 +1', delay: 70, penalty: 0, satisfaction: 1, result: '救援供电恢复，列车晚点约 70 秒。' },
    ],
  },
  door: {
    title: '车门故障 · 无法关闭',
    body: '关门时 2 号车厢车门卡滞，车门无法正常锁闭。',
    options: [
      { label: '手动复位并重新关门', detail: '延误约 15 秒 · 无罚款', delay: 15, penalty: 0, satisfaction: 0, result: '乘务员手动复位车门，重新关门后发车。' },
      { label: '隔离车门继续运行', detail: '载客上限 -40 · 服务罚款 8 分 · 乘客满意 -6', delay: 0, penalty: 8, satisfaction: -6, capacityPenalty: 40, danger: true, result: '2 号车厢车门被隔离，列车降低载客上限继续运行。' },
    ],
  },
  slip: {
    title: '轮轨空转',
    body: '湿轨起步时轮对空转，牵引力下降。',
    options: [
      { label: '撒砂并降低牵引档', detail: '牵引限制 8 秒 · 速度损失 6 km/h · 乘客满意 -1', delay: 0, penalty: 0, satisfaction: -1, speedLossKmh: 6, tractionCutSec: 8, result: '撒砂装置工作，列车恢复黏着后继续运行。' },
      { label: '保持牵引硬撑', detail: '速度损失 15 km/h · 服务罚款 5 分 · 乘客满意 -3', delay: 0, penalty: 5, satisfaction: -3, speedLossKmh: 15, danger: true, result: '轮对持续空转，列车损失速度并触发一次维护记录。' },
    ],
  },
  connection: {
    title: '换乘接驳 · 值班员请求',
    body: '站台上有 8 名换乘乘客正在赶来，值班员询问本务是否可以稍等。',
    options: [
      { label: '等待 18 秒接驳', detail: '延误约 18 秒 · 乘客满意 +4 · 无罚款', delay: 18, penalty: 0, satisfaction: 4, result: '8 名换乘乘客赶上车，车厢里响起一阵道谢声。' },
      { label: '按图定时刻发车', detail: '延误 0 秒 · 乘客满意 −6 · 服务罚款 3 分', delay: 0, penalty: 3, satisfaction: -6, danger: true, result: '列车按点发车，站台上的换乘乘客改签下一班。' },
    ],
  },
  wheelchair: {
    title: '站台协助 · 轮椅乘客',
    body: '站台有一位使用轮椅的乘客，站务请求列车预留渡板协助时间。',
    options: [
      { label: '使用渡板，协助上车', detail: '延误约 15 秒 · 乘客满意 +3 · 无罚款', delay: 15, penalty: 0, satisfaction: 3, result: '站务与乘务员一起放下渡板，乘客安全进入车厢。' },
      { label: '按正常停站时间关门', detail: '延误 0 秒 · 乘客满意 −5 · 服务罚款 2 分', delay: 0, penalty: 2, satisfaction: -5, danger: true, result: '列车按正常停站时间关门，乘客改乘下一班。' },
    ],
  },
  railfan: {
    title: '摄影爱好者 · 站台请求',
    body: '两名摄影爱好者在站台拍摄列车进站，希望本务稍微减速通过。',
    options: [
      { label: '减速通过，留出拍摄时间', detail: '延误约 8 秒 · 乘客满意 +2 · 无罚款', delay: 8, penalty: 0, satisfaction: 2, result: '列车平稳减速通过站台，快门声在站台上响成一片。' },
      { label: '按正常速度通过', detail: '延误 0 秒 · 乘客满意 −1 · 无罚款', delay: 0, penalty: 0, satisfaction: -1, result: '列车按正常速度通过站台，摄影爱好者收起相机。' },
    ],
  },
};

const SCENARIOS = {
  loop: {
    id: 'loop', name: '黄昏环线', stops: [1, 2, 3, 4, 5, 0], speedFactor: 1, rain: false, night: false,
    clockBase: 16 * 3600 + 20 * 60, timeLabel: '16:20', demandFactor: 1,
    intro: '六站标准环线 · 按图定时刻运行',
    departStart: 'pa_depart_0',
    departFiles: { 0: 'pa_depart_0', 1: 'pa_depart_1', 2: 'pa_depart_2', 3: 'pa_depart_3', 4: 'pa_depart_4', 5: 'pa_depart_5' },
  },
  express: {
    id: 'express', name: '急行服务', stops: [5, 0], speedFactor: 1.15, rain: false, night: false,
    clockBase: 16 * 3600 + 20 * 60, timeLabel: '16:20', demandFactor: 1.2,
    intro: '青川—松谷—青川 · 仅停两站 · 时刻更紧',
    departStart: 'pa_express_out',
    departFiles: { 5: 'pa_express_return' },
  },
  rain: {
    id: 'rain', name: '秋雨挑战', stops: [1, 2, 3, 4, 5, 0], speedFactor: 1, rain: true, night: false,
    clockBase: 16 * 3600 + 20 * 60, timeLabel: '16:20', demandFactor: 0.9,
    intro: '六站环线 · 持续降雨 · 湿轨制动距离更长',
    departStart: 'pa_depart_0',
    departFiles: { 0: 'pa_depart_0', 1: 'pa_depart_1', 2: 'pa_depart_2', 3: 'pa_depart_3', 4: 'pa_depart_4', 5: 'pa_depart_5' },
  },
  fog: {
    id: 'fog', name: '浓雾环线', stops: [1, 2, 3, 4, 5, 0], speedFactor: 0.9, rain: false, night: false, fog: true,
    clockBase: 16 * 3600 + 20 * 60, timeLabel: '16:20', demandFactor: 0.85,
    intro: '浓雾环线 · 能见度低 · 六站停靠',
    departStart: 'pa_depart_0',
    departFiles: { 0: 'pa_depart_0', 1: 'pa_depart_1', 2: 'pa_depart_2', 3: 'pa_depart_3', 4: 'pa_depart_4', 5: 'pa_depart_5' },
  },
  night: {
    id: 'night', name: '深夜回送', stops: [1, 2, 3, 4, 5, 0], speedFactor: 0.94, rain: false, night: true,
    clockBase: 21 * 3600 + 40 * 60, timeLabel: '21:40', demandFactor: 0.45,
    intro: '夜色回送 · 低能见度 · 六站停靠',
    departStart: 'pa_depart_0',
    departFiles: { 0: 'pa_depart_0', 1: 'pa_depart_1', 2: 'pa_depart_2', 3: 'pa_depart_3', 4: 'pa_depart_4', 5: 'pa_depart_5' },
  },
  branch: {
    id: 'branch', type: 'branch', name: '松谷支线', stops: [], speedFactor: 1, rain: false, night: false,
    clockBase: 16 * 3600 + 20 * 60, timeLabel: '16:20', demandFactor: 0,
    intro: '松谷—矿口支线 · 单线试驾 · 终点前注意车挡',
    departStart: null,
    departFiles: {},
  },
  shunt: {
    id: 'shunt', type: 'shunt', name: '松谷调车', stops: [5], speedFactor: 1, rain: false, night: false,
    clockBase: 16 * 3600 + 20 * 60, timeLabel: '16:20', demandFactor: 0,
    intro: '调车任务 · 挂车 → 牵出 → 推送对位 → 制动试验',
    departStart: null,
    departFiles: {},
  },
};

function scoreFromTable(value, table, key) {
  for (const row of table) {
    if (value <= row[key]) return row.score;
  }
  return 0;
}

function labelFromTable(value, table, key, labelKey = 'label') {
  for (const row of table) {
    if (value <= row[key]) return row[labelKey];
  }
  return '';
}

export class Game {
  constructor({ route, train, audio, ui, world }) {
    this.route = route;
    this.train = train;
    this.audio = audio;
    this.ui = ui;
    this.world = world;

    this.mode = 'menu';
    this.prevMode = 'running';
    this.clockBase = 16 * 3600 + 20 * 60;
    this.clockElapsed = 0;
    this.initialDoors = true;
    this.doorsMinDwell = 0;
    this.dwellTime = 0;
    this.doorReleaseAt = null;
    this.lastDoorUi = 0;
    this.hudTimer = 0;
    this.lastAlertTime = 0;

    this.onboardPassengers = 0;
    this.train?.setPassengerLoad?.(0);
    this.comfortPenaltySum = 0;
    this.leftBehindTotal = 0;
    this.passengersServed = 0;
    this.scheduleArrivals = [];
    this.volumeLevels = { master: 0.7, music: 0.55, voice: 0.9 };
    try {
      const saved = JSON.parse(localStorage.getItem('akiyama-volumes') || 'null');
      if (saved && typeof saved === 'object') {
        for (const key of ['master', 'music', 'voice']) {
          if (Number.isFinite(saved[key])) this.volumeLevels[key] = Math.max(0, Math.min(1, saved[key]));
        }
      }
    } catch { /* keep defaults */ }
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    this.announceTimer = null;
    let scenarioId = 'loop';
    try { scenarioId = localStorage.getItem('akiyama-scenario') || 'loop'; } catch { /* ignore */ }
    this.scenario = SCENARIOS[scenarioId] ?? SCENARIOS.loop;
    this.scenarioId = this.scenario.id;
    this.stopSequence = this.scenario.stops;
    this.stopCursor = 0;
    this.targetAverageKmh = ROUTE.targetAverageKmh * this.scenario.speedFactor;
    this.rainMode = !!this.scenario.rain;
    this.fogMode = !!this.scenario.fog;
    this.clockBase = this.scenario.clockBase ?? 16 * 3600 + 20 * 60;
    this.achievements = this.loadAchievements();
    this.career = this.loadCareer();
    this.stationMedals = this.loadStationMedals();
    this.medalRewards = this.loadMedalRewards();
    this.daily = this.loadDailyGoals();
    this.dailyStreak = this.loadDailyStreak();
    this.weekly = this.loadWeeklyGoals();
    this.codex = this.loadCodex();
    this.codexRewards = this.loadCodexRewards();
    this.unlockCodex('vehicle-transperth', true);
    this.unlockCodex('line-main', true);
    this.unlockCodex('station-qingchuan', true);
    this.audio.setMusicTrack?.('menu');
    this.train.setUpgrades?.(this.career.upgrades);
    this.resetLapState();
    this.bindUi();
    this.applyVolumes();
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setScenario(this.scenarioId);
    this.ui.setAchievementCount?.(this.achievements.size, Object.keys(ACHIEVEMENTS).length);
    this.ui.setStationMedals?.(this.stationMedals);
    this.ui.setCareerButton?.(this.careerUiData());
    this.train.setRouteInfo(this.routeInfo());
  }

  resetLapState() {
    this.mode = 'menu';
    this.clockElapsed = 0;
    this.stopSequence = this.scenario?.stops ?? [1, 2, 3, 0];
    this.stopCursor = 0;
    this.targetAverageKmh = ROUTE.targetAverageKmh * (this.scenario?.speedFactor ?? 1);
    this.targetIndex = this.stopSequence[0];
    this.targetStation = this.route.stations[this.targetIndex];
    this.targetArrival = null;
    this.arrivalDelta = null;
    this.stationResults = [];
    this.combo = 0;
    this.bestCombo = 0;
    this.comboOverspeed = 0;
    this.comboEmergency = 0;
    this.incidentHistory = [];
    this.apologyBonus = 0;
    this.apologyCooldownUntil = 0;
    this.totalScore = 0;
    this.overspeedActive = false;
    this.overspeedEpisode = false;
    this.overspeedEvents = 0;
    this.overspeedTime = 0;
    this.emergencyCount = 0;
    this.maxBrakeDecel = 0;
    this.initialDoors = true;
    this.doorsMinDwell = 0;
    this.dwellTime = 0;
    this.doorReleaseAt = null;
    this.arrivedThisStop = null;
    this.doorsOpen = true;
    this.onboardPassengers = 0;
    this.train?.setPassengerLoad?.(0);
    this.comfortPenaltySum = 0;
    this.leftBehindTotal = 0;
    this.passengersServed = 0;
    this.passengerHistory = [];
    this.scheduleArrivals = [];
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    this.assistOverride = '';
    this.lastGuide = null;
    this.lastSignalMap = new Map();
    this.lastInterlockAt = 0;
    this.atpTimer = 0;
    this.atpBraking = false;
    this.derateUntil = 0;
    this.tractionCutUntil = 0;
    this.doorCapacityPenalty = 0;
    this.doorObstructionCooldown = 0;
    this.doorObstructions = 0;
    this.platformAssistExtra = 0;
    this.redLightEvents = 0;
    this.redLightPassed = new Set();
    this.incidentSpeedLimit = 0;
    this.incidentLimitUntil = 0;
    this.train.setRouteInfo(this.routeInfo());
  }

  bindUi() {
    this.ui.bind({
      onStart: () => this.startFromMenu(),
      onCampaign: () => this.openCampaign(),
      onCampaignLevel: (index) => this.selectCampaignLevel(index),
      onCampaignNext: () => this.nextCampaignLevel(),
      onRestart: () => this.restart(),
      onResume: () => this.resume(),
      onMenu: () => this.toMenu(),
      onToggleSound: () => this.toggleSound(),
      onCycleQuality: () => this.cycleQuality(),
      onToggleWeather: () => this.toggleWeather(),
      onDoor: () => this.toggleDoors(),
      onHorn: (on) => this.setHorn(on),
      onVolumeChange: (key, value) => this.setVolume(key, value),
      onScenario: (id) => this.selectScenario(id),
      onCodex: () => this.openCodex(),
      onIncidentChoice: (index) => this.resolveIncident(index),
      onShuntAction: () => this.shuntAction(),
      onShuntLoad: () => this.loadFreight(),
      onShuntUnload: () => this.unloadFreight(),
      onJunction: () => this.tryBranchJunction(),
      onTutorialNext: () => this.nextTutorial(),
      onTutorialGuide: () => this.showTutorialGuide(),
      onDailyGoals: () => this.openDailyGoals(),
      onWeeklyGoals: () => this.openWeeklyGoals(),
      onGoalsPeriod: (period) => {
        if (period === 'weekly') return this.openWeeklyGoals();
        if (period === 'history') return this.openGoalHistory();
        return this.openDailyGoals();
      },
      onMedals: () => this.openMedals(),
      onMedalClaim: (id) => this.claimMedalReward(id),
      onDailyClaim: (id, period) => period === 'weekly' ? this.claimWeeklyGoal(id) : this.claimDailyGoal(id),
      onTutorialSkip: () => this.finishTutorial(),
      onCustomStart: (settings) => this.selectCustom(settings),
      onCustom: () => this.openCustom(),
      onCustomSavePreset: (name, settings) => this.saveCustomPreset(name, settings),
      onCustomDeletePreset: (name) => this.deleteCustomPreset(name),
      onDaily: () => this.selectDaily(),
      onWeekly: () => this.selectWeekly(),
      onAIDispatch: (action) => this.setAIDispatch(action),
      onPlatform: (platform) => this.setPlatform(platform),
      onStationSelect: (index) => this.inspectStation(index),
      onCabSwitch: (action) => this.handleCabSwitch(action),
      onNotchChange: (kind, value) => this.setNotchDirect(kind, value),
      onDispatchClose: () => this.closeDispatchConsole(),
      onGarage: () => this.openGarage(),
      onRepairTrain: () => this.repairTrain(),
      onLeaderboard: () => this.openLeaderboard(),
      onSpecial: () => this.startSpecialService(),
      onAchievements: () => this.openAchievements(),
      onBuyUpgrade: (id) => this.purchaseUpgrade(id),
      onContinue: () => this.restoreGame(),
      onTouchAction: (action) => this.handleTouchAction(action),
      onHelpClosed: () => {
        if (this.mode === 'paused') this.ui.showPause();
      },
    });
    this.ui.setCampaignProgress?.(this.campaignUiData());
  }

  musicTrackForScenario() {
    if (this.scenario?.type === 'shunt') return 'shunt';
    if (this.scenario?.night) return 'night';
    if (this.scenario?.rain) return 'rain';
    if (this.scenario?.fog) return 'fog';
    return 'day';
  }

  startGame({ keepCareerShift = false, campaign = null } = {}) {
    this.branchMode = this.scenario?.type === 'branch';
    this.ui.setLineMap?.(this.branchMode ? 'branch' : 'main', this.world.branch);
    this.train.route = this.branchMode ? this.world.branch.asRoute() : this.route;
    if (this.world.branch?.branchTrain) this.world.branch.branchTrain.visible = !this.branchMode;
    if (!keepCareerShift) this.clearCareerShift();
    this.campaignLevel = campaign?.level ?? null;
    this.campaignIndex = campaign?.index ?? -1;
    this.lastCampaignResult = null;
    this.clearSave();
    this.carryLeftBehind = 0;
    this.serviceContract = null;
    this.specialService = false;
    this.specialWeather = false;
    this.specialNight = false;
    this.specialFog = false;
    this.specialDemandFactor = 1;
    this.specialTier = null;
    this.ui.hideIncident?.();
    this.ui.hideCustom?.();
    this.ui.hideCareerBriefing?.();
    this.ui.hideDispatchConsole?.();
    this.ui.setContinueAvailable?.(false);
    this.ui.hideHelp?.();
    this.ui.hideResults?.();
    this.ui.hidePause?.();
    this.ui.hideIncident?.();
    this.ui.hideMenu();
    this.ui.showHud();
    this.ui.clearToasts();
    this.ui.showDepartHint(false);
    this.rainMode = !!this.scenario.rain;
    this.fogMode = !!this.scenario.fog;
    this.clockBase = this.scenario.clockBase ?? 16 * 3600 + 20 * 60;
    this.ui.setScenario(this.scenarioId);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setBestScore(this.bestScore());
    this.audio.setMusicTrack?.(this.musicTrackForScenario());
    this.audio.start();
    this.applyVolumes();
    this.audio.setRain(this.rainMode ? 1 : 0);
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);

    this.resetLapState();
    const startStation = this.route.stations[this.scenario.startIndex ?? 0] ?? this.route.stations[0];
    this.train.reset({ s: this.branchMode ? 12 : startStation.stopS, doorsOpen: false, speed: 0 });
    this.mode = 'running';
    if (this.branchMode) {
      this.startBranchMode();
      return;
    }
    if (this.scenario.type === 'shunt') {
      this.startShuntMode();
      return;
    }
    this.targetIndex = this.stopSequence[0];
    this.targetStation = this.route.stations[this.targetIndex];
    this.scheduleArrivals = this.buildSchedule();
    this.scheduleBase = null;
    this.targetArrival = null;
    this.incidentUsed = false;
    this.incidentPenalty = 0;
    this.incidentSatisfactionPenalty = 0;
    this.derateUntil = 0;
    this.tractionCutUntil = 0;
    this.doorCapacityPenalty = 0;
    this.doorObstructionCooldown = 0;
    this.doorObstructions = 0;
    this.platformAssistExtra = 0;
    this.redLightEvents = 0;
    this.redLightPassed = new Set();
    this.incidentSpeedLimit = 0;
    this.incidentLimitUntil = 0;
    this.nextIncidentAt = this.scenario.faultMode === 'off'
      ? Infinity
      : this.scenario.faultMode === 'high'
        ? 12 + Math.random() * 18
        : 35 + Math.random() * 55;
    this.initialDoors = false;
    this.doorsMinDwell = 6;
    this.dwellTime = 0;
    this.arrivedThisStop = null;
    // 固定班次时刻表：停站延误会影响后续区间准点
    this.ui.hideDoors();
    this.ui.toast(`${this.scenario.name} · ${this.scenario.intro}`, 'info', 4400);
    const startName = this.route.stations[this.scenario.startIndex ?? 0]?.name ?? '青川';
    this.ui.toast(`始发站${startName} · 缓慢推动牵引手柄发车`, 'info', 4200);
    try {
      if (!localStorage.getItem('akiyama-coach-v1')) {
        localStorage.setItem('akiyama-coach-v1', '1');
        this.ui.toast('新手 · W 牵引 / A 制动 / T 车门 · 按 ? 或「提示」随时求助', 'good', 5600);
      }
    } catch { /* ignore */ }
    this.ui.showDepartHint(false);
    this.updateHud(this.signalStates());
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    const lead = this.scenarioId === 'express' ? `${startName}站，车门关闭，急行列车即将发车。` : `${startName}站，车门关闭，列车即将发车。`;
    this.scheduleAnnouncement(`${lead}下一站，${this.targetStation.name}。`, 700, this.scenario.custom ? null : this.scenario.departStart);
    this.maybeStartTutorial();
    this.startNetworkService();
  }

  startNetworkService() {
    this.networkEventUsed = false;
    this.networkWarningShown = false;
    this.networkCollision = false;
    this.platformAssignment = this.scenarioId === 'express' ? '2' : '1';
    const startS = this.train.state.s;
    this.aiTrain = {
      s: this.route.wrapS(startS + 640),
      speed: 12,
      baseSpeed: 12,
      dwell: 0,
      nextStopIndex: null,
      active: true,
    };
    this.world.setAITrain?.(true, this.aiTrain.s);
    this.updateHud(this.signalStates());
  }

  updateNetwork(dt) {
    const ai = this.aiTrain;
    if (!ai || !ai.active) return;
    if (ai.dwell > 0) {
      ai.dwell = Math.max(0, ai.dwell - dt);
      if (ai.dwell === 0) {
        ai.s = this.route.wrapS(ai.s + 6);
        ai.speed = ai.baseSpeed;
      }
    } else {
      ai.s = this.route.wrapS(ai.s + ai.speed * dt);
      const ahead = this.route.stationAhead(ai.s, false);
      if (ahead && ahead.distance < 2.5) {
        ai.speed = 0;
        ai.dwell = 14;
        ai.nextStopIndex = ahead.station.index;
      }
    }
    this.world.setAITrain?.(true, ai.s);
    if (this.mode !== 'running') return;
    const distance = this.route.ahead(this.train.state.s, ai.s);
    if (distance > 0 && distance < 90 && this.train.state.v > 1.5 && !this.networkWarningShown) {
      this.networkWarningShown = true;
      this.ui.toast(`前方列车仅 ${Math.round(distance)} m · 保持安全距离`, 'warn', 3600);
    }
    if (distance > 0 && distance < 24 && this.train.state.v > 2 && !this.networkCollision) {
      this.networkCollision = true;
      this.incidentPenalty = (this.incidentPenalty ?? 0) + 25;
      if (!this.train.state.emergency) this.train.toggleEmergency();
      this.emergencyCount += 1;
      this.audio?.emergencyHiss?.();
      this.ui.toast('追尾风险 · 前方 AI 列车过近，自动紧急制动', 'bad', 4600);
    }
    if (this.networkEventUsed) return;
    if (distance > 0 && distance < 520 && this.train.state.v > 4) {
      this.triggerNetworkDispatch(distance);
    }
  }

  triggerNetworkDispatch(distance = 480) {
    if (!this.aiTrain || this.networkEventUsed) return false;
    this.networkEventUsed = true;
    this.incidentUsed = true;
    const def = {
      key: 'network',
      network: true,
      prevMode: this.mode,
      title: '前方区间占用 · 调度电台',
      body: `前方 ${Math.round(distance)} m 有 AI 列车占用区间。调度给出三种处置：保持距离跟随、请求侧线待避，或减速等待。`,
      options: [
        { label: '保持距离跟随', detail: '限速跟随，不罚款 · 无需停车', delay: 0, penalty: 0, satisfaction: 0, aiAction: 'hold', result: '调度要求保持距离跟随，前方列车将维持运行。' },
        { label: '请求侧线待避', detail: '调度安排前方列车待避，无延误', delay: 0, penalty: 0, satisfaction: 0, aiAction: 'pass', result: '前方列车进入侧线待避，你获得通过许可。' },
        { label: '减速等待', detail: '延误约 25 秒 · 乘客满意 -2', delay: 25, penalty: 0, satisfaction: -2, aiAction: 'pass', result: '列车减速等待，前方区间腾空后继续。' },
      ],
    };
    this.incident = def;
    this.mode = 'incident';
    this.audio?.stopAnnouncement?.();
    this.audio?.alertBeep?.();
    this.ui.showIncident({ title: def.title, body: def.body, options: def.options });
    return true;
  }


  buildCustomScenario(settings = {}) {
    const base = settings.base === 'express' ? SCENARIOS.express : SCENARIOS.loop;
    const rain = settings.weather === 'rain';
    const fog = settings.weather === 'fog';
    const night = settings.time === 'night';
    const tight = settings.difficulty === 'tight';
    const startIndex = Math.max(0, Math.min(5, Number.parseInt(settings.start ?? 0, 10) || 0));
    const stopCount = base.id === 'express' ? 2 : Math.max(2, Math.min(6, Number.parseInt(settings.stops ?? '6', 10) || 6));
    const stops = base.id === 'express'
      ? (startIndex === 0 ? [...base.stops] : [(startIndex + 3) % 6, startIndex])
      : [1, 2, 3, 4, 5, 6].slice(0, stopCount).map((offset) => (startIndex + offset) % 6);
    return {
      ...base,
      id: 'custom',
      custom: true,
      startIndex,
      name: '自定义运行',
      stops,
      rain,
      fog,
      night,
      speedFactor: (base.speedFactor ?? 1) * (tight ? 1.12 : 1),
      clockBase: night ? 21 * 3600 + 40 * 60 : 16 * 3600 + 20 * 60,
      timeLabel: night ? '21:40' : '16:20',
      demandFactor: base.demandFactor ?? 1,
      faultMode: settings.faults ?? 'normal',
      stopCount,
      intro: `${base.id === 'express' ? '急行' : '六站'} · ${rain ? '降雨' : '晴'} · ${night ? '深夜' : '黄昏'}${tight ? ' · 紧凑时刻' : ''}`,
      departStart: null,
      departFiles: {},
    };
  }

  openCustom() {
    this.ui.showCustom?.(this.customPresets());
    return true;
  }

  customPresets() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-custom-presets') || '[]');
      return Array.isArray(raw) ? raw.filter((item) => item && typeof item.name === 'string' && item.settings) : [];
    } catch {
      return [];
    }
  }

  saveCustomPreset(name, settings = {}) {
    const list = this.customPresets();
    const label = (name || '').trim().slice(0, 24) || `预设 ${list.length + 1}`;
    const normalized = {
      base: settings.base ?? 'loop',
      weather: settings.weather ?? 'clear',
      time: settings.time ?? 'dusk',
      difficulty: settings.difficulty ?? 'standard',
      faults: settings.faults ?? 'normal',
      stops: String(settings.stops ?? '6'),
      start: String(settings.start ?? '0'),
    };
    const existing = list.findIndex((item) => item.name === label);
    const entry = { name: label, settings: normalized, at: Date.now() };
    if (existing >= 0) list[existing] = entry;
    else list.unshift(entry);
    const next = list.slice(0, 8);
    try { localStorage.setItem('akiyama-custom-presets', JSON.stringify(next)); } catch { /* ignore */ }
    this.ui.updateCustomPresets?.(next);
    this.ui.toast?.(`自定义预设已保存 · ${label}`, 'good', 2600);
    return next;
  }

  deleteCustomPreset(name) {
    const next = this.customPresets().filter((item) => item.name !== name);
    try { localStorage.setItem('akiyama-custom-presets', JSON.stringify(next)); } catch { /* ignore */ }
    this.ui.updateCustomPresets?.(next);
    this.ui.toast?.(`自定义预设已删除 · ${name}`, 'info', 2400);
    return next;
  }

  startFromMenu() {
    let seen = false;
    try { seen = !!localStorage.getItem('akiyama-coach-v1'); } catch { /* ignore */ }
    if (seen) {
      this.startGame();
      return;
    }
    const begin = () => {
      try { localStorage.setItem('akiyama-coach-v1', '1'); } catch { /* ignore */ }
      this.ui.hideCoach?.();
      this.startGame();
    };
    this.ui.showCoach?.({ onStart: begin, onSkip: begin });
  }

  campaignProgress() {
    const fallback = { completed: {}, unlocked: 1 };
    try {
      const raw = JSON.parse(localStorage.getItem(CAMPAIGN_STORAGE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return fallback;
      const completed = raw.completed && typeof raw.completed === 'object' ? raw.completed : {};
      const unlocked = Math.max(1, Math.min(CAMPAIGN_LEVELS.length, Number(raw.unlocked) || 1));
      return { completed, unlocked };
    } catch {
      return fallback;
    }
  }

  campaignUiData() {
    const progress = this.campaignProgress();
    const levels = CAMPAIGN_LEVELS.map((level, index) => ({
      ...level,
      index,
      number: index + 1,
      unlocked: index + 1 <= progress.unlocked,
      stars: Math.max(0, Math.min(3, Number(progress.completed[level.id]?.stars) || 0)),
      bestScore: Number(progress.completed[level.id]?.bestScore) || 0,
    }));
    return {
      levels,
      unlocked: progress.unlocked,
      completed: Object.keys(progress.completed).length,
      total: CAMPAIGN_LEVELS.length,
      stars: levels.reduce((sum, level) => sum + level.stars, 0),
      maxStars: CAMPAIGN_LEVELS.length * 3,
      allComplete: Object.keys(progress.completed).length >= CAMPAIGN_LEVELS.length,
      nextIndex: Math.min(progress.unlocked - 1, CAMPAIGN_LEVELS.length - 1),
    };
  }

  openCampaign() {
    this.ui.showCampaign?.(this.campaignUiData());
    return true;
  }

  selectCampaignLevel(index) {
    const level = CAMPAIGN_LEVELS[index];
    if (!level) return false;
    const progress = this.campaignProgress();
    if (index + 1 > progress.unlocked) {
      this.ui.toast?.('先完成前一关，才能解锁这一关', 'warn', 2600);
      return false;
    }
    this.scenario = this.buildCustomScenario(level.settings);
    this.scenario.id = 'campaign';
    this.scenario.custom = true;
    this.scenario.name = level.title;
    this.scenario.intro = `关卡 ${index + 1}/${CAMPAIGN_LEVELS.length} · ${level.subtitle}`;
    this.scenarioId = 'campaign';
    this.faultMode = this.scenario.faultMode ?? 'normal';
    this.stopSequence = this.scenario.stops;
    this.rainMode = !!this.scenario.rain;
    this.fogMode = !!this.scenario.fog;
    this.clockBase = this.scenario.clockBase;
    this.stopCursor = 0;
    this.targetAverageKmh = ROUTE.targetAverageKmh * this.scenario.speedFactor;
    this.targetIndex = this.stopSequence[0];
    this.targetStation = this.route.stations[this.targetIndex];
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setScenario('campaign');
    this.ui.hideCampaign?.();
    this.ui.hideMenu?.();
    this.startGame({ campaign: { level, index } });
    return true;
  }

  nextCampaignLevel() {
    const next = this.lastCampaignResult?.nextIndex;
    if (next == null) return false;
    this.ui.hideResults?.();
    return this.selectCampaignLevel(next);
  }

  evaluateCampaign({ total, scoreMax, results = [], failed = false, puncAvg = 0, passengerAvg = 100, overspeedEvents = 0, emergencies = 0 } = {}) {
    const level = this.campaignLevel;
    if (!level) return null;
    const stopErrorAvg = results.length
      ? results.reduce((sum, row) => sum + Math.abs(Number.isFinite(row.stopError) ? row.stopError : 999), 0) / results.length
      : 999;
    const values = {
      complete: !failed,
      score: total,
      stop: stopErrorAvg,
      punc: puncAvg,
      satisfaction: passengerAvg,
      overspeed: overspeedEvents,
      emergency: emergencies,
      incident: this.incidentHistory?.length ?? 0,
    };
    const goals = (level.goals ?? []).map((goal) => {
      let met = false;
      if (goal.key === 'complete') met = values.complete;
      else if (goal.key === 'score') met = values.score >= goal.value;
      else if (goal.key === 'stop') met = values.complete && values.stop <= goal.value;
      else if (goal.key === 'punc') met = values.punc >= goal.value;
      else if (goal.key === 'satisfaction') met = values.satisfaction >= goal.value;
      else if (goal.key === 'overspeed') met = values.overspeed === 0;
      else if (goal.key === 'emergency') met = values.emergency === 0;
      else if (goal.key === 'incident') met = values.incident >= goal.value;
      return { ...goal, met };
    });
    const passed = goals.filter((goal) => goal.required).every((goal) => goal.met);
    const optionalMet = goals.filter((goal) => !goal.required && goal.met).length;
    const byKey = Object.fromEntries(goals.map((goal) => [goal.key, goal]));
    const tips = [];
    if (!values.complete) {
      tips.push('有停靠站未停车：接近站台时提前制动，确认车头进入停车标 ±30 m。');
    } else {
      if (byKey.stop && !byKey.stop.met) tips.push(`平均停车误差 ${values.stop.toFixed(1)} m；提前 100–200 m 开始轻制动，低速用小档修正。`);
      if (byKey.punc && !byKey.punc.met) tips.push('准点分不足：关门后尽快起步，区间保持稳定速度。');
      if (byKey.satisfaction && !byKey.satisfaction.met) tips.push('满意度偏低：减少急刹，停站时间留足。');
      if (byKey.overspeed && !byKey.overspeed.met) tips.push('超速会扣分：注意 HUD 限速和 ATP 提示。');
      if (byKey.emergency && !byKey.emergency.met) tips.push('使用了紧急制动：更早开始常用制动，避免最后一刻。');
      if (byKey.incident && !byKey.incident.met) tips.push('本关需要处理一次调度事件：留意电台弹窗，或按 Y 主动呼叫救援。');
    }
    if (!tips.length) tips.push('目标已全部达成，可以再挑战更高星级。');
    return {
      levelId: level.id,
      level: level.title,
      subtitle: level.subtitle,
      index: this.campaignIndex,
      goals,
      passed,
      stars: passed ? Math.min(3, 1 + optionalMet) : 0,
      score: Math.round(total),
      scoreMax,
      stopErrorAvg,
      tips,
      nextIndex: this.campaignIndex + 1 < CAMPAIGN_LEVELS.length ? this.campaignIndex + 1 : null,
    };
  }

  recordCampaignResult(result) {
    if (!result?.passed) return;
    const progress = this.campaignProgress();
    const previous = progress.completed[result.levelId] ?? {};
    progress.completed[result.levelId] = {
      stars: Math.max(Number(previous.stars) || 0, result.stars),
      bestScore: Math.max(Number(previous.bestScore) || 0, result.score),
      at: Date.now(),
    };
    progress.unlocked = Math.max(progress.unlocked, Math.min(CAMPAIGN_LEVELS.length, result.index + 2));
    try { localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(progress)); } catch { /* ignore */ }
    this.unlockAchievement('campaign_first');
    if (Object.keys(progress.completed).length >= CAMPAIGN_LEVELS.length) this.unlockAchievement('campaign_all');
    this.ui.setCampaignProgress?.(this.campaignUiData());
    if (result.passed) {
      this.ui.celebrate?.({ title: result.level, stars: result.stars });
    }
    this.ui.toast?.(result.nextIndex == null
      ? `关卡完成 · ${'★'.repeat(result.stars)} · 全部关卡通关！`
      : `关卡完成 · ${'★'.repeat(result.stars)} · 已解锁下一关`, 'good', 4200);
  }

  selectCustom(settings = {}) {
    this.scenario = this.buildCustomScenario(settings);
    this.scenarioId = 'custom';
    this.faultMode = this.scenario.faultMode ?? 'normal';
    this.stopSequence = this.scenario.stops;
    this.rainMode = !!this.scenario.rain;
    this.fogMode = !!this.scenario.fog;
    this.clockBase = this.scenario.clockBase;
    this.stopCursor = 0;
    this.targetAverageKmh = ROUTE.targetAverageKmh * this.scenario.speedFactor;
    this.targetIndex = this.stopSequence[0];
    this.targetStation = this.route.stations[this.targetIndex];
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setScenario('custom');
    this.ui.hideCustom?.();
    try { localStorage.setItem('akiyama-custom', JSON.stringify(settings)); } catch { /* ignore */ }
    this.startGame();
  }

  selectDaily() {
    return this.selectChallenge('daily');
  }

  selectWeekly() {
    return this.selectChallenge('weekly');
  }

  selectChallenge(type = 'daily') {
    const now = new Date();
    const weekly = type === 'weekly';
    let key;
    let name;
    let bases;
    let modifier;
    if (weekly) {
      const start = new Date(now.getFullYear(), 0, 1);
      const week = Math.ceil((((now - start) / 86400000) + start.getDay() + 1) / 7);
      key = `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
      name = `每周挑战 · W${week}`;
      bases = [SCENARIOS.loop, SCENARIOS.rain, SCENARIOS.night, SCENARIOS.express, SCENARIOS.fog];
      modifier = ' · 本周加严';
    } else {
      key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      name = `每日挑战 · ${now.getMonth() + 1}/${now.getDate()}`;
      bases = [SCENARIOS.loop, SCENARIOS.express, SCENARIOS.rain, SCENARIOS.night];
      modifier = ' · 今日紧凑时刻';
    }
    let hash = 0;
    for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    const base = bases[hash % bases.length];
    const tight = (hash >> 4) % 3 === 0;
    const hard = weekly && (hash >> 7) % 2 === 0;
    this.scenario = {
      ...base,
      id: type,
      name,
      stops: [...base.stops],
      speedFactor: (base.speedFactor ?? 1) * (tight ? 1.1 : 1) * (hard ? 1.05 : 1),
      intro: `${base.intro}${tight || hard ? modifier : ''}`,
    };
    this.scenarioId = type;
    this.stopSequence = this.scenario.stops;
    this.rainMode = !!this.scenario.rain;
    this.fogMode = !!this.scenario.fog;
    this.clockBase = this.scenario.clockBase ?? 16 * 3600 + 20 * 60;
    this.targetAverageKmh = ROUTE.targetAverageKmh * this.scenario.speedFactor;
    this.stopCursor = 0;
    this.targetIndex = this.stopSequence[0];
    this.targetStation = this.route.stations[this.targetIndex];
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setScenario(type);
    this.startGame();
    return true;
  }

  aiStatus() {
    const ai = this.aiTrain;
    if (!ai || !ai.active) return null;
    const ahead = this.route.stationAhead(ai.s, false);
    return {
      nextStation: ahead?.station?.name ?? null,
      nextDistance: ahead?.distance ?? null,
      dwell: ai.dwell ?? 0,
      speedKmh: (ai.speed ?? 0) * 3.6,
    };
  }

  openDispatchConsole() {
    if (!this.aiTrain || (this.mode !== 'running' && this.mode !== 'doors')) return false;
    this.dispatchPrevMode = this.mode;
    this.mode = 'dispatch';
    const ai = this.aiStatus();
    this.dispatchData = {
      distance: this.route.ahead(this.train.state.s, this.aiTrain.s),
      speed: this.aiTrain.speed * 3.6,
      platform: this.platformAssignment,
      nextStation: ai?.nextStation,
      nextDistance: ai?.nextDistance,
      dwell: ai?.dwell ?? 0,
    };
    this.ui.showDispatchConsole?.(this.dispatchData);
    return true;
  }

  setPlatform(platform) {
    const value = String(platform);
    if (!['1', '2'].includes(value) || this.mode !== 'dispatch') return false;
    this.platformAssignment = value;
    if (this.dispatchData) this.dispatchData.platform = value;
    this.ui.showDispatchConsole?.(this.dispatchData ?? { platform: value });
    this.updateHud(this.signalStates());
    return true;
  }

  closeDispatchConsole() {
    if (this.mode !== 'dispatch') return;
    this.mode = this.dispatchPrevMode ?? 'running';
    this.ui.hideDispatchConsole?.();
  }

  setAIDispatch(action) {
    if (this.mode !== 'dispatch') return;
    if (this.aiTrain) {
      if (action === 'hold') {
        this.aiTrain.s = this.route.wrapS(this.train.state.s + 540);
        this.aiTrain.speed = 10;
        this.ui.toast('调度：AI 列车已安排前方待避', 'info', 3000);
      } else if (action === 'overtake') {
        this.aiTrain.s = this.route.wrapS(this.train.state.s + 1200);
        this.aiTrain.speed = 16;
        this.ui.toast('调度：AI 列车优先通过', 'info', 3000);
      } else {
        this.aiTrain.speed = 12;
        this.ui.toast('调度：AI 列车恢复自动运行', 'info', 3000);
      }
      this.world.setAITrain?.(true, this.aiTrain.s);
      this.networkWarningShown = false;
      this.networkCollision = false;
    }
    this.closeDispatchConsole();
  }

  garageData() {
    const wear = this.career.wear ?? 0;
    const repairCost = Math.max(0, Math.round(40 + wear * 3));
    return {
      credits: this.career.credits,
      wear,
      repairCost,
      canRepair: wear > 0 && this.career.credits >= repairCost,
      upgrades: Object.entries(CAREER_UPGRADES).map(([id, def]) => ({
        id,
        ...def,
        owned: this.career.upgrades.includes(id),
      })),
    };
  }

  openGarage() {
    this.ui.showGarage?.(this.garageData());
    return true;
  }

  repairTrain() {
    const wear = this.career.wear ?? 0;
    const repairCost = Math.max(0, Math.round(40 + wear * 3));
    if (wear <= 0) {
      this.ui.toast?.('车辆状况良好，无需保养', 'info', 2600);
      return false;
    }
    if (this.career.credits < repairCost) {
      this.ui.toast?.(`资金不足 · 保养需要 ¥${repairCost}`, 'warn', 3000);
      return false;
    }
    this.career.credits -= repairCost;
    this.career.wear = 0;
    this.saveCareer();
    this.unlockAchievement('master_mechanic');
    this.ui.showGarage?.(this.garageData());
    this.ui.toast?.(`车辆保养完成 · -¥${repairCost}`, 'good', 3000);
    return true;
  }

  loadLeaderboard() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-leaderboard') || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  recordLeaderboard({ key, score, max, grade, label }) {
    const boardKey = key || 'loop';
    const boards = this.loadLeaderboard();
    const rows = Array.isArray(boards[boardKey]) ? boards[boardKey] : [];
    rows.push({
      score: Math.round(Number(score) || 0),
      max: Math.round(Number(max) || 600),
      grade: grade || 'D',
      label: label || LEADERBOARD_LABELS[boardKey] || boardKey,
      at: Date.now(),
    });
    rows.sort((a, b) => b.score - a.score);
    boards[boardKey] = rows.slice(0, 5);
    try { localStorage.setItem('akiyama-leaderboard', JSON.stringify(boards)); } catch { /* ignore */ }
    return boards[boardKey];
  }

  leaderboardData() {
    const boards = this.loadLeaderboard();
    const order = ['loop', 'express', 'rain', 'night', 'fog', 'shunt', 'daily', 'special-storm', 'special-night-fog'];
    const keys = [...new Set([...order.filter((key) => boards[key]), ...Object.keys(boards).filter((key) => Array.isArray(boards[key]))])];
    return keys.map((key) => ({
      key,
      label: LEADERBOARD_LABELS[key] || key,
      rows: boards[key].slice().sort((a, b) => b.score - a.score).slice(0, 5),
    }));
  }

  openLeaderboard() {
    this.ui.showLeaderboard?.(this.leaderboardData());
    return true;
  }

  achievementSummary() {
    const categories = Object.entries(ACHIEVEMENT_CATEGORY).reduce((map, [category, ids]) => {
      for (const id of ids) map[id] = category;
      return map;
    }, {});
    return Object.entries(ACHIEVEMENTS).map(([id, def]) => ({
      id,
      name: def.name,
      desc: def.desc,
      category: categories[id] ?? 'career',
      unlocked: this.achievements?.has(id) ?? false,
    }));
  }

  openAchievements() {
    this.ui.showAchievements?.(this.achievementSummary());
    return true;
  }

  purchaseUpgrade(id) {
    const def = CAREER_UPGRADES[id];
    if (!def || this.career.upgrades.includes(id) || this.career.credits < def.cost) return false;
    this.career.credits -= def.cost;
    this.career.upgrades.push(id);
    this.saveCareer();
    this.train.setUpgrades?.(this.career.upgrades);
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.showGarage?.(this.garageData());
    this.ui.toast(`已安装 · ${def.name}`, 'good', 3000);
    return true;
  }

  loadCareer() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-career') || 'null');
      if (raw && Number.isFinite(raw.credits) && Number.isFinite(raw.xp)) {
        return {
          credits: Math.max(0, Math.round(raw.credits)),
          xp: Math.max(0, Math.round(raw.xp)),
          services: Math.max(0, Math.round(raw.services || 0)),
          upgrades: Array.isArray(raw.upgrades) ? raw.upgrades.filter((id) => id in CAREER_UPGRADES) : [],
          shift: raw.shift && Array.isArray(raw.shift.scenarios) ? raw.shift : null,
          carryLeftBehind: Math.max(0, Math.min(40, Math.round(raw.carryLeftBehind || 0))),
          contractStreak: Math.max(0, Math.round(raw.contractStreak || 0)),
          bestContractStreak: Math.max(0, Math.round(raw.bestContractStreak || 0)),
          specialRuns: Math.max(0, Math.round(raw.specialRuns || 0)),
          bestSpecial: Math.max(0, Math.round(raw.bestSpecial || 0)),
          badges: Array.isArray(raw.badges) ? raw.badges.filter((id) => id in CAREER_BADGES) : [],
          wear: Math.max(0, Math.min(100, Math.round(raw.wear || 0))),
        };
      }
    } catch { /* ignore */ }
    return { credits: 0, xp: 0, services: 0, upgrades: [], shift: null, carryLeftBehind: 0, contractStreak: 0, bestContractStreak: 0, specialRuns: 0, bestSpecial: 0, badges: [], wear: 0 };
  }

  saveCareer() {
    try { localStorage.setItem('akiyama-career', JSON.stringify(this.career)); } catch { /* ignore */ }
  }

  rankInfo(xp = this.career.xp) {
    let index = 0;
    for (let i = 0; i < CAREER_RANKS.length; i++) if (xp >= CAREER_RANKS[i].xp) index = i;
    const current = CAREER_RANKS[index];
    const next = CAREER_RANKS[index + 1] ?? null;
    const span = next ? next.xp - current.xp : 1;
    return {
      level: index + 1,
      title: current.title,
      nextTitle: next?.title ?? '最高职级',
      nextXp: next?.xp ?? null,
      progress: next ? Math.min(1, (xp - current.xp) / span) : 1,
    };
  }

  careerTitle() {
    const best = this.career?.bestContractStreak ?? 0;
    if (best >= 10) return '秋山传奇';
    if (best >= 6) return '金牌司机';
    if (best >= 3) return '服务之星';
    if (best >= 1) return '可靠司机';
    return '见习服务';
  }

  careerUiData() {
    const rank = this.rankInfo();
    const shift = this.career.shift;
    return {
      credits: this.career.credits,
      xp: this.career.xp,
      services: this.career.services,
      contractStreak: this.career.contractStreak ?? 0,
      serviceTitle: this.careerTitle(),
      bestContractStreak: this.career.bestContractStreak ?? 0,
      badgeCount: this.career.badges?.length ?? 0,
      ...rank,
      nextTitle: rank.nextTitle,
      nextXp: rank.nextXp,
      shift: shift ? { index: shift.index, total: shift.total } : null,
    };
  }

  clearCareerShift(persist = true) {
    if (!this.career?.shift) return;
    this.career.shift = null;
    if (persist) this.saveCareer();
    this.ui.setCareerButton?.(this.careerUiData());
  }

  defaultCareerPlan() {
    return [...CAREER_SHIFT_SCENARIOS];
  }

  openCareerBriefing() {
    if (this.career.shift) return false;
    const options = ['loop', 'rain', 'night', 'express', 'fog'].map((id) => ({
      id,
      name: SCENARIOS[id].name,
      pay: CAREER_PAY[id] ?? 220,
      risk: SCENARIOS[id].fog ? '浓雾低能见度' : SCENARIOS[id].rain ? '湿轨低黏着' : SCENARIOS[id].night ? '夜间低能见度' : id === 'express' ? '两站紧点' : '标准',
    }));
    this.ui.showCareerBriefing?.({
      plan: this.defaultCareerPlan(),
      options,
      wallet: this.career.credits,
      rank: this.rankInfo(),
      contractStreak: this.career.contractStreak ?? 0,
      serviceTitle: this.careerTitle(),
      badgeCount: this.career.badges?.length ?? 0,
    });
    return true;
  }

  startSpecialService() {
    if (this.career.shift) {
      this.ui.toast('请先完成或放弃当前职业班次', 'warn', 3000);
      return false;
    }
    if ((this.career.bestContractStreak ?? 0) < 3) return false;
    this.selectScenario('loop');
    this.startGame();
    this.specialService = true;
    this.specialWeather = true;
    this.specialDemandFactor = 1.5;
    this.specialTier = (this.career.bestContractStreak ?? 0) >= 6 ? 'night-fog' : 'storm';
    this.ui.setBestScore?.(this.bestScore());
    this.rainMode = true;
    this.world.setWeather(true);
    this.audio.setRain(1);
    this.audio.setMusicTrack('rain');
    this.train.setRainMode(true);
    this.ui.setWeatherLabel('rain');
    const elite = (this.career.bestContractStreak ?? 0) >= 6;
    if (elite) {
      this.specialNight = true;
      this.specialFog = true;
      this.fogMode = true;
      this.clockBase = 23 * 3600 + 10 * 60;
      this.world.setClock(this.clockBase / 3600);
      this.world.setNightMode(true);
      this.world.setFogMode(true);
      this.train.setNightMode(true);
      this.train.setFogMode(true);
      this.audio.setMusicTrack('fog');
      this.ui.setWeatherLabel('fog');
    }
    this.serviceContract = {
      label: elite ? '金牌浓雾专列 · 滞留 ≤ 6 人' : '金牌雷雨专列 · 滞留 ≤ 6 人',
      bonus: 180,
      penalty: 90,
      check: (r) => r.leftBehindTotal <= 6,
    };
    this.ui.toast(elite ? '金牌专列 · 深夜浓雾救援 · 客流 +50%' : '金牌专列 · 雷雨高峰 · 客流 +50%', 'warn', 5200);
    this.ui.setCareerButton?.(this.careerUiData());
    return true;
  }

  startCareerShift(plan = null) {
    let shift = this.career.shift;
    if (!shift) {
      const chosen = Array.isArray(plan) && plan.length ? plan : this.defaultCareerPlan();
      const scenarios = chosen.map((id) => (SCENARIOS[id] ? id : 'loop')).slice(0, 3);
      while (scenarios.length < 3) scenarios.push('loop');
      shift = {
        scenarios,
        index: 0,
        total: 3,
        credits: 0,
        xp: 0,
        results: [],
      };
      this.career.shift = shift;
      this.saveCareer();
    }
    const scenarioId = shift.scenarios[shift.index] ?? 'loop';
    this.selectScenario(scenarioId);
    this.startGame({ keepCareerShift: true });
    this.carryLeftBehind = this.career.carryLeftBehind ?? 0;
    if (this.carryLeftBehind > 0) this.ui.toast(`上一班滞留 ${this.carryLeftBehind} 人改乘本班 · 首站客流增加`, 'warn', 4000);
    const baseContract = CAREER_CONTRACTS[this.scenarioId] ?? null;
    this.serviceContract = baseContract && (this.career.bestContractStreak ?? 0) >= 3
      ? { ...baseContract, label: `金牌 · ${baseContract.label}`, bonus: baseContract.bonus + 80, penalty: baseContract.penalty + 40 }
      : baseContract;
    this.specialService = (this.career.bestContractStreak ?? 0) >= 3 && shift.index >= shift.total - 1;
    this.specialDemandFactor = this.specialService ? 1.4 : 1;
    this.specialTier = this.specialService ? ((this.career.bestContractStreak ?? 0) >= 6 ? 'night-fog' : 'storm') : null;
    if (this.specialTier) this.ui.setBestScore?.(this.bestScore());
    if (this.specialService) {
      this.specialWeather = true;
      this.rainMode = true;
      this.world.setWeather(true);
      this.audio.setRain(1);
      this.audio.setMusicTrack('rain');
      this.train.setRainMode(true);
      this.ui.setWeatherLabel('rain');
      this.ui.toast('金牌雷雨加班 · 客流 +40% · 湿轨注意制动', 'warn', 5200);
      if ((this.career.bestContractStreak ?? 0) >= 6) {
        this.specialNight = true;
        this.specialFog = true;
        this.fogMode = true;
        this.clockBase = 23 * 3600 + 10 * 60;
        this.world.setClock(this.clockBase / 3600);
        this.world.setNightMode(true);
        this.world.setFogMode(true);
        this.train.setNightMode(true);
        this.train.setFogMode(true);
        this.audio.setMusicTrack('fog');
        this.ui.setWeatherLabel('fog');
        this.ui.toast('深夜雷雨浓雾 · 救援回送 · 能见度极低', 'warn', 5200);
      }
    }
    if (this.serviceContract) this.ui.toast(`本班服务合约：${this.serviceContract.label}`, 'info', 4200);
    this.ui.hideCareerBriefing?.();
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.toast(`职业班次 ${shift.index + 1}/${shift.total} · ${this.scenario.name}`, 'good', 4200);
    return true;
  }

  startNextCareerService() {
    const shift = this.career.shift;
    if (!shift || shift.index >= shift.total) {
      this.clearCareerShift();
      return false;
    }
    const scenarioId = shift.scenarios[shift.index] ?? 'loop';
    this.selectScenario(scenarioId);
    this.startGame({ keepCareerShift: true });
    this.carryLeftBehind = this.career.carryLeftBehind ?? 0;
    if (this.carryLeftBehind > 0) this.ui.toast(`上一班滞留 ${this.carryLeftBehind} 人改乘本班 · 首站客流增加`, 'warn', 3800);
    const baseContract = CAREER_CONTRACTS[this.scenarioId] ?? null;
    this.serviceContract = baseContract && (this.career.bestContractStreak ?? 0) >= 3
      ? { ...baseContract, label: `金牌 · ${baseContract.label}`, bonus: baseContract.bonus + 80, penalty: baseContract.penalty + 40 }
      : baseContract;
    this.specialService = (this.career.bestContractStreak ?? 0) >= 3 && shift.index >= shift.total - 1;
    this.specialDemandFactor = this.specialService ? 1.4 : 1;
    this.specialTier = this.specialService ? ((this.career.bestContractStreak ?? 0) >= 6 ? 'night-fog' : 'storm') : null;
    if (this.specialTier) this.ui.setBestScore?.(this.bestScore());
    if (this.specialService) {
      this.specialWeather = true;
      this.rainMode = true;
      this.world.setWeather(true);
      this.audio.setRain(1);
      this.audio.setMusicTrack('rain');
      this.train.setRainMode(true);
      this.ui.setWeatherLabel('rain');
      this.ui.toast('金牌雷雨加班 · 客流 +40% · 湿轨注意制动', 'warn', 5200);
      if ((this.career.bestContractStreak ?? 0) >= 6) {
        this.specialNight = true;
        this.specialFog = true;
        this.fogMode = true;
        this.clockBase = 23 * 3600 + 10 * 60;
        this.world.setClock(this.clockBase / 3600);
        this.world.setNightMode(true);
        this.world.setFogMode(true);
        this.train.setNightMode(true);
        this.train.setFogMode(true);
        this.audio.setMusicTrack('fog');
        this.ui.setWeatherLabel('fog');
        this.ui.toast('深夜雷雨浓雾 · 救援回送 · 能见度极低', 'warn', 5200);
      }
    }
    if (this.serviceContract) this.ui.toast(`本班服务合约：${this.serviceContract.label}`, 'info', 3800);
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.toast(`下一班 · ${shift.index + 1}/${shift.total} · ${this.scenario.name}`, 'good', 3800);
    return true;
  }

  awardCareer({ total, scoreMax, grade, passengerAvg, overspeedEvents, emergencies, energy, failed = false, leftBehindTotal = 0, dwellOverruns = 0, contractMet = null, contractLabel = null, contractBonus = 0, specialBonus = 0, specialTier = null, comboBonus = 0 }) {
    const avg = scoreMax > 0 ? (total / scoreMax) * 100 : 0;
    const ecoFactor = this.career.upgrades?.includes('eco') ? 0.70 : 1;
    const energyCost = Math.max(0, Math.round((energy ?? 0) * 0.25 * ecoFactor));
    const base = CAREER_PAY[this.scenarioId] ?? 220;
    const currentRank = this.rankInfo();
    const rankBonus = 1 + Math.max(0, currentRank.level - 1) * 0.05;
    const measuredStreak = contractLabel ? (contractMet ? (this.career.contractStreak ?? 0) + 1 : 0) : (this.career.contractStreak ?? 0);
    const streakBonus = contractMet ? Math.min(200, measuredStreak * 20) : 0;
    const maintenance = failed ? 0 : Math.max(0, Math.round(20 + emergencies * 8 + overspeedEvents * 3));
    const payout = failed ? 0 : Math.max(0, Math.round(
      (base + avg * 2.1 + (passengerAvg ?? 100) * 0.8 - overspeedEvents * 10 - emergencies * 15 - energyCost - maintenance) * rankBonus
    ) + (contractBonus ?? 0) + streakBonus + (specialBonus ?? 0) + (comboBonus ?? 0));
    const xp = failed ? 0 : Math.round(30 + avg * 1.15 + (passengerAvg ?? 100) * 0.35);
    const beforeRank = this.rankInfo();
    this.career.credits += payout;
    this.career.xp += xp;
    this.career.services += 1;
    this.career.wear = clamp((this.career.wear ?? 0) + Math.round(emergencies * 3 + overspeedEvents * 1.5 + (dwellOverruns ?? 0) * 0.5), 0, 100);
    const afterRank = this.rankInfo();
    let shiftInfo = null;
    if (this.career.shift) {
      const shift = this.career.shift;
      shift.credits = (shift.credits ?? 0) + payout;
      shift.xp = (shift.xp ?? 0) + xp;
      shift.results = [...(shift.results ?? []), { scenario: this.scenario.name, grade, score: Math.round(total), max: scoreMax, failed }];
      if (failed) {
        shiftInfo = {
          index: shift.index,
          total: shift.total,
          credits: shift.credits,
          xp: shift.xp,
          completed: false,
          failed: true,
          hasNext: false,
          nextScenario: null,
        };
        this.career.shift = null;
      } else {
        shift.index += 1;
        const completed = shift.index >= shift.total;
        shiftInfo = {
          index: completed ? shift.total : shift.index,
          total: shift.total,
          credits: shift.credits,
          xp: shift.xp,
          results: shift.results,
          completed,
          failed: false,
          hasNext: !completed,
          nextScenario: completed ? null : (SCENARIOS[shift.scenarios[shift.index]]?.name ?? '下一班'),
        };
        if (completed) this.career.shift = null;
      }
    }
    this.career.carryLeftBehind = failed ? 0 : Math.min(40, Math.round((leftBehindTotal ?? 0) * 0.6 + (dwellOverruns ?? 0) * 2));
    this.career.contractStreak = measuredStreak;
    this.career.bestContractStreak = Math.max(this.career.bestContractStreak ?? 0, measuredStreak);
    let newBadge = null;
    if (specialTier && !failed) {
      const badgeId = specialTier === 'night-fog' ? 'night_rescue' : 'storm_runner';
      this.career.badges ??= [];
      if (!this.career.badges.includes(badgeId)) {
        this.career.badges.push(badgeId);
        newBadge = CAREER_BADGES[badgeId];
      }
    }
    if (specialTier) {
      this.career.specialRuns = (this.career.specialRuns ?? 0) + 1;
      this.career.bestSpecial = Math.max(this.career.bestSpecial ?? 0, Math.round(total));
    }
    this.saveCareer();
    this.ui.setCareerButton?.(this.careerUiData());
    if (failed) this.ui.toast('服务未完成 · 本班收入取消', 'bad', 4200);
    if (afterRank.level > beforeRank.level) {
      this.ui.toast(`职级提升 · ${afterRank.title}（Lv${afterRank.level}）`, 'good', 4200);
    }
    return {
      payout,
      maintenance,
      contractMet,
      contractLabel,
      contractBonus,
      contractStreak: measuredStreak,
      streakBonus,
      serviceTitle: this.careerTitle(),
      specialBonus,
      specialTier,
      newBadge,
      xp,
      credits: this.career.credits,
      services: this.career.services,
      bestContractStreak: this.career.bestContractStreak ?? 0,
      badgeCount: this.career.badges?.length ?? 0,
      level: afterRank.level,
      rank: afterRank.title,
      nextRank: afterRank.nextTitle,
      nextXp: afterRank.nextXp,
      progress: afterRank.progress,
      rankBonus,
      failed,
      shift: shiftInfo,
    };
  }

  junctionAvailable() {
    if (!this.world.branch) return false;
    const near = Math.abs(this.route.signedDelta(this.train.state.s, this.world.branch.startS)) < 28;
    return near && this.train.state.v < 1.5 && (this.mode === 'running' || this.mode === 'doors');
  }

  tryBranchJunction() {
    if (this.branchMode) {
      if (this.train.state.s > 22 || this.train.state.v > 1.5) {
        this.ui.toast('请退行至支线起点并停稳后再返回主线', 'warn', 3000);
        return false;
      }
      this.train.route = this.route;
      this.train.state.s = this.world.branch.startS;
      this.branchMode = false;
      this.branchTask = null;
      this.ui.setLineMap?.('main');
      this.targetStation = this.route.stations[5] ?? this.route.stations[0];
      this.targetIndex = this.targetStation.index;
      this.world.branch.branchTrain.visible = true;
      this.ui.toast('已返回秋山环线 · 注意主线信号', 'good', 3800);
      this.updateHud(this.signalStates());
      return true;
    }
    if (!this.junctionAvailable()) {
      this.ui.toast('靠近松谷支线道岔并停稳后进入支线', 'warn', 3000);
      return false;
    }
    this.train.route = this.world.branch.asRoute();
    this.train.state.s = 0.5;
    this.branchMode = true;
    this.ui.setLineMap?.('branch', this.world.branch);
    this.unlockCodex('line-branch');
    this.unlockCodex('vehicle-branch');
    this.branchTask = this.makeBranchTask(0.5, this.clockElapsed);
    this.stopSequence = [];
    this.targetStation = null;
    this.targetIndex = 0;
    this.scheduleArrivals = [];
    this.world.branch.branchTrain.visible = false;
    this.ui.toast('已进入松谷支线 · 前往矿口停车结算', 'good', 4200);
    this.updateBranchHud();
    return true;
  }

  makeBranchTask(startS, startedAt) {
    this.branchCargoIndex = ((this.branchCargoIndex ?? -1) + 1) % BRANCH_CARGO.length;
    const cargo = BRANCH_CARGO[this.branchCargoIndex];
    return {
      startS,
      startedAt,
      targetS: Math.max(1, this.train.route.length - 35),
      plannedSec: Math.max(45, Math.round(this.train.route.length / 7)),
      cargo,
      unloading: false,
      unloadProgress: 0,
      complete: false,
      result: null,
    };
  }

  startBranchMode() {
    this.ui.setLineMap?.('branch', this.world.branch);
    this.unlockCodex('line-branch');
    this.unlockCodex('vehicle-branch');
    this.stopSequence = [];
    this.targetStation = null;
    this.targetIndex = 0;
    this.targetArrival = null;
    this.scheduleArrivals = [];
    this.doorsMinDwell = 0;
    this.dwellTime = 0;
    this.lastBranchHud = -1;
    this.branchTask = this.makeBranchTask(this.train.state.s, this.clockElapsed);
    this.ui.hideDoors();
    this.ui.showHud();
    this.ui.setScenario('branch');
    this.ui.toast('松谷支线试驾 · 单线至矿口 · 终点车挡前停车', 'info', 5200);
    this.updateBranchHud();
  }

  updateBranchHud() {
    this.ui.updateHud(this.branchHudData());
  }

  branchHudData() {
    const route = this.train.route;
    const st = this.train.state;
    return {
      clock: this.clockBase + this.clockElapsed,
      s: st.s,
      speedKmh: this.train.speedKmh,
      limit: 40,
      nextLimit: null,
      nextStation: this.branchTask ? { name: '矿口', key: 'branch-mine', stopS: this.branchTask.targetS } : null,
      platform: null,
      nextStationDistance: this.branchTask ? Math.max(0, this.branchTask.targetS - st.s) : Math.max(0, route.length - st.s),
      signal: { aspect: 'green', distance: 0 },
      grade: route.gradeAt(st.s),
      tractiveForce: st.tractiveForce,
      tractionNotch: st.tractionNotch,
      brakeNotch: st.brakeNotch,
      brakeDecel: st.brakeDecel,
      emergency: st.emergency,
      doorsOpen: st.doorsOpen,
      brakePipe: st.brakePipe,
      brakeCylinder: st.brakeCylinder,
      score: 0,
      scheduleDelta: this.branchTask && !this.branchTask.complete ? this.branchTask.plannedSec - (this.clockElapsed - this.branchTask.startedAt) : null,
      passedStationKeys: new Set(),
      careerShift: null,
      safety: '支线 ATP',
      junction: this.branchMode && st.s < 22 && st.v < 1.5,
      junctionLabel: '返回主线',
    };
  }

  showTutorialGuide() {
    this.ui.showCoach?.({
      onStart: () => { this.ui.hideCoach?.(); this.startGame(); },
      onSkip: () => { this.ui.hideCoach?.(); },
    });
  }

  maybeStartTutorial() {
    let seen = false;
    try { seen = !!localStorage.getItem('akiyama-tutorial-v2'); } catch { /* ignore */ }
    if (seen) return;
    this.tutorialActive = true;
    this.tutorialIndex = 0;
    this.ui.showTutorial?.({ ...TUTORIAL_STEPS[0], index: 0, total: TUTORIAL_STEPS.length });
  }

  nextTutorial() {
    if (!this.tutorialActive) return;
    this.tutorialIndex = (this.tutorialIndex ?? 0) + 1;
    if (this.tutorialIndex >= TUTORIAL_STEPS.length) {
      this.finishTutorial();
      return;
    }
    this.ui.showTutorial?.({ ...TUTORIAL_STEPS[this.tutorialIndex], index: this.tutorialIndex, total: TUTORIAL_STEPS.length });
  }

  finishTutorial() {
    this.tutorialActive = false;
    this.ui.hideTutorial?.();
    try { localStorage.setItem('akiyama-tutorial-v2', '1'); } catch { /* ignore */ }
  }

  startShuntMode() {
    this.audio.setMusicTrack?.('shunt');
    const station = this.route.stations[5];
    const startS = station.stopS - 140;
    const wagonS = station.stopS - 35;
    const couplingS = wagonS - 5.8;
    this.train.reset({ s: startS, doorsOpen: false, speed: 0 });
    this.train.state.reverser = 1;
    this.train.state.direction = 1;
    this.shuntCargoIndex = ((this.shuntCargoIndex ?? -1) + 1) % SHUNT_CARGO_TYPES.length;
    const cargo = SHUNT_CARGO_TYPES[this.shuntCargoIndex];
    this.mode = 'running';
    this.shuntState = {
      phase: 'approach',
      station,
      startS,
      wagonS,
      couplingS,
      pushTargetS: station.stopS - 6.0,
      pushError: 0,
      startTime: this.clockElapsed,
      phaseStarted: this.clockElapsed,
      couplingSpeed: 0,
      maxImpact: 0,
      cargoDamage: 0,
      collisions: 0,
      collisionRecorded: false,
      hoseConnected: false,
      cargo,
      freightContract: { label: `${cargo.name} · 完好送达（货损 ≤ ${cargo.damageLimit}% 且用时 ≤ 240 秒）`, bonus: cargo.bonus, penalty: cargo.penalty },
      impactPenalty: 0,
      coupled: false,
      dock: (this.shuntCargoIndex % 2) + 1,
      queue: (this.shuntCargoIndex + 2) % 3,
      craneBusy: false,
      loadDuration: (cargo.loadSec ?? 8) + ((this.shuntCargoIndex + 2) % 3) * 1.5,
      unloadDuration: cargo.unloadSec ?? 6,
      loading: false,
      loadProgress: 0,
      loaded: false,
      loadingBonus: 0,
      unloading: false,
      unloadProgress: 0,
      unloaded: false,
      unloadingBonus: 0,
      brakeHold: 0,
      overspeedEvents: 0,
      overspeedTime: 0,
      completed: false,
    };
    this.targetIndex = 5;
    this.targetStation = station;
    this.scheduleArrivals = [];
    this.targetArrival = null;
    this.doorsMinDwell = 0;
    this.dwellTime = 0;
    this.doorReleaseAt = null;
    this.arrivedThisStop = null;
    this.world.setShuntWagon?.(true, wagonS);
    this.ui.hideDoors();
    this.ui.showDepartHint(false);
    this.ui.showShuntPanel?.(true);
    this.ui.toast(`调车限速 15 km/h · ${cargo.name} ${Math.round(cargo.massKg / 1000)} t · 货损 ≤ ${cargo.damageLimit}% · 挂车后按 R 换向退行`, 'info', 6800);
    this.updateHud(this.signalStates());
    this.ui.updateShuntPanel?.(this.shuntPanelData());
  }

  shuntPanelData() {
    const s = this.shuntState;
    if (!s) return null;
    const elapsed = this.clockElapsed - s.startTime;
    const instructions = {
      approach: 'W 前进对位，车钩前停车（< 0.5 m/s）',
      hose: '车钩已连接 · 按 U 连接制动软管',
      pull: '按 R 换向（后退），W 后退牵出至少 35 m',
      push: '按 R 换向（前进），W 前进推送货车，对位松谷停车标',
      brake: '保持制动 3 档以上，完成制动试验',
      uncouple: '制动试验通过 · 按 U 或点击“摘钩”完成作业',
    };
    const phaseNames = { approach: '01 挂车', hose: '02 软管', pull: '03 牵出', push: '04 推送对位', brake: '05 制动试验', uncouple: '06 摘钩' };
    const gap = s.coupled ? 0 : Math.max(0, s.couplingS - this.train.state.s);
    const pullDistance = Math.max(0, Math.min(35, s.couplingS - this.train.state.s));
    const pushGap = Math.max(0, (s.pushTargetS ?? s.couplingS) - this.train.state.s);
    const liveInstructions = {
      ...instructions,
      approach: `W 前进对位，距车钩 ${Math.max(0, Math.round(gap))} m，车钩前停车（< 0.5 m/s）`,
      pull: `按 R 换向（后退），W 后退牵出 ${Math.round(pullDistance)} / 35 m`,
      push: `按 R 换向（前进），W 前进推送货车，距停车标 ${Math.round(pushGap)} m`,
      brake: `保持制动 3 档以上 ${Math.min(3, s.brakeHold ?? 0).toFixed(1)} / 3.0 s`,
    };
    return {
      phase: phaseNames[s.phase] ?? s.phase,
      phaseKey: s.phase,
      instruction: liveInstructions[s.phase] ?? '',
      gap,
      pullDistance,
      pullTarget: 35,
      pushGap,
      impact: s.couplingSpeed,
      elapsed,
      overspeed: s.overspeedEvents,
      brakeHold: s.brakeHold,
      cargo: s.cargo?.name ?? '',
      cargoMass: s.cargo?.massKg ?? 35000,
      cargoDamage: s.cargoDamage ?? 0,
      loading: !!s.loading,
      loadProgress: s.loadProgress ?? 0,
      loadDuration: s.loadDuration ?? 8,
      loaded: !!s.loaded,
      canLoad: !s.loading && !s.loaded && ['hose', 'pull', 'push'].includes(s.phase) && this.train.state.v < 0.3,
      unloading: !!s.unloading,
      unloadProgress: s.unloadProgress ?? 0,
      unloadDuration: s.unloadDuration ?? 6,
      unloaded: !!s.unloaded,
      canUnload: !!s.loaded && !s.unloading && !s.unloaded && this.train.state.v < 0.3,
      dock: s.dock ?? 1,
      queue: s.queue ?? 0,
      craneBusy: !!s.craneBusy,
      baseFreight: s.cargo?.bonus ?? 0,
      loadBonus: s.loadingBonus ?? 0,
      unloadBonus: s.unloadingBonus ?? 0,
      damagePenalty: Math.round(Math.max(0, s.cargoDamage ?? 0) * (s.cargo?.penalty ?? 40) / Math.max(1, s.cargo?.damageLimit ?? 10)),
      estimatedPayout: Math.max(0, (s.cargo?.bonus ?? 0) + (s.loadingBonus ?? 0) + (s.unloadingBonus ?? 0) - Math.round(Math.max(0, s.cargoDamage ?? 0) * (s.cargo?.penalty ?? 40) / Math.max(1, s.cargo?.damageLimit ?? 10))),
    };
  }

  updateShunt(dt) {
    const s = this.shuntState;
    if (!s || s.completed) return;
    const tr = this.train.state;
    if (s.loading) {
      s.loadProgress = (s.loadProgress ?? 0) + dt;
      this.world.animateFreightLoading?.(Math.min(1, s.loadProgress / (s.loadDuration ?? 8)));
      if (s.loadProgress >= (s.loadDuration ?? 8)) {
        s.loading = false;
        s.craneBusy = false;
        s.loaded = true;
        s.loadingBonus = 80;
        s.freightContract.bonus = (s.freightContract.bonus ?? 0) + s.loadingBonus;
        const cargoCodex = { '集装箱': 'cargo-container', '钢卷': 'cargo-coil', '精密设备': 'cargo-precision' }[s.cargo?.name];
        if (cargoCodex) this.unlockCodex(cargoCodex);
        this.ui.toast(`装货完成 · 货运合同 +¥${s.loadingBonus}`, 'good', 4200);
      }
    }
    if (s.unloading) {
      s.unloadProgress = (s.unloadProgress ?? 0) + dt;
      this.world.animateFreightLoading?.(Math.max(0, 1 - s.unloadProgress / (s.unloadDuration ?? 6)));
      if (s.unloadProgress >= (s.unloadDuration ?? 6)) {
        s.unloading = false;
        s.craneBusy = false;
        s.unloaded = true;
        s.unloadingBonus = 120;
        s.freightContract.bonus = (s.freightContract.bonus ?? 0) + s.unloadingBonus;
        s.freightContract.delivered = true;
        this.unlockAchievement('freight_loader');
        this.ui.toast(`卸货交付完成 · 货运合同 +¥${s.unloadingBonus}`, 'good', 4400);
      }
    }
    if (s.phase === 'approach') {
      const gap = s.couplingS - tr.s;
      if (gap <= 0.65 && gap > -1.2 && tr.v < 1.2) {
        s.coupled = true;
        s.couplingSpeed = tr.v;
        s.maxImpact = Math.max(s.maxImpact ?? 0, tr.v);
        const impactLimit = s.cargo?.impactLimit ?? 0.7;
        s.impactPenalty = tr.v > impactLimit ? 18 : tr.v > impactLimit * 0.7 ? 8 : 0;
        if (tr.v > impactLimit * 1.3) s.cargoDamage += 15;
        else if (tr.v > impactLimit) s.cargoDamage += 6;
        this.train.attachedMassKg = s.cargo?.massKg ?? 35000;
        s.phase = 'hose';
        s.phaseStarted = this.clockElapsed;
        this.audio.chime();
        this.ui.toast(`车钩连接 · 冲击 ${tr.v.toFixed(2)} m/s${s.impactPenalty ? ' · 冲击扣分' : ''}${s.cargoDamage ? ' · 货物受损' : ''} · 连接制动软管`, s.impactPenalty ? 'warn' : 'good', 4400);
      }
    } else if (s.phase === 'pull') {
      if (tr.s <= s.couplingS - 35 && tr.v < 0.5) {
        s.phase = 'push';
        s.phaseStarted = this.clockElapsed;
        this.ui.toast('牵出完成 · 换向前进，推送货车对位', 'good', 3800);
      }
    } else if (s.phase === 'push') {
      const targetS = s.pushTargetS ?? (s.couplingS + 35);
      if (!s.collisionRecorded && tr.s > targetS + 2 && tr.v > 0.5) {
        s.collisionRecorded = true;
        s.collisions += 1;
        s.cargoDamage += 20;
        tr.v = Math.min(tr.v, 0.2);
        this.audio.alertBeep?.();
        this.ui.toast('推送越过停车标 · 货车缓冲器碰撞，货物受损', 'bad', 4200);
      }
      if (tr.s >= targetS - 0.6 && tr.v < 0.35) {
        s.pushError = Math.max(0, tr.s - targetS);
        s.phase = 'brake';
        s.phaseStarted = this.clockElapsed;
        this.ui.toast(`对位完成 · 误差 ${s.pushError.toFixed(1)} m · 保持制动 3 档以上进行制动试验`, 'good', 4200);
      }
    } else if (s.phase === 'brake') {
      if (tr.brakeNotch >= 3 && tr.v < 0.1) {
        s.brakeHold += dt;
        if (s.brakeHold >= 3) {
          s.phase = 'uncouple';
          s.phaseStarted = this.clockElapsed;
          this.ui.toast('制动试验通过 · 按 U 摘钩完成调车作业', 'good', 4200);
        }
      } else {
        s.brakeHold = 0;
      }
    } else if (s.phase === 'uncouple') {
      // 等待司机按 U 摘钩
    }
    if (s.coupled && s.phase !== 'brake' && s.phase !== 'complete') {
      this.world.setShuntWagon?.(true, tr.s + 6.0);
    }
    if (tr.v * 3.6 > 15 && !this.overspeedActive) {
      s.overspeedEvents += 1;
      this.ui.toast('调车超速 · 限速 15 km/h', 'bad', 2600);
    }
    if (tr.v * 3.6 > 15) s.overspeedTime += dt;
    this.overspeedActive = tr.v * 3.6 > 15;
    this.ui.updateShuntPanel?.(this.shuntPanelData());
  }

  loadFreight() {
    const s = this.shuntState;
    if (!s || s.loading || s.loaded) return false;
    if (!['hose', 'pull', 'push'].includes(s.phase)) return false;
    if (this.train.state.v > 0.3) {
      this.ui.toast('请先停稳再装货', 'warn', 2200);
      return false;
    }
    s.loading = true;
    s.craneBusy = true;
    s.loadProgress = 0;
    this.ui.toast(`开始装货 · ${s.cargo?.name ?? '货物'} · 约 ${s.loadDuration ?? 8} 秒`, 'info', 3200);
    this.ui.updateShuntPanel?.(this.shuntPanelData());
    return true;
  }

  unloadFreight() {
    const s = this.shuntState;
    if (!s || !s.loaded || s.unloading || s.unloaded) return false;
    if (this.train.state.v > 0.3) {
      this.ui.toast('请先停稳再卸货', 'warn', 2200);
      return false;
    }
    s.unloading = true;
    s.craneBusy = true;
    s.unloadProgress = 0;
    this.ui.toast(`开始卸货交付 · 约 ${s.unloadDuration ?? 6} 秒`, 'info', 3000);
    this.ui.updateShuntPanel?.(this.shuntPanelData());
    return true;
  }

  connectBrakeHose() {
    const s = this.shuntState;
    if (!s || s.phase !== 'hose') return false;
    s.hoseConnected = true;
    s.phase = 'pull';
    s.phaseStarted = this.clockElapsed;
    this.audio.chime();
    this.ui.toast('制动软管连接 · 按 R 换向（后退），W 后退牵出 35 m（车侧视角）', 'good', 4400);
    this.ui.updateShuntPanel?.(this.shuntPanelData());
    return true;
  }

  toggleWipers() {
    const on = this.train.setWipers(!this.train.wipersOn);
    this.ui.toast(`雨刷${on ? '开' : '关'}${!this.rainMode ? ' · 当前无雨' : ''}`, 'info', 2200);
    return on;
  }

  inspectStation(index) {
    const station = this.route.stations[index];
    if (!station) return null;
    const distance = this.route.ahead(this.train.state.s, station.stopS);
    const isTarget = this.targetStation?.index === index;
    const scheduled = isTarget && this.targetArrival != null ? formatClock(this.clockBase + this.targetArrival) : '—';
    const data = {
      index,
      name: station.name,
      en: station.en,
      distanceKm: distance / 1000,
      isTarget,
      scheduled,
      limit: this.route.limitAt(station.stopS),
    };
    this.ui.showStationInfo?.(data);
    return data;
  }

  setNotchDirect(kind, value) {
    const notch = Math.max(0, Math.round(Number(value) || 0));
    if (this.train.state.emergency) {
      this.ui.toast('紧急制动中 · 无法调整牵引/制动档', 'warn', 2200);
      return false;
    }
    if (kind === 'traction') {
      if (this.train.state.doorsOpen) {
        this.notifyInterlock();
        return false;
      }
      this.train.changeTraction(notch - this.train.state.tractionNotch);
    } else if (kind === 'brake') {
      this.train.changeBrake(notch - this.train.state.brakeNotch);
    } else {
      return false;
    }
    this.updateHud(this.signalStates());
    return true;
  }

  cabSwitchState() {
    return {
      headlights: this.train.headlightsOn,
      wipers: this.train.wipersOn,
      cabLight: (this.train.cabLightLevel ?? 2) > 0,
      pantograph: this.train.pantographOn !== false,
    };
  }

  contextTip() {
    if (this.mode === 'doors') {
      return this.train.state.doorsOpen
        ? '乘客上下车中：停站时间满足后按 T 关门发车。'
        : '车门已关闭：确认发车信号后按 W 牵引。';
    }
    if (this.mode !== 'running') return '开始运行后，提示按钮会根据车速、信号和下一站给出驾驶建议。';
    const st = this.train.state;
    if (st.emergency) return '紧急制动已施加：列车停稳后再次按空格缓解。';
    if (st.v > this.route.limitAt(st.s) + 3) return '当前超速：降低牵引或增加制动，恢复限速。';
    const target = this.targetStation;
    if (target) {
      const distance = this.route.ahead(st.s, target.stopS);
      if (distance < 80) return `距${target.name}停车标 ${Math.max(0, Math.round(distance))} m：轻制动并对准停车标。`;
      if (distance < 300) return `前方${target.name}：提前预判制动距离，注意停车标。`;
    }
    if (st.v < 0.2) return '列车停稳：按 W 增加牵引起步；到站后按 T 开门。';
    return '保持限速运行，注意前方信号和线路限速变化。';
  }

  showTip() {
    const tip = this.contextTip();
    this.ui.toast(`提示 · ${tip}`, 'info', 3400);
    return tip;
  }

  handleCabSwitch(action) {
    if (action === 'headlights') this.toggleHeadlights();
    else if (action === 'wipers') this.toggleWipers();
    else if (action === 'cabLight') this.cycleCabLight();
    else if (action === 'pantograph') this.togglePantograph();
    else if (action === 'tip') this.showTip();
    this.ui.setCabSwitches?.(this.cabSwitchState());
    return this.cabSwitchState();
  }

  togglePantograph() {
    if (this.mode !== 'running' && this.mode !== 'doors') return false;
    const on = this.train.setPantograph(!this.train.pantographOn);
    if (!on) {
      this.train.changeTraction(-8);
      this.ui.toast('受电弓降下 · 牵引已切断', 'warn', 2800);
    } else {
      this.ui.toast('受电弓升起 · 牵引可用', 'good', 2400);
    }
    return on;
  }

  cycleCabLight() {
    const level = this.train.cycleCabLight();
    const labels = ['关闭', '弱光', '全亮'];
    this.ui.toast(`驾驶室照明 · ${labels[level]}`, 'info', 1800);
    return level;
  }

  toggleHeadlights() {
    const on = this.train.setHeadlights(!this.train.headlightsOn);
    this.ui.toast(`头灯${on ? '开' : '关'}`, 'info', 1800);
    return on;
  }

  recoverFault() {
    if (this.mode !== 'running' && this.mode !== 'doors') return false;
    const now = this.clockElapsed;
    if (now < (this.tractionCutUntil ?? 0) || now < (this.derateUntil ?? 0)) {
      this.tractionCutUntil = 0;
      this.derateUntil = 0;
      this.train.tractionFactor = 1;
      this.audio?.chime?.();
      this.ui.toast('牵引故障复位 · 受电弓与变流器恢复正常', 'good', 3200);
      this.updateHud(this.signalStates());
      return true;
    }
    if ((this.doorCapacityPenalty ?? 0) > 0 && this.mode === 'doors') {
      this.clockElapsed += 8;
      this.dwellTime += 8;
      this.doorCapacityPenalty = 0;
      this.audio?.chime?.();
      this.ui.toast('车门隔离复位 · 载客上限恢复（+8 s）', 'good', 3400);
      this.showDoorsPanel();
      return true;
    }
    this.ui.toast('当前没有可复位的故障', 'info', 2200);
    return false;
  }

  shuntAction() {
    const s = this.shuntState;
    if (!s) return false;
    if (s.phase === 'hose') return this.connectBrakeHose();
    if (s.phase === 'uncouple') return this.uncoupleShunt();
    return false;
  }

  uncoupleShunt() {
    const s = this.shuntState;
    if (!s || s.phase !== 'uncouple') return false;
    s.completed = true;
    this.train.attachedMassKg = 0;
    this.finishShunt();
    return true;
  }

  finishShunt() {
    const s = this.shuntState;
    if (!s) return;
    this.train.attachedMassKg = 0;
    const elapsed = this.clockElapsed - s.startTime;
    const score = clamp(100 - s.impactPenalty - s.overspeedEvents * 14 - s.overspeedTime * 2 - Math.round((s.pushError ?? 0) * 2 + (s.cargoDamage ?? 0) * 0.35 + (s.collisions ?? 0) * 10) - Math.max(0, elapsed - 240) * 0.18, 0, 100);
    let grade = 'D';
    let sub = '调车完成，但冲击、超速或用时还有优化空间。';
    if (score >= 92) { grade = 'S'; sub = '干净利落的调车作业：轻挂、稳推、制动试验一次通过。'; }
    else if (score >= 82) { grade = 'A'; sub = '调车平稳，车钩冲击和用时控制得不错。'; }
    else if (score >= 70) { grade = 'B'; sub = '完成任务，挂车和推送还可以更柔和。'; }
    else if (score >= 55) { grade = 'C'; sub = '完成调车，注意限速与车钩冲击。'; }
    if ((s.cargoDamage ?? 0) > 0) sub += ` 货物受损 ${Math.round(s.cargoDamage)}%。`;
    if ((s.pushError ?? 0) > 1) sub += ` 推送对位误差 ${s.pushError.toFixed(1)} m。`;
    const cargoCondition = Math.max(0, 100 - Math.round((s.cargoDamage ?? 0) + (s.collisions ?? 0) * 15));
    const contract = s.freightContract ?? { label: '完好送达', bonus: 120, penalty: 40 };
    const contractMet = (s.cargoDamage ?? 0) <= (s.cargo?.damageLimit ?? 10) && elapsed <= 240;
    const contractBonus = contractMet ? contract.bonus : -contract.penalty;
    sub += contractMet
      ? ` 货运合同达成 +¥${contractBonus}。`
      : ` 货运合同未达成（货损 ${100 - cargoCondition}%，用时 ${Math.round(elapsed)} s）· ¥${Math.abs(contractBonus)}。`;
    if (s.loaded) sub += ` 装货完成 +¥${s.loadingBonus ?? 80}。`;
    if (s.unloaded) sub += ` 卸货交付 +¥${s.unloadingBonus ?? 120}。`;
    const boardKey = this.specialTier ? `special-${this.specialTier}` : 'shunt';
    this.recordLeaderboard({ key: boardKey, score, max: 100, grade, label: LEADERBOARD_LABELS[boardKey] ?? '松谷调车' });
    this.unlockAchievement('shunter');
    if (contractMet) this.unlockAchievement('freight_delivery');
    this.mode = 'results';
    this.sessionShuntResult = { score: Math.round(score), elapsed };
    const energyUsed = Math.max(0, this.train.state.energyKwh - this.train.state.regenKwh);
    const rankBefore = this.rankInfo();
    const rankBonus = 1 + Math.max(0, rankBefore.level - 1) * 0.05;
    const payout = Math.max(0, Math.round((160 + score * 2.4) * rankBonus) + contractBonus);
    const xp = Math.round(25 + score * 0.8);
    this.career.credits += payout;
    this.career.xp += xp;
    this.career.services += 1;
    this.career.wear = clamp((this.career.wear ?? 0) + Math.round((s.cargoDamage ?? 0) * 0.15 + (s.collisions ?? 0) * 5 + s.impactPenalty * 0.2), 0, 100);
    this.saveCareer();
    const rankAfter = this.rankInfo();
    this.ui.setCareerButton?.(this.careerUiData());
    const career = {
      payout,
      xp,
      credits: this.career.credits,
      level: rankAfter.level,
      rank: rankAfter.title,
      rankBonus,
      failed: false,
      freight: true,
      freightContract: { met: contractMet, bonus: contractBonus, label: contract.label, condition: cargoCondition },
      shift: null,
    };
    this.audio.playCue?.(grade === 'D' || grade === 'C' ? 'akiyama_result_fail.mp3' : 'akiyama_result_success.mp3');
    this.ui.showShuntPanel?.(false);
    this.world.setShuntWagon?.(false);
    this.ui.hideDoors();
    this.ui.showResults({
      grade,
      sub,
      incidents: [],
      stop: `${s.couplingSpeed.toFixed(2)} m/s`,      punc: `${Math.round(elapsed)} s`,
      speed: `${s.overspeedEvents} 次超速`,
      comfort: s.brakeHold >= 3 ? '通过' : '未完成',
      passenger: '—',
      score: `${Math.round(score)} / 100`,
      energy: `${energyUsed.toFixed(0)} kWh`,
      scenario: this.specialTier === 'night-fog' ? '金牌专列 · 深夜浓雾救援' : this.specialTier === 'storm' ? '金牌专列 · 雷雨高峰' : this.scenario.name,
      career,
    });
    this.audio.horn(false);
    this.clearSave();
    this.ui.setContinueAvailable?.(false);
  }

  restart() {
    this.ui.hideResults();
    this.ui.hidePause();
    const campaign = this.campaignLevel ? { level: this.campaignLevel, index: this.campaignIndex } : null;
    this.startGame({ campaign });
  }

  debugStartAt(index = 1, speedKmh = 0) {
    this.startGame();
    const station = this.route.stations[((index % this.route.stations.length) + this.route.stations.length) % this.route.stations.length];
    this.train.reset({ s: station.stopS, doorsOpen: false, speed: speedKmh / 3.6 });
    this.mode = 'running';
    this.initialDoors = false;
    this.arrivedThisStop = null;
    this.dwellTime = 0;
    const seqPos = this.stopSequence.indexOf(station.index);
    if (seqPos >= 0 && seqPos < this.stopSequence.length - 1) {
      this.stopCursor = seqPos + 1;
      this.targetIndex = this.stopSequence[this.stopCursor];
    } else {
      this.stopCursor = 0;
      this.targetIndex = this.stopSequence[0];
    }
    this.targetStation = this.route.stations[this.targetIndex];
    this.targetArrival = this.clockElapsed + this.route.ahead(station.stopS, this.targetStation.stopS) / (this.targetAverageKmh / 3.6);
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    this.ui.hideDoors();
    this.ui.showDepartHint(false);
    return station.name;
  }

  toMenu() {
    this.audio.setMusicTrack?.('menu');
    this.ui.hideIncident?.();
    this.shuntState = null;
    this.aiTrain = null;
    this.world.setShuntWagon?.(false);
    this.world.setAITrain?.(false);
    this.ui.hideShuntPanel?.();
    this.ui.hideDispatchConsole?.();
    this.ui.hideCustom?.();
    if (this.mode === 'running' || this.mode === 'doors' || this.mode === 'paused') this.saveGame();
    this.mode = 'menu';
    this.ui.showMenu();
    this.ui.hidePause();
    this.ui.hideResults();
    this.ui.hideDoors();
    this.ui.showDepartHint(false);
    this.ui.clearToasts();
    this.ui.clearAnnouncement();
    this.audio.horn(false);
    this.audio.stopAnnouncement?.();
    this.train.reset({ s: this.route.stations[0].stopS, doorsOpen: false, speed: 0 });
    this.clockElapsed = 0;
    this.targetIndex = 1;
    this.targetStation = this.route.stations[1];
    this.targetArrival = null;
    this.stationResults = [];
    this.incidentHistory = [];
    this.apologyBonus = 0;
    this.apologyCooldownUntil = 0;
    this.totalScore = 0;
    this.ui.setBestScore(this.bestScore());
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.setContinueAvailable?.(this.hasSave());
  }

  pause() {
    if (this.mode !== 'running' && this.mode !== 'doors') return;
    this.prevMode = this.mode;
    this.mode = 'paused';
    this.audio.horn(false);
    this.audio.stopAnnouncement?.();
    this.audio.setMuted?.(this.muted);
    this.ui.showPause();
    this.saveGame();
  }

  resume() {
    if (this.mode !== 'paused') return;
    this.mode = this.prevMode;
    this.ui.hidePause();
    this.ui.hideHelp();
  }

  toggleWeather() {
    this.fogMode = false;
    this.rainMode = !this.rainMode;
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(false);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(false);
    this.audio.setRain(this.rainMode ? 1 : 0);
    this.audio.setMusicTrack?.(this.rainMode ? 'rain' : this.scenario?.night ? 'night' : 'day');
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : false);
    try { localStorage.setItem('akiyama-rain', this.rainMode ? '1' : '0'); } catch {}
    this.ui.toast(this.rainMode ? '天气转为降雨 · 湿轨注意制动距离' : '雨停 · 天气转晴', this.rainMode ? 'warn' : 'good', 2800);
  }

  toggleSound() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.ui.setSoundLabel(this.muted);
    try { localStorage.setItem('akiyama-muted', this.muted ? '1' : '0'); } catch {}
  }

  openCodex() {
    const entries = this.codexEntries().map((entry) => ({ ...entry, unlocked: this.codex?.has(entry.id) ?? false }));
    this.ui.openCodex({ entries });
    this.saveCodex();
  }

  selectScenario(id) {
    const scenario = SCENARIOS[id];
    if (!scenario) return;
    this.scenario = scenario;
    this.scenarioId = scenario.id;
    this.stopSequence = scenario.stops;
    this.stopCursor = 0;
    this.targetAverageKmh = ROUTE.targetAverageKmh * scenario.speedFactor;
    this.targetIndex = scenario.stops[0];
    this.targetStation = this.route.stations[this.targetIndex];
    this.rainMode = !!scenario.rain;
    this.fogMode = !!scenario.fog;
    this.clockBase = scenario.clockBase ?? 16 * 3600 + 20 * 60;
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setScenario(scenario.id);
    this.shuntState = null;
    this.aiTrain = null;
    this.world.setAITrain?.(false);
    this.world.setShuntWagon?.(false);
    this.ui.hideShuntPanel?.();
    this.ui.setBestScore(this.bestScore());
    try { localStorage.setItem('akiyama-scenario', scenario.id); } catch { /* ignore */ }
  }

  setVolume(key, value) {
    if (!(key in this.volumeLevels)) return;
    this.volumeLevels[key] = Math.max(0, Math.min(1, value));
    this.applyVolumes();
    try { localStorage.setItem('akiyama-volumes', JSON.stringify(this.volumeLevels)); } catch { /* ignore */ }
  }

  applyVolumes() {
    const { master, music, voice } = this.volumeLevels;
    this.audio.setVolume?.(master);
    this.audio.setMusicVolume?.(music);
    this.audio.setVoiceVolume?.(voice);
    this.ui.setVolumeValues?.({ master, music, voice });
  }

  scheduleAnnouncement(text, delay = 0, file = null) {
    if (this.announceTimer) clearTimeout(this.announceTimer);
    const fire = () => {
      if (this.mode !== 'running' && this.mode !== 'doors') return;
      this.ui.announce?.(text);
      if (file) this.audio.playAnnouncement?.(file, text);
      else this.audio.speak?.(text);
    };
    if (delay > 0) this.announceTimer = setTimeout(fire, delay);
    else fire();
  }

  cycleQuality() {
    const order = ['high', 'balanced', 'low'];
    const current = this.quality ?? 'high';
    const next = order[(order.indexOf(current) + 1) % order.length];
    try { localStorage.setItem('akiyama-quality', next); } catch {}
    window.location.reload();
  }

  setHorn(on) {
    if (this.mode !== 'running' && this.mode !== 'doors') on = false;
    this.audio.horn(on);
  }

  cycleReverser() {
    if (!this.shuntState) {
      this.ui.toast('客运/职业服务换向锁定 · 仅松谷调车允许换向', 'warn', 2800);
      return this.train.state.reverser;
    }
    const reverser = this.train.cycleReverser();
    this.ui.toast(`换向手柄：${reverser > 0 ? '前进' : reverser < 0 ? '后退 · 车侧视角' : '中立'}`, 'info', 1800);
    return reverser;
  }

  handleTouchAction(action) {
    if (this.mode === 'paused') return;
    if ((action === 'tractionUp' || action === 'tractionDown') && this.train.state.doorsOpen) {
      this.notifyInterlock();
    }
    switch (action) {
      case 'tractionUp':
        if (this.train.state.emergency && this.train.state.v < 0.35) {
          this.train.state.emergency = false;
          this.train.state.brakeNotch = 0;
          this.ui.toast?.('紧急制动已缓解 · 缓慢增加牵引', 'info', 2600);
        }
        this.train.changeTraction(1);
        break;
      case 'tractionDown': this.train.changeTraction(-1); break;
      case 'brakeUp': this.train.changeBrake(1); break;
      case 'brakeDown': this.train.changeBrake(-1); break;
      case 'emergency': this.applyEmergency(); break;
      case 'door': this.toggleDoors(); break;
      case 'reverser': this.cycleReverser(); break;
      case 'horn': this.setHorn(true); break;
      default: break;
    }
  }

  notifyInterlock() {
    const now = performance.now();
    if (now - this.lastInterlockAt < 2600) return;
    this.lastInterlockAt = now;
    this.ui.toast('车门开启 · 牵引联锁中，请先关闭车门（T）', 'warn', 2800);
  }

  applyEmergency() {
    const result = this.train.toggleEmergency();
    if (result === 'apply') {
      this.emergencyCount += 1;
      this.audio.emergencyHiss();
      this.ui.toast('紧急制动施加 · 列车排风', 'bad', 3500);
    } else if (result === 'release') {
      this.ui.toast('紧急制动缓解 · 保持制动档', 'warn', 2600);
    } else {
      this.ui.toast('列车未停稳，无法缓解紧急制动', 'bad', 2800);
    }
  }

  toggleDoors() {
    if (this.mode !== 'doors') {
      if (this.mode === 'running' && this.train.speedMs < 0.2) {
        this.ui.toast('请先停准停车标，车门才会开启', 'warn', 2600);
      }
      return;
    }
    if (!this.train.state.doorsOpen) {
      if (this.arrivedThisStop) {
        this.train.setDoors(true);
        this.doorReleaseAt = null;
        this.audio.doorSound?.(true);
        this.showDoorsPanel();
      }
      return;
    }
    if (this.dwellTime < this.doorsMinDwell) {
      this.ui.toast(`请等待乘客上下车（还需 ${Math.ceil(this.doorsMinDwell - this.dwellTime)} 秒）`, 'warn', 2400);
      return;
    }
    if (this.clockElapsed < (this.doorObstructionCooldown ?? 0)) {
      this.ui.toast('车门障碍处理中 · 请稍候再关门', 'warn', 2200);
      return;
    }
    this.closeDoorsAndDepart();
  }

  checkDoorObstruction() {
    if (window.__AKIYAMA_QA__) return false;
    if (this.clockElapsed < (this.doorObstructionCooldown ?? 0)) return false;
    const arrived = this.arrivedThisStop;
    if (!arrived) return false;
    const crowd = (arrived.boarding ?? 0) + (arrived.leftBehind ?? 0) + (arrived.alighting ?? 0) * 0.5;
    const chance = clamp(0.02 + crowd * 0.0012 + (this.rainMode ? 0.02 : 0) + (arrived.alignFactor < 0.9 ? 0.03 : 0), 0.02, 0.16);
    if (Math.random() >= chance) return false;
    return this.triggerDoorObstruction();
  }

  triggerDoorObstruction() {
    if (this.mode !== 'doors' || !this.train.state.doorsOpen) return false;
    this.clockElapsed += 5;
    this.dwellTime += 5;
    this.doorObstructionCooldown = this.clockElapsed + 4;
    this.doorObstructions = (this.doorObstructions ?? 0) + 1;
    this.incidentPenalty = (this.incidentPenalty ?? 0) + 3;
    this.incidentSatisfactionPenalty = (this.incidentSatisfactionPenalty ?? 0) + 4;
    this.train.setDoors(true);
    this.audio.alertBeep?.();
    this.ui.toast('车门夹住乘客或障碍物 · 车门重新打开，需再次关门', 'bad', 4200);
    this.showDoorsPanel();
    return true;
  }

  showDoorsPanel() {
    const arrived = this.arrivedThisStop;
    if (!arrived) return;
    const absErr = Math.abs(arrived.stopError);
    const badge = arrived.initial
      ? '始发站'
      : labelFromTable(absErr, TUNING.scoring.stop, 'maxError');
    const badgeKind = arrived.initial ? 'good' : absErr <= 2 ? 'good' : absErr <= 5 ? 'warn' : 'bad';
    const canClose = this.dwellTime >= this.doorsMinDwell;
    this.ui.showDoors({
      stationName: arrived.station.name,
      badge,
      badgeKind,
      stopError: arrived.stopError,
      punc: arrived.punc ?? 0,
      dwell: this.dwellTime,
      boarding: arrived.boarding ?? 0,
      alighting: arrived.alighting ?? 0,
      leftBehind: arrived.leftBehind ?? 0,
      satisfaction: arrived.satisfaction ?? 0,
      comfortPenalty: arrived.comfortPenalty ?? 0,
      alignFactor: arrived.alignFactor ?? 1,
      assistExtra: arrived.assistExtra ?? 0,
      onboard: this.onboardPassengers,
      minDwell: arrived.minDwell ?? this.doorsMinDwell,
      doorsOpen: this.train.state.doorsOpen,
      canClose,
      remaining: Math.max(0, this.doorsMinDwell - this.dwellTime),
      overstay: Math.max(0, this.dwellTime - this.doorsMinDwell - 15),
      note: this.dwellNote(),
    });
  }

  dwellNote() {
    if (this.clockElapsed < (this.doorObstructionCooldown ?? 0)) return '车门障碍 · 正在处理，请稍候再关门';
    const align = this.arrivedThisStop?.alignFactor;
    if (!this.train.state.doorsOpen) {
      const limited = align !== undefined && align < 0.9 ? ` · 乘降受限（${Math.round(align * 100)}%）` : '';
      return `停稳 · 车门释放中，按 T 开门（1.6 秒后自动开启）${limited}`;
    }
    if (align !== undefined && align < 0.9) {
      return `停车偏差较大 · 部分车门未对准站台，乘降受限（${Math.round(align * 100)}%）`;
    }
    if (this.arrivedThisStop?.initial) {
      return this.dwellTime < this.doorsMinDwell
        ? '始发站 · 乘客正在上车…'
        : '乘客乘降完毕，可关闭车门发车。';
    }
    if (this.arrivedThisStop?.assistExtra > 0) {
      return `站台协助 · 行动不便乘客上车，停站延长 ${this.arrivedThisStop.assistExtra} 秒${this.rainMode ? ' · 雨天乘降较慢' : ''}`;
    }
    const arrived = this.arrivedThisStop;
    const flow = arrived ? `上车 ${arrived.boarding ?? 0} · 下车 ${arrived.alighting ?? 0}` : '';
    const overstay = this.dwellTime - this.doorsMinDwell - 15;
    if (overstay > 0) return `${flow} · 车门已开启过久，调度催促关门（+${Math.round(overstay)} s）`;
    if (this.dwellTime < this.doorsMinDwell) {
      return `${flow} · 还需 ${Math.ceil(this.doorsMinDwell - this.dwellTime)} 秒`;
    }
    return `${flow} · 上下客完毕，按 T 关门。`;
  }

  closeDoorsAndDepart() {
    const arrived = this.arrivedThisStop;
    if (!arrived) return;
    if (this.checkDoorObstruction()) return;
    const overstay = Math.max(0, this.dwellTime - this.doorsMinDwell - 15);
    if (overstay > 0) {
      const penalty = Math.min(8, Math.ceil(overstay / 5));
      this.incidentPenalty = (this.incidentPenalty ?? 0) + penalty;
      this.dwellOverruns = (this.dwellOverruns ?? 0) + 1;
      this.ui.toast(`车门开启过久 · 调度记录服务延误 · 罚款 ${penalty} 分`, 'warn', 3200);
    }
    this.train.setDoors(false);
    this.doorReleaseAt = null;
    this.audio.chime();
    this.ui.hideDoors();
    this.ui.showDepartHint(true);
    setTimeout(() => this.ui.showDepartHint(false), 2600);

    if (arrived.final) {
      this.finishLap();
      return;
    }

    this.stopCursor += 1;
    this.targetIndex = this.stopSequence[this.stopCursor] ?? 0;
    this.targetStation = this.route.stations[this.targetIndex];
    this.mode = 'running';
    this.dwellTime = 0;
    this.initialDoors = false;
    this.arrivedThisStop = null;
    this.overspeedEvents = 0;
    this.overspeedTime = 0;
    this.overspeedActive = false;
    this.overspeedEpisode = false;
    this.emergencyCount = 0;
    this.maxBrakeDecel = 0;
    this.doorsMinDwell = 6;
    this.train.resetOverspeed();

    this.targetArrival = this.scheduleBase != null && this.scheduleArrivals?.[this.stopCursor] != null
      ? this.scheduleBase + this.scheduleArrivals[this.stopCursor]
      : null;
    this.lastGuide = null;
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    this.ui.toast(`车门关闭 · 下一站 ${this.targetStation.name}`, 'good', 2800);
    const departFile = this.scenario.custom ? null : (this.scenario.departFiles?.[arrived.station.index] ?? `pa_depart_${arrived.station.index}`);
    const expressPrefix = this.scenarioId === 'express' ? '车门关闭，急行列车即将发车。' : '车门关闭，列车即将发车。';
    this.scheduleAnnouncement(`${expressPrefix}下一站，${this.targetStation.name}。`, 650, departFile);
  }

  arriveAtTarget() {
    if (this.targetStation?.key) this.unlockCodex(`station-${this.targetStation.key}`);
    const station = this.targetStation;
    const stopError = this.route.signedDelta(this.train.state.s, station.stopS);
    const scheduled = this.targetArrival;
    const punc = scheduled != null ? this.clockElapsed - scheduled : 0;
    const absErr = Math.abs(stopError);
    const absPunc = Math.abs(punc);
    const stopScore = Number.isFinite(scoreFromTable(absErr, TUNING.scoring.stop, 'maxError'))
      ? scoreFromTable(absErr, TUNING.scoring.stop, 'maxError') : 0;
    const puncScore = Number.isFinite(scoreFromTable(absPunc, TUNING.scoring.punctuality, 'maxDelta'))
      ? scoreFromTable(absPunc, TUNING.scoring.punctuality, 'maxDelta') : 0;
    const penalties =
      this.overspeedEvents * TUNING.scoring.overspeedEventPenalty +
      Math.min(30, this.overspeedTime * 3) +
      (this.emergencyCount > 0 ? TUNING.scoring.emergencyPenalty : 0);
    const demandFactor = this.scenario.demandFactor ?? 1;
    const baseDemand = STATION_BASE_DEMAND[station.key] ?? 50;
    const weatherFactor = this.rainMode ? 0.9 : 1;
    const carry = this.stopCursor === 0 ? (this.carryLeftBehind ?? 0) : 0;
    const waiting = Math.max(0, Math.round(baseDemand * demandFactor * weatherFactor * (this.specialDemandFactor ?? 1) * (0.78 + Math.random() * 0.44)) + carry);
    const alighting = Math.min(this.onboardPassengers, Math.round(this.onboardPassengers * (0.26 + Math.random() * 0.34)));
    const assistExtra = this.platformAssistExtra ?? ((!window.__AKIYAMA_QA__ && Math.random() < 0.1) ? 4 : 0);
    this.platformAssistExtra = 0;
    const rainBoardingFactor = this.rainMode ? 0.9 : 1;
    const capacity = Math.max(0, TRAIN_CAPACITY - (this.doorCapacityPenalty ?? 0));
    const space = Math.max(0, capacity - (this.onboardPassengers - alighting));
    const alignFactor = absErr <= 2.5 ? 1 : absErr <= 6 ? 0.9 : absErr <= 12 ? 0.7 : absErr <= 20 ? 0.45 : 0.2;
    const boarding = Math.min(waiting, Math.round(space * alignFactor * rainBoardingFactor));
    const leftBehind = waiting - boarding;
    const onboardAfter = this.onboardPassengers - alighting + boarding;
    const segmentJerk = this.train.state.maxJerk ?? 0;
    const comfortFactor = this.career.upgrades?.includes('suspension') ? 0.65 : 1;
    const comfortPenalty = clamp(Math.round(Math.max(0, segmentJerk - 2.0) * 2.2 * comfortFactor), 0, 15);
    this.comfortPenaltySum = (this.comfortPenaltySum ?? 0) + comfortPenalty;
    const apology = this.apologyBonus ?? 0;
    this.apologyBonus = 0;
    const satisfaction = clamp(Math.round(
      100 - absErr * 2.6 - leftBehind * 0.28 - Math.max(0, onboardAfter - 420) * 0.07 - (this.rainMode ? 2 : 0) - (this.incidentSatisfactionPenalty ?? 0) - comfortPenalty + apology
    ), 0, 100);
    this.incidentSatisfactionPenalty = 0;
    const minDwell = clamp(6 + boarding * 0.055 + alighting * 0.035 + leftBehind * 0.12 + (this.rainMode ? 3 : 0) + assistExtra + (absErr > 5 ? 2 : 0), 6, 34);
    this.onboardPassengers = onboardAfter;
    this.train.setPassengerLoad(onboardAfter);
    this.train.resetComfortMetrics();
    this.world.setAlightingDemand?.(station.index, alighting);
    this.passengersServed += boarding;
    const passengerScore = satisfaction;
    const cleanCombo = absErr <= 1.2 && absPunc <= 45 &&
      this.overspeedEvents === (this.comboOverspeed ?? 0) &&
      this.emergencyCount === (this.comboEmergency ?? 0);
    this.combo = cleanCombo ? (this.combo ?? 0) + 1 : 0;
    this.bestCombo = Math.max(this.bestCombo ?? 0, this.combo);
    this.comboOverspeed = this.overspeedEvents;
    this.comboEmergency = this.emergencyCount;
    if (cleanCombo) this.recordDaily('cleanStops', 1);
    const comboBonus = Math.min(15, Math.max(0, this.combo - 1) * 3);
    let stationScore = clamp(
      (Number.isFinite(stopScore) ? stopScore : 0) * 0.35 +
      (Number.isFinite(puncScore) ? puncScore : 0) * 0.35 +
      passengerScore * 0.30 -
      (Number.isFinite(penalties) ? penalties : 0) +
      comboBonus,
      0, 100
    );

    const final = this.stopCursor >= this.stopSequence.length - 1;
    const result = {
      station,
      initial: false,
      final,
      stopError,
      punc,
      stopScore,
      puncScore,
      penalties,
      score: stationScore,
      combo: this.combo,
      overspeedEvents: this.overspeedEvents,
      overspeedTime: this.overspeedTime,
      emergencyCount: this.emergencyCount,
      boarding,
      alighting,
      leftBehind,
      onboardAfter,
      satisfaction,
      alignFactor,
      rainBoardingFactor,
      assistExtra,
      comfortPenalty,
      segmentJerk,
      minDwell,
    };
    this.stationResults.push(result);
    this.totalScore += stationScore;
    if (absErr <= 0.5) this.unlockAchievement('perfect_stop');
    this.recordStationMedal(station.key, absErr);
    this.arrivalDelta = punc;
    this.arrivedThisStop = result;
    this.dwellTime = 0;
    this.doorsMinDwell = minDwell;
    this.train.setDoors(false);
    this.doorReleaseAt = this.clockElapsed + 1.6;
    this.audio.chime();
    this.mode = 'doors';
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    this.showDoorsPanel();
    this.scheduleAnnouncement(`${station.name}站到了。请从左侧车门下车，注意站台间隙。`, 900, `pa_arrive_${station.index}`);
    const comboText = this.combo >= 2 ? ` · 连击 ×${this.combo}` : '';
    this.ui.toast(
      `停车 ${stopError >= 0 ? '+' : ''}${stopError.toFixed(1)} m · 准点 ${punc >= 0 ? '+' : ''}${Math.round(punc)} s · 本站 ${Math.round(stationScore)} 分${comboText}`,
      absErr <= 2 && absPunc <= 20 ? 'good' : absErr <= 5 ? 'warn' : 'bad',
      4200
    );
    this.leftBehindTotal = (this.leftBehindTotal ?? 0) + leftBehind;
    if (comfortPenalty > 0) {
      this.ui.toast(`车厢里传来小声抱怨：刚才的加减速有点猛 · 舒适度 −${comfortPenalty}`, 'warn', 2800);
    }
    if (leftBehind > 0) {
      this.ui.toast(`站台仍有 ${leftBehind} 名乘客未能上车，将改乘下一班`, 'warn', 3200);
    }
    if (assistExtra > 0) {
      this.ui.toast(`站台协助 · 行动不便乘客上车，停站延长 ${assistExtra} 秒`, 'info', 3200);
    }
    if (!final && !window.__AKIYAMA_QA__ && !this.incidentUsed && Math.random() < 0.5) {
      const stories = ['connection', 'wheelchair', 'railfan'];
      if (this.doorCapacityPenalty === 0) stories.push('door');
      const story = stories[Math.floor(Math.random() * stories.length)];
      this.triggerIncident(story);
    }
    if (carry > 0) {
      this.carryLeftBehind = 0;
      this.career.carryLeftBehind = 0;
      this.saveCareer();
      this.ui.toast(`上一班滞留的 ${carry} 名乘客已改乘本班`, 'good', 3200);
    }
    if (final) {
      this.ui.toast(`${this.scenario.name}完成 · 正在结算`, 'good', 2600);
      setTimeout(() => this.finishLap(), 1200);
    }
  }

  missTarget(reason = '错过停车标') {
    const station = this.targetStation;
    const final = this.stopCursor >= this.stopSequence.length - 1;
    this.stationResults.push({
      station,
      initial: false,
      final,
      missed: true,
      stopError: 0,
      punc: 0,
      stopScore: 0,
      puncScore: 0,
      penalties: TUNING.scoring.missedStopPenalty,
      score: 0,
    });
    this.ui.toast(`${station.name}站 ${reason} · 本站 0 分`, 'bad', 4200);
    if (final) {
      this.finishLap();
      return;
    }
    this.stopCursor += 1;
    this.targetIndex = this.stopSequence[this.stopCursor] ?? 0;
    this.targetStation = this.route.stations[this.targetIndex];
    this.overspeedEvents = 0;
    this.overspeedTime = 0;
    this.emergencyCount = 0;
    this.targetArrival = this.scheduleBase != null && this.scheduleArrivals?.[this.stopCursor] != null
      ? this.scheduleBase + this.scheduleArrivals[this.stopCursor]
      : null;
    this.approachAnnounced = false;
    this.stopCueStage = 0;
  }

  finishLap() {
    if (this.mode === 'results') return;
    if (this.arrivedThisStop?.final) {
      this.ui.hideDoors();
    }
    const results = this.stationResults;
    if (!results.some((r) => r.final)) {
      // 没有正常到达终点，补一条
      results.push({
        station: this.route.stations[0],
        final: true,
        missed: true,
        stopScore: 0,
        puncScore: 0,
        score: 0,
        stopError: 0,
        punc: 0,
      });
    }
    const stopCount = Math.max(1, this.stopSequence.length);
    const count = stopCount;
    const stopAvg = results.reduce((a, r) => a + (Number.isFinite(r.stopScore) ? r.stopScore : 0), 0) / count;
    const puncAvg = results.reduce((a, r) => a + (Number.isFinite(r.puncScore) ? r.puncScore : 0), 0) / count;
    const overspeedEvents = results.reduce((a, r) => a + (r.overspeedEvents ?? 0), 0);
    const overspeedTime = results.reduce((a, r) => a + (r.overspeedTime ?? 0), 0);
    const emergencies = results.reduce((a, r) => a + (r.emergencyCount ?? 0), 0);
    const passengerAvg = results.reduce((a, r) => a + (Number.isFinite(r.satisfaction) ? r.satisfaction : 100), 0) / count;
    if (passengerAvg >= 95) this.unlockAchievement('passenger_star');
    const speedScore = clamp(100 - overspeedEvents * 9 - overspeedTime * 2, 0, 100);
    const comfort = clamp(100 - emergencies * 22 - Math.max(0, this.maxBrakeDecel - 1.1) * 80 - (this.comfortPenaltySum ?? 0) * 1.8, 0, 100);
    const sumScores = results.reduce((a, r) => a + (Number.isFinite(r.score) ? r.score : 0), 0);
    const scoreMax = stopCount * 100;
    const total = clamp((Number.isFinite(this.totalScore) ? this.totalScore : sumScores) - (this.incidentPenalty ?? 0), 0, scoreMax);
    const average = total / stopCount;
    let grade = 'D';
    let sub = '这次有点手忙脚乱，再跑一圈会更顺。';
    if (average >= 94) { grade = 'S'; sub = '教科书级的操纵：准点、平稳、分毫不差。'; }
    else if (average >= 85) { grade = 'A'; sub = '平稳准点，像一位老练的司机。'; }
    else if (average >= 72) { grade = 'B'; sub = '整体不错，停车精度还可以再抠一抠。'; }
    else if (average >= 58) { grade = 'C'; sub = '完成环线，但制动与限速还可以更从容。'; }

    this.unlockAchievement('first_lap');
    if (this.scenarioId === 'weekly') this.unlockAchievement('weekly_champion');
    if (grade === 'S') this.unlockAchievement('s_grade');
    if (this.scenarioId === 'rain') this.unlockAchievement('rain_master');
    if (this.scenarioId === 'express') this.unlockAchievement('express');
    if (this.scenarioId === 'night') this.unlockAchievement('night_owl');
    if (emergencies === 0) this.unlockAchievement('no_emergency');
    const successful = results.filter((r) => !r.missed && Number.isFinite(r.stopError)).length;
    if (successful >= this.stopSequence.length) this.unlockAchievement('all_stops');
    const failed = results.some((r) => r.missed) || successful === 0;
    if (failed) sub = '服务未完成：有停靠站未停车，本班收入取消。';
    if (!failed) {
      const boardKey = this.specialTier ? `special-${this.specialTier}` : this.scenarioId;
      this.recordLeaderboard({ key: boardKey, score: total, max: scoreMax, grade, label: LEADERBOARD_LABELS[boardKey] ?? this.scenario.name });
    }

    const energyUsed = Math.max(0, this.train.state.energyKwh - this.train.state.regenKwh);
    const metrics = { leftBehindTotal: this.leftBehindTotal ?? 0, emergencies, passengerAvg, puncAvg, overspeedEvents, comfort };
    const campaign = this.campaignLevel
      ? this.evaluateCampaign({ total, scoreMax, results, failed, puncAvg, passengerAvg, overspeedEvents, emergencies })
      : null;
    if (campaign) {
      this.lastCampaignResult = campaign;
      this.recordCampaignResult(campaign);
    }
    const contract = this.serviceContract;
    const contractMet = contract ? !!contract.check(metrics) : null;
    const contractBonus = contract ? (contractMet ? contract.bonus : -contract.penalty) : 0;
    const specialBonus = this.specialTier === 'night-fog' ? 320 : this.specialTier === 'storm' ? 180 : 0;
    const bestCombo = this.bestCombo ?? 0;
    const comboBonus = Math.min(300, Math.max(0, bestCombo - 1) * 30);
    if (comboBonus > 0) sub += ` 连击 ×${bestCombo} · 奖金 +¥${comboBonus}。`;
    const career = this.awardCareer({ total, scoreMax, grade, passengerAvg, overspeedEvents, emergencies, energy: energyUsed, failed, leftBehindTotal: this.leftBehindTotal, dwellOverruns: this.dwellOverruns ?? 0, contractMet, contractLabel: contract?.label ?? null, contractBonus, specialBonus, specialTier: this.specialTier, comboBonus });
    if (!failed) {
      this.recordDaily('services', 1);
      this.recordDaily('credits', career.payout ?? 0);
    }
    this.audio.playCue?.(failed || grade === 'D' ? 'akiyama_result_fail.mp3' : 'akiyama_result_success.mp3');
    const best = this.bestScore();
    if (total > best) {
      const bestKey = this.specialTier ? `akiyama-best-special-${this.specialTier}` : (this.scenarioId === 'loop' ? 'akiyama-best' : `akiyama-best-${this.scenarioId}`);
      try { localStorage.setItem(bestKey, String(Math.round(total))); } catch { /* ignore */ }
      this.ui.toast('新的最佳成绩！', 'good', 3200);
    }
    this.ui.setBestScore(Math.max(best, Math.round(total)));
    this.mode = 'results';
    this.clockElapsed = this.clockElapsed;
    this.ui.showResults({
      grade,
      sub,
      incidents: this.incidentHistory ?? [],
      stop: `${Math.round(stopAvg)} 分`,
      punc: `${Math.round(puncAvg)} 分`,
      speed: `${Math.round(speedScore)} 分`,
      comfort: `${Math.round(comfort)} 分`,
      passenger: `${Math.round(passengerAvg)} 分${this.leftBehindTotal ? ` · 滞留 ${this.leftBehindTotal} 人` : ''}`,
      score: `${Math.round(total)} / ${scoreMax}`,
      energy: `${energyUsed.toFixed(0)} kWh`,
      scenario: this.specialTier === 'night-fog' ? '金牌专列 · 深夜浓雾救援' : this.specialTier === 'storm' ? '金牌专列 · 雷雨高峰' : this.scenario.name,
      career,
      campaign,
    });
    this.audio.horn(false);
    this.clearSave();
    this.ui.setContinueAvailable?.(false);
  }

  triggerIncident(type = null) {
    if (this.incidentUsed || this.incident) return false;
    if (this.mode !== 'running' && this.mode !== 'doors') return false;
    const keys = ['signal', 'traction', 'passenger', 'crossing', 'catenary'];
    if (this.rainMode) keys.push('slip');
    const key = type && INCIDENT_DEFS[type] ? type : keys[Math.floor(Math.random() * keys.length)];
    const def = INCIDENT_DEFS[key];
    this.incidentUsed = true;
    this.incident = { key, ...def, prevMode: this.mode };
    this.mode = 'incident';
    this.audio?.stopAnnouncement?.();
    this.audio?.alertBeep?.();
    this.ui.showIncident({ title: def.title, body: def.body, options: def.options });
    return true;
  }

  broadcastApology() {
    if (this.mode !== 'running' && this.mode !== 'doors') return false;
    const now = this.clockElapsed;
    if (now < (this.apologyCooldownUntil ?? 0)) {
      this.ui.toast(`广播冷却中 · ${Math.ceil(this.apologyCooldownUntil - now)} 秒后可再次广播`, 'warn', 2200);
      return false;
    }
    this.apologyCooldownUntil = now + 25;
    let reduced = 0;
    if ((this.incidentSatisfactionPenalty ?? 0) > 0) {
      reduced = Math.min(6, this.incidentSatisfactionPenalty);
      this.incidentSatisfactionPenalty -= reduced;
    }
    if (reduced === 0) this.apologyBonus = Math.max(this.apologyBonus ?? 0, 3);
    this.audio.beep?.(660, 0.12, 0.07);
    this.ui.toast(reduced
      ? `广播致歉 · 乘客情绪缓和（满意度回补 ${reduced}）`
      : '广播致歉 · 乘客情绪稳定（下一站满意度 +3）', 'good', 3000);
    this.updateHud(this.signalStates());
    return true;
  }

  requestRescue() {
    if (this.incident || this.incidentUsed) {
      this.ui.toast('本班调度事件已处理或正在进行', 'info', 2400);
      return false;
    }
    if (this.mode !== 'running' && this.mode !== 'doors') return false;
    if (this.train.state.v > 0.5) {
      this.ui.toast('请先停车再请求救援', 'warn', 2600);
      return false;
    }
    const def = {
      key: 'rescue',
      title: '紧急救援请求 · 调度电台',
      body: '列车已停稳。调度询问是继续尝试运行，还是派出救援列车。',
      options: [
        { label: '继续尝试运行', detail: '取消请求 · 乘客满意 -3', delay: 0, penalty: 0, satisfaction: -3, result: '调度记录一次救援取消。' },
        { label: '等待救援列车', detail: '延误 90 秒 · 乘客满意 -6', delay: 90, penalty: 0, satisfaction: -6, result: '救援列车已派出，本务等待 90 秒。' },
      ],
    };
    this.incidentUsed = true;
    this.incident = { ...def, prevMode: this.mode };
    this.mode = 'incident';
    this.audio?.stopAnnouncement?.();
    this.audio?.alertBeep?.();
    this.ui.showIncident({ title: def.title, body: def.body, options: def.options });
    return true;
  }

  resolveIncident(index) {
    const incident = this.incident;
    if (!incident) return;
    const option = incident.options[index];
    if (!option) return;
    this.incident = null;
    this.mode = incident.prevMode === 'doors' ? 'doors' : 'running';
    this.ui.hideIncident();
    this.clockElapsed += option.delay ?? 0;
    this.incidentPenalty = (this.incidentPenalty ?? 0) + (option.penalty ?? 0);
    this.incidentSatisfactionPenalty = (this.incidentSatisfactionPenalty ?? 0) + (option.satisfaction ?? 0);
    if (option.derateSec) {
      this.derateUntil = this.clockElapsed + option.derateSec;
      this.train.tractionFactor = 0.65;
    }
    if (option.tractionCutSec) {
      this.tractionCutUntil = Math.max(this.tractionCutUntil ?? 0, this.clockElapsed + option.tractionCutSec);
      this.train.tractionFactor = 0;
    }
    if (option.speedLossKmh) {
      this.train.state.v = Math.max(0, this.train.state.v - option.speedLossKmh / 3.6);
    }
    if (option.capacityPenalty) {
      this.doorCapacityPenalty = Math.max(this.doorCapacityPenalty ?? 0, option.capacityPenalty);
    }
    if (option.limitKmh) {
      this.incidentSpeedLimit = option.limitKmh;
      this.incidentLimitUntil = this.clockElapsed + (option.limitSec ?? 60);
    }
    if (option.emergency && !this.train.state.emergency) {
      this.train.toggleEmergency();
      this.emergencyCount += 1;
      this.audio?.emergencyHiss?.();
    }
    if (incident.network && this.aiTrain) {
      if (option.aiAction === 'pass') {
        this.aiTrain.s = this.route.wrapS(this.train.state.s + 1100);
        this.aiTrain.speed = this.aiTrain.baseSpeed ?? 12;
        this.aiTrain.dwell = 0;
      } else {
        this.aiTrain.speed = 10;
      }
      this.world.setAITrain?.(true, this.aiTrain.s);
      this.networkWarningShown = false;
      this.networkCollision = false;
    }
    this.ui.toast(option.result ?? '调度指令已确认。', option.danger ? 'warn' : 'good', 3600);
    this.incidentHistory.push({
      key: incident.key,
      title: incident.title,
      choice: option.label,
      result: option.result ?? '',
      delay: option.delay ?? 0,
      penalty: option.penalty ?? 0,
    });
    if (this.mode === 'doors') this.showDoorsPanel();
    this.updateHud(this.signalStates());
  }

  effectiveLimit() {
    if (this.shuntState) return 15;
    const routeLimit = this.route.limitAt(this.train.state.s);
    if (this.clockElapsed < (this.incidentLimitUntil ?? 0) && this.incidentSpeedLimit > 0) {
      return Math.min(routeLimit, this.incidentSpeedLimit);
    }
    return routeLimit;
  }

  buildSchedule() {
    const schedule = [];
    let t = 0;
    let currentS = this.route.stations[this.scenario?.startIndex ?? 0]?.stopS ?? this.route.stations[0].stopS;
    const avg = this.targetAverageKmh / 3.6;
    const plannedDwell = 18;
    // 真实列车从静止起步、进站制动都需要时间；给每段时刻加 40% 运行缓冲 + 10 s
    const paceBuffer = 1.4;
    const stopBuffer = 10;
    for (const index of this.stopSequence) {
      const station = this.route.stations[index];
      if (!station) continue;
      t += (this.route.ahead(currentS, station.stopS) / avg) * paceBuffer + stopBuffer;
      schedule.push(t);
      t += plannedDwell;
      currentS = station.stopS;
    }
    return schedule;
  }

  loadAchievements() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-achievements') || '[]');
      return new Set(Array.isArray(raw) ? raw.filter((id) => id in ACHIEVEMENTS) : []);
    } catch {
      return new Set();
    }
  }

  codexEntries() {
    const stations = this.route.stations.map((station) => ({
      id: `station-${station.key}`, tag: 'STATION', title: `${station.name} · ${station.en}`,
      desc: '秋山环线停靠站。', hint: `在${station.name}完成一次停靠。`,
    }));
    return [...CODEX_ENTRIES, ...stations];
  }

  loadStationMedals() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-station-medals') || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  dailyKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  yesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  dailyResetText() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const minutes = Math.max(0, Math.round((next - now) / 60000));
    const hours = Math.floor(minutes / 60);
    return hours > 0 ? `${hours} 小时 ${minutes % 60} 分后刷新` : `${minutes} 分后刷新`;
  }

  weeklyResetText() {
    const now = new Date();
    const day = now.getDay() || 7;
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (8 - day));
    const minutes = Math.max(0, Math.round((next - now) / 60000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    return days > 0 ? `${days} 天 ${hours} 小时后刷新` : `${hours} 小时后刷新`;
  }

  loadDailyStreak() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-goal-streak') || 'null');
      if (!raw || typeof raw.date !== 'string' || !Number.isFinite(raw.count) || raw.count < 0) return { date: null, count: 0 };
      return { date: raw.date, count: Math.floor(raw.count) };
    } catch {
      return { date: null, count: 0 };
    }
  }

  loadStreakRewards() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-goal-streak-rewards') || '[]');
      return new Set(Array.isArray(raw) ? raw.map(Number).filter(Number.isFinite) : []);
    } catch {
      return new Set();
    }
  }

  updateDailyStreak() {
    const streak = this.dailyStreak ?? this.loadDailyStreak();
    const today = this.dailyKey();
    if (streak.date === today) return this.dailyStreakData();
    const count = streak.date === this.yesterdayKey() ? streak.count + 1 : 1;
    this.dailyStreak = { date: today, count };
    try { localStorage.setItem('akiyama-goal-streak', JSON.stringify(this.dailyStreak)); } catch { /* ignore */ }
    const earned = this.loadStreakRewards();
    let bonus = 0;
    for (const milestone of STREAK_REWARDS) {
      if (count >= milestone.days && !earned.has(milestone.days)) {
        earned.add(milestone.days);
        bonus += milestone.credits;
      }
    }
    if (bonus > 0) {
      try { localStorage.setItem('akiyama-goal-streak-rewards', JSON.stringify([...earned])); } catch { /* ignore */ }
      this.career.credits = (this.career.credits ?? 0) + bonus;
      this.saveCareer();
      this.ui.setCareerButton?.(this.careerUiData());
      this.ui.toast(`连续完成目标 ${count} 天 · 里程碑奖励 +¥${bonus}`, 'good', 4200);
    }
    return this.dailyStreakData();
  }

  dailyStreakData() {
    const streak = this.dailyStreak ?? this.loadDailyStreak();
    const today = this.dailyKey();
    const active = streak.date === today || streak.date === this.yesterdayKey();
    const count = active ? streak.count : 0;
    return {
      count,
      today: streak.date === today,
      next: STREAK_REWARDS.find((milestone) => milestone.days > count) ?? null,
    };
  }

  loadDailyGoals() {
    const empty = { date: this.dailyKey(), services: 0, cleanStops: 0, credits: 0, claimed: [] };
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-daily-goals') || 'null');
      if (!raw || raw.date !== this.dailyKey()) return empty;
      return { ...empty, ...raw, claimed: Array.isArray(raw.claimed) ? raw.claimed : [] };
    } catch {
      return empty;
    }
  }

  saveDailyGoals() {
    try { localStorage.setItem('akiyama-daily-goals', JSON.stringify(this.daily)); } catch { /* ignore */ }
  }

  weekKey() {
    const now = new Date();
    const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
  }

  loadWeeklyGoals() {
    const empty = { week: this.weekKey(), services: 0, cleanStops: 0, credits: 0, claimed: [] };
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-weekly-goals') || 'null');
      if (!raw || raw.week !== this.weekKey()) return empty;
      return { ...empty, ...raw, claimed: Array.isArray(raw.claimed) ? raw.claimed : [] };
    } catch {
      return empty;
    }
  }

  saveWeeklyGoals() {
    try { localStorage.setItem('akiyama-weekly-goals', JSON.stringify(this.weekly)); } catch { /* ignore */ }
  }

  recordWeekly(metric, amount = 1) {
    this.weekly ??= this.loadWeeklyGoals();
    if (this.weekly.week !== this.weekKey()) this.weekly = this.loadWeeklyGoals();
    this.weekly[metric] = (this.weekly[metric] ?? 0) + amount;
    this.saveWeeklyGoals();
  }

  weeklyGoalsData() {
    const weekly = this.weekly ?? this.loadWeeklyGoals();
    return {
      reset: this.weeklyResetText(),
      goals: WEEKLY_GOALS.map((goal) => ({
        ...goal,
        progress: Math.min(goal.target, weekly[goal.id] ?? 0),
        met: (weekly[goal.id] ?? 0) >= goal.target,
        claimed: weekly.claimed?.includes(goal.id) ?? false,
      })),
    };
  }

  openWeeklyGoals() {
    this.weekly = this.loadWeeklyGoals();
    this.ui.showWeeklyGoals?.(this.weeklyGoalsData());
    return true;
  }

  claimWeeklyGoal(id) {
    const goal = WEEKLY_GOALS.find((entry) => entry.id === id);
    if (!goal) return false;
    this.weekly ??= this.loadWeeklyGoals();
    if ((this.weekly[id] ?? 0) < goal.target || this.weekly.claimed?.includes(id)) return false;
    this.weekly.claimed = [...(this.weekly.claimed ?? []), id];
    this.career.credits = (this.career.credits ?? 0) + goal.reward;
    this.saveCareer();
    this.saveWeeklyGoals();
    this.recordGoalHistory('weekly', goal);
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.toast(`每周目标完成 · ${goal.label} · +¥${goal.reward}`, 'good', 3800);
    this.openWeeklyGoals();
    if (this.weekly.claimed.length >= WEEKLY_GOALS.length) {
      this.ui.celebrate?.({ title: '本周目标全部完成', eyebrow: 'WEEKLY GOALS CLEAR', stars: 3 });
    }
    return true;
  }

  loadGoalHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-goal-history') || '[]');
      return Array.isArray(raw) ? raw.filter((entry) => entry && entry.label && Number.isFinite(entry.at)).slice(0, GOAL_HISTORY_LIMIT) : [];
    } catch {
      return [];
    }
  }

  recordGoalHistory(period, goal) {
    const history = this.loadGoalHistory();
    history.unshift({
      period,
      periodKey: period === 'weekly' ? this.weekKey() : this.dailyKey(),
      id: goal.id,
      label: goal.label,
      reward: goal.reward,
      at: Date.now(),
    });
    try { localStorage.setItem('akiyama-goal-history', JSON.stringify(history.slice(0, GOAL_HISTORY_LIMIT))); } catch { /* ignore */ }
  }

  goalHistoryData() {
    const history = this.loadGoalHistory();
    return {
      history,
      count: history.length,
      total: history.reduce((sum, entry) => sum + (entry.reward ?? 0), 0),
    };
  }

  openGoalHistory() {
    this.ui.showGoals?.('history', this.goalHistoryData());
    return true;
  }

  medalSummary() {
    const rows = this.route.stations.map((station) => {
      const error = this.stationMedals?.[station.key] ?? null;
      return {
        key: station.key,
        name: station.name,
        en: station.en,
        error,
        medal: error != null ? this.medalFor(error) : null,
      };
    });
    const recorded = rows.filter((row) => row.error != null).sort((a, b) => a.error - b.error);
    const ranked = recorded.map((row, index) => ({ ...row, rank: index + 1 }));
    const unrecorded = rows.filter((row) => row.error == null);
    const best = ranked[0] ?? null;
    return {
      stations: [...ranked, ...unrecorded],
      recorded,
      summary: {
        gold: recorded.filter((row) => row.medal === 'gold').length,
        silver: recorded.filter((row) => row.medal === 'silver').length,
        bronze: recorded.filter((row) => row.medal === 'bronze').length,
        recorded: recorded.length,
        total: rows.length,
        average: recorded.length ? recorded.reduce((sum, row) => sum + row.error, 0) / recorded.length : null,
        best,
      },
    };
  }

  loadMedalRewards() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-medal-rewards') || '[]');
      return new Set(Array.isArray(raw) ? raw.filter((id) => MEDAL_REWARDS.some((reward) => reward.id === id)) : []);
    } catch {
      return new Set();
    }
  }

  saveMedalRewards() {
    try { localStorage.setItem('akiyama-medal-rewards', JSON.stringify([...this.medalRewards])); } catch { /* ignore */ }
  }

  medalRewardsData(summary) {
    this.medalRewards ??= this.loadMedalRewards();
    return MEDAL_REWARDS.map((reward) => {
      const have = summary[reward.metric] ?? 0;
      return {
        ...reward,
        progress: Math.min(reward.target, have),
        met: have >= reward.target,
        claimed: this.medalRewards.has(reward.id),
      };
    });
  }

  claimMedalReward(id) {
    const reward = MEDAL_REWARDS.find((entry) => entry.id === id);
    if (!reward) return false;
    this.medalRewards ??= this.loadMedalRewards();
    if (this.medalRewards.has(id)) return false;
    const { summary } = this.medalSummary();
    if ((summary[reward.metric] ?? 0) < reward.target) return false;
    this.medalRewards.add(id);
    this.career.credits = (this.career.credits ?? 0) + reward.credits;
    this.saveCareer();
    this.saveMedalRewards();
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.toast(`奖章里程碑 · ${reward.label} · +¥${reward.credits}`, 'good', 3800);
    this.openMedals();
    if (this.medalRewards.size >= MEDAL_REWARDS.length) {
      this.ui.celebrate?.({ title: '奖章里程碑全部达成', eyebrow: 'MEDAL MASTER', stars: 3 });
    }
    return true;
  }

  openMedals() {
    const { stations, summary } = this.medalSummary();
    this.ui.showMedals?.({ stations, summary, rewards: this.medalRewardsData(summary) });
    return true;
  }

  recordDaily(metric, amount = 1) {
    this.daily ??= this.loadDailyGoals();
    if (this.daily.date !== this.dailyKey()) this.daily = this.loadDailyGoals();
    this.daily[metric] = (this.daily[metric] ?? 0) + amount;
    this.saveDailyGoals();
    this.recordWeekly(metric, amount);
  }

  dailyGoalsData() {
    const daily = this.daily ?? this.loadDailyGoals();
    return {
      reset: this.dailyResetText(),
      streak: this.dailyStreakData(),
      goals: DAILY_GOALS.map((goal) => ({
        ...goal,
        progress: Math.min(goal.target, daily[goal.id] ?? 0),
        met: (daily[goal.id] ?? 0) >= goal.target,
        claimed: daily.claimed?.includes(goal.id) ?? false,
      })),
    };
  }

  openDailyGoals() {
    this.daily = this.loadDailyGoals();
    this.ui.showDailyGoals?.(this.dailyGoalsData());
    return true;
  }

  claimDailyGoal(id) {
    const goal = DAILY_GOALS.find((entry) => entry.id === id);
    if (!goal) return false;
    this.daily ??= this.loadDailyGoals();
    const progress = this.daily[id] ?? 0;
    if (progress < goal.target || this.daily.claimed?.includes(id)) return false;
    this.daily.claimed = [...(this.daily.claimed ?? []), id];
    this.career.credits = (this.career.credits ?? 0) + goal.reward;
    this.saveCareer();
    this.saveDailyGoals();
    this.recordGoalHistory('daily', goal);
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.toast(`每日目标完成 · ${goal.label} · +¥${goal.reward}`, 'good', 3800);
    if (this.daily.claimed.length >= DAILY_GOALS.length) {
      this.updateDailyStreak();
    }
    this.openDailyGoals();
    if (this.daily.claimed.length >= DAILY_GOALS.length) {
      this.ui.celebrate?.({ title: '今日目标全部完成', eyebrow: 'DAILY GOALS CLEAR', stars: 3 });
    }
    return true;
  }

  medalFor(error) {
    return MEDAL_THRESHOLDS.find((row) => error <= row.max)?.key ?? null;
  }

  recordStationMedal(key, error) {
    if (!key || !Number.isFinite(error)) return;
    const previous = this.stationMedals?.[key];
    if (previous != null && previous <= error) return;
    this.stationMedals ??= {};
    this.stationMedals[key] = error;
    try { localStorage.setItem('akiyama-station-medals', JSON.stringify(this.stationMedals)); } catch { /* ignore */ }
    this.ui.setStationMedals?.(this.stationMedals);
    const stationKeys = this.route.stations.map((station) => station.key);
    const allMedals = stationKeys.every((stationKey) => this.medalFor(this.stationMedals?.[stationKey] ?? 999));
    const allGold = stationKeys.every((stationKey) => this.medalFor(this.stationMedals?.[stationKey] ?? 999) === 'gold');
    if (allMedals) this.unlockAchievement('medal_collector');
    if (allGold) this.unlockAchievement('gold_line');
  }

  loadCodex() {
    const valid = new Set(this.codexEntries().map((entry) => entry.id));
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-codex') || '[]');
      return new Set(Array.isArray(raw) ? raw.filter((id) => valid.has(id)) : []);
    } catch {
      return new Set();
    }
  }

  saveCodex() {
    try { localStorage.setItem('akiyama-codex', JSON.stringify([...this.codex])); } catch { /* ignore */ }
    const total = this.codexEntries().length;
    this.ui.setCodexCount?.(this.codex.size, total);
  }

  loadCodexRewards() {
    try {
      const raw = JSON.parse(localStorage.getItem('akiyama-codex-rewards') || '[]');
      return new Set(Array.isArray(raw) ? raw.map(Number) : []);
    } catch {
      return new Set();
    }
  }

  claimCodexRewards(silent = false) {
    if (!this.codexRewards) this.codexRewards = new Set();
    const completed = this.codex.size >= this.codexEntries().length;
    for (const reward of CODEX_REWARDS) {
      if (this.codex.size < reward.count || this.codexRewards.has(reward.count)) continue;
      this.codexRewards.add(reward.count);
      this.career.credits = (this.career.credits ?? 0) + reward.credits;
      this.saveCareer();
      this.ui.setCareerButton?.(this.careerUiData());
      if (!silent) this.ui.toast(`图鉴收集奖励 · ${reward.label} · +¥${reward.credits}`, 'good', 4200);
    }
    try { localStorage.setItem('akiyama-codex-rewards', JSON.stringify([...this.codexRewards])); } catch { /* ignore */ }
    if (completed && !this.codexComplete) {
      this.codexComplete = true;
      this.ui.celebrate?.({ title: '秋山线图鉴完成', eyebrow: 'CODEX COMPLETE', stars: 3 });
    }
  }

  unlockCodex(id, silent = false) {
    const valid = this.codexEntries().some((entry) => entry.id === id);
    if (!valid || this.codex?.has(id)) return;
    this.codex ??= new Set();
    this.codex.add(id);
    this.saveCodex();
    this.claimCodexRewards(silent);
    if (this.codex.size >= this.codexEntries().length) this.unlockAchievement('codex_collector');
    if (!silent) this.ui.toast(`图鉴记录 · ${this.codexEntries().find((entry) => entry.id === id)?.title ?? id}`, 'info', 2600);
  }

  unlockAchievement(id) {
    if (!ACHIEVEMENTS[id] || this.achievements?.has(id)) return;
    this.achievements ??= new Set();
    this.achievements.add(id);
    try { localStorage.setItem('akiyama-achievements', JSON.stringify([...this.achievements])); } catch { /* ignore */ }
    this.ui.setAchievementCount?.(this.achievements.size, Object.keys(ACHIEVEMENTS).length);
    this.ui.showAchievementUnlock?.(ACHIEVEMENTS[id]);
  }

  saveGame() {
    if (this.shuntState || this.mode === 'dispatch') return false;
    const playMode = this.mode === 'paused' ? this.prevMode : this.mode;
    if (playMode !== 'running' && playMode !== 'doors') return false;
    const st = this.train?.state;
    if (!st) return false;
    const trainState = {};
    for (const key of ['s', 'v', 'tractionNotch', 'brakeNotch', 'emergency', 'doorsOpen', 'brakePipe', 'brakeCylinder', 'energyKwh', 'regenKwh', 'odometer', 'distanceTravelled', 'maxJerk', 'tractiveForce', 'brakeDecel', 'tunnelFactor', 'reverser', 'direction']) {
      if (Number.isFinite(st[key]) || typeof st[key] === 'boolean') trainState[key] = st[key];
    }
    const payload = {
      v: 1,
      at: Date.now(),
      scenarioId: this.scenarioId,
      scenarioSnapshot: this.scenario,
      rainMode: this.rainMode,
      mode: playMode,
      clockElapsed: this.clockElapsed,
      stopCursor: this.stopCursor,
      targetIndex: this.targetIndex,
      targetArrival: this.targetArrival,
      stationResults: this.stationResults,
      totalScore: this.totalScore,
      overspeedEvents: this.overspeedEvents,
      overspeedTime: this.overspeedTime,
      overspeedActive: this.overspeedActive,
      overspeedEpisode: this.overspeedEpisode,
      emergencyCount: this.emergencyCount,
      maxBrakeDecel: this.maxBrakeDecel,
      initialDoors: this.initialDoors,
      doorsMinDwell: this.doorsMinDwell,
      dwellTime: this.dwellTime,
      onboardPassengers: this.onboardPassengers,
      passengersServed: this.passengersServed,
      scheduleArrivals: this.scheduleArrivals,
      scheduleBase: this.scheduleBase,
      incidentUsed: this.incidentUsed,
      incidentPenalty: this.incidentPenalty,
      incidentSatisfactionPenalty: this.incidentSatisfactionPenalty,
      derateUntil: this.derateUntil,
      tractionCutUntil: this.tractionCutUntil,
      doorCapacityPenalty: this.doorCapacityPenalty,
      doorObstructionCooldown: this.doorObstructionCooldown,
      doorObstructions: this.doorObstructions,
      redLightEvents: this.redLightEvents,
      redLightPassed: [...(this.redLightPassed ?? [])],
      incidentSpeedLimit: this.incidentSpeedLimit,
      incidentLimitUntil: this.incidentLimitUntil,
      arrivedThisStop: this.arrivedThisStop,
      trainState,
    };
    try {
      localStorage.setItem('akiyama-save', JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  hasSave() {
    try {
      const raw = localStorage.getItem('akiyama-save');
      if (!raw) return false;
      const save = JSON.parse(raw);
      return save?.v === 1 && save.trainState && Number.isFinite(save.trainState.s);
    } catch {
      return false;
    }
  }

  clearSave() {
    try { localStorage.removeItem('akiyama-save'); } catch { /* ignore */ }
  }

  restoreGame() {
    let save;
    try {
      const raw = localStorage.getItem('akiyama-save');
      if (!raw) return false;
      save = JSON.parse(raw);
    } catch {
      return false;
    }
    if (!save || save.v !== 1 || !save.trainState) {
      this.ui.toast('存档不可用，请开始新的运行', 'bad', 3000);
      return false;
    }
    this.ui.hideHelp?.();
    this.ui.hideResults?.();
    this.ui.hidePause?.();
    this.ui.hideIncident?.();
    this.ui.hideMenu();
    this.ui.showHud();
    this.ui.clearToasts();
    this.ui.clearAnnouncement?.();
    this.ui.showDepartHint(false);
    this.audio.setMusicTrack?.(this.musicTrackForScenario());
    this.audio.start();
    this.applyVolumes();
    this.scenario = save.scenarioSnapshot ?? SCENARIOS[save.scenarioId] ?? SCENARIOS.loop;
    this.scenarioId = this.scenario.id ?? save.scenarioId ?? 'loop';
    this.shuntState = null;
    this.aiTrain = null;
    this.world.setAITrain?.(false);
    this.world.setShuntWagon?.(false);
    this.stopSequence = this.scenario.stops;
    this.stopCursor = clamp(Number(save.stopCursor) || 0, 0, this.stopSequence.length - 1);
    this.targetAverageKmh = ROUTE.targetAverageKmh * this.scenario.speedFactor;
    this.rainMode = typeof save.rainMode === 'boolean' ? save.rainMode : !!this.scenario.rain;
    this.fogMode = !!this.scenario.fog;
    this.world.setWeather(this.rainMode);
    this.world.setNightMode?.(!!this.scenario.night);
    this.world.setFogMode?.(!!this.scenario.fog);
    this.world.setClock?.(this.clockBase / 3600);
    this.train.setRainMode(this.rainMode);
    this.train.setNightMode?.(!!this.scenario.night);
    this.train.setFogMode?.(!!this.scenario.fog);
    this.audio.setRain(this.rainMode ? 1 : 0);
    this.ui.setWeatherLabel(this.rainMode ? 'rain' : this.fogMode ? 'fog' : false);
    this.ui.setScenario(this.scenarioId);
    this.clockElapsed = Number.isFinite(save.clockElapsed) ? save.clockElapsed : 0;
    this.targetIndex = Number.isInteger(save.targetIndex) ? save.targetIndex : this.stopSequence[this.stopCursor];
    this.targetStation = this.route.stations[this.targetIndex] ?? this.route.stations[this.stopSequence[0]];
    this.targetArrival = Number.isFinite(save.targetArrival) ? save.targetArrival : null;
    this.stationResults = (Array.isArray(save.stationResults) ? save.stationResults : []).map((r) => ({
      ...r,
      station: this.route.stations[r.station?.index ?? 0] ?? this.route.stations[0],
    }));
    this.totalScore = Number.isFinite(save.totalScore) ? save.totalScore : 0;
    this.overspeedEvents = Number(save.overspeedEvents) || 0;
    this.overspeedTime = Number(save.overspeedTime) || 0;
    this.overspeedActive = !!save.overspeedActive;
    this.overspeedEpisode = !!save.overspeedEpisode;
    this.emergencyCount = Number(save.emergencyCount) || 0;
    this.maxBrakeDecel = Number(save.maxBrakeDecel) || 0;
    this.initialDoors = !!save.initialDoors;
    this.doorsMinDwell = Number.isFinite(save.doorsMinDwell) ? save.doorsMinDwell : 6;
    this.dwellTime = Number.isFinite(save.dwellTime) ? save.dwellTime : 0;
    this.onboardPassengers = Number(save.onboardPassengers) || 0;
    this.train.setPassengerLoad(this.onboardPassengers);
    this.passengersServed = Number(save.passengersServed) || 0;
    this.scheduleArrivals = Array.isArray(save.scheduleArrivals) ? save.scheduleArrivals : this.buildSchedule();
    this.scheduleBase = Number.isFinite(save.scheduleBase) ? save.scheduleBase : null;
    this.incidentUsed = !!save.incidentUsed;
    this.incidentPenalty = Number(save.incidentPenalty) || 0;
    this.incidentSatisfactionPenalty = Number(save.incidentSatisfactionPenalty) || 0;
    this.derateUntil = Number(save.derateUntil) || 0;
    this.tractionCutUntil = Number(save.tractionCutUntil) || 0;
    this.doorCapacityPenalty = Number(save.doorCapacityPenalty) || 0;
    this.doorObstructionCooldown = Number(save.doorObstructionCooldown) || 0;
    this.doorObstructions = Number(save.doorObstructions) || 0;
    this.redLightEvents = Number(save.redLightEvents) || 0;
    this.redLightPassed = new Set(Array.isArray(save.redLightPassed) ? save.redLightPassed : []);
    this.incidentSpeedLimit = Number(save.incidentSpeedLimit) || 0;
    this.incidentLimitUntil = Number(save.incidentLimitUntil) || 0;
    this.nextIncidentAt = Infinity;
    this.train.reset({ s: save.trainState.s, doorsOpen: !!save.trainState.doorsOpen, speed: save.trainState.v ?? 0 });
    Object.assign(this.train.state, save.trainState);
    this.train.setRouteInfo(this.routeInfo());
    this.train.updateVisual?.(0);
    this.arrivedThisStop = save.arrivedThisStop
      ? {
          ...save.arrivedThisStop,
          station: this.route.stations[save.arrivedThisStop.station?.index ?? 0] ?? this.route.stations[0],
        }
      : null;
    this.mode = save.mode === 'doors' && this.arrivedThisStop ? 'doors' : 'running';
    this.doorReleaseAt = this.mode === 'doors' && !this.train.state.doorsOpen ? this.clockElapsed + 1.6 : null;
    this.approachAnnounced = false;
    this.stopCueStage = 0;
    this.lastGuide = null;
    this.lastSignalMap = new Map();
    this.ui.setBestScore(this.bestScore());
    if (this.mode === 'doors') this.showDoorsPanel();
    else this.ui.hideDoors();
    this.updateHud(this.signalStates());
    this.train.setUpgrades?.(this.career.upgrades);
    this.audio.setMusicTrack?.(this.musicTrackForScenario());
    this.ui.setCareerButton?.(this.careerUiData());
    this.ui.toast('已恢复上次运行', 'good', 2600);
    return true;
  }

  bestScore() {
    try {
      const key = this.specialTier ? `akiyama-best-special-${this.specialTier}` : (this.scenarioId === 'loop' ? 'akiyama-best' : `akiyama-best-${this.scenarioId}`);
      const raw = localStorage.getItem(key);
      return raw ? Math.round(Number(raw)) : 0;
    } catch {
      return 0;
    }
  }

  setMutedFromStorage() {
    try {
      this.muted = localStorage.getItem('akiyama-muted') === '1';
    } catch {
      this.muted = false;
    }
    this.ui.setSoundLabel(this.muted);
    if (this.muted) this.audio.setMuted(true);
  }

  routeInfo() {
    let signal = 'green';
    let signalLabel = '绿灯';
    if (this.targetStation) {
      if (this.mode === 'doors' && this.train?.state?.doorsOpen) { signal = 'red'; signalLabel = '红灯'; }
      else if (this.route.ahead(this.train?.state?.s ?? 0, this.targetStation.stopS) < 900) { signal = 'yellow'; signalLabel = '黄灯'; }
    }
    return {
      nextStation: this.targetStation?.name,
      nextDistance: this.targetStation ? this.route.ahead(this.train?.state?.s ?? 0, this.targetStation.stopS) : undefined,
      limit: this.route.limitAt(this.train?.state?.s ?? 0),
      signal,
      signalLabel,
      scheduled: this.targetArrival != null ? formatClock(this.clockBase + this.targetArrival) : '—',
      delta: this.targetArrival != null ? this.clockElapsed - this.targetArrival : 0,
      stations: this.route.stations.map((st) => ({
        name: st.name,
        current: st.index === this.train?.state?.s ? true : false,
        next: st.index === this.targetIndex,
      })),
      trainFraction: (this.route.wrapS(this.train?.state?.s ?? 0)) / this.route.length,
    };
  }

  signalStates() {
    const states = new Map();
    const status = this.mode;
    const target = this.targetStation;
    const targetDistance = target ? this.route.ahead(this.train.state.s, target.stopS) : Infinity;
    const openStationIndex = (status === 'doors' && this.arrivedThisStop)
      ? this.arrivedThisStop.station.index
      : (this.train.state.doorsOpen && target ? target.index : -1);
    for (const sig of this.route.signals) {
      if (sig.type === 'departure') {
        if (sig.stationIndex === openStationIndex) states.set(sig.id, 'red');
        else states.set(sig.id, 'green');
      } else if (sig.type === 'approach') {
        if (target && sig.stationIndex === target.index && targetDistance < 900) states.set(sig.id, 'yellow');
        else states.set(sig.id, 'green');
      } else {
        let aspect = 'green';
        if (target && targetDistance < 600) aspect = 'yellow';
        const ai = this.aiTrain;
        if (ai) {
          const aiAhead = this.route.ahead(this.train.state.s, ai.s);
          const sigAhead = this.route.ahead(this.train.state.s, sig.s);
          if (aiAhead > sigAhead && aiAhead - sigAhead < 400) aspect = 'red';
        }
        states.set(sig.id, aspect);
      }
    }
    return states;
  }

  checkRedLight(sBefore, states = this.signalStates()) {
    if (!states || this.shuntState || this.train.state.v < 0.5) return;
    const sAfter = this.train.state.s;
    for (const sig of this.route.signals) {
      if (states.get(sig.id) !== 'red') continue;
      if (this.redLightPassed?.has(sig.id)) continue;
      const before = this.route.signedDelta(sig.s, sBefore);
      const after = this.route.signedDelta(sig.s, sAfter);
      if (before > 0 && after <= 0 && before < 80) {
        this.redLightPassed.add(sig.id);
        this.applyRedLightPenalty(sig);
      }
    }
  }

  applyRedLightPenalty(sig = null) {
    this.redLightEvents = (this.redLightEvents ?? 0) + 1;
    this.incidentPenalty = (this.incidentPenalty ?? 0) + 30;
    this.incidentSatisfactionPenalty = (this.incidentSatisfactionPenalty ?? 0) + 10;
    if (!this.train.state.emergency) {
      this.train.toggleEmergency();
      this.emergencyCount += 1;
      this.audio?.emergencyHiss?.();
    }
    this.audio?.alertBeep?.();
    this.ui.toast(`闯红灯${sig ? ` · 信号 ${sig.id + 1}` : ''} · 自动防护紧急制动 · 安全罚款 30 分`, 'bad', 5000);
    this.updateHud(this.signalStates());
  }

  nextSignalInfo(states) {
    const ahead = this.route.signalAhead(this.train.state.s);
    if (!ahead) return { aspect: 'green', distance: 0 };
    const aspect = states.get(ahead.signal.id) ?? 'green';
    return { aspect, distance: ahead.distance };
  }

  guideData() {
    if (this.shuntState) return { visible: false };
    const station = this.targetStation;
    if (!station) return { visible: false };
    const distance = this.route.ahead(this.train.state.s, station.stopS);
    const visible = this.mode === 'running' && distance < 900 && distance > 0.5;
    if (!visible) return { visible: false };
    const v = this.train.state.v;
    const need = (v * v) / (2 * Math.max(12, distance - 6));
    const loadScale = TRAIN.massKg / this.train.massKg;
    const brakeCapability = TRAIN.serviceBrakeDecel * (this.rainMode ? 0.8 : 1.0) * loadScale;
    const notch = clamp(Math.round((need / brakeCapability) * TRAIN.brakeNotches), 0, TRAIN.brakeNotches);
    const brakeDistance = (v * v) / (2 * Math.max(0.2, brakeCapability));
    const brakeWarn = brakeDistance > Math.max(0, distance - 8);
    let tip = '保持限速运行';
    if (distance < 60) tip = '对准停车标，轻制动';
    else if (distance < 220) tip = '接近停车点，稳住制动';
    else if (need > 0.4) tip = '提前施加制动';
    else if (this.train.state.brakeNotch > 0) tip = '保持当前制动';
    const scheduled = this.targetArrival != null ? formatClock(this.clockBase + this.targetArrival) : '—';
    const delta = this.targetArrival != null ? this.clockElapsed - this.targetArrival : 0;
    return {
      visible,
      stationName: station.name,
      distance,
      tip,
      notch: notch > 0 ? `建议 ${notch} 档` : '建议惰行',
      brakeDistance,
      brakeWarn,
      scheduled,
      deltaLabel: `准点 ${delta >= 0 ? '+' : ''}${Math.round(delta)} s`,
    };
  }

  assistText(limit) {
    const st = this.train.state;
    if (this.shuntState) return this.shuntPanelData()?.instruction ?? '调车作业进行中。';
    if (this.mode === 'doors') {
      return this.dwellTime < this.doorsMinDwell
        ? `上下客中，${Math.ceil(this.doorsMinDwell - this.dwellTime)} 秒后可关闭车门。`
        : '乘客乘降完毕。按 T 关闭车门，发车信号将开放。';
    }
    if (st.emergency) return '紧急制动已施加。列车停稳后再次按空格缓解。';
    if (this.overspeedActive) return '超速！立即降低牵引并施加制动。';
    if (this.rainMode) return '湿轨 · 轮轨黏着下降，制动距离变长，请提前制动。';
    if (this.train.speedKmh > limit + 2) return '注意限速，前方可能有检查。';
    if (st.doorsOpen) return '车门开启，牵引已联锁。';
    if (st.v < 0.15 && st.tractionNotch === 0) return '列车停稳。请推动牵引手柄起步，注意牵引力建立需要时间。';
    if (this.route.isInTunnel(this.train.state.s)) return '隧道内限速 60 km/h，注意接触网与信号。';
    const guide = this.guideData();
    if (guide.visible && guide.distance < 500) return '进站前提前制动，停车标在站台右侧。';
    if (st.tractionNotch >= 7) return '牵引档较高，注意不要超过线路限速。';
    if (this.train.speedKmh < 1) return '保持制动防止溜逸，确认信号后起步。';
    return '保持限速运行，注意前方信号与限速变化。';
  }

  update(dt) {
    if (this.branchMode && (this.mode === 'running' || this.mode === 'doors')) {
      this.clockElapsed += dt;
      this.train.update(dt);
      const st = this.train.state;
      const task = this.branchTask;
      if (task && !task.complete) {
        if (!task.unloading && st.s >= task.targetS && st.v < 0.3) {
          task.unloading = true;
          task.unloadProgress = 0;
          this.ui.toast(`到达矿口 · 开始卸下${task.cargo.name} · ${task.cargo.unloadSec} 秒`, 'info', 3600);
        }
        if (task.unloading) {
          task.unloadProgress += dt;
          if (task.unloadProgress >= task.cargo.unloadSec) {
            task.complete = true;
            const overshoot = Math.max(0, st.s - task.targetS);
            const elapsed = this.clockElapsed - task.startedAt;
            const delta = elapsed - task.plannedSec;
            const score = Math.max(0, Math.round(100 - overshoot * 3 - Math.max(0, delta) * 1.4 - task.unloadProgress * 0));
            task.result = { score, elapsed, overshoot, delta, plannedSec: task.plannedSec, cargo: task.cargo.name };
            const payout = 150 + task.cargo.bonus;
            this.career.credits = (this.career.credits ?? 0) + payout;
            this.unlockCodex(task.cargo.codex);
            this.unlockAchievement('branch_runner');
            this.ui.toast(`支线任务完成 · ${task.cargo.name} · 误差 ${overshoot.toFixed(1)} m · ${Math.round(elapsed)} s · +¥${payout}`, 'good', 6500);
            this.ui.setCareerButton?.(this.careerUiData());
            this.updateBranchHud();
          }
        }
      }
      if (this.clockElapsed - (this.lastBranchHud ?? -1) > 0.25) {
        this.lastBranchHud = this.clockElapsed;
        this.updateBranchHud();
      }
      return;
    }
    if (this.mode === 'running' || this.mode === 'doors') {
      this.clockElapsed += dt;
      const tractionCut = this.clockElapsed < (this.tractionCutUntil ?? 0);
      this.train.tractionFactor = tractionCut ? 0 : this.clockElapsed < (this.derateUntil ?? 0) ? 0.65 : 1;
      const sBefore = this.train.state.s;
      const signalBefore = this.signalStates();
      this.train.update(dt);
      const st = this.train.state;
      if (this.mode === 'running' && !this.shuntState) this.checkRedLight(sBefore, signalBefore);
      if (this.shuntState) this.updateShunt(dt);
      else this.updateNetwork(dt);
      if (this.mode === 'running' && this.targetArrival == null && st.tractionNotch > 0 && this.targetStation) {
        this.scheduleBase = this.clockElapsed;
        this.scheduleArrivals = this.buildSchedule();
        this.targetArrival = this.scheduleBase + (this.scheduleArrivals[0] ?? 0);
        this.ui.toast(`发车 · 下一站 ${this.targetStation.name}`, 'good', 2600);
      }
      if (!this.incidentUsed && this.mode === 'running' && this.clockElapsed > this.nextIncidentAt && st.v > 5) {
        const toTarget = this.targetStation ? this.route.ahead(this.train.state.s, this.targetStation.stopS) : 999;
        if (toTarget > 280) this.triggerIncident();
      }
      this.maxBrakeDecel = Math.max(this.maxBrakeDecel, st.brakeDecel);
      const limit = this.effectiveLimit();
      const over = this.train.speedKmh - limit;

      if (!this.shuntState && this.mode === 'running' && over > 8) {
        this.atpTimer += dt;
        if (this.atpTimer > 1.3 && !this.atpBraking) {
          this.atpBraking = true;
          this.train.changeTraction(-TRAIN.tractionNotches);
          const needed = Math.max(0, 5 - this.train.state.brakeNotch);
          if (needed > 0) this.train.changeBrake(needed);
          this.ui.toast('ATP 超速防护 · 已施加常用制动', 'bad', 3200);
          this.audio.alertBeep();
        }
      } else if (!this.shuntState && over < 3) {
        this.atpTimer = 0;
        this.atpBraking = false;
      }

      if (!this.shuntState && over > 2) {
        this.overspeedActive = true;
        if (!this.overspeedEpisode) {
          this.overspeedEpisode = true;
          this.overspeedEvents += 1;
          this.ui.toast(`超速！限速 ${limit} km/h`, 'bad', 3000);
        }
        if (over > 5) {
          this.overspeedTime += dt;
          const now = performance.now();
          if (now - this.lastAlertTime > 900) {
            this.lastAlertTime = now;
            this.audio.alertBeep();
          }
        }
      } else if (!this.shuntState && over <= 1) {
        this.overspeedActive = false;
        this.overspeedEpisode = false;
      }

      if (this.mode === 'doors') {
        if (!this.train.state.doorsOpen && this.doorReleaseAt != null && this.clockElapsed >= this.doorReleaseAt) {
          this.train.setDoors(true);
          this.doorReleaseAt = null;
          this.audio.doorSound?.(true);
          this.showDoorsPanel();
        }
        if (this.train.state.doorsOpen) this.dwellTime += dt;
        const now = performance.now();
        if (now - this.lastDoorUi > 250) {
          this.lastDoorUi = now;
          if (this.arrivedThisStop) this.showDoorsPanel();
        }
      }

      if (!this.shuntState && this.mode === 'running' && this.targetStation) {
        const distance = this.route.ahead(this.train.state.s, this.targetStation.stopS);
        const stopError = this.route.signedDelta(this.train.state.s, this.targetStation.stopS);
        if (!this.approachAnnounced && distance < 520 && distance > 30 && st.v > 1) {
          this.approachAnnounced = true;
          this.audio.chime();
          this.scheduleAnnouncement(`列车前方到站，${this.targetStation.name}站。请下车的旅客提前做好准备。`, 550, `pa_approach_${this.targetStation.index}`);
        }
        const cueDistances = [200, 100, 50, 20];
        while (this.stopCueStage < cueDistances.length && distance <= cueDistances[this.stopCueStage]) {
          const threshold = cueDistances[this.stopCueStage];
          this.stopCueStage += 1;
          this.audio.beep?.(threshold <= 20 ? 1320 : 880, 0.09, 0.06);
          this.ui.toast(`距停车标 ${threshold} m · ${threshold <= 20 ? '准备停车' : threshold <= 50 ? '加强制动' : '注意制动点'}`, threshold <= 20 ? 'warn' : 'info', 1800);
        }
      if (st.v < 0.16 && Math.abs(stopError) <= 30) {
        this.arriveAtTarget();
      } else if (stopError > 120 && stopError < this.route.length / 2 && st.v > 1.5) {
        this.missTarget('错过停车标');
      }
      }
    } else if (this.mode === 'menu') {
      // 菜单里只保留最低限度的声音更新
    }

    // 世界与信号
    const states = this.signalStates();
    this.world.setSignalStates(states);
    this.world.update(dt, {
      trainPosition: this.train.position ?? this.train.root.position,
      trainS: this.train.state.s,
      cameraPosition: this.cameraPosition ?? this.train.position ?? this.train.root.position,
      timeOfDay: this.clockBase / 3600 + this.clockElapsed / 3600,
      doorsOpen: this.train.state.doorsOpen,
      trainSpeedKmh: this.train.speedKmh,
    });

    // 音频
    if (this.mode === 'running' || this.mode === 'doors') {
      this.audio.update(dt, {
        speedKmh: this.train.speedKmh,
        tractionNotch: this.train.state.tractionNotch,
        brakeNotch: this.train.state.brakeNotch,
        emergency: this.train.state.emergency,
        tractiveForce: this.train.state.tractiveForce,
        tunnelFactor: this.train.state.tunnelFactor,
      });
    } else if (this.mode !== 'paused') {
      this.audio.update(dt, {
        speedKmh: 0,
        tractionNotch: 0,
        brakeNotch: 0,
        emergency: false,
        tractiveForce: 0,
        tunnelFactor: 0,
      });
    }

    // HUD
    this.hudTimer += dt;
    if (this.hudTimer > 0.075 || this.mode === 'menu') {
      this.hudTimer = 0;
      this.updateHud(states);
    }
  }

  updateHud(states = this.signalStates()) {
    if (this.mode === 'menu' || this.mode === 'results') return;
    const st = this.train.state;
    const limit = this.effectiveLimit();
    const nextLimit = this.shuntState ? null : this.route.nextLimitChange(this.train.state.s);
    const targetDistance = this.targetStation ? this.route.ahead(this.train.state.s, this.targetStation.stopS) : 0;
    const passKeys = new Set();
    for (const r of this.stationResults) passKeys.add(r.station.key);
    const signal = this.nextSignalInfo(states);
    this.cameraPosition = this.cameraPosition ?? this.train.position;
    this.ui.updateHud({
      clock: this.clockBase + this.clockElapsed,
      s: this.route.wrapS(this.train.state.s),
      nextStation: this.targetStation,
      platform: this.shuntState ? null : this.platformAssignment,
      careerShift: this.career?.shift ? {
        index: this.career.shift.index,
        total: this.career.shift.total,
        plan: this.career.shift.scenarios.map((id) => SCENARIOS[id]?.name ?? id),
      } : null,
      nextStationDistance: targetDistance,
      passedStationKeys: passKeys,
      signal,
      limit,
      junction: !this.branchMode && this.junctionAvailable(),
      junctionLabel: '进入支线',
      nextLimit,
      speedKmh: this.train.speedKmh,
      grade: this.route.gradeAt(this.train.state.s),
      tractiveForce: st.tractiveForce,
      tractionNotch: st.tractionNotch,
      brakeNotch: st.brakeNotch,
      reverser: st.reverser,
      combo: this.combo ?? 0,
      emergency: st.emergency,
      doorsOpen: st.doorsOpen,
      safety: st.emergency ? '紧急制动' : this.clockElapsed < (this.tractionCutUntil ?? 0) ? '接触网失电' : this.clockElapsed < (this.derateUntil ?? 0) ? '功率受限' : this.atpBraking ? 'ATP 制动' : 'ATP 监控',
      interlock: st.doorsOpen && st.tractionNotch > 0,
      brakePipe: st.brakePipe,
      brakeCylinder: st.brakeCylinder,
      brakeDecel: st.brakeDecel,
      score: this.totalScore,
      scheduleDelta: this.targetArrival != null ? this.clockElapsed - this.targetArrival : NaN,
      guide: this.guideData(),
      assist: this.assistText(limit),
      overspeed: this.overspeedActive,
    });
    this.train.setRouteInfo({
      nextStation: this.targetStation?.name,      nextDistance: targetDistance,
      limit,
      signal: signal.aspect,
      signalLabel: signal.aspect === 'red' ? '红灯' : signal.aspect === 'yellow' ? '黄灯' : '绿灯',
      scheduled: this.targetArrival != null ? formatClock(this.clockBase + this.targetArrival) : '—',
      delta: this.targetArrival != null ? this.clockElapsed - this.targetArrival : 0,
      stations: this.route.stations.map((s) => ({
        name: s.name,
        current: false,
        next: s.index === this.targetIndex,
      })),
      trainFraction: this.route.wrapS(this.train.state.s) / this.route.length,
    });
    this.ui.setCabSwitches?.(this.cabSwitchState());
    this.ui.setMission?.(this.missionInfo());
  }

  missionInfo() {
    if (this.mode === 'menu' || !this.stopSequence || !this.train) {
      return { tag: '准备', text: '选择任务开始驾驶', hint: '按 W 牵引，A 制动；到站后按 T 开门。' };
    }
    if (this.campaignLevel) {
      const goals = (this.campaignLevel.goals ?? []).filter((goal) => goal.required).map((goal) => goal.label).join(' / ');
      return {
        tag: `关卡 ${this.campaignIndex + 1} / ${CAMPAIGN_LEVELS.length}`,
        text: this.campaignLevel.title,
        hint: `${this.campaignLevel.hint}${goals ? ` 过关条件：${goals}` : ''}`,
      };
    }
    if (this.scenario?.type === 'shunt' || this.shuntState) {
      return {
        tag: '调车目标',
        text: '挂车 → 牵出 → 推送对位 → 制动试验',
        hint: '跟随左侧面板提示逐步操作；按 U 连接软管，按 R 切换换向。',
      };
    }
    if (this.mode === 'results') {
      return { tag: '本次完成', text: '查看结算并准备下一班', hint: '返回主菜单可选择关卡或再来一次。' };
    }
    const target = this.targetStation;
    if (!target) return { tag: '本班目标', text: '准点完成当前运行', hint: '按 W 牵引，A 制动。' };
    if (this.mode === 'doors') {
      if (this.train.state.doorsOpen) {
        return {
          tag: '停站作业',
          text: `${target.name} · 乘客上下车`,
          hint: `停站时间满足后按 T 关门发车${this.carryLeftBehind ? ` · 滞留 ${this.carryLeftBehind} 人` : ''}`,
        };
      }
      return { tag: '准备发车', text: `${target.name} · 车门已关闭`, hint: '确认发车信号后按 W 牵引。' };
    }
    const distance = this.route.ahead(this.train.state.s, target.stopS);
    return {
      tag: '本班目标',
      text: `准点停靠 ${this.stopSequence.length} 站`,
      hint: `下一站 ${target.name} · 距 ${Math.max(0, Math.round(distance))} m · 按 A 制动对准停车标`,
    };
  }

  snapshot() {
    const st = this.train.state;
    return {
      mode: this.mode,
      speedKmh: Number(this.train.speedKmh.toFixed(1)),
      positionS: Number(this.route.wrapS(st.s).toFixed(1)),
      targetStation: this.targetStation?.name,
      targetDistance: Number(this.route.ahead(st.s, this.targetStation?.stopS ?? 0).toFixed(1)),
      tractionNotch: st.tractionNotch,
      brakeNotch: st.brakeNotch,
      reverser: st.reverser,
      combo: this.combo ?? 0,
      emergency: st.emergency,
      doorsOpen: st.doorsOpen,
      brakePipe: Number(st.brakePipe.toFixed(0)),
      brakeCylinder: Number(st.brakeCylinder.toFixed(0)),
      score: Math.round(this.totalScore),
      clock: formatClock(this.clockBase + this.clockElapsed),
      targetArrival: this.targetArrival != null ? formatClock(this.clockBase + this.targetArrival) : null,
      doorCapacityPenalty: this.doorCapacityPenalty ?? 0,
      doorObstructions: this.doorObstructions ?? 0,
      redLightEvents: this.redLightEvents ?? 0,
    };
  }
}
