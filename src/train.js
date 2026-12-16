import * as THREE from '../vendor/three.module.js';
import { TRAIN, TUNING } from './tuning.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { HighSpecTrain } from './highSpecTrain.js';
import { normalizeObjectToHeight } from './assetScale.js';

const UP = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function textureFromCanvas(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}


function makeRainGlassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 8 + Math.random() * 46;
    const w = 1 + Math.random() * 2.4;
    const alpha = 0.18 + Math.random() * 0.35;
    const grad = ctx.createLinearGradient(x, y, x + 1, y + len);
    grad.addColorStop(0, `rgba(220,238,246,0)`);
    grad.addColorStop(0.25, `rgba(220,238,246,${alpha})`);
    grad.addColorStop(0.9, `rgba(220,238,246,${alpha * 0.5})`);
    grad.addColorStop(1, 'rgba(220,238,246,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1.5, y + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 1.1);
  tex.needsUpdate = true;
  return tex;
}


function makeCabLabelTexture(text, color = '#f2b64b') {
  const canvas = makeCanvas(256, 64);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b1113';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = 'rgba(242,182,75,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 62);
  ctx.fillStyle = color;
  ctx.font = '600 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  return textureFromCanvas(canvas);
}

function makeTimetableTexture() {
  const canvas = makeCanvas(256, 384);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e9e3d4';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#31414c';
  ctx.font = '700 20px "PingFang SC", sans-serif';
  ctx.fillText('秋山环线 · 时刻表', 20, 36);
  ctx.strokeStyle = '#7c8a92';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(16, 48); ctx.lineTo(240, 48); ctx.stroke();
  ctx.font = '500 13px "PingFang SC", sans-serif';
  const rows = [['青川', '16:20'], ['云岭', '16:21'], ['湖畔', '16:23'], ['松谷', '16:25'], ['青川', '16:27']];
  rows.forEach((row, i) => {
    ctx.fillStyle = i === 0 ? '#b66a1e' : '#3b4b55';
    ctx.fillText(row[0], 24, 78 + i * 34);
    ctx.fillText(row[1], 168, 78 + i * 34);
  });
  ctx.fillStyle = '#5d6a70';
  ctx.font = '500 11px "PingFang SC", sans-serif';
  ctx.fillText('司机室 · 请核对运行揭示', 20, 300);
  ctx.strokeStyle = '#b9b2a3';
  ctx.beginPath(); ctx.moveTo(20, 330); ctx.lineTo(236, 330); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, 348); ctx.lineTo(228, 348); ctx.stroke();
  return textureFromCanvas(canvas);
}


