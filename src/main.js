import * as THREE from '../vendor/three.module.js';
import { Route } from './route.js';
import { World } from './world.js';
import { Train } from './train.js';
import { TrainAudio } from './audio.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { TUNING, TRAIN, ROUTE } from './tuning.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';

const params = new URLSearchParams(window.location.search);
const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let storedQuality = null;
try { storedQuality = localStorage.getItem('akiyama-quality'); } catch {}
const qualityName = TUNING.quality[storedQuality] ? storedQuality : isTouch ? 'balanced' : 'high';
const quality = TUNING.quality[qualityName];

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: quality.antialias,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.dpr));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.shadowMap.enabled = quality.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe9bb91, 900, 4300);

const camera = new THREE.PerspectiveCamera(TUNING.camera.fovBase, window.innerWidth / window.innerHeight, 0.05, 8000);
camera.rotation.order = 'YXZ';

// 中高画质启用轻量 Bloom（低画质直接渲染以保帧率）
const usePost = params.get('post') === '1' || (params.get('post') !== '0' && qualityName !== 'low');
let composer = null;
let bloomPass = null;
if (usePost && qualityName !== 'low') {
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  composer = new EffectComposer(renderer);
  composer.renderTarget1.samples = 4;
  composer.renderTarget2.samples = 4;
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.0, 0.5, 0.9);
  composer.addPass(bloomPass);
  const finalShader = {
    uniforms: {
      tDiffuse: { value: null },
      uExposure: { value: 2.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uExposure;
      varying vec2 vUv;
      vec3 aces(vec3 x) {
        x = x * uExposure;
        const mat3 inMat = mat3(
          vec3(0.59719, 0.07600, 0.02840),
          vec3(0.35458, 0.90834, 0.13383),
          vec3(0.04823, 0.01566, 0.83777)
        );
        const mat3 outMat = mat3(
          vec3(1.60475, -0.10208, -0.00327),
          vec3(-0.53108, 1.10813, -0.07276),
          vec3(-0.07367, -0.00605, 1.07602)
        );
        x = inMat * x;
        x = clamp((x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081), 0.0, 1.0);
        x = outMat * x;
        return clamp(x, 0.0, 1.0);
      }
      void main() {
        vec3 color = texture2D(tDiffuse, vUv).rgb;
        color = aces(color);
        gl_FragColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0);
      }
    `,
  };
  composer.addPass(new ShaderPass(finalShader));
}

let route;
let ui;
let world;
let audio;
let train;
let game;

let cameraMode = 'menu';
let frozenCamera = false;
let introCamera = null;
let introTimer = null;
const gamepadPrev = new Map();
const gamepadRepeat = new Map();
let gamepadAnnounced = false;
let cinematicEnabled = localStorage.getItem('akiyama-cinematic') !== '0';
let photoPrevMode = null;
let look = { yaw: 0, pitch: -0.015 };
let chaseDistance = 132;
let shuntReverseCamera = false;
let menuCameraReady = false;
let lastFrame = performance.now();
const holdTimers = new Map();
const UP = new THREE.Vector3(0, 1, 0);
let mutedFromStorage = false;

const nextFrame = (ms = 0) => new Promise((resolve) => setTimeout(() => requestAnimationFrame(resolve), ms));

async function loadGameTextures() {
  const loader = new THREE.TextureLoader();
  const definitions = {
    ballast: { path: 'assets/textures/ballast.webp', mirror: true },
    grass: { path: 'assets/textures/grass_ground_v2_final.webp', mirror: true, repeat: [260, 260] },
    concrete: { path: 'assets/textures/platform_concrete.webp', mirror: true },
    fabWallA: { path: 'assets/textures/fab_concrete_wall_1.webp', mirror: true, repeat: [3, 2] },
    fabWallB: { path: 'assets/textures/fab_concrete_wall_2.webp', mirror: true, repeat: [3, 2] },
    posterA: { path: 'assets/posters/poster_akiyama_lake.webp' },
    posterB: { path: 'assets/posters/poster_akiyama_station.webp' },
    foliageA: { path: 'assets/textures/foliage_broadleaf.webp', mirror: true, repeat: [2, 2] },
    foliageB: { path: 'assets/textures/foliage_conifer.webp', mirror: true, repeat: [2, 2] },
    bark: { path: 'assets/textures/bark.webp', mirror: true, repeat: [1, 1.4] },
    roofMetal: { path: 'assets/textures/canopy_metal.webp', mirror: true, repeat: [3, 1] },
    ballastNormal: { path: 'assets/textures/ballast_normal.webp', mirror: true, normal: true },
    grassNormal: { path: 'assets/textures/grass_normal.webp', mirror: true, normal: true, repeat: [260, 260] },
    concreteNormal: { path: 'assets/textures/concrete_normal.webp', mirror: true, normal: true },
    foliageANormal: { path: 'assets/textures/foliage_broadleaf_normal.webp', mirror: true, normal: true, repeat: [2, 2] },
    foliageBNormal: { path: 'assets/textures/foliage_conifer_normal.webp', mirror: true, normal: true, repeat: [2, 2] },
    barkNormal: { path: 'assets/textures/bark_normal.webp', mirror: true, normal: true, repeat: [1, 1.4] },
    roofMetalNormal: { path: 'assets/textures/canopy_metal_normal.webp', mirror: true, normal: true, repeat: [3, 1] },
    cabPanel: { path: 'assets/textures/cab_panel_metal.webp', mirror: true, repeat: [2, 2] },
    cabPanelNormal: { path: 'assets/textures/cab_panel_metal_normal.webp', mirror: true, normal: true, repeat: [2, 2] },
    cabSeat: { path: 'assets/textures/cab_seat_fabric.webp', mirror: true, repeat: [2, 2] },
    cabSeatNormal: { path: 'assets/textures/cab_seat_fabric_normal.webp', mirror: true, normal: true, repeat: [2, 2] },
    cabFloor: { path: 'assets/textures/cab_floor_rubber.webp', mirror: true, repeat: [3, 3] },
    cabFloorNormal: { path: 'assets/textures/cab_floor_rubber_normal.webp', mirror: true, normal: true, repeat: [3, 3] },
    cabWall: { path: 'assets/textures/cab_wall_panel.webp', mirror: true, repeat: [2, 2] },
    cabWallNormal: { path: 'assets/textures/cab_wall_panel_normal.webp', mirror: true, normal: true, repeat: [2, 2] },
    treeBroadleaf: { path: 'assets/textures/tree_broadleaf.webp' },
    treeConifer: { path: 'assets/textures/tree_conifer.webp' },
    treeBirch: { path: 'assets/textures/tree_birch.webp' },
    treeGreen: { path: 'assets/textures/tree_green.webp' },
    mountainRing: { path: 'assets/textures/mountain_ring.webp' },
    sky: { path: qualityName === 'high' ? 'assets/textures/sky_dusk.webp' : 'assets/textures/sky_dusk_2k.webp', sky: true },
    nightSky: { path: qualityName === 'high' ? 'assets/textures/sky_night_4k.webp' : 'assets/textures/sky_night_2k.webp', sky: true },
  };
  const textures = {};
  await Promise.all(Object.entries(definitions).map(async ([key, def]) => {
    try {
      const texture = await loader.loadAsync(def.path);
      texture.colorSpace = def.normal ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      if (def.mirror) {
        texture.wrapS = THREE.MirroredRepeatWrapping;
        texture.wrapT = THREE.MirroredRepeatWrapping;
      }
      if (def.repeat) texture.repeat.set(def.repeat[0], def.repeat[1]);
      if (def.sky) {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
      }
      textures[key] = texture;
    } catch (error) {
      console.warn(`Could not load texture ${def.path}; using procedural fallback`, error);
    }
  }));
  return textures;
}

async function boot() {
  route = new Route();
  ui = new UI(route);

  ui.showLoading('正在勘测秋山环线…', 0.08);
  await nextFrame(40);

  ui.showLoading('正在加载道砟、草地、车站材质与海报…', 0.16);
  const textures = await loadGameTextures();
  world = new World(scene, route, qualityName, textures);
  if (textures.sky) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(textures.sky).texture;
      scene.environmentIntensity = 0.5;
      pmrem.dispose();
    } catch (error) {
      console.warn('Could not build sky environment map', error);
    }
  }
  ui.showLoading('正在种植秋林与湖水…', 0.45);
  await nextFrame(30);

  audio = new TrainAudio();
  world.onLightning = () => audio.playThunder?.(0.8 + Math.random() * 0.2);
  train = new Train(scene, route, { audio, textures });
  ui.showLoading('正在装配列车与驾驶室…', 0.72);
  await nextFrame(30);

  game = new Game({ route, train, audio, ui, world });
  game.quality = qualityName;

  ui.callbacks.onStart = () => {
    if (game.career?.shift) {
      ui.showAbandonShift?.();
      return;
    }
    beginDriving();
  };
  ui.callbacks.onResumeShift = () => {
    ui.hideAbandonShift?.();
    beginSpecial(() => game.startCareerShift());
  };
  ui.callbacks.onAbandonShift = () => {
    ui.hideAbandonShift?.();
    game.clearCareerShift();
    beginDriving();
  };
  ui.callbacks.onDaily = () => beginSpecial(() => game.selectDaily());
  ui.callbacks.onWeekly = () => beginSpecial(() => game.selectWeekly());
  ui.callbacks.onCareer = () => {
    if (game.career.shift) beginSpecial(() => game.startCareerShift());
    else game.openCareerBriefing();
  };
  ui.callbacks.onCareerPlan = (plan) => beginSpecial(() => game.startCareerShift(plan));
  ui.callbacks.onNextService = () => beginSpecial(() => game.startNextCareerService());
  ui.callbacks.onCustomStart = (settings) => beginSpecial(() => game.selectCustom(settings));
  ui.callbacks.onContinue = () => continueDriving();
  ui.callbacks.onRestart = () => { cameraMode = 'cab'; resetLook(); ui.setCabView(true); train.setCabViewMode(true); game.restart(); };
  ui.callbacks.onMenu = () => { cameraMode = 'menu'; menuCameraReady = false; resetLook(); ui.setCabView(false); train.setCabViewMode(false); game.toMenu(); };
  ui.callbacks.onHelp = () => openHelp();
  ui.callbacks.onCamera = () => toggleCamera();
  ui.callbacks.onResume = () => game.resume();
  ui.callbacks.onPause = () => togglePause();
  ui.callbacks.onToggleCinematic = () => {
    cinematicEnabled = !cinematicEnabled;
    localStorage.setItem('akiyama-cinematic', cinematicEnabled ? '1' : '0');
    ui.setCinematicLabel(cinematicEnabled);
    if (!cinematicEnabled && introCamera) finishIntroCamera();
  };

  const stopS = route.stations.map((station) => station.stopS);
  const gaps = stopS.map((s, i) => (stopS[(i + 1) % stopS.length] - s + route.length) % route.length);
  const spacingLabel = `${(Math.min(...gaps) / 1000).toFixed(1)}–${(Math.max(...gaps) / 1000).toFixed(1)}`;
  ui.setRouteSummary(route.length / 1000, route.stations.length, spacingLabel);
  game.setMutedFromStorage();
  mutedFromStorage = !!game.muted;
  ui.setQualityLabel(qualityName);
  ui.setCinematicLabel(cinematicEnabled);
  ui.setBestScore(game.bestScore());
  ui.setTouchVisible(false);
  ui.setCabView(false);
  train.setCabViewMode(false);

  game.toMenu();
  ui.setContinueAvailable(game.hasSave());
  cameraMode = 'menu';
  world.setClock((game.clockBase ?? 16 * 3600 + 20 * 60) / 3600);
  resize();
  placeMenuCamera(true);
  ui.showLoading('准备就绪', 1);
  await nextFrame(220);
  ui.hideLoading();
  ui.showMenu();

  installInput();
  installDebug();
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', () => { try { game?.saveGame(); } catch { /* ignore */ } });
  window.addEventListener('beforeunload', () => { try { game?.saveGame(); } catch { /* ignore */ } });
  window.addEventListener('orientationchange', () => setTimeout(resize, 160));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (game.mode === 'running' || game.mode === 'doors')) game.pause();
  });

  requestAnimationFrame(animate);

  if (params.get('auto') === '1') {
    try {
      const station = Number(params.get('station') ?? 0);
      const speed = Number(params.get('speed') ?? 0);
      beginDriving();
      if (station) game.debugStartAt(station, speed);
      else if (speed) {
        train.reset({ s: train.state.s, doorsOpen: false, speed: speed / 3.6 });
        game.mode = 'running';
        game.arrivedThisStop = null;
        game.ui.hideDoors();
      }
    } catch (error) {
      console.error('Auto start failed', error);
    }
  } else if (params.get('station')) {
    const station = Number(params.get('station'));
    if (route.stations[station]) {
      train.state.s = route.stations[station].stopS;
      train.update(1 / 60);
      cameraMode = 'chase';
    }
  }
}

function resetLook() {
  look.yaw = 0;
  look.pitch = -0.015;
  chaseDistance = 132;
}

function beginDriving() {
  audio.start();
  ui.setContinueAvailable(false);
  resetLook();
  game.startGame();
  if (cinematicEnabled) {
    ui.hideHud();
    ui.showCinematic(`青川站 · ${game.scenario.timeLabel ?? '16:20'}`, `${game.scenario.name} · 始发`);
    startIntroCamera();
  } else {
    cameraMode = 'cab';
    ui.setTouchVisible(isTouch);
    ui.setCabView(true);
    train.setCabViewMode(true);
    ui.setBestScore(game.bestScore());
  }
}

function finishIntroCamera() {
  if (!introCamera) return;
  introCamera = null;
  if (introTimer) { clearTimeout(introTimer); introTimer = null; }
  cameraMode = 'cab';
  ui.coverCinematic();
  ui.hideCinematic();
  ui.showHud();
  ui.setTouchVisible(isTouch);
  ui.setCabView(true);
  train.setCabViewMode(true);
  ui.setBestScore(game.bestScore());
}

function startIntroCamera() {
  const tp = train.position ?? train.root.position;
  const f = train.forward ?? new THREE.Vector3(0, 0, -1);
  const r = train.right ?? new THREE.Vector3(1, 0, 0);
  const from = tp.clone().addScaledVector(f, 28).addScaledVector(r, -24).add(new THREE.Vector3(0, 8, 0));
  const to = tp.clone().addScaledVector(f, 12).addScaledVector(r, -13).add(new THREE.Vector3(0, 4.4, 0));
  const lookFrom = tp.clone().addScaledVector(f, 5).add(new THREE.Vector3(0, 2.6, 0));
  const lookTo = tp.clone().addScaledVector(f, 2).add(new THREE.Vector3(0, 2.7, 0));
  introCamera = { t: 0, dur: 3.6, startedAt: performance.now(), from, to, lookFrom, lookTo };
  if (introTimer) clearTimeout(introTimer);
  introTimer = setTimeout(finishIntroCamera, 3600);
  cameraMode = 'intro';
  camera.position.copy(from);
  camera.up.copy(UP);
  camera.lookAt(lookFrom);
  camera.fov = 48;
  camera.updateProjectionMatrix();
}

function beginSpecial(startFn) {
  audio.start();
  ui.setContinueAvailable(false);
  resetLook();
  startFn();
  cameraMode = 'cab';
  ui.setTouchVisible(isTouch);
  ui.setCabView(true);
  train.setCabViewMode(true);
  ui.setBestScore(game.bestScore());
}

function continueDriving() {
  audio.start();
  cameraMode = 'cab';
  resetLook();
  if (!game.restoreGame()) {
    cameraMode = 'menu';
    menuCameraReady = false;
    ui.setContinueAvailable(game.hasSave());
    return;
  }
  ui.setTouchVisible(isTouch);
  ui.setCabView(true);
  train.setCabViewMode(true);
  ui.setBestScore(game.bestScore());
}

function openHelp() {
  if (game.mode === 'running' || game.mode === 'doors') {
    game.pause();
    ui.hidePause();
  }
  ui.showHelp();
}

function togglePhotoMode() {
  if (game.mode === 'photo') {
    game.mode = photoPrevMode ?? 'running';
    photoPrevMode = null;
    cameraMode = 'cab';
    resetLook();
    ui.showPhotoMode(false);
    ui.setTouchVisible(isTouch);
    ui.setCabView(true);
    train.setCabViewMode(true);
    return;
  }
  if (cameraMode === 'intro' || introCamera) return;
  if (game.mode !== 'running' && game.mode !== 'doors') return;
  photoPrevMode = game.mode;
  game.mode = 'photo';
  cameraMode = 'photo';
  chaseDistance = 36;
  look.yaw = 0.72;
  look.pitch = 0.16;
  audio.stopAnnouncement?.();
  ui.showPhotoMode(true);
  ui.setTouchVisible(false);
  ui.setCabView(false);
  train.setCabViewMode(false);
}

function toggleCamera() {
  if (cameraMode === 'intro' || introCamera) return;
  if (game.mode !== 'running' && game.mode !== 'doors') return;
  const order = ['cab', 'saloon', 'chase', 'nose'];
  cameraMode = order[(order.indexOf(cameraMode) + 1) % order.length];
  resetLook();
  ui.setCabView(cameraMode === 'cab');
  train.setCabViewMode(cameraMode === 'cab');
  const labels = { cab: '驾驶室视角', saloon: '车厢视角', chase: '车外视角', nose: '车头视角' };
  ui.toast(labels[cameraMode], 'info', 1200);
}

function togglePause() {
  if (game.mode === 'menu' || game.mode === 'results') return;
  if (ui.helpVisible()) {
    ui.hideHelp();
    if (game.mode === 'paused') ui.showPause();
    return;
  }
  if (game.mode === 'paused') {
    game.resume();
  } else {
    audio.horn(false);
    game.pause();
  }
}

function pollGamepad() {
  if (!navigator.getGamepads) return;
  const pad = Array.from(navigator.getGamepads()).find((p) => p && p.connected);
  const driving = game.mode === 'running' || game.mode === 'doors';
  if (!pad) {
    gamepadPrev.clear();
    return;
  }
  if (!gamepadAnnounced) {
    gamepadAnnounced = true;
    ui.toast('手柄已连接 · LT 牵引 / RT 制动 / A 鸣笛 / B 车门 / Y 视角 / Start 暂停', 'info', 5200);
  }
  if (!driving) {
    for (let i = 0; i < pad.buttons.length; i++) gamepadPrev.set(i, !!pad.buttons[i].pressed);
    return;
  }
  const pressed = (i) => !!pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.35;
  const just = (i) => pressed(i) && !gamepadPrev.get(i);
  if (pressed(0) !== !!gamepadPrev.get(0)) game.setHorn(pressed(0));
  if (just(1)) game.toggleDoors();
  if (just(3)) toggleCamera();
  if (just(9)) togglePause();
  const repeatAction = (button, action) => {
    if (!pressed(button)) { gamepadRepeat.delete(button); return; }
    const now = performance.now();
    const last = gamepadRepeat.get(button) ?? 0;
    if (!last) {
      gamepadRepeat.set(button, now);
      game.handleTouchAction(action);
    } else if (now - last > (now - last > 9000 ? 0 : 150)) {
      gamepadRepeat.set(button, now);
      game.handleTouchAction(action);
    }
  };
  repeatAction(12, 'tractionUp');
  repeatAction(13, 'tractionDown');
  repeatAction(14, 'brakeUp');
  repeatAction(15, 'brakeDown');
  repeatAction(6, 'tractionUp');
  repeatAction(7, 'brakeUp');
  for (let i = 0; i < pad.buttons.length; i++) gamepadPrev.set(i, pressed(i));
}

function installInput() {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const driving = game.mode === 'running' || game.mode === 'doors';

    if (key === 'p' || key === 'escape') {
      event.preventDefault();
      togglePause();
      return;
    }
    if (key === 'enter' && game.mode === 'menu') {
      event.preventDefault();
      beginDriving();
      return;
    }
    if (key === 'c') {
      event.preventDefault();
      if (!event.repeat) togglePhotoMode();
      return;
    }
    if (key === 'm') {
      game.toggleSound();
      return;
    }
    if (!driving || game.mode === 'paused') return;

    if (key === 'w' || key === 'arrowup' || key === 's' || key === 'arrowdown' || key === 'a' || key === 'arrowleft' || key === 'd' || key === 'arrowright') {
      event.preventDefault();
      if (event.repeat) return;
      const action = key === 'w' || key === 'arrowup' ? 'tractionUp'
        : key === 's' || key === 'arrowdown' ? 'tractionDown'
        : key === 'a' || key === 'arrowleft' ? 'brakeUp'
        : 'brakeDown';
      game.handleTouchAction(action);
      if (!holdTimers.has(action)) {
        const timer = setTimeout(() => {
          const interval = setInterval(() => {
            if (game.mode !== 'running' && game.mode !== 'doors') return;
            game.handleTouchAction(action);
          }, 150);
          holdTimers.set(action, { interval });
        }, 300);
        holdTimers.set(action, { delay: timer });
      }
      return;
    }

    if (key === ' ' || key === 'spacebar') {
      event.preventDefault();
      if (!event.repeat) game.applyEmergency();
    } else if (key === 't') {
      event.preventDefault();
      if (!event.repeat) game.toggleDoors();
    } else if (key === 'x') {
      if (!event.repeat) game.train.releaseBrake();
    } else if (key === 'h') {
      if (!event.repeat) game.setHorn(true);
    } else if (key === 'v') {
      if (!event.repeat) toggleCamera();
    } else if (key === 'r') {
      if (!event.repeat) game.cycleReverser();
    } else if (key === 'u') {
      if (!event.repeat) game.shuntAction();
    } else if (key === 'f') {
      if (!event.repeat) game.recoverFault();
    } else if (key === 'l') {
      if (!event.repeat) game.toggleHeadlights();
    } else if (key === 'k') {
      if (!event.repeat) game.toggleWipers();
    } else if (key === 'i') {
      if (!event.repeat) game.cycleCabLight();
    } else if (key === 'j') {
      if (!event.repeat) game.togglePantograph();
    } else if (key === 'y') {
      if (!event.repeat) game.requestRescue();
    } else if (key === 'b') {
      if (!event.repeat) game.broadcastApology();
    } else if (key === '?') {
      if (!event.repeat) game.showTip();
    } else if (key === 'g') {
      if (!event.repeat) game.openDispatchConsole();
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'h') game.setHorn(false);
    const action = key === 'w' || key === 'arrowup' ? 'tractionUp'
      : key === 's' || key === 'arrowdown' ? 'tractionDown'
      : key === 'a' || key === 'arrowleft' ? 'brakeUp'
      : key === 'd' || key === 'arrowright' ? 'brakeDown'
      : null;
    if (action && holdTimers.has(action)) {
      const entry = holdTimers.get(action);
      clearTimeout(entry.delay);
      clearInterval(entry.interval);
      holdTimers.delete(action);
    }
  });

  // 鼠标/触摸环顾
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartLook = { yaw: 0, pitch: 0 };

  canvas.addEventListener('pointerdown', (event) => {
    if (game.mode === 'menu' || game.mode === 'paused' || game.mode === 'results') return;
    if (cameraMode !== 'cab' && cameraMode !== 'saloon' && cameraMode !== 'chase') return;
    dragging = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    dragStartLook = { ...look };
    canvas.setPointerCapture?.(event.pointerId);
    audio.start();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    const sens = cameraMode === 'cab' ? TUNING.camera.lookSensitivity : 0.0026;
    look.yaw = THREE.MathUtils.clamp(dragStartLook.yaw - dx * sens, -TUNING.camera.maxYaw, TUNING.camera.maxYaw);
    look.pitch = THREE.MathUtils.clamp(dragStartLook.pitch - dy * sens, -TUNING.camera.maxPitch, TUNING.camera.maxPitch);
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', endDrag);

  canvas.addEventListener('wheel', (event) => {
    if (cameraMode !== 'chase' && cameraMode !== 'photo') return;
    event.preventDefault();
    if (cameraMode === 'photo') {
      chaseDistance = THREE.MathUtils.clamp(chaseDistance + event.deltaY * 0.045, 14, 95);
    } else {
      chaseDistance = THREE.MathUtils.clamp(chaseDistance + event.deltaY * 0.09, 70, 220);
    }
  }, { passive: false });

  // 首次交互解锁音频
  const unlock = () => {
    audio.start();
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.dpr));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (composer) composer.setSize(w, h);
}

function placeMenuCamera(force = false) {
  const f = train.forward ?? new THREE.Vector3(0, 0, -1);
  const r = train.right ?? new THREE.Vector3(1, 0, 0);
  const tp = train.root.position;
  const t = performance.now() * 0.001;
  const desired = tp.clone()
    .addScaledVector(f, 24 + Math.sin(t * 0.18) * 1.2)
    .addScaledVector(r, 0)
    .add(new THREE.Vector3(0, 7.0 + Math.sin(t * 0.2) * 0.22, 0));
  const target = tp.clone().add(new THREE.Vector3(0, 2.5, 0));
  if (force || !menuCameraReady) {
    camera.position.copy(desired);
    menuCameraReady = true;
  } else {
    camera.position.lerp(desired, 0.06);
  }
  camera.up.copy(UP);
  camera.lookAt(target);
  camera.fov = 52;
  camera.updateProjectionMatrix();
}

function updateCamera(dt) {
  if (frozenCamera) return;
  if (cameraMode === 'menu') {
    placeMenuCamera();
    return;
  }

  if (cameraMode === 'intro' && introCamera) {
    introCamera.t = Math.min(introCamera.dur, (performance.now() - introCamera.startedAt) / 1000);
    const x = introCamera.t / introCamera.dur;
    const k = x * x * (3 - 2 * x);
    camera.position.lerpVectors(introCamera.from, introCamera.to, k);
    const lookTarget = introCamera.lookFrom.clone().lerp(introCamera.lookTo, k);
    camera.up.copy(UP);
    camera.lookAt(lookTarget);
    camera.fov = 48 + k * 6;
    camera.updateProjectionMatrix();
    if (introCamera.t > introCamera.dur - 0.45) ui.coverCinematic();
    if (introCamera.t >= introCamera.dur) finishIntroCamera();
    return;
  }

  const f = train.forward ?? new THREE.Vector3(0, 0, -1);
  const tp = train.position ?? train.root.position;
  if (cameraMode === 'photo') {
    const focus = tp.clone().addScaledVector(f, 10).add(new THREE.Vector3(0, 2.3, 0));
    const yaw = look.yaw;
    const pitch = THREE.MathUtils.clamp(look.pitch, -0.45, 0.55);
    const dist = chaseDistance;
    const offset = new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch) + 0.16,
      Math.cos(yaw) * Math.cos(pitch)
    ).multiplyScalar(dist);
    camera.position.copy(focus).add(offset);
    camera.up.copy(UP);
    camera.lookAt(focus);
    camera.fov = 48;
    camera.updateProjectionMatrix();
    return;
  }
  const speedFov = (train.speedKmh / TRAIN.maxSpeedKmh) * 5;

  // 调车牵出/推送时切到车侧高位视角，避免被前方货车挡住视线
  const shuntSidePhase = game.shuntState && ['pull', 'push'].includes(game.shuntState.phase);
  if (cameraMode === 'cab' && (shuntSidePhase || (game.shuntState && (train.state.reverser ?? 1) < 0))) {
    const right = train.right ?? new THREE.Vector3(1, 0, 0);
    const desired = tp.clone().addScaledVector(f, 8).addScaledVector(right, -30).add(new THREE.Vector3(0, 15, 0));
    const focus = tp.clone().addScaledVector(f, 5).add(new THREE.Vector3(0, 2, 0));
    if (!shuntReverseCamera) {
      camera.position.copy(desired);
      shuntReverseCamera = true;
    } else {
      camera.position.lerp(desired, 1 - Math.exp(-dt * 3.2));
    }
    camera.up.copy(UP);
    camera.lookAt(focus);
    camera.fov = 50;
    camera.updateProjectionMatrix();
    return;
  }
  shuntReverseCamera = false;

  if (cameraMode === 'cab') {
    const pose = train.getCameraPose(look);
    camera.position.copy(pose.position);
    camera.quaternion.copy(pose.quaternion);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    return;
  }

  if (cameraMode === 'saloon') {
    const pose = train.getSaloonPose(look);
    camera.position.copy(pose.position);
    camera.up.copy(UP);
    camera.lookAt(pose.target);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    return;
  }

  if (cameraMode === 'chase') {
    const offset = new THREE.Vector3(0, 19.5, 0)
      .addScaledVector(f, -chaseDistance)
      .addScaledVector(train.right ?? new THREE.Vector3(1, 0, 0), -18);
    offset.applyAxisAngle(UP, look.yaw);
    offset.y += -look.pitch * 28;
    const desired = tp.clone().add(offset);
    const k = 1 - Math.exp(-dt * 3.2);
    camera.position.lerp(desired, k);
    const target = tp.clone().addScaledVector(f, 28).addScaledVector(train.right ?? new THREE.Vector3(1, 0, 0), -5).add(new THREE.Vector3(0, 2.4, 0));
    camera.up.copy(UP);
    camera.lookAt(target);
    camera.fov = 56 + speedFov;
    camera.updateProjectionMatrix();
    return;
  }

  // 车头
  const desired = tp.clone().addScaledVector(f, 0.9).add(new THREE.Vector3(0, 3.15, 0));
  camera.position.copy(desired);
  const target = tp.clone().addScaledVector(f, 60).add(new THREE.Vector3(0, 1.2, 0));
  camera.up.copy(UP);
  camera.lookAt(target);
  camera.fov = 64 + speedFov;
  camera.updateProjectionMatrix();
}

function animate(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (game) {
    pollGamepad();
    game.update(dt);
    updateCamera(dt);
    train.setViewDistance(camera.position.distanceTo(train.root.position));
    audio.setCrowd?.(cameraMode === 'saloon' ? Math.min(1, (train.saloonOccupancy ?? 0) / 40) : 0);
    const flashEl = document.getElementById('lightningFlash');
    if (flashEl) flashEl.style.opacity = ((world?.lightningFlash ?? 0) * 0.26).toFixed(3);
    game.cameraPosition = camera.position;
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

function installDebug() {
  window.__TRAIN_DEV__ = {
    route,
    train,
    game,
    world,
    camera,
    renderer,
    setSpeed(kmh) { train.state.v = kmh / 3.6; },
    setNotch(traction, brake) {
      train.state.tractionNotch = Math.max(0, Math.min(8, traction));
      train.state.brakeNotch = Math.max(0, Math.min(7, brake));
    },
    setStation(index) {
      const station = route.stations[index % route.stations.length];
      if (!station) return;
      train.reset({ s: station.stopS, doorsOpen: false, speed: train.state.v });
      train.update(1 / 60);
    },
    startAt(index = 1, speed = 0) { return game.debugStartAt(index, speed); },
    setView(mode) {
      if (!['cab', 'saloon', 'chase', 'nose', 'menu'].includes(mode)) return;
      cameraMode = mode;
      resetLook();
      if (typeof ui !== 'undefined' && ui) ui.setCabView(mode === 'cab');
      if (typeof train !== 'undefined' && train) train.setCabViewMode(mode === 'cab');
    },
    setLook(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; },
    refreshCamera() { updateCamera(1 / 60); },
    freezeCamera(x, y, z, tx, ty, tz) {
      frozenCamera = true;
      camera.position.set(x, y, z);
      camera.up.set(0, 1, 0);
      camera.lookAt(tx, ty, tz);
    },
    unfreezeCamera() { frozenCamera = false; },
    snapshot() { return game.snapshot(); },
  };
  window.__OHMYGAME_PLAYTEST__ = {
    snapshot: () => game.snapshot(),
  };
}

boot().catch((error) => {
  console.error(error);
  const sub = document.getElementById('loadingSub');
  if (sub) sub.textContent = `载入失败：${error.message}`;
});