function makeStreamlinedNoseGeometry() {
  const sections = [
    { z: 0.0, w: 0.34, h: 0.16, cy: 2.12 },
    { z: 0.4, w: 0.55, h: 0.35, cy: 2.17 },
    { z: 1.0, w: 0.86, h: 0.61, cy: 2.23 },
    { z: 1.8, w: 1.16, h: 0.91, cy: 2.29 },
    { z: 2.8, w: 1.39, h: 1.18, cy: 2.35 },
    { z: 4.0, w: 1.50, h: 1.42, cy: 2.42 },
    { z: 5.5, w: 1.55, h: 1.55, cy: 2.47 },
    { z: 7.0, w: 1.55, h: 1.60, cy: 2.50 },
  ];
  const seg = 36;
  const superPower = 2 / 5.5;
  const cy = 2.5;
  const positions = [];
  const colors = [];
  const indices = [];
  const white = new THREE.Color(0xe7e2d5);
  const dark = new THREE.Color(0x0e1a20);
  const blue = new THREE.Color(0x2c6c9c);
  const red = new THREE.Color(0xa8352e);
  for (const section of sections) {
    for (let k = 0; k < seg; k++) {
      const theta = (k / seg) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const x = Math.sign(cos) * Math.pow(Math.abs(cos), superPower) * section.w;
      const y = (section.cy ?? cy) + Math.sign(sin) * Math.pow(Math.abs(sin), superPower) * section.h;
      positions.push(x, y, section.z);
      let color = white;
      if (section.z > 0.55 && section.z < 3.2 && y > 2.62 && Math.abs(x) < 1.22) color = dark;
      else if (y > 1.56 && y < 1.79) color = blue;
      else if (y > 1.84 && y < 1.96) color = red;
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let k = 0; k < seg; k++) {
      const k2 = (k + 1) % seg;
      const a = i * seg + k;
      const a2 = i * seg + k2;
      const b = (i + 1) * seg + k;
      const b2 = (i + 1) * seg + k2;
      indices.push(a, a2, b, a2, b2, b);
    }
  }
  // 前端小圆帽
  const frontCenter = positions.length / 3;
  positions.push(0, sections[0].cy ?? cy, -0.04);
  colors.push(white.r, white.g, white.b);
  for (let k = 0; k < seg; k++) {
    indices.push(frontCenter, (k + 1) % seg, k);
  }
  // 后端盖（藏入车体）
  const rearStart = (sections.length - 1) * seg;
  const rearCenter = positions.length / 3;
  positions.push(0, sections[sections.length - 1].cy ?? cy, sections[sections.length - 1].z);
  colors.push(white.r, white.g, white.b);
  for (let k = 0; k < seg; k++) {
    indices.push(rearCenter, rearStart + k, rearStart + (k + 1) % seg);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class Train {
  constructor(scene, route, options = {}) {
    this.scene = scene;
    this.route = route;
    this.audio = options.audio ?? null;
    this.textures = options.textures ?? {};
    this.root = new THREE.Group();
    this.root.name = 'train';
    scene.add(this.root);

    this.state = {
      s: route.stations[0].stopS,
      v: 0,
      tractionNotch: 0,
      brakeNotch: 0,
      emergency: false,
      doorsOpen: false,
      tractiveForce: 0,
      brakeDecel: 0,
      accel: 0,
      brakePipe: TRAIN.brakePipeNormalKpa,
      brakeCylinder: 0,
      energyKwh: 0,
      regenKwh: 0,
      odometer: 0,
      distanceTravelled: 0,
      maxJerk: 0,
      overspeedTime: 0,
      tunnelFactor: 0,
      reverser: 1,
      direction: 1,
    };
    this.prevAccel = 0;
    this._smoothJerk = 0;
    this.prevJoint = Math.floor(this.state.s / 25);
    this.jointEvents = [];
    this.leverAngles = { traction: 0, brake: 0 };
    this.shake = 0;
    this.bounce = 0;
    this.bounceVel = 0;
    this.roll = 0;
    this.rollVel = 0;
    this.wheels = [];
    this.wipers = [];
    this.wiperPhase = 0;
    this.wipersOn = false;
    this.headlightsOn = true;
    this.headlightMaterial = null;
    this.rainMode = false;
    this.upgradeSet = new Set();
    this.tractionFactor = 1;
    this.passengerMassKg = 0;
    this.attachedMassKg = 0;
    this.doorLeaves = [];
    this.doorProgress = 0;
    this.lastHud = 0;
    this.look = { yaw: 0, pitch: 0 };
    this.viewMode = 'cab';

    this.#buildExterior();
    this.#buildCab();
    this.#buildHeadlight();
    this.#place(0);
    this.#updateCab(0, true);

    this.highSpecReady = false;
    this.saloonOccupancy = 0;
    this.highSpec = new HighSpecTrain(this.root, {
      onReady: () => {
        this.highSpecReady = true;
        this.exterior.visible = false;
        this.highSpec.setCabView(!!this.cabViewMode);
        document.body.dataset.trainModel = 'transperth';
      },
      onError: () => {
        document.body.dataset.trainModel = 'procedural';
      },
    });
    this.saloonGroup = new THREE.Group();
    this.saloonGroup.name = 'saloon-passengers';
    this.highSpec.group.add(this.saloonGroup);
    this.#buildSaloonPassengers();
    this.#loadFabSaloonHero();
    this.#loadFabSaloonLuggage();
  }

  update(dt) {
    this.physicsStep(dt);
    this.#place(dt);
    this.updateVisual(dt);
  }

  reset({ s, doorsOpen = false, speed = 0 } = {}) {
    this.state.s = s ?? this.route.stations[0].stopS;
    this.state.v = speed;
    this.state.tractionNotch = 0;
    this.state.brakeNotch = 0;
    this.state.emergency = false;
    this.state.tractiveForce = 0;
    this.state.brakeDecel = 0;
    this.state.accel = 0;
    this.state.brakePipe = TRAIN.brakePipeNormalKpa;
    this.state.brakeCylinder = 0;
    this.state.energyKwh = 0;
    this.state.regenKwh = 0;
    this.state.odometer = 0;
    this.state.distanceTravelled = 0;
    this.state.maxJerk = 0;
    this.state.overspeedTime = 0;
    this.state.doorsOpen = doorsOpen;
    this.state.reverser = 1;
    this.state.direction = 1;
    this.state.tunnelFactor = 0;
    this.attachedMassKg = 0;
    this.tractionFactor = 1;
    this.prevAccel = 0;
    this.prevJoint = Math.floor(this.state.s / 25);
    this.totalS = 0;
    this.jointEvents.length = 0;
    this.leverAngles.traction = 0;
    this.leverAngles.brake = 0;
    this.bounce = 0;
    this.bounceVel = 0;
    this.roll = 0;
    this.rollVel = 0;
    this.shake = 0;
    this.#place(0);
    this.#updateCab(0, true);
  }

  get speedKmh() { return this.state.v * 3.6; }
  get speedMs() { return this.state.v; }
  get s() { return this.route.wrapS(this.state.s); }

  changeTraction(delta) {
    const s = this.state;
    if (s.emergency) return false;
    const before = s.tractionNotch;
    s.tractionNotch = THREE.MathUtils.clamp(s.tractionNotch + delta, 0, TRAIN.tractionNotches);
    if (delta > 0 && s.brakeNotch > 0 && s.tractionNotch > 0) {
      // 真实列车允许同时有牵引和制动，但这里不做联锁，只保留手感
    }
    return s.tractionNotch !== before;
  }

  releaseBrake() {
    if (this.state.emergency) return false;
    this.state.brakeNotch = 0;
    return true;
  }

  changeBrake(delta) {
    const s = this.state;
    if (s.emergency) return false;
    const before = s.brakeNotch;
    s.brakeNotch = THREE.MathUtils.clamp(s.brakeNotch + delta, 0, TRAIN.brakeNotches);
    return s.brakeNotch !== before;
  }

  cycleReverser() {
    const st = this.state;
    if (st.v > 0.5) return st.reverser;
    const order = [1, 0, -1];
    const index = order.indexOf(st.reverser ?? 1);
    st.reverser = order[(index + 1) % order.length];
    if (st.reverser !== 0) st.direction = st.reverser;
    return st.reverser;
  }

  toggleEmergency() {
    const s = this.state;
    if (!s.emergency) {
      s.emergency = true;
      s.brakeNotch = TRAIN.brakeNotches;
      return 'apply';
    }
    if (s.v < 0.35) {
      s.emergency = false;
      s.brakeNotch = 0;
      return 'release';
    }
    return 'blocked';
  }

  setRainMode(on) {
    this.rainMode = !!on;
    if (on) this.wipersOn = true;
  }

  setHeadlights(on) {
    this.headlightsOn = !!on;
    if (this.headlightMaterial) this.headlightMaterial.color.setHex(on ? 0xfff2cf : 0x5b5142);
    return this.headlightsOn;
  }

  setWipers(on) {
    this.wipersOn = !!on;
    return this.wipersOn;
  }

  setPantograph(on) {
    this.pantographOn = !!on;
    if (this.pantograph) this.pantograph.visible = this.pantographOn;
    return this.pantographOn;
  }

  cycleCabLight() {
    this.cabLightLevel = ((this.cabLightLevel ?? 2) + 1) % 3;
    const levels = [
      { cab: 0, console: 0 },
      { cab: 3.4, console: 1.4 },
      { cab: 7.5, console: 3.2 },
    ];
    const level = levels[this.cabLightLevel];
    if (this.cabLight) this.cabLight.intensity = level.cab;
    if (this.consoleLight) this.consoleLight.intensity = level.console;
    return this.cabLightLevel;
  }

  setNightMode(on) {
    this.nightMode = !!on;
  }

  setFogMode(on) {
    this.fogMode = !!on;
  }

  setUpgrades(upgrades = []) {
    this.upgradeSet = new Set(upgrades);
  }

  setPassengerLoad(count) {
    const n = Math.max(0, Number(count) || 0);
    this.passengerMassKg = n * 75;
    this.setSaloonOccupancy(n);
  }

  #loadFabSaloonLuggage() {
    this.fabSaloonLuggage = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_suitcase.glb', import.meta.url).href,
      (gltf) => {
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = false;
          object.receiveShadow = false;
        });
        for (const [x, y, z, rot] of [[0.58, 0.86, 30.2, 0.2], [-0.52, 0.86, 32.1, -0.3]]) {
          const bag = gltf.scene.clone(true);
          bag.position.set(x, y, z);
          bag.rotation.y = rot;
          bag.scale.setScalar(0.42);
          this.saloonGroup.add(bag);
          this.fabSaloonLuggage.push(bag);
        }
      },
      undefined,
      () => { /* saloon remains usable without the bags */ }
    );
  }

  #loadFabSaloonHero() {
    this.fabSaloonHero = null;
    this.fabSaloonHeroMissing = false;
    if (!new URLSearchParams(window.location.search).has('fab')) {
      this.fabSaloonHeroMissing = true;
      return;
    }
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_riya_hero.glb', import.meta.url).href,
      (gltf) => {
        const hero = gltf.scene;
        hero.position.set(0.42, 0.86, 31.0);
        hero.rotation.y = Math.PI;
        normalizeObjectToHeight(hero, 1.55);
        hero.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = false;
          object.receiveShadow = false;
        });
        this.saloonGroup.add(hero);
        this.fabSaloonHero = hero;
      },
      undefined,
      () => { this.fabSaloonHeroMissing = true; }
    );
  }

  #buildSaloonPassengers() {
    const count = 40;
    const place = (geo, x, y, z, rx = 0, rz = 0) => {
      if (rx) geo.rotateX(rx);
      if (rz) geo.rotateZ(rz);
      geo.translate(x, y, z);
      return geo;
    };
    const coatGeo = mergeGeometries([
      place(new THREE.CylinderGeometry(0.2, 0.17, 0.42, 8), 0, 0.28, 0),
      place(new THREE.SphereGeometry(0.12, 8, 6), -0.15, 0.46, 0),
      place(new THREE.SphereGeometry(0.12, 8, 6), 0.15, 0.46, 0),
      place(new THREE.CylinderGeometry(0.05, 0.045, 0.42, 6), -0.21, 0.28, 0.05, 0.2, 0.1),
      place(new THREE.CylinderGeometry(0.05, 0.045, 0.42, 6), 0.21, 0.28, 0.05, 0.2, -0.1),
    ]);
    const headGeo = mergeGeometries([
      place(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 6), 0, 0.55, 0),
      place(new THREE.SphereGeometry(0.125, 10, 8).scale(0.92, 1.1, 0.95), 0, 0.69, 0),
      place(new THREE.SphereGeometry(0.03, 6, 5), -0.115, 0.69, 0),
      place(new THREE.SphereGeometry(0.03, 6, 5), 0.115, 0.69, 0),
    ]);
    const hairGeo = place(new THREE.SphereGeometry(0.13, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(0.96, 1.08, 0.98), 0, 0.73, 0);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.02 });
    const headMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
    this.saloonBodies = new THREE.InstancedMesh(coatGeo, bodyMat, count);
    this.saloonHeads = new THREE.InstancedMesh(headGeo, headMat, count);
    this.saloonHairs = new THREE.InstancedMesh(hairGeo, hairMat, count);
    this.saloonHumanMeshes = [this.saloonBodies, this.saloonHeads, this.saloonHairs];
    for (const mesh of this.saloonHumanMeshes) {
      mesh.castShadow = false;
      mesh.frustumCulled = false;
    }
    this.saloonSeats = [];
    const coats = [0x3b4a58, 0x6b3f34, 0x495247, 0x7a6a50, 0x32353b, 0x5a5f66, 0x8b5a46];
    const skins = [0xc7a58a, 0xb98b6e, 0x8d5f45, 0xe0b89a, 0x9b6f52];
    const hairs = [0x1d1a17, 0x2f241c, 0x4a3526, 0x6b5641, 0x3a2e2a];
    const starts = [0, 24.6, 49.8, 74.4];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let i = 0;
    for (const start of starts) {
      for (let row = 0; row < 5; row++) {
        for (const side of [-1, 1]) {
          const z = start + 4.2 + row * 3.55;
          const x = side * 0.82;
          dummy.position.set(x, 1.32, z);
          dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          for (const mesh of this.saloonHumanMeshes) mesh.setMatrixAt(i, dummy.matrix);
          this.saloonBodies.setColorAt(i, color.setHex(coats[(i * 3) % coats.length]));
          this.saloonHeads.setColorAt(i, color.setHex(skins[(i * 2) % skins.length]));
          this.saloonHairs.setColorAt(i, color.setHex(hairs[(i * 3 + 1) % hairs.length]));
          this.saloonSeats.push({ x, y: 1.32, z, side, baseRotation: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
          i++;
        }
      }
    }
    for (const mesh of this.saloonHumanMeshes) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.saloonGroup.add(mesh);
    }
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffe1b0, toneMapped: false });
    this.saloonLightStrips = [];
    for (const z of [8, 27, 46, 65]) {
      for (const x of [-0.42, 0.42]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 2.2), stripMat);
        strip.position.set(x, 2.52, z);
        this.saloonGroup.add(strip);
        this.saloonLightStrips.push(strip);
      }
    }
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x8d9391, roughness: 0.32, metalness: 0.72 });
    const railParts = [];
    for (const z of [9, 19, 29, 39, 49, 59, 69]) {
      const rail = new THREE.CylinderGeometry(0.026, 0.026, 1.58, 8);
      rail.translate(0.56, 1.66, z);
      railParts.push(rail);
    }
    const handrailMesh = new THREE.Mesh(mergeGeometries(railParts), metalMat);
    handrailMesh.castShadow = false;
    this.saloonGroup.add(handrailMesh);
    this.saloonHandrails = handrailMesh;
    this.saloonHandrailCount = 7;
    const overheadParts = [];
    for (const x of [-0.58, 0.58]) {
      const rail = new THREE.BoxGeometry(0.045, 0.045, 60);
      rail.translate(x, 2.34, 39);
      overheadParts.push(rail);
    }
    const overheadMesh = new THREE.Mesh(mergeGeometries(overheadParts), metalMat);
    this.saloonGroup.add(overheadMesh);
    this.saloonOverheadRails = overheadMesh;
    const rackParts = [];
    for (const x of [-0.8, 0.8]) {
      const shelf = new THREE.BoxGeometry(0.18, 0.03, 57);
      shelf.translate(x, 2.4, 39);
      rackParts.push(shelf);
      for (const z of [12, 24, 36, 48, 60]) {
        const bracket = new THREE.BoxGeometry(0.2, 0.09, 0.03);
        bracket.translate(x, 2.34, z);
        rackParts.push(bracket);
      }
    }
    const rackMesh = new THREE.Mesh(mergeGeometries(rackParts), new THREE.MeshStandardMaterial({ color: 0x4d5655, roughness: 0.5, metalness: 0.45 }));
    rackMesh.castShadow = false;
    this.saloonGroup.add(rackMesh);
    this.saloonLuggageRacks = rackMesh;
    this.saloonRackCount = 2;
    const headrestGeo = new THREE.BoxGeometry(0.27, 0.2, 0.045);
    const headrestMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02 });
    const headrests = new THREE.InstancedMesh(headrestGeo, headrestMat, this.saloonSeats.length);
    const headDummy = new THREE.Object3D();
    const headColor = new THREE.Color();
    this.saloonSeats.forEach((seat, index) => {
      headDummy.position.set(seat.x, 1.56, seat.z);
      headDummy.rotation.set(0, seat.baseRotation, 0);
      headDummy.scale.setScalar(1);
      headDummy.updateMatrix();
      headrests.setMatrixAt(index, headDummy.matrix);
      headrests.setColorAt(index, headColor.setHex(index % 3 === 0 ? 0xd9cbb0 : 0x596366));
    });
    headrests.instanceMatrix.needsUpdate = true;
    if (headrests.instanceColor) headrests.instanceColor.needsUpdate = true;
    headrests.castShadow = false;
    this.saloonGroup.add(headrests);
    this.saloonHeadrests = headrests;
    this.saloonHeadrestCount = this.saloonSeats.length;
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.015, 58),
      new THREE.MeshStandardMaterial({ color: 0x463a36, roughness: 0.98 })
    );
    carpet.position.set(0, 0.805, 39);
    this.saloonGroup.add(carpet);
    this.saloonAisleCarpet = carpet;
    const redMat = new THREE.MeshBasicMaterial({ color: 0xc23b2e, toneMapped: false });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf4eee0, toneMapped: false });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe0b23c, roughness: 0.6, metalness: 0.15 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1c2224, roughness: 0.9, metalness: 0.1 });
    const carStarts = [0, 24.6, 49.8, 74.4];
    const cabinetGeo = new THREE.BoxGeometry(0.22, 0.32, 0.07);
    const cabinets = new THREE.InstancedMesh(cabinetGeo, redMat, carStarts.length * 2);
    const crossParts = [new THREE.BoxGeometry(0.12, 0.035, 0.01), new THREE.BoxGeometry(0.035, 0.12, 0.01)];
    const crossGeo = mergeGeometries(crossParts);
    const crosses = new THREE.InstancedMesh(crossGeo, whiteMat, carStarts.length * 2);
    const handleGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.25, 8);
    const handles = new THREE.InstancedMesh(handleGeo, yellowMat, carStarts.length * 2);
    const signGeo = new THREE.BoxGeometry(0.28, 0.16, 0.018);
    const signs = new THREE.InstancedMesh(signGeo, redMat, carStarts.length * 2);
    const thresholdGeo = new THREE.BoxGeometry(0.5, 0.018, 0.34);
    const thresholds = new THREE.InstancedMesh(thresholdGeo, yellowMat, carStarts.length);
    const doorDummy = new THREE.Object3D();
    let doorIndex = 0;
    for (const start of carStarts) {
      for (const x of [-0.72, 0.72]) {
        doorDummy.position.set(x, 1.52, start + 6.1);
        doorDummy.rotation.set(0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
        doorDummy.updateMatrix();
        cabinets.setMatrixAt(doorIndex, doorDummy.matrix);
        doorDummy.position.set(x + (x > 0 ? -0.035 : 0.035), 1.52, start + 6.1);
        doorDummy.updateMatrix();
        crosses.setMatrixAt(doorIndex, doorDummy.matrix);
        doorDummy.position.set(x, 1.62, start + 2.25);
        doorDummy.rotation.set(0, 0, 0);
        doorDummy.updateMatrix();
        handles.setMatrixAt(doorIndex, doorDummy.matrix);
        doorDummy.position.set(x * 0.55, 2.42, start + 2.25);
        doorDummy.updateMatrix();
        signs.setMatrixAt(doorIndex, doorDummy.matrix);
        doorIndex++;
      }
      doorDummy.position.set(0, 0.822, start + 2.25);
      doorDummy.rotation.set(0, 0, 0);
      doorDummy.updateMatrix();
      thresholds.setMatrixAt(carStarts.indexOf(start), doorDummy.matrix);
    }
    for (const mesh of [cabinets, crosses, handles, signs, thresholds]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false;
      this.saloonGroup.add(mesh);
    }
    this.saloonEmergencyCabinets = cabinets;
    this.saloonEmergencySigns = signs;
    this.saloonDoorHandles = handles;
    this.saloonEmergencyCount = carStarts.length * 2;
    this.saloonDoorHandleCount = carStarts.length * 2;
    this.saloonThresholds = thresholds;
    const gangwayParts = [];
    for (const z of [24.2, 49.4, 74.0]) {
      const ring = new THREE.TorusGeometry(0.43, 0.055, 8, 20);
      ring.translate(0, 1.66, z);
      gangwayParts.push(ring);
    }
    const gangwayMesh = new THREE.Mesh(mergeGeometries(gangwayParts), rubberMat);
    this.saloonGroup.add(gangwayMesh);
    this.saloonGangways = gangwayMesh;
    this.saloonGangwayCount = 3;
    const routeCanvas = document.createElement('canvas');
    routeCanvas.width = 512;
    routeCanvas.height = 256;
    const routeCtx = routeCanvas.getContext('2d');
    routeCtx.fillStyle = '#142127';
    routeCtx.fillRect(0, 0, 512, 256);
    routeCtx.strokeStyle = '#d8a94a';
    routeCtx.lineWidth = 7;
    routeCtx.beginPath();
    routeCtx.moveTo(34, 128);
    routeCtx.lineTo(478, 128);
    routeCtx.stroke();
    routeCtx.font = 'bold 22px sans-serif';
    routeCtx.textAlign = 'center';
    routeCtx.fillStyle = '#f4e8d2';
    const routeNames = ['青川', '茶畑', '云岭', '湖畔', '溪桥', '松谷'];
    routeNames.forEach((name, index) => {
      const x = 44 + index * 84;
      routeCtx.beginPath();
      routeCtx.fillStyle = '#f4e8d2';
      routeCtx.arc(x, 128, 9, 0, Math.PI * 2);
      routeCtx.fill();
      routeCtx.fillStyle = '#1a252a';
      routeCtx.beginPath();
      routeCtx.arc(x, 128, 4, 0, Math.PI * 2);
      routeCtx.fill();
      routeCtx.fillStyle = '#f4e8d2';
      routeCtx.fillText(name, x, 172);
    });
    routeCtx.fillStyle = '#d8a94a';
    routeCtx.font = 'bold 18px sans-serif';
    routeCtx.fillText('秋山环线 · AKIYAMA LINE', 256, 38);
    const routeTexture = new THREE.CanvasTexture(routeCanvas);
    routeTexture.colorSpace = THREE.SRGBColorSpace;
    const routeMap = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 0.52),
      new THREE.MeshBasicMaterial({ map: routeTexture, toneMapped: false })
    );
    routeMap.position.set(-1.02, 1.95, 13.5);
    routeMap.rotation.y = Math.PI / 2;
    this.saloonGroup.add(routeMap);
    this.saloonRouteMap = routeMap;
    const posterCanvas = document.createElement('canvas');
    posterCanvas.width = 256;
    posterCanvas.height = 384;
    const posterCtx = posterCanvas.getContext('2d');
    posterCtx.fillStyle = '#c23b2e';
    posterCtx.fillRect(0, 0, 256, 384);
    posterCtx.fillStyle = '#f4eee0';
    posterCtx.fillRect(14, 14, 228, 356);
    posterCtx.fillStyle = '#c23b2e';
    posterCtx.font = 'bold 30px sans-serif';
    posterCtx.textAlign = 'center';
    posterCtx.fillText('紧急出口', 128, 76);
    posterCtx.font = 'bold 56px sans-serif';
    posterCtx.fillText('EXIT', 128, 146);
    posterCtx.strokeStyle = '#c23b2e';
    posterCtx.lineWidth = 12;
    posterCtx.beginPath();
    posterCtx.moveTo(128, 300);
    posterCtx.lineTo(128, 210);
    posterCtx.moveTo(128, 210);
    posterCtx.lineTo(90, 248);
    posterCtx.moveTo(128, 210);
    posterCtx.lineTo(166, 248);
    posterCtx.stroke();
    posterCtx.font = '18px sans-serif';
    posterCtx.fillStyle = '#384b4c';
    posterCtx.fillText('遇紧急情况请按门旁按钮', 128, 340);
    const posterTexture = new THREE.CanvasTexture(posterCanvas);
    posterTexture.colorSpace = THREE.SRGBColorSpace;
    const posterMat = new THREE.MeshBasicMaterial({ map: posterTexture, toneMapped: false });
    this.saloonPosters = [];
    for (const z of [12, 36, 60]) {
      for (const x of [-1.08, 1.08]) {
        const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.69), posterMat);
        poster.position.set(x, 2.0, z);
        poster.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.saloonGroup.add(poster);
        this.saloonPosters.push(poster);
      }
    }
    this.saloonPosterCount = this.saloonPosters.length;
    this.saloonDetailVisible = true;
    this.saloonGroup.visible = false;
  }

  setSaloonOccupancy(count) {
    if (!this.saloonBodies) return;
    const visible = Math.min(this.saloonSeats.length, Math.ceil(Math.max(0, count) / 3));
    this.saloonOccupancy = visible;
    const dummy = this._saloonDummy ??= new THREE.Object3D();
    for (let i = 0; i < this.saloonSeats.length; i++) {
      const seat = this.saloonSeats[i];
      dummy.position.set(seat.x, seat.y, seat.z);
      dummy.rotation.set(0, seat.baseRotation, 0);
      dummy.scale.setScalar(i < visible ? 1 : 0);
      dummy.updateMatrix();
      for (const mesh of this.saloonHumanMeshes) mesh.setMatrixAt(i, dummy.matrix);
    }
    for (const mesh of this.saloonHumanMeshes) mesh.instanceMatrix.needsUpdate = true;
    this.saloonGroup.visible = visible > 0 && this.saloonDetailVisible;
  }

  resetComfortMetrics() {
    this.state.maxJerk = 0;
    this._smoothJerk = 0;
    this.prevAccel = this.state.accel ?? 0;
  }

  get massKg() {
    return TRAIN.massKg + this.passengerMassKg + this.attachedMassKg;
  }

  setViewDistance(distance) {
    this.saloonDetailVisible = distance < 160;
    if (!this.saloonDetailVisible && this.saloonGroup) this.saloonGroup.visible = false;
    this.highSpec?.setViewDistance(distance);
    if (!this.highSpecReady || !this.highSpec) return;
    const far = distance > 450 && !this.cabViewMode;
    this.lodFar = far;
    // At long range the procedural four-car shell is cheaper than keeping
    // the detailed model in the scene; it is visually indistinguishable at
    // this distance and restores automatically when approaching.
    this.exterior.visible = far;
    this.highSpec.group.visible = !far && !this.cabViewMode;
  }

  getSaloonPose(look = { yaw: 0, pitch: 0 }) {
    const position = this.root.localToWorld(new THREE.Vector3(0, 2.25, 18));
    const forward = this.forward?.clone() ?? new THREE.Vector3(0, 0, -1);
    const right = this.right?.clone() ?? new THREE.Vector3(1, 0, 0);
    const yaw = look.yaw ?? 0;
    const pitch = THREE.MathUtils.clamp(look.pitch ?? 0, -0.55, 0.5);
    const direction = forward.multiplyScalar(Math.cos(yaw)).addScaledVector(right, Math.sin(yaw));
    direction.y = Math.tan(pitch);
    direction.normalize();
    return {
      position,
      target: position.clone().addScaledVector(direction, 20),
      fov: 64,
    };
  }

  setCabViewMode(cab) {
    this.cabViewMode = !!cab;
    if (this.frontDetails) this.frontDetails.visible = !cab;
    if (this.headlightGlow) this.headlightGlow.visible = !cab;
    if (this.headlightBeam) this.headlightBeam.visible = !cab;
    this.highSpec?.setCabView(cab);
    if (cab && this.highSpecReady) this.exterior.visible = false;
  }

  setDoors(open) {
    if (open && this.state.v > 0.2) return false;
    const changed = this.state.doorsOpen !== open;
    this.state.doorsOpen = open;
    if (changed) this.audio?.doorSound?.(open);
    return true;
  }

  physicsStep(dt) {
    const st = this.state;
    const m = this.massKg;
    const loadScale = TRAIN.massKg / m;
    const v = Math.max(0, st.v);

    // 牵引力：功率限制 + 建立延迟；车门开启时牵引联锁
    const grip = this.rainMode ? 0.8 : 1.0;
    const notchFraction = st.tractionNotch / TRAIN.tractionNotches;
    let targetTraction = 0;
    if (!st.emergency && !st.doorsOpen && this.pantographOn !== false && notchFraction > 0 && (st.reverser ?? 1) !== 0) {
      const powerLimited = TRAIN.powerW / Math.max(v, 1.2);
      targetTraction = Math.min(TRAIN.maxTractiveN, powerLimited) * notchFraction * (this.rainMode ? 0.94 : 1.0) * (this.upgradeSet?.has('traction') ? 1.06 : 1) * (this.tractionFactor ?? 1);
    }
    const tractionTau = st.tractionNotch > 0 && targetTraction > st.tractiveForce ? TRAIN.tractionLagSec : TRAIN.tractionLagSec * 0.55;
    st.tractiveForce += (targetTraction - st.tractiveForce) * (1 - Math.exp(-dt / tractionTau));

    // 制动：空气延迟
    const targetDecel = (st.emergency
      ? TRAIN.emergencyBrakeDecel
      : (st.brakeNotch / TRAIN.brakeNotches) * TRAIN.serviceBrakeDecel) * grip * loadScale * (this.upgradeSet?.has('brakes') ? 1.06 : 1);
    const braking = targetDecel > st.brakeDecel;
    const tau = st.emergency ? TRAIN.emergencyBuildSec : braking ? TRAIN.brakeBuildSec * (this.upgradeSet?.has('brakes') ? 0.82 : 1) : TRAIN.brakeReleaseSec;
    st.brakeDecel += (targetDecel - st.brakeDecel) * (1 - Math.exp(-dt / tau));

    // 压力表
    const bpTarget = st.emergency ? 0 : TRAIN.brakePipeNormalKpa - (st.brakeNotch / TRAIN.brakeNotches) * TRAIN.brakePipeServiceDropKpa;
    const bcTarget = st.emergency ? TRAIN.brakeCylinderEmergencyKpa : (st.brakeNotch / TRAIN.brakeNotches) * TRAIN.brakeCylinderMaxKpa;
    const bpTau = st.emergency ? 0.4 : st.brakeNotch > 0 ? 1.1 : 1.8;
    st.brakePipe += (bpTarget - st.brakePipe) * (1 - Math.exp(-dt / bpTau));
    st.brakeCylinder += (bcTarget - st.brakeCylinder) * (1 - Math.exp(-dt / 0.7));

    // 阻力、坡度
    const resistance = (TRAIN.resistance.a + TRAIN.resistance.b * v + TRAIN.resistance.c * v * v) * loadScale;
    const grade = this.route.gradeAt(this.state.s); // ‰
    const gradeForce = m * 9.80665 * (grade / 1000);
    const brakeForce = st.brakeDecel * m;
    const net = st.tractiveForce - brakeForce - resistance - gradeForce;
    let accel = net / (m * TRAIN.rotatingMassFactor);

    if (v <= 0.02 && accel < 0) accel = 0;
    if (st.emergency && v <= 0.02) accel = 0;

    st.v += accel * dt;
    if (st.v < 0) st.v = 0;
    if (st.v > TRAIN.maxSpeed) st.v = TRAIN.maxSpeed;
    // 车门开启时施加停放保持，防止在坡道上溜逸
    if (st.doorsOpen && st.v < 0.6) {
      st.v = 0;
      accel = 0;
    }

    st.accel = accel;
    st.distanceTravelled += st.v * dt;
    st.odometer += st.v * dt;
    const travel = st.v * dt * (st.direction ?? 1);
    st.s += travel;
    this.totalS = (this.totalS ?? 0) + Math.abs(travel);

    // 能量
    const tractionPower = st.tractiveForce * st.v;
    st.energyKwh += (tractionPower * dt) / 3_600_000;
    if (st.brakeDecel > 0.02 && st.v > 0.3) {
      const regen = st.brakeDecel * m * st.v * dt * TRAIN.regenEfficiency;
      st.regenKwh += regen / 3_600_000;
    }

    // 冲击率
    const jerk = Math.abs(accel - this.prevAccel) / Math.max(dt, 0.001);
    this._smoothJerk = this._smoothJerk * 0.9 + jerk * 0.1;
    if (this._smoothJerk > st.maxJerk) st.maxJerk = this._smoothJerk;
    this.prevAccel = accel;

    // 超速计时（由外部根据限速调用）
    st.doorsOpen = st.doorsOpen && st.v < 0.2;

    // 轨缝事件
    const joint = Math.floor(st.s / 25);
    if (joint !== this.prevJoint) {
      const wrapped = this.route.wrapS(st.s);
      if (Math.abs(this.route.signedDelta(wrapped, joint * 25)) < 5) {
        this.jointEvents.push({ speed: st.v, joint });
        if (this.audio) this.audio.railJoint(st.v);
      }
      this.prevJoint = joint;
      this.shake = Math.min(0.6, st.v / 30);
      this.bounceVel -= 0.03 * Math.min(st.v / 22, 1.6);
    }

    st.tunnelFactor = this.route.tunnelFactor(this.state.s);
    return st;
  }

  addOverspeed(dt) {
    this.state.overspeedTime += dt;
  }

  resetOverspeed() {
    this.state.overspeedTime = 0;
  }

  #place(dt) {
    const st = this.state;
    const s = this.route.wrapS(st.s);
    const frame = this.route.frameAt(s, {});
    const forward = frame.forward;
    const right = frame.right;
    const up = new THREE.Vector3().crossVectors(forward, right).normalize();

    // 轨道不平顺：低频起伏 + 弹簧
    const speedFactor = Math.min(st.v / 25, 1.5);
    const targetBounce =
      (Math.sin(st.s * 0.72) * 0.006 + Math.sin(st.s * 1.91 + 0.8) * 0.0035) * speedFactor;
    this.bounceVel += (-(this.bounce - targetBounce) * 65 - this.bounceVel * 8.5) * Math.max(dt, 0.001);
    this.bounce += this.bounceVel * Math.max(dt, 0.001);
    this.bounce = THREE.MathUtils.clamp(this.bounce, -0.045, 0.045);

    const curvature = this.route.curvatureAt(s);
    const latAcc = st.v * st.v * curvature;
    const rollTarget = THREE.MathUtils.clamp(-latAcc * 0.0055, -0.038, 0.038);
    this.rollVel += (-(this.roll - rollTarget) * 22 - this.rollVel * 6) * Math.max(dt, 0.001);
    this.roll += this.rollVel * Math.max(dt, 0.001);

    const baseQuat = new THREE.Quaternion();
    _m4.makeBasis(right.clone().negate(), up, forward.clone().negate());
    baseQuat.setFromRotationMatrix(_m4);
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.roll);
    this.root.quaternion.copy(baseQuat).multiply(rollQuat);
    this.root.position.set(frame.position.x, frame.position.y + this.bounce, frame.position.z);
    this.root.updateMatrixWorld(true);

    this.wheelRotation = (this.wheelRotation ?? 0) - (st.v * Math.max(dt, 0)) / TRAIN.wheelRadiusM;
    for (const wheel of this.wheels) wheel.rotation.x = this.wheelRotation;

    this.position = this.root.position.clone();
    this.forward = forward.clone();
    this.right = right.clone();
    this.up = up;
  }

  #buildExterior() {
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xe7e2d5, roughness: 0.3, metalness: 0.12, clearcoat: 0.5, clearcoatRoughness: 0.2 });
    const noseMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.3, metalness: 0.12, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.FrontSide });
    const bodyShadeMat = new THREE.MeshStandardMaterial({ color: 0xcbc6b8, roughness: 0.42, metalness: 0.1 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2c6c9c, roughness: 0.4, metalness: 0.2 });
    const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xa8352e, roughness: 0.4, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x14222a, roughness: 0.14, metalness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8d8c83, roughness: 0.68, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.8, metalness: 0.2 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1c1d1e, roughness: 0.85, metalness: 0.2 });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff2cf, toneMapped: false });
    this.headlightMaterial = headlightMat;
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff4a38, toneMapped: false });

    this.exterior = new THREE.Group();
    this.root.add(this.exterior);

    const carLen = TRAIN.carLengthM;
    const gap = TRAIN.carGapM;
    const carCount = TRAIN.carCount;

    for (let c = 0; c < carCount; c++) {
      const z0 = c * (carLen + gap);
      const centerZ = z0 + carLen / 2;
      const isCabCar = c === 0;
      const noseLen = 7.0;
      const bodyStart = isCabCar ? noseLen : 0.4;
      const bodyEnd = carLen - 0.4;
      const bodyLen = bodyEnd - bodyStart;
      const bodyCenter = z0 + (bodyStart + bodyEnd) / 2;
      const sideStart = isCabCar ? noseLen + 0.2 : 0.6;
      const sideEnd = carLen - 0.6;
      const sideLen = sideEnd - sideStart;
      const sideCenter = z0 + (sideStart + sideEnd) / 2;
      const windowStart = isCabCar ? noseLen + 2.4 : 2.6;
      const windowEnd = carLen - 2.6;
      const windowLen = windowEnd - windowStart;
      const windowCenter = z0 + (windowStart + windowEnd) / 2;
      const doorCenter = isCabCar ? bodyCenter : centerZ;
      const domeStart = isCabCar ? noseLen - 0.2 : 0.3;
      const domeEnd = carLen - 0.3;
      const domeCenter = z0 + (domeStart + domeEnd) / 2;
      const domeLen = domeEnd - domeStart;
      const car = new THREE.Group();
      car.name = `car-${c + 1}`;

      const hull = new THREE.Mesh(new RoundedBoxGeometry(3.1, 3.2, bodyLen, 3, 0.16), bodyMat);
      hull.position.set(0, 2.5, bodyCenter);
      hull.castShadow = true;
      hull.receiveShadow = true;
      car.add(hull);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.5, bodyLen - 0.2), darkMat);
      skirt.position.set(0, 0.82, bodyCenter);
      car.add(skirt);

      // 车下设备箱与风缸
      for (const dz of [-6.2, 0, 6.2]) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 2.0), darkMat);
        box.position.set(0, 0.62, bodyCenter + dz);
        box.castShadow = false;
        car.add(box);
      }
      for (const side of [-1, 1]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.9, 10), bodyShadeMat);
        tank.rotation.x = Math.PI / 2;
        tank.position.set(side * 0.95, 0.64, bodyCenter + 4.0);
        car.add(tank);
      }

      const roofDome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), roofMat);
      roofDome.scale.set(1.53, 0.34, domeLen / 2);
      roofDome.position.set(0, 4.08, domeCenter);
      roofDome.castShadow = true;
      roofDome.receiveShadow = true;
      car.add(roofDome);

      for (const side of [-1, 1]) {
        const x = side * 1.555;
        const windowBand = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.88, windowLen), glassMat);
        windowBand.position.set(x, 3.02, windowCenter);
        car.add(windowBand);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, sideLen), stripeMat);
        stripe.position.set(x, 1.62, sideCenter);
        car.add(stripe);

        const red = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, sideLen), redStripeMat);
        red.position.set(x, 1.91, sideCenter);
        car.add(red);

        // 车门（对开滑动门 + 深色门洞）
        for (const dz of [-7.6, 7.6]) {
          const doorway = new THREE.Mesh(
            new THREE.BoxGeometry(0.02, 1.95, 1.26),
            new THREE.MeshStandardMaterial({ color: 0x090c0d, roughness: 0.95 })
          );
          doorway.position.set(side * 1.553, 2.02, doorCenter + dz);
          car.add(doorway);
          for (const leafSide of [-1, 1]) {
            const leafZ = doorCenter + dz + leafSide * 0.32;
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.95, 0.62), bodyShadeMat);
            leaf.position.set(side * 1.575, 2.02, leafZ);
            car.add(leaf);
            const leafGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.5), glassMat);
            leafGlass.position.set(side * 1.58, 2.65, leafZ);
            car.add(leafGlass);
            this.doorLeaves.push({ leaf, glass: leafGlass, baseZ: leafZ, direction: leafSide });
          }
          const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 0.03), darkMat);
          doorLine.position.set(side * 1.58, 2.02, doorCenter + dz + 0.64);
          car.add(doorLine);
        }
      }

      // 车顶空调
      for (const dz of [-6.5, 0, 6.5]) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.28, 2.3), bodyShadeMat);
        ac.position.set(0, 4.43, bodyCenter + dz);
        car.add(ac);
      }

      // 转向架与车轮
      for (const bz of [-8.2, 8.2]) {
        const bogie = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 2.7), darkMat);
        frame.position.y = 0.58;
        bogie.add(frame);
        for (const az of [-0.82, 0.82]) {
          const axle = new THREE.Group();
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(TRAIN.wheelRadiusM, TRAIN.wheelRadiusM, 2.14, 18), wheelMat);
          wheel.rotation.z = Math.PI / 2;
          axle.add(wheel);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0x5e6261, roughness: 0.6, metalness: 0.5 }));
          hub.rotation.z = Math.PI / 2;
          axle.add(hub);
          axle.position.set(0, 0.66, bz + az);
          bogie.add(axle);
          this.wheels.push(axle);
        }
        bogie.position.z = bodyCenter;
        car.add(bogie);
      }

      // 车间连接
      if (c < carCount - 1) {
        const coupler = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, gap + 0.4), darkMat);
        coupler.position.set(0, 1.15, z0 + carLen + gap / 2);
        car.add(coupler);
      }

      this.exterior.add(car);
    }

    // 车头外饰（驾驶室视角隐藏，避免透过车内壳体看到）
    const frontDetails = new THREE.Group();
    this.frontDetails = frontDetails;
    this.exterior.add(frontDetails);

    // 流线型子弹头车头
    const nose = new THREE.Mesh(makeStreamlinedNoseGeometry(), noseMat);
    nose.castShadow = true;
    nose.receiveShadow = true;
    this.exterior.add(nose);

    for (const side of [-1, 1]) {
      const housing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), darkMat);
      housing.scale.set(1.1, 0.8, 0.6);
      housing.position.set(side * 0.62, 2.52, 0.98);
      frontDetails.add(housing);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), headlightMat);
      lens.scale.set(1.1, 0.75, 0.5);
      lens.position.set(side * 0.62, 2.52, 0.88);
      frontDetails.add(lens);
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), taillightMat);
      marker.scale.set(1.3, 0.75, 0.5);
      marker.position.set(side * 0.82, 2.3, 0.85);
      frontDetails.add(marker);
    }

    const destCanvas = makeCanvas(512, 96);
    const dctx = destCanvas.getContext('2d');
    dctx.fillStyle = '#0b0d0c';
    dctx.fillRect(0, 0, 512, 96);
    dctx.fillStyle = '#ffb648';
    dctx.font = '700 52px "PingFang SC", sans-serif';
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    dctx.fillText('秋山环线', 256, 51);
    const destTex = textureFromCanvas(destCanvas);
    const dest = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.23),
      new THREE.MeshBasicMaterial({ map: destTex, toneMapped: false })
    );
    dest.position.set(0, 3.12, 1.55);
    dest.rotation.y = Math.PI;
    frontDetails.add(dest);

    // 尾部：后窗、尾灯与标志灯
    const tailZ = carCount * (carLen + gap) - gap;
    const rearWindow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x0f1a20, roughness: 0.12, metalness: 0.7 })
    );
    rearWindow.position.set(0, 3.0, tailZ + 0.06);
    rearWindow.rotation.y = Math.PI;
    this.exterior.add(rearWindow);
    const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.08), redStripeMat);
    rearStripe.position.set(0, 1.95, tailZ + 0.07);
    this.exterior.add(rearStripe);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), taillightMat);
      tail.position.set(side * 0.95, 1.62, tailZ + 0.08);
      tail.rotation.y = Math.PI;
      this.exterior.add(tail);
      const marker = new THREE.Mesh(new THREE.CircleGeometry(0.055, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      marker.position.set(side * 1.18, 1.3, tailZ + 0.08);
      marker.rotation.y = Math.PI;
      this.exterior.add(marker);
    }
    const tailGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ color: 0xff3a28, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    tailGlow.scale.set(1.4, 0.5, 1);
    tailGlow.position.set(0, 1.62, tailZ + 0.15);
    this.exterior.add(tailGlow);

    // 受电弓（第 2 车）
    const panto = new THREE.Group();
    const pantoZ = 1 * (carLen + gap) + carLen / 2;
    const pantoMat = new THREE.MeshStandardMaterial({ color: 0x3d4445, roughness: 0.55, metalness: 0.55 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 2.2), pantoMat);
    base.position.set(0, 4.5, pantoZ);
    panto.add(base);
    for (const side of [-1, 1]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0xd7d2c3 }));
      ins.position.set(side * 0.62, 4.68, pantoZ - 0.6);
      panto.add(ins);
      const ins2 = ins.clone();
      ins2.position.z = pantoZ + 0.6;
      panto.add(ins2);
    }
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.4), pantoMat);
    lower.position.set(0, 5.13, pantoZ - 0.4);
    lower.rotation.x = -0.5;
    panto.add(lower);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.2), pantoMat);
    upper.position.set(0, 5.6, pantoZ + 0.45);
    upper.rotation.x = 0.42;
    panto.add(upper);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.14), pantoMat);
    shoe.position.set(0, 5.96, pantoZ + 1.2);
    panto.add(shoe);
    this.exterior.add(panto);
    this.pantograph = panto;
    this.pantographOn = true;

    this.sparkSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    this.sparkSprite.scale.set(0.7, 0.35, 1);
    this.sparkSprite.position.set(0, 6.02, pantoZ + 1.2);
    this.exterior.add(this.sparkSprite);
    this.sparkTimer = 2 + Math.random() * 4;
    this.sparkFlash = 0;

    // 车号
    const numberCanvas = makeCanvas(256, 64);
    const nctx = numberCanvas.getContext('2d');
    nctx.clearRect(0, 0, 256, 64);
    nctx.fillStyle = '#34414a';
    nctx.font = '700 38px "DIN Alternate", sans-serif';
    nctx.textAlign = 'center';
    nctx.fillText('A-01', 128, 46);
    const numberTex = textureFromCanvas(numberCanvas);
    for (const side of [-1, 1]) {
      const num = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.19),
        new THREE.MeshBasicMaterial({ map: numberTex, transparent: true, toneMapped: false })
      );
      num.position.set(side * 1.57, 2.15, 14.5);
      num.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.exterior.add(num);
    }
  }

  #buildCab() {
    this.cab = new THREE.Group();
    this.cab.name = 'cab';
    this.cab.position.z = 2.2;
    this.root.add(this.cab);

    const wallMat = new THREE.MeshStandardMaterial({
      color: this.textures.cabWall ? 0xffffff : 0xc6c0b2,
      roughness: 0.9,
      side: THREE.DoubleSide,
      map: this.textures.cabWall ?? null,
      normalMap: this.textures.cabWallNormal ?? null,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });
    const darkPanelMat = new THREE.MeshStandardMaterial({
      color: this.textures.cabPanel ? 0x858585 : 0x3d4547,
      roughness: 0.7,
      side: THREE.DoubleSide,
      map: this.textures.cabPanel ?? null,
      normalMap: this.textures.cabPanelNormal ?? null,
      normalScale: new THREE.Vector2(0.4, 0.4),
    });
    const consoleMat = new THREE.MeshStandardMaterial({
      color: this.textures.cabPanel ? 0xffffff : 0x3c4345,
      roughness: 0.55,
      metalness: 0.24,
      side: THREE.DoubleSide,
      map: this.textures.cabPanel ?? null,
      normalMap: this.textures.cabPanelNormal ?? null,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: this.textures.cabFloor ? 0xffffff : 0x303638,
      roughness: 0.9,
      side: THREE.DoubleSide,
      map: this.textures.cabFloor ?? null,
      normalMap: this.textures.cabFloorNormal ?? null,
      normalScale: new THREE.Vector2(0.6, 0.6),
    });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x181c1e, roughness: 0.7, side: THREE.DoubleSide });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x8b9294, roughness: 0.4, metalness: 0.65 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1c1f20, roughness: 0.95 });
    const seatMat = new THREE.MeshStandardMaterial({
      color: this.textures.cabSeat ? 0xffffff : 0x2b3b47,
      roughness: 0.95,
      side: THREE.DoubleSide,
      map: this.textures.cabSeat ?? null,
      normalMap: this.textures.cabSeatNormal ?? null,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbfd8e6,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // 地板与天花
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 3.75), floorMat);
    floor.position.set(0, 1.03, 2.95);
    this.cab.add(floor);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 3.75), wallMat);
    ceiling.position.set(0, 3.28, 2.95);
    this.cab.add(ceiling);
    const lightPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.03, 0.55),
      new THREE.MeshBasicMaterial({ color: 0xfff1cf, toneMapped: false })
    );
    lightPanel.position.set(0, 3.24, 2.6);
    this.cab.add(lightPanel);
    const cabLight = new THREE.PointLight(0xffe0b0, 7.5, 6.5, 2);
    cabLight.position.set(0, 3.05, 2.9);
    this.cab.add(cabLight);
    const consoleLight = new THREE.PointLight(0xffd5a2, 3.2, 3.2, 2);
    consoleLight.position.set(0.35, 2.05, 2.25);
    this.cab.add(consoleLight);
    this.cabLight = cabLight;
    this.consoleLight = consoleLight;
    this.cabLightLevel = 2;

    // 前风挡与框架
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 1.35), glassMat);
    windshield.position.set(0, 2.5, 0.83);
    windshield.rotation.x = -0.15;
    this.cab.add(windshield);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.42, 0.14), darkPanelMat);
      pillar.position.set(side * 1.33, 2.5, 0.85);
      pillar.rotation.x = -0.18;
      this.cab.add(pillar);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.16), consoleMat);
    header.position.set(0, 3.2, 0.93);
    this.cab.add(header);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.22), darkPanelMat);
    sill.position.set(0, 1.81, 0.82);
    this.cab.add(sill);

    // 风挡下方的整块前围，遮住车头外部结构
    const lowerCowl = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 0.2), consoleMat);
    lowerCowl.position.set(0, 1.33, 1.02);
    this.cab.add(lowerCowl);
    // 倾斜的仪表台面板
    const instrumentPanel = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.6, 0.1), consoleMat);
    instrumentPanel.position.set(0, 1.92, 1.29);
    instrumentPanel.rotation.x = -0.42;
    this.cab.add(instrumentPanel);
    const panelLip = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 0.34), darkPanelMat);
    panelLip.position.set(0, 1.79, 1.3);
    this.cab.add(panelLip);
    const instrumentHood = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.035, 0.42), darkPanelMat);
    instrumentHood.position.set(0, 2.15, 1.28);
    instrumentHood.rotation.x = -0.42;
    this.cab.add(instrumentHood);

    // 遮阳板
    const visor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.5), darkPanelMat);
    visor.position.set(0, 3.37, 1.15);
    visor.rotation.x = -0.22;
    this.cab.add(visor);

    // 侧墙与侧窗
    for (const side of [-1, 1]) {
      const x = side * 1.37;
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 3.55), wallMat);
      lower.position.set(x, 1.63, 2.95);
      this.cab.add(lower);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 3.55), wallMat);
      upper.position.set(x, 3.2, 2.95);
      this.cab.add(upper);
      const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 0.13), darkPanelMat);
      frontPost.position.set(x, 2.55, 1.2);
      this.cab.add(frontPost);
      const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 0.13), darkPanelMat);
      backPost.position.set(x, 2.55, 3.75);
      this.cab.add(backPost);
      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.9), glassMat);
      sideGlass.position.set(x + side * 0.01, 2.72, 2.5);
      sideGlass.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.cab.add(sideGlass);
      const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.8), consoleMat);
      armrest.position.set(side * 1.14, 1.6, 2.9);
      this.cab.add(armrest);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 2.35), darkPanelMat);
      sill.position.set(x + side * 0.02, 2.2, 2.5);
      this.cab.add(sill);
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), metalMat);
      grab.rotation.x = Math.PI / 2;
      grab.position.set(x + side * 0.06, 2.02, 3.3);
      this.cab.add(grab);
    }

    // 后墙
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.25, 0.08), wallMat);
    backWall.position.set(0, 2.16, 4.83);
    this.cab.add(backWall);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.0, 0.06), darkPanelMat);
    door.position.set(-0.62, 2.06, 4.78);
    this.cab.add(door);
    const doorWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.55), glassMat);
    doorWindow.position.set(-0.62, 2.5, 4.74);
    doorWindow.rotation.y = Math.PI;
    this.cab.add(doorWindow);

    // 前操纵台
    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.62, 0.62), consoleMat);
    consoleBase.position.set(0, 1.32, 1.32);
    this.cab.add(consoleBase);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 0.92), consoleMat);
    desk.position.set(0, 1.69, 1.54);
    desk.rotation.x = 0.13;
    this.cab.add(desk);
    const dashLip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.18), blackMat);
    dashLip.position.set(0, 1.77, 1.16);
    this.cab.add(dashLip);

    // 显示屏
    this.mfdCanvasA = makeCanvas(512, 320);
    this.mfdCanvasB = makeCanvas(512, 320);
    this.mfdTexA = textureFromCanvas(this.mfdCanvasA);
    this.mfdTexB = textureFromCanvas(this.mfdCanvasB);
    const screenMatA = new THREE.MeshBasicMaterial({ map: this.mfdTexA, toneMapped: false });
    const screenMatB = new THREE.MeshBasicMaterial({ map: this.mfdTexB, toneMapped: false });
    this.screenA = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.35), screenMatA);
    this.screenA.position.set(-0.18, 2.03, 1.46);
    this.screenA.rotation.x = -0.35;
    this.screenA.rotation.y = 0.12;
    this.cab.add(this.screenA);
    this.screenB = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.35), screenMatB);
    this.screenB.position.set(0.42, 2.03, 1.46);
    this.screenB.rotation.x = -0.35;
    this.screenB.rotation.y = -0.1;
    this.cab.add(this.screenB);
    for (const screen of [this.screenA, this.screenB]) {
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.41), blackMat);
      frame.position.copy(screen.position);
      frame.position.z -= 0.03;
      frame.rotation.copy(screen.rotation);
      this.cab.add(frame);
    }

    // 速度表
    this.dialCanvas = makeCanvas(256, 256);
    this.dialTexture = textureFromCanvas(this.dialCanvas);
    this.dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.155, 40),
      new THREE.MeshBasicMaterial({ map: this.dialTexture, toneMapped: false })
    );
    this.dial.position.set(-0.62, 2.0, 1.44);
    this.dial.rotation.x = -0.78;
    this.dial.rotation.y = 0.02;
    this.cab.add(this.dial);
    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.012, 8, 40), blackMat);
    dialRing.position.copy(this.dial.position);
    dialRing.rotation.copy(this.dial.rotation);
    this.cab.add(dialRing);

    // 压力表
    this.bpCanvas = makeCanvas(160, 160);
    this.bcCanvas = makeCanvas(160, 160);
    this.bpTexture = textureFromCanvas(this.bpCanvas);
    this.bcTexture = textureFromCanvas(this.bcCanvas);
    this.bpDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.09, 32),
      new THREE.MeshBasicMaterial({ map: this.bpTexture, toneMapped: false })
    );
    this.bpDial.position.set(0.85, 1.99, 1.4);
    this.bpDial.rotation.x = -0.7;
    this.bpDial.rotation.y = -0.25;
    this.cab.add(this.bpDial);
    this.bcDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.09, 32),
      new THREE.MeshBasicMaterial({ map: this.bcTexture, toneMapped: false })
    );
    this.bcDial.position.set(1.05, 1.96, 1.38);
    this.bcDial.rotation.x = -0.7;
    this.bcDial.rotation.y = -0.35;
    this.cab.add(this.bcDial);

    // 手柄
    const makeLever = (x, color) => {
      const pivot = new THREE.Group();
      pivot.position.set(x * 1.28, 1.68, 1.58);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.4, 8), metalMat);
      rod.position.y = 0.2;
      pivot.add(rod);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15 }));
      knob.position.y = 0.4;
      pivot.add(knob);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 10), blackMat);
      base.position.y = 0.03;
      base.rotation.x = 0;
      pivot.add(base);
      this.cab.add(pivot);
      return pivot;
    };
    this.tractionLever = makeLever(-0.98, 0x2f9d6a);
    this.brakeLever = makeLever(0.98, 0xca4a3b);

    // 紧急制动蘑菇按钮
    this.emergencyButton = new THREE.Group();
    this.emergencyButton.position.set(0.0, 2.02, 1.36);
    const ebBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.078, 0.06, 12), blackMat);
    this.emergencyButton.add(ebBase);
    const ebTop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xd23a2c, roughness: 0.5 }));
    ebTop.position.y = 0.055;
    this.emergencyButton.add(ebTop);
    this.emergencyButton.rotation.z = 0;
    this.cab.add(this.emergencyButton);

    // 控制面板标牌
    const addLabel = (text, x, y, z, rotY = 0, w = 0.3, h = 0.075) => {
      const mat = new THREE.MeshBasicMaterial({ map: makeCabLabelTexture(text), side: THREE.DoubleSide, toneMapped: false });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      plate.position.set(x, y, z);
      plate.rotation.x = -0.42;
      plate.rotation.y = rotY;
      this.cab.add(plate);
    };
    addLabel('牵引', -1.0, 2.02, 1.38, 0.3, 0.22, 0.055);
    addLabel('制动', 1.0, 2.02, 1.38, -0.3, 0.22, 0.055);

    // 左侧开关组
    const switchBank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.2), consoleMat);
    switchBank.position.set(-1.02, 1.98, 1.36);
    switchBank.rotation.x = -0.42;
    this.cab.add(switchBank);
    for (let i = 0; i < 6; i++) {
      const toggle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.06), metalMat);
      toggle.position.set(-1.2 + i * 0.072, 2.02, 1.35);
      toggle.rotation.x = -0.42;
      this.cab.add(toggle);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 8, 6),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0xff6a55 : i === 3 ? 0x63d79b : 0xffcf76, toneMapped: false })
      );
      cap.position.set(-1.2 + i * 0.072, 2.05, 1.33);
      this.cab.add(cap);
    }

    // 右侧司机电台
    const radio = new THREE.Group();
    radio.position.set(1.18, 1.92, 1.68);
    radio.rotation.x = -0.3;
    const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.1), blackMat);
    radio.add(radioBody);
    const radioScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x78c9c3, toneMapped: false })
    );
    radioScreen.position.set(-0.03, 0.035, 0.051);
    radio.add(radioScreen);
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: 0x8a9a9a }));
      btn.position.set(0.01 + i * 0.025, -0.025, 0.051);
      radio.add(btn);
    }
    const handset = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.16, 8), blackMat);
    handset.rotation.z = 0.16;
    handset.position.set(0.14, -0.06, 0.01);
    radio.add(handset);
    this.cab.add(radio);

    // 左侧时刻表夹板
    const clipboard = new THREE.Group();
    clipboard.position.set(-1.15, 1.95, 1.5);
    clipboard.rotation.set(-0.5, 0.12, 0.04);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.3), darkPanelMat);
    clipboard.add(board);
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.27),
      new THREE.MeshBasicMaterial({ map: makeTimetableTexture(), side: THREE.DoubleSide, toneMapped: false })
    );
    paper.rotation.x = -Math.PI / 2;
    paper.position.y = 0.012;
    clipboard.add(paper);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), metalMat);
    pen.rotation.z = Math.PI / 2;
    pen.position.set(0.01, 0.025, -0.12);
    clipboard.add(pen);
    this.cab.add(clipboard);

    // 车顶风口
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.035, 0.24), consoleMat);
    vent.position.set(0.05, 3.22, 2.25);
    this.cab.add(vent);
    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.018), blackMat);
      slat.position.set(0.05, 3.2, 2.16 + i * 0.033);
      this.cab.add(slat);
    }

    // 侧窗锁扣
    for (const side of [-1, 1]) {
      const latch = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), metalMat);
      latch.rotation.z = Math.PI / 2;
      latch.position.set(side * 1.3, 2.34, 2.2);
      this.cab.add(latch);
    }


    // 开关与指示灯
    for (let i = 0; i < 6; i++) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.09), blackMat);
      sw.position.set(-1.1 + i * 0.14, 1.87, 1.56);
      this.cab.add(sw);
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 8, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0x63d79b : 0xffb648, toneMapped: false })
      );
      led.position.set(-1.1 + i * 0.14, 1.89, 1.62);
      this.cab.add(led);
    }

    // 茶杯
    this.cup = new THREE.Group();
    this.cup.position.set(-1.16, 1.87, 1.5);
    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.4 }));
    cupBody.position.y = 0.05;
    this.cup.add(cupBody);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.037, 14), new THREE.MeshStandardMaterial({ color: 0x8a5b2c, roughness: 0.2 }));
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.1;
    this.cup.add(tea);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 12, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.4 }));
    handle.position.set(0.05, 0.055, 0);
    handle.rotation.z = Math.PI / 2;
    this.cup.add(handle);
    this.cab.add(this.cup);

    // 座椅（司机位于右侧，站台位于列车左侧）
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), seatMat);
    seatBase.position.set(0.28, 1.42, 3.18);
    this.cab.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.9, 0.14), seatMat);
    seatBack.position.set(0.28, 1.82, 3.47);
    seatBack.rotation.x = -0.09;
    this.cab.add(seatBack);
    const seatHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.14), seatMat);
    seatHead.position.set(0.28, 2.35, 3.5);
    seatHead.rotation.x = -0.09;
    this.cab.add(seatHead);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.5), darkPanelMat);
      arm.position.set(0.28 + side * 0.33, 1.62, 3.12);
      this.cab.add(arm);
    }

    // 风挡雨滴层
    this.rainGlassTexture = makeRainGlassTexture();
    this.rainGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.42, 1.24),
      new THREE.MeshBasicMaterial({
        map: this.rainGlassTexture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    this.rainGlass.position.set(0, 2.7, 0.87);
    this.rainGlass.rotation.x = -0.15;
    this.cab.add(this.rainGlass);

    // 雨刷（可随降雨摆动）
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.5, 1.98, 0.9);
      pivot.rotation.x = -0.12;
      const base = side * 0.8;
      pivot.rotation.z = base;
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.5, 0.014), rubberMat);
      wiper.position.y = 0.25;
      pivot.add(wiper);
      this.cab.add(pivot);
      this.wipers.push({ pivot, base, side });
    }

    // 驾驶室扶手
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 6), metalMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 3.1, 4.62);
    this.cab.add(rail);

    // 相机锚点：中国铁路司机位于左侧
    this.cabAnchor = new THREE.Object3D();
    this.cabAnchor.position.set(TUNING.camera.cabEye[0], TUNING.camera.cabEye[1], TUNING.camera.cabEye[2]);
    this.cab.add(this.cabAnchor);
  }

  #buildHeadlight() {
    this.headlight = new THREE.SpotLight(0xfff0c8, 18, 110, 0.36, 0.55, 1.4);
    this.headlight.position.set(0, 2.2, 0.18);
    this.headlight.target.position.set(0, 0.2, -45);
    this.root.add(this.headlight);
    this.root.add(this.headlight.target);
    // 光斑贴地
    const headlightGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ color: 0xfff1cb, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    headlightGlow.scale.set(1.2, 0.42, 1);
    headlightGlow.position.set(0, 2.22, 0.02);
    this.root.add(headlightGlow);
    this.headlightGlow = headlightGlow;

    // 可见车灯光束（隧道/雨天增强）
    this.headlightBeam = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 32, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe4b2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    this.headlightBeam.rotation.x = Math.PI / 2;
    this.headlightBeam.position.set(0, 2.2, -16);
    this.root.add(this.headlightBeam);
  }

  updateVisual(dt) {
    this.#updateCab(dt, false);
    this.shake *= Math.exp(-dt * 7);
    const tunnel = this.state.tunnelFactor;
    const lightScale = this.headlightsOn ? 1 : 0;
    this.headlight.intensity = (THREE.MathUtils.lerp(16, 85, tunnel) + (this.rainMode ? 32 : 0) + (this.nightMode ? 62 : 0) + (this.fogMode ? 42 : 0)) * lightScale;
    this.headlightGlow.material.opacity = (THREE.MathUtils.lerp(0.25, 0.8, tunnel) + (this.rainMode ? 0.15 : 0) + (this.nightMode ? 0.2 : 0) + (this.fogMode ? 0.18 : 0)) * lightScale;
    this.headlightBeam.material.opacity = (tunnel * 0.09 + (this.rainMode ? 0.035 : 0) + (this.nightMode ? 0.045 : 0) + (this.fogMode ? 0.03 : 0)) * lightScale;
    const rainOpacity = this.rainMode ? 0.34 : 0;
    if (this.rainGlass) {
      this.rainGlass.material.opacity += (rainOpacity - this.rainGlass.material.opacity) * (1 - Math.exp(-dt * 4));
      if (this.rainMode) this.rainGlassTexture.offset.y -= dt * 0.16;
    }
    const doorTarget = this.state.doorsOpen ? 1 : 0;
    this.doorProgress += (doorTarget - this.doorProgress) * (1 - Math.exp(-dt * 1.8));
    for (const door of this.doorLeaves) {
      const z = door.baseZ + door.direction * 0.52 * this.doorProgress;
      door.leaf.position.z = z;
      door.glass.position.z = z;
    }
    this.highSpec?.update(dt, this.doorProgress, this.wheelRotation);
    if (this.saloonGroup?.visible && this.saloonOccupancy > 0) {
      const dummy = this._saloonDummy ??= new THREE.Object3D();
      const t = performance.now() * 0.001;
      for (let i = 0; i < this.saloonOccupancy; i++) {
        const seat = this.saloonSeats[i];
        const bob = Math.sin(t * 1.7 + i * 1.9) * 0.012;
        dummy.position.set(seat.x, seat.y + bob, seat.z);
        dummy.rotation.set(0, seat.baseRotation, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this.saloonBodies.setMatrixAt(i, dummy.matrix);
        dummy.position.y = 1.95 + bob;
        dummy.updateMatrix();
        this.saloonHeads.setMatrixAt(i, dummy.matrix);
      }
      this.saloonBodies.instanceMatrix.needsUpdate = true;
      this.saloonHeads.instanceMatrix.needsUpdate = true;
    }
    if (this.sparkSprite) {
      this.sparkTimer -= dt;
      if (this.sparkTimer <= 0 && this.speedKmh > 4) {
        this.sparkTimer = 3 + Math.random() * 6;
        this.sparkFlash = 0.16;
      }
      if (this.sparkFlash > 0) {
        this.sparkFlash -= dt;
        this.sparkSprite.material.opacity = Math.max(0, this.sparkFlash / 0.16) * (0.35 + Math.random() * 0.35);
        this.sparkSprite.scale.set(0.5 + Math.random() * 0.5, 0.25 + Math.random() * 0.25, 1);
      } else {
        this.sparkSprite.material.opacity = 0;
      }
    }
    this.wiperPhase += dt * (this.rainMode && this.wipersOn ? 4.2 : 0);
    for (const wiper of this.wipers) {
      const sweep = this.rainMode && this.wipersOn ? Math.sin(this.wiperPhase + (wiper.side > 0 ? 0 : Math.PI)) * 0.68 : 0;
      const target = wiper.base + sweep;
      wiper.pivot.rotation.z += (target - wiper.pivot.rotation.z) * (1 - Math.exp(-dt * 12));
    }
  }

  #updateCab(dt, force) {
    const st = this.state;
    // 手柄角度平滑
    const tractionTarget = -0.15 + (st.tractionNotch / TRAIN.tractionNotches) * 0.85;
    const brakeTarget = -0.12 - (st.brakeNotch / TRAIN.brakeNotches) * 0.8;
    const k = 1 - Math.exp(-dt * 10);
    this.leverAngles.traction += (tractionTarget - this.leverAngles.traction) * (force ? 1 : k);
    this.leverAngles.brake += (brakeTarget - this.leverAngles.brake) * (force ? 1 : k);
    this.tractionLever.rotation.x = this.leverAngles.traction;
    this.brakeLever.rotation.x = this.leverAngles.brake;
    this.emergencyButton.rotation.z = THREE.MathUtils.lerp(this.emergencyButton.rotation.z, st.emergency ? 0.35 : 0, force ? 1 : k);

    // 茶杯里的液面随加速度倾斜
    const cupTilt = THREE.MathUtils.clamp(-st.accel * 0.06, -0.22, 0.22);
    this.cup.rotation.z = THREE.MathUtils.lerp(this.cup.rotation.z, cupTilt, force ? 1 : k);

    // 仪表和屏幕按 8Hz 更新
    this.lastHud += dt;
    if (force || this.lastHud > 0.12) {
      this.lastHud = 0;
      this.#drawDial();
      this.#drawPressure(this.bpCanvas, st.brakePipe, 0, 800, '列车管', '#8ac8ef', 'kPa');
      this.#drawPressure(this.bcCanvas, st.brakeCylinder, 0, 500, '制动缸', '#ffb36b', 'kPa');
      this.#drawMFDA();
      this.#drawMFDB();
      this.mfdTexA.needsUpdate = true;
      this.mfdTexB.needsUpdate = true;
      this.dialTexture.needsUpdate = true;
      this.bpTexture.needsUpdate = true;
      this.bcTexture.needsUpdate = true;
    }
  }

  #drawDial() {
    const ctx = this.dialCanvas.getContext('2d');
    const w = 256;
    const h = 256;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#102027';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 126, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#59666b';
    ctx.lineWidth = 4;
    ctx.stroke();

    const cx = w / 2;
    const cy = h / 2 + 8;
    const R = 100;
    const start = Math.PI * 0.78;
    const end = Math.PI * 2.22;
    const max = 160;
    const speed = Math.min(this.speedKmh, max);

    ctx.strokeStyle = '#334247';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 3, start, end);
    ctx.stroke();

    for (let v = 0; v <= max; v += 10) {
      const a = start + (end - start) * (v / max);
      const inner = R - (v % 40 === 0 ? 18 : 11);
      ctx.strokeStyle = v >= 120 ? '#ff8d74' : '#d3e0e2';
      ctx.lineWidth = v % 40 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
      if (v % 40 === 0) {
        ctx.fillStyle = '#e6eff0';
        ctx.font = '600 22px "DIN Alternate", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v), cx + Math.cos(a) * (R - 38), cy + Math.sin(a) * (R - 38));
      }
    }
    const a = start + (end - start) * (speed / max);
    ctx.strokeStyle = '#ff7a5e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
    ctx.lineTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8));
    ctx.stroke();
    ctx.fillStyle = '#f4efe4';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fb4b8';
    ctx.font = '600 17px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('km/h', cx, cy + 36);
    ctx.fillStyle = '#f2b64b';
    ctx.font = '700 30px "DIN Alternate", sans-serif';
    ctx.fillText(String(Math.round(speed)), cx, cy + 72);
  }

  #drawPressure(canvas, value, min, max, label, color) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f1a1e';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4f5b5e';
    ctx.lineWidth = 3;
    ctx.stroke();
    const cx = w / 2;
    const cy = h / 2 + 4;
    const R = w * 0.36;
    const start = Math.PI * 0.75;
    const end = Math.PI * 2.25;
    for (let i = 0; i <= 8; i++) {
      const frac = i / 8;
      const a = start + (end - start) * frac;
      ctx.strokeStyle = '#c6d3d5';
      ctx.lineWidth = i % 2 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7));
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
    }
    const frac = THREE.MathUtils.clamp((value - min) / (max - min), 0, 1);
    const a = start + (end - start) * frac;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fa4a8';
    ctx.font = '600 13px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, h - 14);
    ctx.fillStyle = '#e7eff0';
    ctx.font = '700 18px "DIN Alternate", sans-serif';
    ctx.fillText(String(Math.round(value)), cx, cy + 22);
  }

  #drawMFDA() {
    const ctx = this.mfdCanvasA.getContext('2d');
    const w = 512;
    const h = 320;
    ctx.fillStyle = '#071820';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0d2b36';
    ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = '#9fd8e8';
    ctx.font = '600 22px "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TCMS · 列车监控', 18, 30);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#63d79b';
    ctx.font = '500 18px "DIN Alternate", sans-serif';
    ctx.fillText('正常', w - 18, 30);

    const st = this.state;
    const rows = [
      ['速度', `${Math.round(this.speedKmh)} km/h`],
      ['牵引档', `${st.tractionNotch} / 8`],
      ['制动档', `${st.emergency ? 'EB' : st.brakeNotch + ' / 7'}`],
      ['列车管', `${Math.round(st.brakePipe)} kPa`],
      ['制动缸', `${Math.round(st.brakeCylinder)} kPa`],
      ['车门', st.doorsOpen ? '开启' : '关闭'],
      ['模式', st.emergency ? '紧急制动' : st.tractionNotch > 0 ? '牵引' : st.brakeDecel > 0.08 ? '制动' : '惰行'],
    ];
    ctx.font = '500 20px "PingFang SC", sans-serif';
    rows.forEach((row, i) => {
      const y = 86 + i * 32;
      ctx.fillStyle = '#5e8896';
      ctx.textAlign = 'left';
      ctx.fillText(row[0], 20, y);
      ctx.fillStyle = i === 2 && st.emergency ? '#ff7a60' : i === 5 && st.doorsOpen ? '#f2b64b' : '#e2f0f2';
      ctx.textAlign = 'right';
      ctx.fillText(row[1], w - 20, y);
      ctx.strokeStyle = 'rgba(120,170,185,0.13)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(18, y + 9);
      ctx.lineTo(w - 18, y + 9);
      ctx.stroke();
    });
    // 牵引/制动条
    ctx.fillStyle = '#173d31';
    ctx.fillRect(20, 282, 472, 14);
    ctx.fillStyle = '#63d79b';
    ctx.fillRect(20, 282, 472 * (st.tractionNotch / 8), 14);
    if (st.emergency) {
      ctx.fillStyle = '#ff6a55';
      ctx.fillRect(20, 282, 472, 14);
    }
    ctx.strokeStyle = '#31535e';
    ctx.strokeRect(20, 282, 472, 14);
  }

  setRouteInfo(info) {
    this.routeInfo = info;
  }

  #drawMFDB() {
    const ctx = this.mfdCanvasB.getContext('2d');
    const w = 512;
    const h = 320;
    const info = this.routeInfo ?? {};
    ctx.fillStyle = '#071820';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0d2b36';
    ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = '#9fd8e8';
    ctx.font = '600 22px "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('运行信息 · 秋山环线', 18, 30);
    ctx.fillStyle = '#f2b64b';
    ctx.font = '600 20px "PingFang SC", sans-serif';
    ctx.fillText(info.nextStation ? `下一站 ${info.nextStation}` : '待发车', 20, 82);
    ctx.fillStyle = '#e2f0f2';
    ctx.font = '700 34px "DIN Alternate", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(info.nextDistance !== undefined ? `${Math.round(info.nextDistance)} m` : '—', w - 20, 86);

    // 限速与信号
    ctx.textAlign = 'left';
    ctx.font = '500 20px "PingFang SC", sans-serif';
    ctx.fillStyle = '#5e8896';
    ctx.fillText('当前限速', 20, 134);
    ctx.fillStyle = '#f2b64b';
    ctx.font = '700 28px "DIN Alternate", sans-serif';
    ctx.fillText(`${info.limit ?? '—'} km/h`, 128, 136);
    ctx.fillStyle = '#5e8896';
    ctx.font = '500 20px "PingFang SC", sans-serif';
    ctx.fillText('前方信号', 20, 178);
    const sigColor = info.signal === 'red' ? '#ff6a55' : info.signal === 'yellow' ? '#ffd166' : '#63d79b';
    ctx.fillStyle = sigColor;
    ctx.beginPath();
    ctx.arc(130, 171, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 20px "PingFang SC", sans-serif';
    ctx.fillText(info.signalLabel ?? '绿灯', 148, 178);

    // 计划/实际
    ctx.fillStyle = '#5e8896';
    ctx.font = '500 18px "PingFang SC", sans-serif';
    ctx.fillText('计划到达', 20, 224);
    ctx.fillStyle = '#e2f0f2';
    ctx.font = '600 20px "DIN Alternate", sans-serif';
    ctx.fillText(info.scheduled ?? '—', 112, 224);
    ctx.fillStyle = '#5e8896';
    ctx.font = '500 18px "PingFang SC", sans-serif';
    ctx.fillText('准点偏差', 280, 224);
    const delta = info.delta ?? 0;
    ctx.fillStyle = Math.abs(delta) <= 10 ? '#63d79b' : Math.abs(delta) <= 30 ? '#ffd166' : '#ff6a55';
    ctx.font = '600 20px "DIN Alternate", sans-serif';
    ctx.fillText(`${delta >= 0 ? '+' : ''}${Math.round(delta)} s`, 374, 224);

    // 线路小图
    ctx.strokeStyle = '#31535e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(26, 276);
    ctx.lineTo(w - 26, 276);
    ctx.stroke();
    const stations = info.stations ?? [];
    const count = Math.max(1, stations.length);
    stations.forEach((station, i) => {
      const x = 26 + ((w - 52) * i) / Math.max(1, count - 1);
      ctx.fillStyle = station.current ? '#f2b64b' : station.next ? '#ffffff' : '#4c6c76';
      ctx.beginPath();
      ctx.arc(x, 276, station.current || station.next ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = station.current || station.next ? '#dcebed' : '#5e8896';
      ctx.font = '500 15px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(station.name ?? '', x, 302);
    });
    if (info.trainFraction !== undefined) {
      const x = 26 + (w - 52) * THREE.MathUtils.clamp(info.trainFraction, 0, 1);
      ctx.fillStyle = '#f2b64b';
      ctx.beginPath();
      ctx.moveTo(x, 264);
      ctx.lineTo(x - 7, 274);
      ctx.lineTo(x + 7, 274);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** 驾驶室相机世界位姿 */
  getCameraPose(look = this.look, out = {}) {
    this.cabAnchor.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    this.cabAnchor.getWorldPosition(pos);
    this.cabAnchor.getWorldQuaternion(quat);

    const st = this.state;
    // 侧向加速度带来的轻微位移与侧倾
    const curvature = this.route.curvatureAt(this.state.s);
    const latAcc = st.v * st.v * curvature;
    const lateral = THREE.MathUtils.clamp(latAcc * 0.0016, -0.02, 0.02);
    const rightWorld = _r.copy(this.right ?? new THREE.Vector3(1, 0, 0));
    pos.addScaledVector(rightWorld, -lateral);
    pos.y += this.bounce * 0.65;
    if (this.shake > 0.001) {
      const sh = this.shake * 0.012;
      pos.y += (Math.random() - 0.5) * sh;
      pos.x += (Math.random() - 0.5) * sh;
    }

    const speedFov = (this.speedKmh / TRAIN.maxSpeedKmh) * TUNING.camera.fovSpeedGain;
    const pitchSway = THREE.MathUtils.clamp(st.accel * 0.0036, -0.025, 0.025);
    _e.set(look.pitch + pitchSway, look.yaw, -this.roll * 0.85, 'YXZ');
    const localQuat = new THREE.Quaternion().setFromEuler(_e);
    quat.multiply(localQuat);

    out.position = pos;
    out.quaternion = quat;
    out.fov = TUNING.camera.fovBase + speedFov;
    return out;
  }

  getSpeedKmh() { return this.speedKmh; }
}
