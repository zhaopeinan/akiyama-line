import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { ROUTE, SPEED_FEATURES, TUNING } from './tuning.js';
import { bakeSourceGeometry, normalizeObjectToHeight, normalizeObjectToSize } from './assetScale.js';
import { BranchLine } from './branch.js';

const UP = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _p = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _scale = new THREE.Vector3(1, 1, 1);
const dummy = new THREE.Object3D();

const CROWD_ALIGHT_POSES = [
  { file: 'Male_Walking.glb', shirt: 0x3e4a40 },
  { file: 'Female_Walking.glb', shirt: 0x6a4a42 },
];

const CROWD_SITTING_POSES = [
  { file: 'Male_Sitting.glb', shirt: 0x4b5566 },
  { file: 'Female_Sitting.glb', shirt: 0x6b4a3a },
  { file: 'Male_Sitting_Cheering.glb', shirt: 0x5a4a36 },
  { file: 'Female_Sitting_Cheering.glb', shirt: 0x3f4f5a },
];

const CROWD_GLB_POSES = [
  { file: 'Male_Standing.glb', shirt: 0x3b4a58 },
  { file: 'Male_Standing_Hips.glb', shirt: 0x6b3f34 },
  { file: 'Male_Walking.glb', shirt: 0x495247 },
  { file: 'Female_Standing.glb', shirt: 0x7a6a50 },
  { file: 'Female_Standing_Hips.glb', shirt: 0x5a5f66 },
  { file: 'Female_Walking.glb', shirt: 0x8b5a46 },
  { file: 'Male_LookingUp.glb', shirt: 0x34465a },
  { file: 'Female_LookingUp.glb', shirt: 0x70503e },
  { file: 'Male_Standing_Waving.glb', shirt: 0x3d4a3b },
  { file: 'Female_Standing_CoveringEyes.glb', shirt: 0x55445c },
  { file: 'Male_PickingUp.glb', shirt: 0x4c4a3c },
  { file: 'Female_PickingUp.glb', shirt: 0x5c4652 },
];

// A fuller human silhouette than the old cylinder+sphere crowd: separate coat,
// trousers, head and hair instanced meshes share one foot-at-origin transform.
function buildHumanoidParts() {
  const place = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    return geo;
  };
  const coat = mergeGeometries([
    place(new THREE.CylinderGeometry(0.24, 0.19, 0.58, 8), 0, 1.06, 0),
    place(new THREE.CylinderGeometry(0.25, 0.22, 0.08, 8), 0, 0.79, 0),
    place(new THREE.SphereGeometry(0.13, 8, 6), -0.2, 1.25, 0),
    place(new THREE.SphereGeometry(0.13, 8, 6), 0.2, 1.25, 0),
    place(new THREE.CylinderGeometry(0.06, 0.052, 0.62, 6), -0.27, 0.98, 0, 0, 0, 0.1),
    place(new THREE.CylinderGeometry(0.06, 0.052, 0.62, 6), 0.27, 0.98, 0, 0, 0, -0.1),
  ]);
  const pants = mergeGeometries([
    place(new THREE.CylinderGeometry(0.21, 0.18, 0.2, 8), 0, 0.72, 0),
    place(new THREE.CylinderGeometry(0.085, 0.075, 0.68, 6), -0.1, 0.36, 0),
    place(new THREE.CylinderGeometry(0.085, 0.075, 0.68, 6), 0.1, 0.36, 0),
    place(new THREE.BoxGeometry(0.12, 0.07, 0.22), -0.1, 0.035, 0.03),
    place(new THREE.BoxGeometry(0.12, 0.07, 0.22), 0.1, 0.035, 0.03),
  ]);
  const head = mergeGeometries([
    place(new THREE.CylinderGeometry(0.055, 0.06, 0.12, 6), 0, 1.34, 0),
    place(new THREE.SphereGeometry(0.14, 12, 9).scale(0.92, 1.12, 0.95), 0, 1.5, 0),
    place(new THREE.SphereGeometry(0.035, 6, 5), -0.13, 1.5, 0),
    place(new THREE.SphereGeometry(0.035, 6, 5), 0.13, 1.5, 0),
  ]);
  const hair = mergeGeometries([
    place(new THREE.SphereGeometry(0.145, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(0.96, 1.08, 0.98), 0, 1.54, 0),
  ]);
  const seatedCoat = mergeGeometries([
    place(new THREE.CylinderGeometry(0.24, 0.2, 0.5, 8), 0, 0.94, 0),
    place(new THREE.CylinderGeometry(0.25, 0.22, 0.08, 8), 0, 0.72, 0),
    place(new THREE.SphereGeometry(0.13, 8, 6), -0.2, 1.14, 0),
    place(new THREE.SphereGeometry(0.13, 8, 6), 0.2, 1.14, 0),
    place(new THREE.CylinderGeometry(0.06, 0.052, 0.5, 6), -0.25, 0.9, 0.16, 0.35, 0, 0.12),
    place(new THREE.CylinderGeometry(0.06, 0.052, 0.5, 6), 0.25, 0.9, 0.16, 0.35, 0, -0.12),
  ]);
  const seatedPants = mergeGeometries([
    place(new THREE.CylinderGeometry(0.21, 0.18, 0.2, 8), 0, 0.62, 0),
    place(new THREE.CylinderGeometry(0.09, 0.085, 0.38, 6), -0.1, 0.62, 0.18, Math.PI / 2),
    place(new THREE.CylinderGeometry(0.09, 0.085, 0.38, 6), 0.1, 0.62, 0.18, Math.PI / 2),
    place(new THREE.CylinderGeometry(0.085, 0.075, 0.32, 6), -0.1, 0.31, 0.37),
    place(new THREE.CylinderGeometry(0.085, 0.075, 0.32, 6), 0.1, 0.31, 0.37),
    place(new THREE.BoxGeometry(0.12, 0.07, 0.22), -0.1, 0.035, 0.4),
    place(new THREE.BoxGeometry(0.12, 0.07, 0.22), 0.1, 0.035, 0.4),
  ]);
  const seatedHead = mergeGeometries([
    place(new THREE.CylinderGeometry(0.055, 0.06, 0.12, 6), 0, 1.23, 0),
    place(new THREE.SphereGeometry(0.14, 12, 9).scale(0.92, 1.12, 0.95), 0, 1.39, 0),
    place(new THREE.SphereGeometry(0.035, 6, 5), -0.13, 1.39, 0),
    place(new THREE.SphereGeometry(0.035, 6, 5), 0.13, 1.39, 0),
  ]);
  const seatedHair = mergeGeometries([
    place(new THREE.SphereGeometry(0.145, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(0.96, 1.08, 0.98), 0, 1.43, 0),
  ]);
  return {
    coat, pants, head, hair,
    seated: { coat: seatedCoat, pants: seatedPants, head: seatedHead, hair: seatedHair },
  };
}

export 
function ruggedMountainGeometry(baseRadius, height, seed, radialSegments = 9) {
  const geo = new THREE.ConeGeometry(baseRadius, height, radialSegments, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const yn = (y + height * 0.5) / Math.max(height, 0.001);
    const n =
      Math.sin(angle * 3 + seed) * 0.16 +
      Math.sin(angle * 7 - yn * 5.5 + seed * 0.7) * 0.1 +
      Math.sin(angle * 13 + yn * 9 + seed * 1.7) * 0.05;
    const f = 1 + n * (1 - yn * 0.5);
    pos.setX(i, x * f);
    pos.setZ(i, z * f);
    pos.setY(i, y + Math.sin(angle * 5 + seed) * height * 0.02 * (1 - yn));
  }
  geo.computeVertexNormals();
  return geo;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function basisQuaternion(route, s, facingForward = true) {
  const forward = route.tangentAt(s, _f).clone();
  const right = route.rightAt(s, _r).clone();
  const up = new THREE.Vector3().crossVectors(forward, right).normalize();
  if (facingForward) {
    _m4.makeBasis(right, up, forward);
  } else {
    _m4.makeBasis(right.clone().negate(), up, forward.clone().negate());
  }
  return new THREE.Quaternion().setFromRotationMatrix(_m4);
}

function stationSignTexture(name, en) {
  return canvasTexture(768, 192, (ctx, w, h) => {
    ctx.fillStyle = '#f6f6f1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1b5c9b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    // 蓝色线路色块
    ctx.fillStyle = '#1b5c9b';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillStyle = '#123a5c';
    ctx.font = '700 86px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 56, h * 0.44);
    ctx.fillStyle = '#3b4c57';
    ctx.font = '600 30px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.letterSpacing = '6px';
    ctx.fillText(en, 58, h * 0.76);
    // 小站牌标识
    ctx.fillStyle = '#1b5c9b';
    ctx.beginPath();
    ctx.arc(w - 88, h / 2, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 30px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('秋山线', w - 88, h / 2 + 2);
  });
}

function limitTexture(limit) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 118, 0, Math.PI * 2);
    ctx.fillStyle = '#f7f7f2';
    ctx.fill();
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#d63c31';
    ctx.stroke();
    ctx.fillStyle = '#14181a';
    ctx.font = '800 108px "DIN Alternate", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(limit), w / 2, h / 2 + 4);
  });
}

function stopMarkerTexture() {
  return canvasTexture(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#f4f2e8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e2a52d';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#14181a';
    ctx.font = '700 56px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('停车标', w / 2, 92);
    ctx.fillStyle = '#d63c31';
    ctx.fillRect(w / 2 - 62, 132, 124, 18);
    ctx.fillStyle = '#e2a52d';
    ctx.fillRect(w / 2 - 62, 150, 124, 18);
    ctx.fillStyle = '#14181a';
    ctx.font = '700 34px "DIN Alternate", sans-serif';
    ctx.fillText('9', w / 2, 230);
    ctx.fillStyle = '#5c6468';
    ctx.font = '600 26px "PingFang SC", sans-serif';
    ctx.fillText('车头对准此标', w / 2, 300);
  });
}

function signalPlateTexture(id) {
  return canvasTexture(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#101416';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d9d9d2';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#f0efe7';
    ctx.font = '700 46px "DIN Alternate", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(id).padStart(2, '0'), w / 2, h / 2 + 2);
  });
}

function makeNormalMap(size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const dx = Math.sin((u * 9 + v * 3) * Math.PI * 2) * 0.55 + Math.sin((u * 23 - v * 7) * Math.PI * 2) * 0.25;
      const dy = Math.cos((v * 8 + u * 2) * Math.PI * 2) * 0.55 + Math.cos((v * 19 - u * 6) * Math.PI * 2) * 0.25;
      const nx = dx * 0.28;
      const ny = dy * 0.28;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      data[i] = Math.round((nx / len * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((nz / len * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.needsUpdate = true;
  return tex;
}

function cloudTexture() {
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const blobs = 26;
    for (let i = 0; i < blobs; i++) {
      const x = w * (0.16 + Math.random() * 0.68);
      const y = h * (0.38 + Math.random() * 0.26);
      const r = 32 + Math.random() * 76;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255, 240, 222, 0.7)');
      g.addColorStop(0.5, 'rgba(255, 223, 195, 0.34)');
      g.addColorStop(1, 'rgba(255, 219, 190, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function terrainNoiseTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f8f8f3';
    ctx.fillRect(0, 0, w, h);
    const rand = mulberry32(881122);
    for (let i = 0; i < 9000; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 1 + rand() * 4;
      const v = 205 + Math.floor(rand() * 50);
      ctx.fillStyle = `rgba(${v},${v + Math.floor(rand() * 18)},${v - Math.floor(rand() * 12)},${0.2 + rand() * 0.4})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 70; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 14 + rand() * 52;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(120, 124, 90, 0.12)');
      g.addColorStop(1, 'rgba(120, 124, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}


function posterPlaqueTexture() {
  return canvasTexture(512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#111719';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(242, 182, 75, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.fillStyle = '#f2b64b';
    ctx.font = '600 24px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('秋山线 · AKIYAMA LINE', w / 2, h / 2 + 1);
  });
}


function makeCrossPlaneGeometry(width, height, planes = 3) {
  const w = width * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];
  let base = 0;
  for (let p = 0; p < planes; p++) {
    const angle = (Math.PI * p) / planes;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const corners = [[-w, 0], [w, 0], [w, height], [-w, height]];
    for (const [x, y] of corners) {
      positions.push(x * cos, y, -x * sin);
      uvs.push(x < 0 ? 0 : 1, y === 0 ? 0 : 1);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class World {
  constructor(scene, route, qualityName = 'high', textures = {}) {
    this.scene = scene;
    this.route = route;
    this.textures = textures;
    this.quality = TUNING.quality[qualityName] ? qualityName : 'high';
    this.qualitySettings = TUNING.quality[this.quality];
    this.rand = mulberry32(20261214);
    this.time = 0;
    this.tunnelLights = [];
    this.signals = [];
    this.worldClock = 16 * 3600 + 20 * 60;
    this.raining = false;
    this.nextLightning = 6 + this.rand() * 10;
    this.lightningFlash = 0;
    this.onLightning = null;
    this.baseHemi = 0.7;
    this.baseAmbient = 0.24;
    this.wetMaterials = [];
    this.levelCrossingS = 0;
    this._coarse = this.#coarseRoutePoints(12);
    this.hills = this.#buildHills();

    this.levelCrossingS = this.route.length * 0.72;
    this.#buildSky();
    this.#buildLights();
    this.#buildSunFlare();
    this.#buildTerrain();
    this.#buildWater();
    this.#buildBirds();
    this.#buildTrack();
    this.#buildSiding();
    this.#buildFreightYard();
    this.branch = new BranchLine(this.scene, this.route);
    this.#buildCatenary();
    this.#buildStations();
    this.#buildShuntWagon();
    this.#buildAITrain();
    this.#buildSignals();
    this.#buildLimitBoards();
    this.#buildLevelCrossing();
    this.#buildTunnel();
    this.#buildTrees();
    this.#buildBillboardTrees();
    this.#buildMountains();
    this.nightMode = false;
    this.fogMode = false;
    this.daySunColor = new THREE.Color(0xffcf9c);
    this.nightSunColor = new THREE.Color(0x8aa6d9);
    this.#buildMountainRing();
    this.#buildHouses();
    this.#buildClouds();
    this.#buildRain();
    this.#buildLightning();
  }

  #coarseRoutePoints(step) {
    const pts = [];
    const n = Math.ceil(this.route.length / step);
    for (let i = 0; i < n; i++) {
      const p = this.route.pointAt(i * step, new THREE.Vector3());
      pts.push(p);
    }
    return pts;
  }

  nearestTrack(x, z) {
    let best = Infinity;
    let bestY = 0;
    for (const p of this._coarse) {
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        bestY = p.y;
      }
    }
    return { distance: Math.sqrt(best), y: bestY };
  }

  baseHeight(x, z) {
    const r = Math.hypot(x, z);
    const n =
      Math.sin(x * 0.0031 + z * 0.0017) * 2.6 +
      Math.sin(x * 0.0084 - z * 0.0051) * 1.35 +
      Math.sin((x + z) * 0.016) * 0.5;
    let h;
    if (r < 610) {
      h = -6.5;
    } else if (r < 760) {
      const t = (r - 610) / 150;
      h = THREE.MathUtils.lerp(-6.5, 1.6, t * t * (3 - 2 * t)) + n * 0.2;
    } else if (r < 1500) {
      h = 2.2 + n + (r - 760) * 0.002;
    } else if (r < 2300) {
      h = 5.5 + n * 1.8 + (r - 1500) * 0.028;
    } else {
      h = 28 + n * 2.4 + (r - 2300) * 0.05;
    }
    let hill = 0;
    for (const hd of this.hills ?? []) {
      const dx = x - hd.x;
      const dz = z - hd.z;
      hill += hd.height * Math.exp(-(dx * dx + dz * dz) / (2 * hd.radius * hd.radius));
    }
    return h + hill;
  }

  #buildHills() {
    const hills = [];
    let attempts = 0;
    while (hills.length < 36 && attempts < 600) {
      attempts++;
      const angle = this.rand() * Math.PI * 2;
      const radius = 900 + this.rand() * 1450;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const near = this.nearestTrack(x, z);
      if (near.distance < 200) continue;
      hills.push({
        x,
        z,
        radius: 120 + this.rand() * 280,
        height: 8 + this.rand() * 34,
      });
    }
    return hills;
  }

  terrainHeightAt(x, z) {
    const base = this.baseHeight(x, z);
    const near = this.nearestTrack(x, z);
    // 轨道走廊压平，形成路堤或路堑
    const trackLevel = near.y - 1.0;
    const blend = 1 - THREE.MathUtils.smoothstep(near.distance, 22, 68);
    return THREE.MathUtils.lerp(base, trackLevel, blend);
  }

  #buildSky() {
    if (this.textures.sky) {
      const tex = this.textures.sky;
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.#buildSkyMesh(tex);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const horizon = h * 0.505;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, '#2f5b8d');
    skyGrad.addColorStop(0.32, '#567fa9');
    skyGrad.addColorStop(0.62, '#7b9cba');
    skyGrad.addColorStop(0.84, '#aeb2b3');
    skyGrad.addColorStop(0.94, '#e6c3a1');
    skyGrad.addColorStop(1, '#ffd6a6');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizon);

    const groundGrad = ctx.createLinearGradient(0, horizon, 0, h);
    groundGrad.addColorStop(0, '#f0c193');
    groundGrad.addColorStop(0.18, '#b28e70');
    groundGrad.addColorStop(1, '#5d5142');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizon, w, h - horizon);

    // 太阳：方位角约 18°，低空暖光
    const sunAngle = (18 / 360) * Math.PI * 2;
    const sunX = w * (0.5 + sunAngle / (Math.PI * 2));
    const sunY = horizon - h * 0.1;
    let sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 230);
    sunGlow.addColorStop(0, 'rgba(255, 243, 218, 0.92)');
    sunGlow.addColorStop(0.05, 'rgba(255, 230, 190, 0.7)');
    sunGlow.addColorStop(0.24, 'rgba(255, 198, 142, 0.28)');
    sunGlow.addColorStop(1, 'rgba(255, 190, 130, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 246, 224, 0.95)';
    ctx.fill();

    // 云带
    const rg = mulberry32(424242);
    for (let i = 0; i < 46; i++) {
      const x = rg() * w;
      const y = h * (0.1 + rg() * 0.32);
      const rx = 80 + rg() * 300;
      const ry = 8 + rg() * 26;
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, rx);
      const alpha = 0.1 + rg() * 0.2;
      cloud.addColorStop(0, `rgba(255, 236, 214, ${alpha})`);
      cloud.addColorStop(1, 'rgba(255, 230, 205, 0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cloud;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 地平线雾带
    const haze = ctx.createLinearGradient(0, horizon - 90, 0, horizon + 70);
    haze.addColorStop(0, 'rgba(255, 206, 158, 0)');
    haze.addColorStop(0.55, 'rgba(255, 203, 155, 0.45)');
    haze.addColorStop(1, 'rgba(255, 190, 140, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - 90, w, 160);

    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.#buildSkyMesh(tex);
  }

  #buildSkyMesh(texture) {
    this.skyTexture = texture;
    this.scene.background = null;
    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSkyMap: { value: texture },
        uIntensity: { value: 1.0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform sampler2D uSkyMap;
        uniform float uIntensity;
        void main() {
          vec3 dir = normalize(vDir);
          float u = atan(dir.z, dir.x) / 6.28318530718 + 0.5;
          float v = asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
          vec3 col = pow(texture2D(uSkyMap, vec2(u, v)).rgb, vec3(2.2)) * uIntensity;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 24), this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);
  }

  #buildLights() {
    this.hemi = new THREE.HemisphereLight(0xb6d2ef, 0x6a5940, 0.7);
    this.scene.add(this.hemi);

    this.ambient = new THREE.AmbientLight(0x96a2ae, 0.24);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xffcf9c, 3.2);
    this.sun.castShadow = this.qualitySettings.shadows;
    if (this.qualitySettings.shadows) {
      this.sun.shadow.mapSize.set(this.qualitySettings.shadowMap, this.qualitySettings.shadowMap);
      this.sun.shadow.camera.left = -115;
      this.sun.shadow.camera.right = 115;
      this.sun.shadow.camera.top = 115;
      this.sun.shadow.camera.bottom = -115;
      this.sun.shadow.camera.near = 10;
      this.sun.shadow.camera.far = 560;
      this.sun.shadow.bias = -0.0007;
      this.sun.shadow.normalBias = 0.35;
    }
    this.scene.add(this.sun);
    this.sun.target = new THREE.Object3D();
    this.scene.add(this.sun.target);

    // 补一盏很弱的反向光，避免背光面全黑
    this.fill = new THREE.DirectionalLight(0xa8c0d8, 0.72);
    this.fill.position.set(-300, 180, 260);
    this.scene.add(this.fill);
  }

  #buildTerrain() {
    const size = 5200;
    const segs = 168;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.terrainHeightAt(x, z);
      pos.setY(i, y);
      const near = this.nearestTrack(x, z);
      const n = Math.sin(x * 0.012 + z * 0.009) * 0.5 + Math.sin(x * 0.031 - z * 0.022) * 0.3 + Math.sin((x - z) * 0.007) * 0.2;
      const fine = Math.sin(x * 0.09 + z * 0.07) * 0.5 + Math.sin(x * 0.13 - z * 0.11) * 0.5;
      if (y < 0.7) {
        color.setHSL(0.1, 0.28, 0.58 + n * 0.03);
      } else if (near.distance < 10.5) {
        color.setHSL(0.085, 0.24, 0.44 + n * 0.02);
      } else if (y > 52) {
        color.setHSL(0.1, 0.11, 0.52 + n * 0.03);
      } else {
        const field = Math.sin(x * 0.0017 + z * 0.0011) + Math.sin(x * 0.0009 - z * 0.0015);
        if (field > 0.55) {
          color.setHSL(0.1 + n * 0.02, 0.44, 0.46 + n * 0.03);
        } else if (field < -0.7) {
          color.setHSL(0.08, 0.28, 0.34 + n * 0.02);
        } else if (n > 0.3 && fine > 0.0) {
          color.setHSL(0.115 + n * 0.015, 0.44, 0.45 + n * 0.04);
        } else {
          color.setHSL(0.215 + n * 0.025, 0.4 + n * 0.06, 0.42 + n * 0.05);
        }
      }
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const tex = this.textures.grass || terrainNoiseTexture();
    if (this.textures.grass) {
      tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
      tex.repeat.set(260, 260);
      tex.needsUpdate = true;
    } else {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(84, 84);
    }
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex,
      normalMap: this.textures.grassNormal ?? null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 1,
      metalness: 0,
    });
    this.#registerWet(material, 0.8, 0x8d9493);
    this.terrain = new THREE.Mesh(geo, material);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
  }

  #buildSunFlare() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,240,205,0.95)');
    gradient.addColorStop(0.18, 'rgba(255,213,150,0.52)');
    gradient.addColorStop(0.55, 'rgba(255,185,110,0.12)');
    gradient.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      color: 0xffe0b0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }));
    sprite.scale.set(360, 360, 1);
    sprite.frustumCulled = false;
    this.sunFlare = sprite;
    this.scene.add(sprite);
  }

  #buildWater() {
    let skyMap = this.textures.sky || this.skyTexture;
    if (!skyMap) {
      const data = new Uint8Array([200, 160, 120, 255]);
      skyMap = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
      skyMap.needsUpdate = true;
    }
    this.waterUniforms = {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x0c303c) },
      uShallow: { value: new THREE.Color(0x24595b) },
      uSky: { value: new THREE.Color(0xc08e6c) },
      uSkyMap: { value: skyMap },
      uSun: { value: new THREE.Color(0xffd6a0) },
      uSunDir: { value: new THREE.Vector3(0.42, 0.18, -0.89).normalize() },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: false,
      toneMapped: true,
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        varying vec3 vWorld;
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uSky;
        uniform sampler2D uSkyMap;
        uniform vec3 uSun;
        uniform vec3 uSunDir;
        void main() {
          float w1 = sin(vWorld.x * 0.055 + uTime * 0.9);
          float w2 = sin(vWorld.z * 0.041 - uTime * 0.7);
          float w3 = sin((vWorld.x + vWorld.z) * 0.093 + uTime * 1.3);
          float w4 = sin(vWorld.x * 0.31 - vWorld.z * 0.27 + uTime * 2.4);
          vec3 n = normalize(vec3((w1 + w3 + w4 * 0.45) * 0.045, 1.0, (w2 + w3 - w4 * 0.35) * 0.045));
          vec3 viewDir = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 2.6);
          float pat = 0.5 + 0.5 * sin(vWorld.x * 0.011 + vWorld.z * 0.009);
          vec3 col = mix(uDeep, uShallow, 0.3 + pat * 0.3);
          vec3 reflected = reflect(-viewDir, n);
          float u = atan(reflected.z, reflected.x) * 0.15915494 + 0.5;
          float v = asin(clamp(reflected.y, -1.0, 1.0)) * 0.31830989 + 0.5;
          vec3 skyCol = pow(texture2D(uSkyMap, vec2(u, v)).rgb, vec3(2.2));
          vec3 reflectionColor = mix(uSky, skyCol, 0.86);
          col = mix(col, reflectionColor, fres * 0.62);
          vec3 refl = reflect(-normalize(uSunDir), n);
          float spec = pow(max(dot(refl, viewDir), 0.0), 220.0);
          float sparkle = pow(max(dot(refl, viewDir), 0.0), 1100.0);
          col += uSun * (spec * 0.55 + sparkle * 1.5);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const geo = new THREE.PlaneGeometry(1500, 1500);
    geo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(geo, material);
    this.water.position.y = 0;
    this.water.receiveShadow = false;
    this.scene.add(this.water);
  }

  #buildBirds() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.05, -0.95, 0.04, 0.32, 0, 0, -0.34,
      0, 0, 0.05, 0, 0, -0.34, 0.95, 0.04, 0.32,
    ], 3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshBasicMaterial({ color: 0x2b2a27, side: THREE.DoubleSide, fog: true });
    const count = 12;
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    const agents = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const agent = {
        angle: this.rand() * Math.PI * 2,
        radius: 210 + this.rand() * 230,
        height: 32 + this.rand() * 38,
        speed: 0.035 + this.rand() * 0.03,
        phase: this.rand() * Math.PI * 2,
        scale: 1.3 + this.rand() * 1.1,
      };
      agents.push(agent);
      dummy.position.set(Math.cos(agent.angle) * agent.radius, agent.height, Math.sin(agent.angle) * agent.radius);
      dummy.rotation.set(0, -agent.angle, 0);
      dummy.scale.setScalar(agent.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.birdAgents = agents;
    this.birdsMesh = mesh;
    this.scene.add(mesh);
  }

  #updateBirds(dt) {
    if (!this.birdsMesh || !this.birdAgents) return;
    const dummy = this._birdDummy ??= new THREE.Object3D();
    for (let i = 0; i < this.birdAgents.length; i++) {
      const bird = this.birdAgents[i];
      bird.angle += bird.speed * dt;
      const y = bird.height + Math.sin(this.time * 0.7 + bird.phase) * 2.2;
      dummy.position.set(Math.cos(bird.angle) * bird.radius, y, Math.sin(bird.angle) * bird.radius);
      dummy.rotation.set(0, -bird.angle, Math.sin(this.time * 1.4 + bird.phase) * 0.12);
      dummy.scale.setScalar(bird.scale);
      dummy.updateMatrix();
      this.birdsMesh.setMatrixAt(i, dummy.matrix);
    }
    this.birdsMesh.instanceMatrix.needsUpdate = true;
  }

  #buildSwept(profile, sStart, sEnd, { step = 4, closed = false, material, flat = false, receiveShadow = true, castShadow = false, uvScale = null, tag = null } = {}) {
    const route = this.route;
    const positions = [];
    const indices = [];
    const uvs = [];
    const nProf = profile.length;
    const uCoords = [0];
    for (let k = 1; k < nProf; k++) {
      const dx = profile[k][0] - profile[k - 1][0];
      const dy = profile[k][1] - profile[k - 1][1];
      uCoords.push(uCoords[k - 1] + Math.hypot(dx, dy));
    }
    const total = sEnd - sStart;
    const nSeg = Math.max(2, Math.ceil(total / step));
    for (let i = 0; i <= nSeg; i++) {
      const s = sStart + (total * i) / nSeg;
      const pos = route.pointAt(s, new THREE.Vector3());
      const right = route.rightAt(s, new THREE.Vector3());
      for (let k = 0; k < nProf; k++) {
        const [lateral, vertical] = profile[k];
        positions.push(pos.x + right.x * lateral, pos.y + vertical, pos.z + right.z * lateral);
        const u = uvScale ? uCoords[k] / uvScale : k / Math.max(1, nProf - 1);
        const v = uvScale ? s / uvScale : i / nSeg;
        uvs.push(u, v);
      }
    }
    const pairs = nProf - 1 + (closed ? 1 : 0);
    for (let i = 0; i < nSeg; i++) {
      const a = i * nProf;
      const b = (i + 1) * nProf;
      for (let k = 0; k < pairs; k++) {
        const k2 = (k + 1) % nProf;
        const a0 = a + k;
        const a1 = a + k2;
        const b0 = b + k;
        const b1 = b + k2;
        indices.push(a0, b0, a1, a1, b0, b1);
      }
    }
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    if (flat) geo = geo.toNonIndexed();
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = receiveShadow;
    mesh.castShadow = castShadow;
    mesh.frustumCulled = false;
    if (tag) mesh.userData.stationCanopy = tag === 'canopy';
    this.scene.add(mesh);
    return mesh;
  }

  #buildTrack() {
    const ballastMat = new THREE.MeshStandardMaterial({
      color: this.textures.ballast ? 0xffffff : 0x615a50,
      roughness: 0.98,
      metalness: 0,
      map: this.textures.ballast ?? null,
      normalMap: this.textures.ballastNormal ?? null,
      normalScale: new THREE.Vector2(0.9, 0.9),
    });
    this.#registerWet(ballastMat, 0.55, 0x8f8f8f);
    this.#buildSwept(
      [
        [-4.7, -0.85],
        [-3.45, -0.02],
        [-3.2, 0.02],
        [3.2, 0.02],
        [3.45, -0.02],
        [4.7, -0.85],
      ],
      0,
      this.route.length,
      { step: 4, material: ballastMat, receiveShadow: true, uvScale: 2.6 }
    );

    const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a2, roughness: 0.34, metalness: 0.9 });
    this.#registerWet(railMat, 0.12, 0xd0d6d6);
    const railProfile = (off) => [
      [off - 0.055, 0.05],
      [off + 0.055, 0.05],
      [off + 0.055, 0.22],
      [off - 0.055, 0.22],
    ];
    this.#buildSwept(railProfile(-0.7175), 0, this.route.length, { step: 2, closed: true, material: railMat, flat: true });
    this.#buildSwept(railProfile(0.7175), 0, this.route.length, { step: 2, closed: true, material: railMat, flat: true });

    // 轨枕
    const sleeperGeo = new THREE.BoxGeometry(2.6, 0.16, 0.26);
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x726d63, roughness: 0.95 });
    const spacing = 0.66;
    const count = Math.floor(this.route.length / spacing);
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, count);
    for (let i = 0; i < count; i++) {
      const s = i * spacing;
      const pos = this.route.pointAt(s, _p);
      const forward = this.route.tangentAt(s, _f);
      const right = this.route.rightAt(s, _r);
      const up = _u.crossVectors(forward, right).normalize();
      _m4.makeBasis(right, up, forward);
      dummy.position.set(pos.x, pos.y + 0.08, pos.z);
      dummy.quaternion.setFromRotationMatrix(_m4);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.receiveShadow = true;
    sleepers.frustumCulled = false;
    this.scene.add(sleepers);

    // 轨旁设备箱
    const cabinetGeo = new THREE.BoxGeometry(0.52, 0.86, 0.36);
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x8b8c84, roughness: 0.85, metalness: 0.15 });
    const cabinetCount = 22;
    const cabinets = new THREE.InstancedMesh(cabinetGeo, cabinetMat, cabinetCount);
    for (let i = 0; i < cabinetCount; i++) {
      const s = (i + 0.5) * (this.route.length / cabinetCount);
      const side = i % 3 === 0 ? -1 : 1;
      const p = this.route.offsetAt(s, side * 5.8, 0, new THREE.Vector3());
      const forward = this.route.tangentAt(s, new THREE.Vector3());
      const right = this.route.rightAt(s, new THREE.Vector3());
      const ground = this.terrainHeightAt(p.x, p.z);
      dummy.position.set(p.x, Math.max(ground, p.y - 1.1) + 0.43, p.z);
      dummy.rotation.set(0, Math.atan2(forward.x, forward.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cabinets.setMatrixAt(i, dummy.matrix);
    }
    cabinets.castShadow = false;
    cabinets.receiveShadow = true;
    cabinets.frustumCulled = false;
    this.scene.add(cabinets);

    // 轨旁混凝土电缆槽
    const troughMaterial = new THREE.MeshStandardMaterial({
      color: this.textures.concrete ? 0xffffff : 0x8a867c,
      roughness: 0.95,
      map: this.textures.concrete ?? null,
      normalMap: this.textures.concreteNormal ?? null,
      normalScale: new THREE.Vector2(0.3, 0.3),
    });
    this.#registerWet(troughMaterial, 0.55, 0x939393);
    this.#buildSwept(
      [
        [-4.55, 0.02],
        [-4.55, 0.3],
        [-3.95, 0.3],
        [-3.95, 0.02],
      ],
      0,
      this.route.length,
      {
        step: 6,
        uvScale: 2.0,
        material: troughMaterial,
        receiveShadow: true,
      }
    );

    // 公里标
    const kmCount = Math.floor(this.route.length / 500);
    const kmGeo = new THREE.BoxGeometry(0.14, 0.92, 0.12);
    const kmMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.85 });
    const kmPosts = new THREE.InstancedMesh(kmGeo, kmMat, kmCount);
    const kmCapGeo = new THREE.BoxGeometry(0.18, 0.14, 0.16);
    const kmCapMat = new THREE.MeshStandardMaterial({ color: 0x1e2425, roughness: 0.8 });
    const kmCaps = new THREE.InstancedMesh(kmCapGeo, kmCapMat, kmCount);
    for (let i = 0; i < kmCount; i++) {
      const s = this.route.length * (i / kmCount);
      const p = this.route.offsetAt(s, 4.9, 0, new THREE.Vector3());
      const forward = this.route.tangentAt(s, new THREE.Vector3());
      dummy.position.set(p.x, p.y + 0.46, p.z);
      dummy.rotation.set(0, Math.atan2(forward.x, forward.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      kmPosts.setMatrixAt(i, dummy.matrix);
      dummy.position.y = p.y + 0.96;
      dummy.updateMatrix();
      kmCaps.setMatrixAt(i, dummy.matrix);
    }
    kmPosts.castShadow = false;
    kmPosts.receiveShadow = true;
    kmCaps.castShadow = false;
    kmPosts.frustumCulled = false;
    kmCaps.frustumCulled = false;
    this.scene.add(kmPosts);
    this.scene.add(kmCaps);
  }

  #buildSiding() {
    const station = this.route.stations[5];
    if (!station) return;
    const sStart = station.stopS - 165;
    const sEnd = station.stopS - 18;
    const offset = -5.6;
    const ballastMat = new THREE.MeshStandardMaterial({
      color: this.textures.ballast ? 0xffffff : 0x615a50,
      roughness: 0.98,
      metalness: 0,
      map: this.textures.ballast ?? null,
      normalMap: this.textures.ballastNormal ?? null,
      normalScale: new THREE.Vector2(0.9, 0.9),
    });
    this.#registerWet(ballastMat, 0.55, 0x8f8f8f);
    this.#buildSwept(
      [
        [offset - 1.5, -0.7],
        [offset - 1.1, 0.0],
        [offset + 1.1, 0.0],
        [offset + 1.5, -0.7],
      ],
      sStart,
      sEnd,
      { step: 2, material: ballastMat, receiveShadow: true, uvScale: 2.6 }
    );

    const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a2, roughness: 0.34, metalness: 0.9 });
    this.#registerWet(railMat, 0.12, 0xd0d6d6);
    const railProfile = (off) => [
      [off - 0.055, 0.05],
      [off + 0.055, 0.05],
      [off + 0.055, 0.22],
      [off - 0.055, 0.22],
    ];
    this.#buildSwept(railProfile(offset - 0.7175), sStart, sEnd, { step: 2, material: railMat, flat: true });
    this.#buildSwept(railProfile(offset + 0.7175), sStart, sEnd, { step: 2, material: railMat, flat: true });

    const spacing = 0.66;
    const sleeperCount = Math.max(1, Math.floor((sEnd - sStart) / spacing));
    const sleepers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.6, 0.16, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x726d63, roughness: 0.95 }),
      sleeperCount
    );
    for (let i = 0; i < sleeperCount; i++) {
      const s = sStart + i * spacing;
      const p = this.route.pointAt(s, _p);
      const forward = this.route.tangentAt(s, _f);
      const right = this.route.rightAt(s, _r);
      const up = _u.crossVectors(forward, right).normalize();
      _m4.makeBasis(right, up, forward);
      dummy.position.set(p.x + right.x * offset, p.y + 0.08, p.z + right.z * offset);
      dummy.quaternion.setFromRotationMatrix(_m4);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.receiveShadow = true;
    sleepers.frustumCulled = false;
    this.scene.add(sleepers);

    const buffer = new THREE.Group();
    buffer.position.copy(this.route.offsetAt(sEnd, offset, 0, new THREE.Vector3()));
    buffer.quaternion.copy(basisQuaternion(this.route, sEnd, true));
    const bufferMat = new THREE.MeshStandardMaterial({ color: 0xb23a2e, roughness: 0.7, metalness: 0.25 });
    const bufferWhite = new THREE.MeshStandardMaterial({ color: 0xe6e1d4, roughness: 0.8 });
    for (const x of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 0.18), bufferMat);
      post.position.set(x, 0.65, 0);
      post.castShadow = true;
      buffer.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.26), bufferWhite);
      cap.position.set(x, 1.32, 0);
      buffer.add(cap);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.2), bufferMat);
    beam.position.set(0, 1.15, 0);
    beam.castShadow = true;
    buffer.add(beam);
    this.scene.add(buffer);

    this.siding = { sStart, sEnd, offset, sleeperCount, buffer };
  }

  #buildFreightYard() {
    const station = this.route.stations[5];
    if (!station) return;
    const group = new THREE.Group();
    group.name = 'songgu-freight-yard';
    this.freightYardGroup = group;
    this.scene.add(group);
    const concrete = new THREE.MeshStandardMaterial({
      color: this.textures.fabWallB ? 0xffffff : 0x8c877c,
      map: this.textures.fabWallB ?? null,
      roughness: 0.92,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x414a49, roughness: 0.6, metalness: 0.3 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xd7a93f, roughness: 0.55, metalness: 0.25 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1c2224, roughness: 0.9, metalness: 0.1 });
    const warehouseS = station.stopS - 128;
    const warehouseP = this.route.offsetAt(warehouseS, -18, 2.7, new THREE.Vector3());
    const warehouse = new THREE.Mesh(new THREE.BoxGeometry(10, 5.4, 24), concrete);
    warehouse.position.copy(warehouseP);
    warehouse.quaternion.copy(basisQuaternion(this.route, warehouseS, true));
    warehouse.castShadow = true;
    warehouse.receiveShadow = true;
    group.add(warehouse);
    this.freightWarehouse = warehouse;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.22, 24.8), dark);
    roof.position.copy(warehouseP);
    roof.position.y += 2.8;
    roof.quaternion.copy(warehouse.quaternion);
    group.add(roof);
    for (const offset of [-7, 0, 7]) {
      const p = this.route.offsetAt(warehouseS + offset, -12.7, 1.5, new THREE.Vector3());
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.0, 3.2), dark);
      door.position.copy(p);
      door.quaternion.copy(basisQuaternion(this.route, warehouseS + offset, true));
      group.add(door);
    }
    const platform = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 40), concrete);
    const platformP = this.route.offsetAt(station.stopS - 112, -11.2, 0.23, new THREE.Vector3());
    platform.position.copy(platformP);
    platform.quaternion.copy(basisQuaternion(this.route, station.stopS - 112, true));
    platform.receiveShadow = true;
    group.add(platform);
    this.freightContainers = [];
    this.freightDockMarkCount = 0;
    for (let i = 0; i < 5; i++) {
      const s = station.stopS - 148 + i * 16;
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 2.6), yellow);
      mark.position.copy(this.route.offsetAt(s, -8.1, 0.47, new THREE.Vector3()));
      mark.quaternion.copy(basisQuaternion(this.route, s, true));
      group.add(mark);
      this.freightDockMarkCount++;
    }
    this.freightBollardCount = 0;
    for (let i = 0; i < 8; i++) {
      const s = station.stopS - 156 + i * 18;
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.82, 8), yellow);
      bollard.position.copy(this.route.offsetAt(s, -7.4, 0.41, new THREE.Vector3()));
      bollard.castShadow = true;
      group.add(bollard);
      this.freightBollardCount++;
    }
    this.freightFenceCount = 0;
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x596466, roughness: 0.55, metalness: 0.45 });
    for (let i = 0; i < 9; i++) {
      const s = station.stopS - 160 + i * 15;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.08), fenceMat);
      post.position.copy(this.route.offsetAt(s, -23.5, 0.6, new THREE.Vector3()));
      group.add(post);
      if (i < 8) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 15), fenceMat);
        rail.position.copy(this.route.offsetAt(s + 7.5, -23.5, 1.05, new THREE.Vector3()));
        rail.quaternion.copy(basisQuaternion(this.route, s + 7.5, true));
        group.add(rail);
      }
      this.freightFenceCount++;
    }
    this.freightForkliftCount = 0;
    for (const [sOffset, lateral] of [[34, -10.2], [58, -13.4]]) {
      const fs = warehouseS + sOffset;
      const fp = this.route.offsetAt(fs, lateral, 0.55, new THREE.Vector3());
      const forklift = new THREE.Group();
      forklift.position.copy(fp);
      forklift.quaternion.copy(basisQuaternion(this.route, fs, true));
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.65), yellow);
      body.position.y = 0.52;
      forklift.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 0.72), dark);
      cab.position.set(0, 1.18, -0.18);
      forklift.add(cab);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), dark);
      mast.position.set(0, 1.02, 0.95);
      forklift.add(mast);
      for (const x of [-0.28, 0.28]) {
        const fork = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.0), dark);
        fork.position.set(x, 0.25, 1.35);
        forklift.add(fork);
      }
      for (const [x, z] of [[-0.55, -0.5], [0.55, -0.5], [-0.55, 0.5], [0.55, 0.5]]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), rubberMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.24, z);
        forklift.add(wheel);
      }
      forklift.traverse((object) => { if (object.isMesh) object.castShadow = true; });
      group.add(forklift);
      this.freightForkliftCount++;
    }
    this.freightWorkerCount = 0;
    for (const [sOffset, lateral, vest] of [[48, -9.4, 0xe0b23c], [62, -12.3, 0xd75a37], [76, -9.8, 0xe0b23c]]) {
      const ws = warehouseS + sOffset;
      const wp = this.route.offsetAt(ws, lateral, 0.6, new THREE.Vector3());
      const worker = new THREE.Group();
      worker.position.copy(wp);
      worker.quaternion.copy(basisQuaternion(this.route, ws, true));
      const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 6), dark);
      legs.position.y = 0.25;
      worker.add(legs);
      const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.24), new THREE.MeshStandardMaterial({ color: vest, roughness: 0.8 }));
      vestMesh.position.y = 0.72;
      worker.add(vestMesh);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc7a58a, roughness: 0.9 }));
      head.position.y = 1.08;
      worker.add(head);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), yellow);
      helmet.position.y = 1.15;
      worker.add(helmet);
      group.add(worker);
      this.freightWorkerCount++;
    }
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#20302f';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#d7a93f';
    sctx.lineWidth = 5;
    sctx.strokeRect(5, 5, 502, 118);
    sctx.fillStyle = '#f4e8d2';
    sctx.font = 'bold 42px serif';
    sctx.textAlign = 'center';
    sctx.fillText('松谷货场', 256, 58);
    sctx.font = 'bold 22px sans-serif';
    sctx.fillStyle = '#d7a93f';
    sctx.fillText('SONGGU FREIGHT YARD', 256, 94);
    const signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    const yardSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false }));
    yardSign.position.copy(this.route.offsetAt(warehouseS - 3, -12.8, 4.6, new THREE.Vector3()));
    yardSign.quaternion.copy(basisQuaternion(this.route, warehouseS - 3, true));
    yardSign.rotateY(Math.PI / 2);
    group.add(yardSign);
    this.freightYardSign = yardSign;
    const colors = [0x7b4a37, 0x3e6975, 0x5f6a45, 0x8a6a35, 0x6b3c4d, 0x4c5b65];
    const containerGeo = new THREE.BoxGeometry(2.45, 2.6, 6.1);
    const containerMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.25 });
    for (let i = 0; i < 12; i++) {
      const s = station.stopS - 155 + (i % 6) * 19;
      const lateral = i < 6 ? -9.4 : -13.2;
      const stack = i >= 6 && i % 2 === 0 ? 1 : 0;
      const p = this.route.offsetAt(s, lateral, 1.55 + stack * 2.65, new THREE.Vector3());
      const container = new THREE.Mesh(containerGeo, containerMat.clone());
      container.material.color.setHex(colors[i % colors.length]);
      container.position.copy(p);
      container.quaternion.copy(basisQuaternion(this.route, s, true));
      container.castShadow = true;
      group.add(container);
      this.freightContainers.push(container);
    }
    this.freightContainerCount = this.freightContainers.length;
    const gantryS = station.stopS - 92;
    const gantry = new THREE.Group();
    gantry.name = 'freight-gantry';
    for (const lateral of [-7.5, -18.5]) {
      const p = this.route.offsetAt(gantryS, lateral, 4.3, new THREE.Vector3());
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 8.6, 0.42), yellow);
      post.position.copy(p);
      post.quaternion.copy(basisQuaternion(this.route, gantryS, true));
      post.castShadow = true;
      gantry.add(post);
    }
    const beamP = this.route.offsetAt(gantryS, -13, 8.5, new THREE.Vector3());
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.55, 0.7), yellow);
    beam.position.copy(beamP);
    beam.quaternion.copy(basisQuaternion(this.route, gantryS, true));
    beam.castShadow = true;
    gantry.add(beam);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.4), dark);
    trolley.position.copy(this.route.offsetAt(gantryS - 4, -11, 7.7, new THREE.Vector3()));
    trolley.quaternion.copy(basisQuaternion(this.route, gantryS - 4, true));
    gantry.add(trolley);
    group.add(gantry);
    this.freightGantry = gantry;
    this.freightGantryS = gantryS;
    this.freightTrolley = trolley;
    this.freightLightCount = 0;
    for (const s of [station.stopS - 158, station.stopS - 112, station.stopS - 66]) {
      const p = this.route.offsetAt(s, -23, 3.6, new THREE.Vector3());
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.2, 8), dark);
      pole.position.copy(p);
      group.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), yellow);
      head.position.copy(this.route.offsetAt(s, -23, 7.2, new THREE.Vector3()));
      head.quaternion.copy(basisQuaternion(this.route, s, true));
      group.add(head);
      this.freightLightCount++;
    }
  }

  animateFreightLoading(progress = 0) {
    if (!this.freightTrolley) return;
    const t = Math.max(0, Math.min(1, progress));
    const lateral = -13 + Math.sin(t * Math.PI * 2) * 4.2;
    const p = this.route.offsetAt(this.freightGantryS - 4, lateral, 7.7, new THREE.Vector3());
    this.freightTrolley.position.copy(p);
    this.freightTrolley.quaternion.copy(basisQuaternion(this.route, this.freightGantryS - 4, true));
  }

  #buildCatenary() {
    const poleSpacing = 55;
    const count = Math.floor(this.route.length / poleSpacing);
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 8.4, 7);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x59605f, roughness: 0.72, metalness: 0.45 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
    const armGeo = new THREE.BoxGeometry(5.4, 0.09, 0.09);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, count);
    const baseGeo = new THREE.BoxGeometry(0.62, 0.36, 0.62);
    const bases = new THREE.InstancedMesh(baseGeo, new THREE.MeshStandardMaterial({ color: 0x7f7c73, roughness: 0.95 }), count);
    let placed = 0;
    const insulatorSpots = [];
    const weightSpots = [];
    for (let i = 0; i < count; i++) {
      const s = i * poleSpacing;
      if (this.route.isInTunnel(s) || this.route.tunnelFactor(s) > 0.05) continue;
      const pos = this.route.pointAt(s, new THREE.Vector3());
      const right = this.route.rightAt(s, new THREE.Vector3());
      const outward = right.dot(new THREE.Vector3(pos.x, 0, pos.z).normalize()) > 0 ? 1 : -1;
      const lateral = 5.3 * outward;
      const polePos = pos.clone().addScaledVector(right, lateral);
      dummy.position.set(polePos.x, polePos.y + 4.2, polePos.z);
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(polePos.x, polePos.y + 6.45, polePos.z);
      dummy.rotation.set(0, 0, 0);
      const inward = new THREE.Vector3(-right.x * outward, 0, -right.z * outward).normalize();
      dummy.rotation.y = Math.atan2(-inward.z, inward.x);
      dummy.updateMatrix();
      arms.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(polePos.x, polePos.y + 0.18, polePos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bases.setMatrixAt(placed, dummy.matrix);
      insulatorSpots.push(polePos.clone().addScaledVector(inward, 4.65).setY(polePos.y + 6.4));
      insulatorSpots.push(polePos.clone().addScaledVector(inward, 0.45).setY(polePos.y + 6.4));
      weightSpots.push(polePos.clone().addScaledVector(inward, 0.35).setY(polePos.y + 3.75));
      placed++;
    }
    poles.count = placed;
    arms.count = placed;
    bases.count = placed;
    poles.castShadow = true;
    arms.castShadow = false;
    for (const m of [poles, arms, bases]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }

    if (insulatorSpots.length) {
      const insulatorGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.24, 6);
      const insulators = new THREE.InstancedMesh(
        insulatorGeo,
        new THREE.MeshStandardMaterial({ color: 0xded8c8, roughness: 0.48, metalness: 0.05 }),
        insulatorSpots.length
      );
      insulators.frustumCulled = false;
      insulatorSpots.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        insulators.setMatrixAt(i, dummy.matrix);
      });
      this.catenaryInsulatorsMesh = insulators;
      this.scene.add(insulators);
    }

    if (weightSpots.length) {
      const weightGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.72, 8);
      const weights = new THREE.InstancedMesh(
        weightGeo,
        new THREE.MeshStandardMaterial({ color: 0x3c4343, roughness: 0.55, metalness: 0.55 }),
        weightSpots.length
      );
      weights.castShadow = true;
      weights.frustumCulled = false;
      weightSpots.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        weights.setMatrixAt(i, dummy.matrix);
      });
      this.catenaryWeightsMesh = weights;
      this.scene.add(weights);
    }

    // 接触线、承力索与吊弦
    const points = [];
    const step = 4;
    const n = Math.ceil(this.route.length / step);
    const contact = [];
    const messenger = [];
    for (let i = 0; i < n; i++) {
      const s = i * step;
      const c = this.route.offsetAt(s, 0, 5.75, new THREE.Vector3());
      const m = this.route.offsetAt(s, 0, 6.55, new THREE.Vector3());
      contact.push(c);
      messenger.push(m);
    }
    for (let i = 0; i < navLength(contact) - 1; i++) {
      points.push(contact[i].x, contact[i].y, contact[i].z, contact[i + 1].x, contact[i + 1].y, contact[i + 1].z);
      points.push(messenger[i].x, messenger[i].y, messenger[i].z, messenger[i + 1].x, messenger[i + 1].y, messenger[i + 1].z);
    }
    for (let i = 0; i < n; i += 2) {
      points.push(contact[i].x, contact[i].y, contact[i].z, messenger[i].x, messenger[i].y, messenger[i].z);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x32383a, transparent: true, opacity: 0.62 });
    const wires = new THREE.LineSegments(lineGeo, lineMat);
    wires.frustumCulled = false;
    this.catenaryWires = wires;
    this.scene.add(wires);
    function navLength(arr) { return arr.length; }
  }

  #buildShuntWagon() {
    const wagon = new THREE.Group();
    wagon.name = 'shunt-wagon';
    wagon.visible = false;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 2.5, 11.6),
      new THREE.MeshStandardMaterial({ color: 0x3f5148, roughness: 0.74, metalness: 0.25 })
    );
    body.position.y = 2.0;
    body.castShadow = true;
    body.receiveShadow = true;
    wagon.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.12, 11.7), new THREE.MeshStandardMaterial({ color: 0x77827a, roughness: 0.62, metalness: 0.3 }));
    roof.position.y = 3.29;
    wagon.add(roof);
    for (let i = -4; i <= 4; i += 2.3) {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.8, 0.09), new THREE.MeshStandardMaterial({ color: 0x28352f, roughness: 0.8 }));
        rib.position.set(side * 1.46, 2.0, i);
        wagon.add(rib);
      }
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.9, 2.8), new THREE.MeshStandardMaterial({ color: 0x4f6258, roughness: 0.7, metalness: 0.2 }));
    door.position.set(-1.47, 1.9, 0);
    wagon.add(door);
    const underframe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 10.8), new THREE.MeshStandardMaterial({ color: 0x202829, roughness: 0.8, metalness: 0.4 }));
    underframe.position.y = 0.62;
    wagon.add(underframe);
    for (const z of [-4.2, 4.2]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 1.7), new THREE.MeshStandardMaterial({ color: 0x1d2425, roughness: 0.8, metalness: 0.35 }));
      bogie.position.set(0, 0.48, z);
      wagon.add(bogie);
      for (const az of [-0.55, 0.55]) {
        for (const side of [-1, 1]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 14), new THREE.MeshStandardMaterial({ color: 0x15191a, roughness: 0.9 }));
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(side * 0.85, 0.42, z + az);
          wagon.add(wheel);
        }
      }
    }
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.55), new THREE.MeshStandardMaterial({ color: 0x303737, roughness: 0.5, metalness: 0.6 }));
    coupler.position.set(0, 0.92, -6.0);
    wagon.add(coupler);
    this.shuntWagon = wagon;
    this.scene.add(wagon);
  }

  setShuntWagon(visible, s = 0) {
    if (!this.shuntWagon) return;
    this.shuntWagon.visible = !!visible;
    if (!visible) return;
    const p = this.route.offsetAt(s, 0, 0, new THREE.Vector3());
    this.shuntWagon.position.copy(p);
    this.shuntWagon.quaternion.copy(basisQuaternion(this.route, s, true));
  }

  #buildAITrain() {
    const ai = new THREE.Group();
    ai.name = 'ai-train';
    ai.visible = false;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcfd8d4, roughness: 0.38, metalness: 0.15 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x7a8581, roughness: 0.68, metalness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x11232a, roughness: 0.15, metalness: 0.6 });
    for (const z of [12, 37]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.05, 3.15, 24.2), bodyMat);
      body.position.set(0, 2.5, z);
      body.castShadow = true;
      ai.add(body);
      const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8), roofMat);
      roof.scale.set(1.5, 0.28, 12.0);
      roof.position.set(0, 4.03, z);
      ai.add(roof);
      for (const side of [-1, 1]) {
        const windows = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.84, 16.5), glassMat);
        windows.position.set(side * 1.54, 3.0, z);
        ai.add(windows);
      }
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.18, 24.3), new THREE.MeshStandardMaterial({ color: 0x2c6c9c, roughness: 0.45, metalness: 0.2 }));
      stripe.position.set(0, 1.62, z);
      ai.add(stripe);
    }
    const headlight = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), new THREE.MeshBasicMaterial({ color: 0xfff2cf, toneMapped: false }));
    headlight.position.set(0.75, 2.3, 0.04);
    ai.add(headlight);
    const headlight2 = headlight.clone();
    headlight2.position.x = -0.75;
    ai.add(headlight2);
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe6bd,
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 2.25, -13);
    ai.add(beam);
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3d2f, toneMapped: false });
    for (const x of [-0.75, 0.75]) {
      const tail = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), tailMat);
      tail.position.set(x, 2.25, 49.08);
      tail.rotation.y = Math.PI;
      ai.add(tail);
    }
    this.aiHeadlightBeam = beam;
    this.aiTrainLights = 5;
    this.aiTrain = ai;
    this.aiProcedural = [...ai.children];
    this.scene.add(ai);
    this.#loadFabAiTrain();
  }

  setAITrain(visible, s = 0) {
    if (!this.aiTrain) return;
    this.aiTrain.visible = !!visible;
    if (!visible) return;
    const p = this.route.offsetAt(s, 0, 0, new THREE.Vector3());
    this.aiTrain.position.copy(p);
    this.aiTrain.quaternion.copy(basisQuaternion(this.route, s, false));
  }

  #loadFabAiTrain() {
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_emu.glb', import.meta.url).href,
      (gltf) => {
        normalizeObjectToSize(gltf.scene, { x: 3, y: 3.8, z: 55 });
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
        });
        for (const child of this.aiProcedural ?? []) child.visible = false;
        this.aiTrain.add(gltf.scene);
        this.fabAiTrain = gltf.scene;
      },
      undefined,
      () => { /* procedural AI train remains the fallback */ }
    );
  }

  #buildStations() {
    this.stationSigns = [];
    this.departureBoards = [];
    const passengerBodies = [];
    const passengerHeads = [];
    const alightBodies = [];
    const alightHeads = [];
    const seatedAgents = [];
    const luggageSpots = [];
    const tactileSpots = [];
    const seamSpots = [];
    const drainSpots = [];
    const puddleSpots = [];
    const leafSpots = [];
    const pigeonSpots = [];
    const lightConeSpots = [];
    const lightConeGeo = new THREE.ConeGeometry(1.45, 3.0, 10, 1, true);
    const lightConeMat = new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.032, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const coats = [0x2c3e50, 0x5b4636, 0x8c3f32, 0x3d4f3a, 0x6c6a5c, 0x374e63, 0x7a5a3e];
    const trousers = [0x2b3038, 0x3b3f45, 0x4a4036, 0x303a4a, 0x564b3e, 0x242b31];
    const skins = [0xc7a58a, 0xb98b6e, 0x8d5f45, 0xe0b89a, 0x9b6f52];
    const hairs = [0x1d1a17, 0x2f241c, 0x4a3526, 0x6b5641, 0x3a2e2a];
    const humanoid = buildHumanoidParts();

    for (const station of this.route.stations) {
      const group = new THREE.Group();
      group.name = `station-${station.key}`;
      this.stationGroups ??= [];
      this.stationGroups.push({ group, station });
      this.scene.add(group);

      const sStart = station.platformStart;
      const sEnd = station.platformEnd;
      if (sEnd <= sStart) continue;

      // 站台主体
      const platformMaterial = new THREE.MeshStandardMaterial({
        color: this.textures.concrete ? 0xffffff : 0x8f8b81,
        roughness: 0.94,
        metalness: 0.02,
        map: this.textures.concrete ?? null,
        normalMap: this.textures.concreteNormal ?? null,
        normalScale: new THREE.Vector2(0.5, 0.5),
      });
      this.#registerWet(platformMaterial, 0.55, 0x939393);
      this.#buildSwept(
        [
          [2.35, 0.55],
          [2.35, 1.25],
          [8.6, 1.25],
          [8.6, 0.55],
        ],
        sStart,
        sEnd,
        {
          step: 4,
          closed: true,
          uvScale: 3.2,
          material: platformMaterial,
        }
      );
      // 黄色盲道
      this.#buildSwept(
        [
          [2.42, 1.258],
          [2.95, 1.258],
        ],
        sStart,
        sEnd,
        { step: 4, material: new THREE.MeshStandardMaterial({ color: 0xd7a93f, roughness: 0.8 }) }
      );
      // 站台白色安全线
      this.#buildSwept(
        [
          [3.12, 1.259],
          [3.3, 1.259],
        ],
        sStart,
        sEnd,
        { step: 4, material: new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.85 }) }
      );
      // 盲道凸点：沿黄色盲道带布置，单次实例化
      for (let ds = 6; ds < sEnd - sStart - 6; ds += 0.62) {
        for (const lateral of [2.52, 2.69, 2.86]) {
          tactileSpots.push(this.route.offsetAt(sStart + ds, lateral, 1.263, new THREE.Vector3()));
        }
      }
      // 地砖接缝与排水沟
      for (let ds = 7; ds < sEnd - sStart - 7; ds += 3.6) {
        const p = this.route.offsetAt(sStart + ds, 5.55, 1.253, new THREE.Vector3());
        seamSpots.push({ position: p, quaternion: basisQuaternion(this.route, sStart + ds, true) });
      }
      for (let ds = 12; ds < sEnd - sStart - 12; ds += 19) {
        const p = this.route.offsetAt(sStart + ds, 2.58, 1.257, new THREE.Vector3());
        drainSpots.push({ position: p, quaternion: basisQuaternion(this.route, sStart + ds, true) });
      }
      // 雨天积水
      for (let k = 0; k < 3; k++) {
        const ps = sStart + 10 + this.rand() * Math.max(1, sEnd - sStart - 20);
        const pp = this.route.offsetAt(ps, 4.4 + this.rand() * 3.4, 1.256, new THREE.Vector3());
        puddleSpots.push({
          position: pp,
          scale: 0.55 + this.rand() * 0.9,
          rotation: this.rand() * Math.PI * 2,
        });
      }
      // 站台鸽子
      for (let k = 0; k < 7; k++) {
        const ps = sStart + 14 + this.rand() * Math.max(1, sEnd - sStart - 28);
        pigeonSpots.push({
          s: ps,
          lateral: 5.0 + this.rand() * 2.2,
          phase: this.rand() * Math.PI * 2,
          speed: 0.25 + this.rand() * 0.35,
          scale: 0.7 + this.rand() * 0.3,
          color: [0x6f7370, 0x5a5e5c, 0x8b8d88, 0x4c5150][Math.floor(this.rand() * 4)],
        });
      }
      // 秋风落叶
      for (let k = 0; k < 42; k++) {
        const ls = sStart + 4 + this.rand() * Math.max(1, sEnd - sStart - 8);
        const lp = this.route.offsetAt(ls, 2.45 + this.rand() * 6.0, 1.257, new THREE.Vector3());
        leafSpots.push({
          position: lp,
          rotation: this.rand() * Math.PI * 2,
          scale: 0.7 + this.rand() * 0.8,
          color: [0xc46a2e, 0xd69a3e, 0x9b4b2c, 0xb58436, 0x7c6b33][Math.floor(this.rand() * 5)],
        });
      }

      // 雨棚
      this.#buildSwept(
        [
          [2.55, 4.32],
          [2.55, 4.46],
          [8.75, 4.46],
          [8.75, 4.32],
        ],
        sStart + 14,
        sEnd - 6,
        {
          step: 4,
          uvScale: 2.6,
          material: new THREE.MeshStandardMaterial({
            color: this.textures.roofMetal ? 0xffffff : 0x55686b,
            roughness: 0.55,
            metalness: 0.3,
            map: this.textures.roofMetal ?? null,
            normalMap: this.textures.roofMetalNormal ?? null,
            normalScale: new THREE.Vector2(0.8, 0.8),
          }),
          castShadow: true,
          tag: 'canopy',
        }
      );
      this.#buildSwept(
        [
          [2.55, 4.28],
          [2.55, 4.32],
          [8.75, 4.32],
          [8.75, 4.28],
        ],
        sStart + 14,
        sEnd - 6,
        { step: 4, tag: 'canopy', material: new THREE.MeshStandardMaterial({ color: 0xb4ad9d, roughness: 0.9 }) }
      );
      // 雨棚白色檐口与蓝色腰线
      this.#buildSwept(
        [
          [2.52, 4.15],
          [2.52, 4.47],
        ],
        sStart + 14,
        sEnd - 6,
        { step: 4, tag: 'canopy', material: new THREE.MeshStandardMaterial({ color: 0xe9e5d8, roughness: 0.75 }) }
      );
      this.#buildSwept(
        [
          [2.5, 4.02],
          [2.5, 4.15],
        ],
        sStart + 14,
        sEnd - 6,
        { step: 4, tag: 'canopy', material: new THREE.MeshStandardMaterial({ color: 0x2c6c9c, roughness: 0.6 }) }
      );

      // 雨棚排水沟与落水管
      this.#buildSwept(
        [
          [8.64, 4.18],
          [8.82, 4.18],
          [8.82, 4.06],
          [8.64, 4.06],
        ],
        sStart + 14,
        sEnd - 6,
        { step: 4, closed: false, tag: 'canopy', material: new THREE.MeshStandardMaterial({ color: 0x3a4242, roughness: 0.55, metalness: 0.4 }) }
      );
      this.canopyGutters = (this.canopyGutters ?? 0) + 1;
      for (const ds of [17, Math.max(18, sEnd - sStart - 10)]) {
        const dp = this.route.offsetAt(sStart + ds, 8.69, 1.25, new THREE.Vector3());
        const downpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.95, 6), new THREE.MeshStandardMaterial({ color: 0x4a5252, roughness: 0.5, metalness: 0.45 }));
        downpipe.position.set(dp.x, dp.y + 1.48, dp.z);
        group.add(downpipe);
        this.downpipes = (this.downpipes ?? 0) + 1;
      }

      // 雨棚底部暖光灯带
      this.#buildSwept(
        [
          [5.52, 4.015],
          [5.72, 4.015],
        ],
        sStart + 14,
        sEnd - 6,
        { step: 4, tag: 'canopy', material: new THREE.MeshBasicMaterial({ color: 0xffe3b0, toneMapped: false }) }
      );
      this.canopyLights = (this.canopyLights ?? 0) + 1;

      // 雨棚立柱与站台灯
      const poleGeo = new THREE.CylinderGeometry(0.09, 0.1, 3.1, 7);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x4c5555, roughness: 0.5, metalness: 0.4 });
      const lampGeo = new THREE.SphereGeometry(0.14, 8, 6);
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xffdfa2 });
      let postIndex = 0;
      for (let s = sStart + 20; s < sEnd - 8; s += 17) {
        const p = this.route.offsetAt(s, 6.7, 0, new THREE.Vector3());
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(p.x, p.y + 1.25 + 1.55, p.z);
        group.add(pole);
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(p.x, p.y + 1.25 + 3.18, p.z);
        group.add(lamp);
        lightConeSpots.push(new THREE.Vector3(p.x, p.y + 1.25 + 3.18 - 1.5, p.z));
        if (postIndex === 1) {
          const light = new THREE.PointLight(0xffd8a0, 12, 16, 2);
          light.position.set(p.x, p.y + 3.8, p.z);
          group.add(light);
        }
        postIndex++;
      }

      // 站名牌
      for (const offset of [24, 92]) {
        const s = station.stopS - offset;
        const tex = stationSignTexture(station.name, station.en);
        const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.12), mat);
        const p = this.route.offsetAt(s, 6.2, 3.42, new THREE.Vector3());
        const signQ = basisQuaternion(this.route, s, false);
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(signQ);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(4.74, 1.3, 0.06),
          new THREE.MeshStandardMaterial({ color: 0x2c3436, roughness: 0.55, metalness: 0.45 })
        );
        frame.position.copy(p).addScaledVector(normal, -0.045);
        frame.quaternion.copy(signQ);
        frame.castShadow = true;
        group.add(frame);
        sign.position.copy(p).addScaledVector(normal, 0.015);
        sign.quaternion.copy(signQ);
        group.add(sign);
        this.stationSigns.push(sign);
        this.stationSignFrames ??= [];
        this.stationSignFrames.push(frame);
        this.stationSignBrackets ??= [];
        const bracketMat = new THREE.MeshStandardMaterial({ color: 0x3a4142, roughness: 0.55, metalness: 0.4 });
        const signRight = new THREE.Vector3(1, 0, 0).applyQuaternion(signQ);
        for (const offset of [-1.7, 1.7]) {
          const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 6), bracketMat);
          bracket.position.copy(p).addScaledVector(normal, -0.03).addScaledVector(signRight, offset);
          bracket.position.y += 1.0;
          group.add(bracket);
          this.stationSignBrackets.push(bracket);
        }
      }

      // 候车信息屏
      {
        const boardCanvas = document.createElement('canvas');
        boardCanvas.width = 720; boardCanvas.height = 260;
        const boardCtx = boardCanvas.getContext('2d');
        const boardTex = new THREE.CanvasTexture(boardCanvas);
        boardTex.colorSpace = THREE.SRGBColorSpace;
        boardTex.anisotropy = 4;
        const board = new THREE.Group();
        const bS = station.stopS - 10;
        const bp = this.route.offsetAt(bS, 5.1, 3.28, new THREE.Vector3());
        board.position.copy(bp);
        board.quaternion.copy(basisQuaternion(this.route, bS, false));
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.83, 1.04, 0.09), new THREE.MeshStandardMaterial({ color: 0x101719, roughness: 0.45, metalness: 0.45 }));
        frame.castShadow = true;
        board.add(frame);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 0.9), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
        screen.position.z = 0.052;
        board.add(screen);
        for (const hx of [-0.9, 0.9]) {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x2b3435, roughness: 0.55, metalness: 0.4 }));
          rod.position.set(hx, 1.07, 0);
          board.add(rod);
        }
        group.add(board);
        const boardState = {
          ctx: boardCtx, texture: boardTex, lastSecond: -1,
          stationName: station.name, nextName: this.route.stations[(station.index + 1) % this.route.stations.length].name,
        };
        this.departureBoards.push(boardState);
        this.#drawDepartureBoard(boardState);
      }

      // 候车座椅
      for (const bS of [station.stopS - 30, station.stopS - 58, station.stopS - 98]) {
        const bench = new THREE.Group();
        const wood = new THREE.MeshStandardMaterial({ color: 0x6d4a30, roughness: 0.72, metalness: 0.04 });
        const metal = new THREE.MeshStandardMaterial({ color: 0x3d4748, roughness: 0.55, metalness: 0.38 });
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 1.9), wood);
        seat.position.y = 0.62;
        seat.castShadow = true;
        bench.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 1.9), wood);
        back.position.set(0.28, 0.94, 0);
        bench.add(back);
        for (const z of [-0.72, 0.72]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.08), metal);
          leg.position.set(0, 0.31, z);
          bench.add(leg);
        }
        for (const z of [-0.88, 0.88]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.07), metal);
          arm.position.set(0, 0.94, z);
          arm.castShadow = true;
          bench.add(arm);
          const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), metal);
          armPost.position.set(0.23, 0.79, z);
          bench.add(armPost);
          this.benchArmrests = (this.benchArmrests ?? 0) + 1;
        }
        const bpos = this.route.offsetAt(bS, 6.75, 1.25, new THREE.Vector3());
        bench.position.copy(bpos);
        bench.quaternion.copy(basisQuaternion(this.route, bS, true));
        group.add(bench);
        for (const dz of [-0.46, 0.46]) {
          const sp = this.route.offsetAt(bS + dz, 6.75, 1.25, new THREE.Vector3());
          const coat = coats[Math.floor(this.rand() * coats.length)];
          seatedAgents.push({
            position: sp,
            phase: this.rand() * Math.PI * 2,
            scale: 0.92 + this.rand() * 0.14,
            coat,
            trousers: trousers[Math.floor(this.rand() * trousers.length)],
            skin: skins[Math.floor(this.rand() * skins.length)],
            hair: hairs[Math.floor(this.rand() * hairs.length)],
            buildX: 0.9 + this.rand() * 0.22,
            buildZ: 0.9 + this.rand() * 0.16,
          });
        }
      }

      // 行李：小型拉杆箱与手提包
      for (let k = 0; k < 3; k++) {
        const ls = station.stopS - 18 - this.rand() * 70;
        const lp = this.route.offsetAt(ls, 4.4 + this.rand() * 1.5, 1.25, new THREE.Vector3());
        luggageSpots.push({
          position: lp,
          rotation: this.rand() * Math.PI * 2,
          scale: 0.8 + this.rand() * 0.45,
          color: [0x2b3038, 0x5a3a2e, 0x3b4b57, 0x6b5a3f, 0x343a36][Math.floor(this.rand() * 5)],
        });
      }

      // 自动售货机与垃圾桶
      {
        const vs = station.stopS - 72;
        const vp = this.route.offsetAt(vs, 8.05, 1.25, new THREE.Vector3());
        const machine = new THREE.Group();        const shell = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.72, 0.78), new THREE.MeshStandardMaterial({ color: 0xd9d7ce, roughness: 0.5, metalness: 0.18 }));
        shell.position.y = 0.86;
        shell.castShadow = true;
        machine.add(shell);
        const vendCanvas = document.createElement('canvas');
        vendCanvas.width = 256;
        vendCanvas.height = 384;
        const vctx = vendCanvas.getContext('2d');
        vctx.fillStyle = '#10191b';
        vctx.fillRect(0, 0, 256, 384);
        vctx.fillStyle = '#7fd3c9';
        vctx.font = 'bold 22px sans-serif';
        vctx.fillText('AKIYAMA', 18, 36);
        vctx.font = '12px sans-serif';
        vctx.fillText('DRINKS · 冷饮', 18, 57);
        const canColors = ['#d86b45', '#e0b84e', '#4f8f71', '#6e9fc9', '#c76b8a', '#d9d3bf'];
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 4; col++) {
            vctx.fillStyle = canColors[(row * 4 + col) % canColors.length];
            vctx.fillRect(18 + col * 56, 82 + row * 62, 28, 42);
            vctx.fillStyle = 'rgba(255,255,255,0.65)';
            vctx.fillRect(22 + col * 56, 88 + row * 62, 4, 30);
            vctx.fillStyle = '#354346';
            vctx.fillRect(18 + col * 56, 128 + row * 62, 28, 8);
          }
        }
        vctx.strokeStyle = 'rgba(127,211,201,0.45)';
        vctx.strokeRect(8, 8, 240, 368);
        const vendTex = new THREE.CanvasTexture(vendCanvas);
        vendTex.colorSpace = THREE.SRGBColorSpace;
        const front = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.25), new THREE.MeshBasicMaterial({ map: vendTex, toneMapped: false }));
        front.position.set(-0.365, 0.92, 0);
        front.rotation.y = -Math.PI / 2;
        machine.add(front);
        const vendGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          color: 0x9fe0da,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }));
        vendGlow.scale.set(1.1, 1.9, 1);
        vendGlow.position.set(-0.43, 0.9, 0);
        machine.add(vendGlow);
        this.vendingMachines = (this.vendingMachines ?? 0) + 1;
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.42), new THREE.MeshStandardMaterial({ color: 0x202a2b, roughness: 0.6 }));
        slot.position.set(-0.39, 0.38, 0);
        machine.add(slot);
        machine.position.copy(vp);
        machine.quaternion.copy(basisQuaternion(this.route, vs, true));
        group.add(machine);
        this.proceduralVending ??= [];
        this.proceduralVending.push(machine);
        const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0x374240, roughness: 0.75, metalness: 0.25 }));
        const binP = this.route.offsetAt(station.stopS - 48, 7.7, 1.25, new THREE.Vector3());
        bin.position.copy(binP);
        bin.position.y += 0.36;
        group.add(bin);
        const binLid = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x232d2c, roughness: 0.6, metalness: 0.3 }));
        binLid.position.copy(bin.position);
        binLid.position.y += 0.38;
        group.add(binLid);
        const binSlot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.1), new THREE.MeshStandardMaterial({ color: 0x0b0f10, roughness: 0.9 }));
        binSlot.position.copy(binLid.position);
        binSlot.position.y += 0.035;
        group.add(binSlot);
        this.proceduralBins ??= [];
        this.proceduralBins.push(bin, binLid, binSlot);
        this.binLids = (this.binLids ?? 0) + 1;
      }

      // 雨棚横梁
      for (let sBeam = sStart + 20; sBeam < sEnd - 8; sBeam += 17) {
        const p = this.route.offsetAt(sBeam, 5.65, 4.08, new THREE.Vector3());
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.09, 0.11), new THREE.MeshStandardMaterial({ color: 0x596263, roughness: 0.55, metalness: 0.38 }));
        beam.position.copy(p);
        beam.quaternion.copy(basisQuaternion(this.route, sBeam, true));
        group.add(beam);
      }

      // 站房
      const sBuilding = station.stopS - 46;
      const buildingP = this.route.offsetAt(sBuilding, 22, -1.0, new THREE.Vector3());
      const building = new THREE.Group();
      const wallSource = this.textures.fabWallA ?? this.textures.concrete;
      const buildingMap = wallSource ? wallSource.clone() : null;
      if (buildingMap) {
        buildingMap.wrapS = buildingMap.wrapT = THREE.MirroredRepeatWrapping;
        buildingMap.repeat.set(5, 3);
        buildingMap.needsUpdate = true;
      }
      const buildingNormal = this.textures.concreteNormal
        ? this.textures.concreteNormal.clone()
        : null;
      if (buildingNormal) {
        buildingNormal.wrapS = buildingNormal.wrapT = THREE.MirroredRepeatWrapping;
        buildingNormal.repeat.set(5, 3);
        buildingNormal.needsUpdate = true;
      }
      const bMat = new THREE.MeshStandardMaterial({
        color: buildingMap ? 0xe8ddcb : 0xd7d0c1,
        roughness: 0.88,
        map: buildingMap,
        normalMap: buildingNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
      });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x6e5a44, roughness: 0.8 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(15, 5.2, 7.5), bMat);
      base.position.y = 2.6;
      base.castShadow = true;
      base.receiveShadow = true;
      building.add(base);
      const band = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.5, 7.7), bandMat);
      band.position.y = 1.25;
      building.add(band);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), new THREE.MeshStandardMaterial({ color: 0x4c4036, roughness: 0.85 }));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(11.8, 2.5, 6.2);
      roof.position.y = 6.4;
      roof.castShadow = true;
      building.add(roof);
      const winMat = new THREE.MeshBasicMaterial({ color: 0xffd78f });
      const coolWinMat = new THREE.MeshBasicMaterial({ color: 0xd8e8ff });
      const winFrameMat = new THREE.MeshBasicMaterial({ color: 0x252b29 });
      this.buildingWindows = this.buildingWindows ?? 0;
      for (let k = -3; k <= 3; k++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), k % 3 === 0 ? coolWinMat : winMat);
        win.position.set(k * 1.9, 3.0, 3.77);
        const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.68), winFrameMat);
        frame.position.copy(win.position);
        frame.translateZ(-0.012);
        building.add(frame);
        building.add(win);
        const win2 = win.clone();
        win2.rotation.y = Math.PI;
        win2.position.z = -3.77;
        const frame2 = frame.clone();
        frame2.rotation.y = Math.PI;
        frame2.position.z = -3.77;
        frame2.translateZ(-0.012);
        building.add(frame2);
        building.add(win2);
        this.buildingWindows += 2;
      }
      for (const side of [-1, 1]) {
        for (let k = -1; k <= 1; k++) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), k === 1 ? coolWinMat : winMat);
          win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          win.position.set(side * 7.52, 3.0, k * 2.2);
          const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.58), winFrameMat);
          frame.rotation.copy(win.rotation);
          frame.position.copy(win.position);
          frame.translateZ(-0.012);
          building.add(frame);
          building.add(win);
          this.buildingWindows++;
        }
      }
      // 站房立面：站名牌与窗檐（模块化站房部件）
      {
        const plaqueCanvas = document.createElement('canvas');
        plaqueCanvas.width = 512;
        plaqueCanvas.height = 128;
        const pctx = plaqueCanvas.getContext('2d');
        pctx.fillStyle = '#172326';
        pctx.fillRect(0, 0, 512, 128);
        pctx.strokeStyle = '#d8a94a';
        pctx.lineWidth = 4;
        pctx.strokeRect(5, 5, 502, 118);
        pctx.fillStyle = '#f4e8d2';
        pctx.textAlign = 'center';
        pctx.font = 'bold 46px serif';
        pctx.fillText(station.name, 256, 62);
        pctx.fillStyle = '#d8a94a';
        pctx.font = 'bold 22px sans-serif';
        pctx.fillText(station.en, 256, 96);
        const plaqueTexture = new THREE.CanvasTexture(plaqueCanvas);
        plaqueTexture.colorSpace = THREE.SRGBColorSpace;
        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(1.9, 0.48),
          new THREE.MeshBasicMaterial({ map: plaqueTexture, toneMapped: false })
        );
        plaque.position.set(0, 3.52, 3.82);
        building.add(plaque);
        this.stationPlaques ??= [];
        this.stationPlaques.push(plaque);
        const accents = [0x2c6c9c, 0xa75c38, 0x4c7a63, 0x7b5b8e, 0x9a7d3e, 0x3f6f78];
        const awningParts = [];
        for (let k = -3; k <= 3; k++) {
          const awning = new THREE.BoxGeometry(1.42, 0.06, 0.42);
          awning.translate(k * 1.9, 3.86, 3.95);
          awningParts.push(awning);
        }
        const awningMesh = new THREE.Mesh(
          mergeGeometries(awningParts),
          new THREE.MeshStandardMaterial({ color: accents[station.index % accents.length], roughness: 0.62, metalness: 0.15 })
        );
        awningMesh.castShadow = true;
        building.add(awningMesh);
        this.stationAwningCount = (this.stationAwningCount ?? 0) + 7;
      }
      // 站台自行车架
      {
        const rackMat = new THREE.MeshStandardMaterial({ color: 0x596466, roughness: 0.5, metalness: 0.55 });
        this.bikeRacks = this.bikeRacks ?? 0;
        for (let k = 0; k < 3; k++) {
          const rs = station.stopS - 34 - k * 5.2;
          const rp = this.route.offsetAt(rs, 8.15, 1.25, new THREE.Vector3());
          const rackGroup = new THREE.Group();
          rackGroup.position.copy(rp);
          rackGroup.quaternion.copy(basisQuaternion(this.route, rs, false));
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 6, 14, Math.PI), rackMat);
          hoop.position.y = 0.52;
          hoop.rotation.z = Math.PI;
          rackGroup.add(hoop);
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.1), rackMat);
          base.position.y = 0.06;
          rackGroup.add(base);
          if (k === 0) {
            const bike = new THREE.Group();
            const wheelGeo = new THREE.TorusGeometry(0.32, 0.022, 6, 16);
            for (const z of [-0.55, 0.55]) {
              const wheel = new THREE.Mesh(wheelGeo, rackMat);
              wheel.rotation.y = Math.PI / 2;
              wheel.position.set(0, 0.36, z);
              bike.add(wheel);
            }
            const tubeMat = new THREE.MeshStandardMaterial({ color: 0x3f5b66, roughness: 0.45, metalness: 0.5 });
            for (const [x, y, z, sx, sy, sz] of [
              [0, 0.68, 0, 0.035, 0.035, 0.7],
              [0, 0.52, 0.3, 0.035, 0.32, 0.035],
              [0, 0.52, -0.3, 0.035, 0.32, 0.035],
            ]) {
              const tube = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), tubeMat);
              tube.position.set(x, y, z);
              bike.add(tube);
            }
            bike.position.set(0, 0, 0);
            rackGroup.add(bike);
            this.proceduralBikes ??= [];
            this.proceduralBikes.push(bike);
            this.bicycles = (this.bicycles ?? 0) + 1;
          }
          group.add(rackGroup);
          this.bikeRacks += 1;
        }
      }

      // 站台玻璃挡风屏
      {
        const glassMat = new THREE.MeshStandardMaterial({ color: 0xa9c7c5, roughness: 0.12, metalness: 0.18, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x465253, roughness: 0.5, metalness: 0.45 });
        this.windscreens = this.windscreens ?? 0;
        for (const offset of [18, 46, 74]) {
          const ws = station.stopS - offset;
          const wp = this.route.offsetAt(ws, 7.75, 1.25, new THREE.Vector3());
          const wq = basisQuaternion(this.route, ws, true);
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.35), glassMat);
          panel.position.set(wp.x, wp.y + 1.95, wp.z);
          panel.quaternion.copy(wq);
          group.add(panel);
          for (const x of [-1.42, 1.42]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.55, 0.07), frameMat);
            post.position.set(wp.x + x * Math.cos(wq.y), wp.y + 1.95, wp.z - x * Math.sin(wq.y));
            group.add(post);
          }
          const rail = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.06, 0.06), frameMat);
          rail.position.set(wp.x, wp.y + 2.64, wp.z);
          rail.quaternion.copy(wq);
          group.add(rail);
          this.windscreens += 1;
        }
      }

      // 站房入口
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.45, 0.1), new THREE.MeshStandardMaterial({ color: 0x2a3230, roughness: 0.55, metalness: 0.35 }));
      doorFrame.position.set(0, 1.28, 3.79);
      building.add(doorFrame);
      const doorGlass = new THREE.MeshBasicMaterial({ color: 0x8fb6b5, transparent: true, opacity: 0.62, toneMapped: false });
      for (const x of [-0.41, 0.41]) {
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 2.15), doorGlass);
        leaf.position.set(x, 1.25, 3.85);
        building.add(leaf);
      }
      const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 1.3), new THREE.MeshStandardMaterial({ color: 0x3e4a4b, roughness: 0.6, metalness: 0.3 }));
      entranceCanopy.position.set(0, 2.82, 4.18);
      entranceCanopy.castShadow = true;
      building.add(entranceCanopy);
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.16, 0.72), new THREE.MeshStandardMaterial({ color: 0xb7b1a4, roughness: 0.9 }));
      step.position.set(0, 0.08, 4.05);
      building.add(step);
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x5d4b37, roughness: 0.52, metalness: 0.22 });
      for (const x of [-0.94, 0.94]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.62, 0.14), trimMat);
        jamb.position.set(x, 1.31, 3.83);
        building.add(jamb);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.15), trimMat);
      lintel.position.set(0, 2.62, 3.83);
      building.add(lintel);
      this.stationDoorTrimCount = (this.stationDoorTrimCount ?? 0) + 3;
      const lampHousing = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.16, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x2d3534, roughness: 0.5, metalness: 0.3 })
      );
      lampHousing.position.set(0, 3.12, 4.02);
      building.add(lampHousing);
      const lampBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd79a, toneMapped: false })
      );
      lampBulb.position.set(0, 3.03, 4.06);
      building.add(lampBulb);
      const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xffd79a, transparent: true, opacity: 0.5, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      lampGlow.scale.set(0.75, 0.55, 1);
      lampGlow.position.set(0, 3.03, 4.08);
      building.add(lampGlow);
      this.stationEntranceLampCount = (this.stationEntranceLampCount ?? 0) + 1;
      const gutter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 0.08), new THREE.MeshStandardMaterial({ color: 0x3a4242, roughness: 0.55, metalness: 0.35 }));
      gutter.position.set(0, 2.86, 4.85);
      building.add(gutter);
      const downpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 7), new THREE.MeshStandardMaterial({ color: 0x4a5252, roughness: 0.5, metalness: 0.4 }));
      downpipe.position.set(1.08, 1.55, 4.85);
      building.add(downpipe);
      this.stationCanopyTrimCount = (this.stationCanopyTrimCount ?? 0) + 1;
      this.buildingDoors = (this.buildingDoors ?? 0) + 1;

      building.position.copy(buildingP);
      const bq = basisQuaternion(this.route, sBuilding, false);
      building.quaternion.copy(bq);
      building.rotateY(Math.PI / 2);
      group.add(building);
      this.stationBuildings ??= [];
      this.stationBuildings.push(building);

      // 停车标
      const stopTexture = stopMarkerTexture();
      const stopMat = new THREE.MeshBasicMaterial({ map: stopTexture, side: THREE.DoubleSide, toneMapped: false });
      const stopSign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.94), stopMat);
      const stopP = this.route.offsetAt(station.stopS, 3.05, 1.62, new THREE.Vector3());
      stopSign.position.copy(stopP);
      stopSign.quaternion.copy(basisQuaternion(this.route, station.stopS, false));
      group.add(stopSign);
      const stopPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6),
        new THREE.MeshStandardMaterial({ color: 0x5b5b55 })
      );
      stopPost.position.set(stopP.x, stopP.y - 0.55, stopP.z);
      group.add(stopPost);

      // 站台座椅
      const benchMat = new THREE.MeshStandardMaterial({ color: 0x334b50, roughness: 0.8 });
      for (let k = 0; k < 3; k++) {
        const s = station.stopS - 30 - k * 26;
        const p = this.route.offsetAt(s, 7.35, 1.25, new THREE.Vector3());
        const bench = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.42), benchMat);
        seat.position.y = 0.44;
        bench.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.06), benchMat);
        back.position.set(0, 0.66, 0.2);
        bench.add(back);
        const legs = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.3), new THREE.MeshStandardMaterial({ color: 0x2a2d2c }));
        legs.position.y = 0.2;
        bench.add(legs);
        bench.position.copy(p);
        bench.quaternion.copy(basisQuaternion(this.route, s, false));
        bench.rotateY(-Math.PI / 2);
        group.add(bench);
        this.extraBenches ??= [];
        this.extraBenches.push(seat, back, legs);
      }

      // 站台海报灯箱
      const posterTex = station.index % 2 === 0 ? this.textures.posterA : this.textures.posterB;
      if (posterTex) {
        const sBoard = station.stopS + 4;
        const board = new THREE.Group();
        const bp = this.route.offsetAt(sBoard, 7.55, 1.25, new THREE.Vector3());
        board.position.copy(bp);
        board.quaternion.copy(basisQuaternion(this.route, sBoard, false));
        board.rotateY(Math.PI / 2);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x252b2c, roughness: 0.6, metalness: 0.25 });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.12, 0.1), frameMat);
        frame.position.y = 1.06;
        frame.castShadow = true;
        board.add(frame);
        const poster = new THREE.Mesh(
          new THREE.PlaneGeometry(1.28, 1.92),
          new THREE.MeshStandardMaterial({
            map: posterTex,
            roughness: 0.72,
            metalness: 0.02,
            emissive: 0x3a2412,
            emissiveIntensity: 0.32,
          })
        );
        poster.position.set(0, 1.06, 0.061);
        board.add(poster);
        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(1.3, 0.16),
          new THREE.MeshBasicMaterial({ map: posterPlaqueTexture(), toneMapped: false })
        );
        plaque.position.set(0, 2.2, 0.061);
        board.add(plaque);
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.055, 1.1, 6),
            new THREE.MeshStandardMaterial({ color: 0x3d4343, roughness: 0.65, metalness: 0.3 })
          );
          post.position.set(side * 0.62, 0.55, 0);
          board.add(post);
        }
        group.add(board);
      }

      // 站台线路图海报
      {
        const mapCanvas = document.createElement('canvas');
        mapCanvas.width = 1024;
        mapCanvas.height = 512;
        const mctx = mapCanvas.getContext('2d');
        mctx.fillStyle = '#101a1d';
        mctx.fillRect(0, 0, 1024, 512);
        mctx.fillStyle = '#e8c57a';
        mctx.font = 'bold 30px sans-serif';
        mctx.fillText('秋山线  AKIYAMA LINE', 52, 62);
        mctx.fillStyle = '#8fa3a4';
        mctx.font = '18px sans-serif';
        mctx.fillText('ROUTE MAP · 6 STATIONS', 52, 92);
        const stations = this.route.stations;
        const x0 = 102, x1 = 922;
        const y = 256;
        mctx.strokeStyle = '#d7a93f';
        mctx.lineWidth = 12;
        mctx.lineCap = 'round';
        mctx.beginPath();
        mctx.moveTo(x0, y);
        mctx.lineTo(x1, y);
        mctx.stroke();
        stations.forEach((st, index) => {
          const x = x0 + (x1 - x0) * (index / Math.max(1, stations.length - 1));
          const current = index === station.index;
          mctx.beginPath();
          mctx.arc(x, y, current ? 17 : 11, 0, Math.PI * 2);
          mctx.fillStyle = current ? '#fff4d8' : '#d7a93f';
          mctx.fill();
          if (current) {
            mctx.strokeStyle = '#fff4d8';
            mctx.lineWidth = 4;
            mctx.beginPath();
            mctx.arc(x, y, 27, 0, Math.PI * 2);
            mctx.stroke();
          }
          mctx.fillStyle = current ? '#fff4d8' : '#9fb0b0';
          mctx.font = current ? 'bold 20px sans-serif' : '17px sans-serif';
          mctx.textAlign = 'center';
          mctx.fillText(st.name, x, y + 62);
        });
        mctx.textAlign = 'left';
        mctx.fillStyle = '#6d7d7d';
        mctx.font = '16px sans-serif';
        mctx.fillText('准点 · 平稳 · 每一次停靠', 52, 460);
        const mapTex = new THREE.CanvasTexture(mapCanvas);
        mapTex.colorSpace = THREE.SRGBColorSpace;
        mapTex.anisotropy = 4;
        const mapGroup = new THREE.Group();
        const mapS = station.stopS - 26;
        const mapP = this.route.offsetAt(mapS, 7.85, 1.25, new THREE.Vector3());
        mapGroup.position.copy(mapP);
        mapGroup.quaternion.copy(basisQuaternion(this.route, mapS, false));
        const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.3, 0.07), new THREE.MeshStandardMaterial({ color: 0x293234, roughness: 0.55, metalness: 0.4 }));
        mapFrame.position.y = 2.55;
        mapFrame.castShadow = true;
        mapGroup.add(mapFrame);
        const mapFace = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 1.16), new THREE.MeshBasicMaterial({ map: mapTex, toneMapped: false }));
        mapFace.position.set(0, 2.55, 0.04);
        mapGroup.add(mapFace);
        const mapGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          color: 0x8fd6cf,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }));
        mapGlow.scale.set(3.2, 1.8, 1);
        mapGlow.position.set(0, 2.55, -0.04);
        mapGroup.add(mapGlow);
        this.routeMapGlows = (this.routeMapGlows ?? 0) + 1;
        for (const x of [-1.1, 1.1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 6), new THREE.MeshStandardMaterial({ color: 0x3b4445, roughness: 0.55, metalness: 0.4 }));
          post.position.set(x, 1.3, 0);
          mapGroup.add(post);
        }
        group.add(mapGroup);
        this.routeMapPosters = (this.routeMapPosters ?? 0) + 1;
      }

      // 站台编号牌
      {
        const numberCanvas = document.createElement('canvas');
        numberCanvas.width = 256;
        numberCanvas.height = 256;
        const nctx = numberCanvas.getContext('2d');
        nctx.fillStyle = '#172326';
        nctx.fillRect(0, 0, 256, 256);
        nctx.strokeStyle = '#d7a93f';
        nctx.lineWidth = 8;
        nctx.strokeRect(12, 12, 232, 232);
        nctx.fillStyle = '#f1e6ce';
        nctx.font = 'bold 132px sans-serif';
        nctx.textAlign = 'center';
        nctx.fillText('1', 128, 168);
        nctx.font = 'bold 20px sans-serif';
        nctx.fillStyle = '#9fb0b0';
        nctx.fillText('PLATFORM', 128, 214);
        const numberTex = new THREE.CanvasTexture(numberCanvas);
        numberTex.colorSpace = THREE.SRGBColorSpace;
        const numberGroup = new THREE.Group();
        const numberS = station.stopS - 42;
        const numberP = this.route.offsetAt(numberS, 6.35, 3.0, new THREE.Vector3());
        numberGroup.position.copy(numberP);
        numberGroup.quaternion.copy(basisQuaternion(this.route, numberS, false));
        const numberFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.06), new THREE.MeshStandardMaterial({ color: 0x293234, roughness: 0.55, metalness: 0.4 }));
        numberGroup.add(numberFrame);
        const numberFace = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), new THREE.MeshBasicMaterial({ map: numberTex, toneMapped: false }));
        numberFace.position.z = 0.035;
        numberGroup.add(numberFace);
        for (const x of [-0.32, 0.32]) {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0x3b4445, metalness: 0.4, roughness: 0.55 }));
          rod.position.set(x, -0.75, 0);
          numberGroup.add(rod);
        }
        group.add(numberGroup);
        this.platformNumberSigns = (this.platformNumberSigns ?? 0) + 1;
      }

      // 站台时钟
      {
        const clockCanvas = document.createElement('canvas');
        clockCanvas.width = 256; clockCanvas.height = 256;
        const clockCtx = clockCanvas.getContext('2d');
        const clockTex = new THREE.CanvasTexture(clockCanvas);
        clockTex.colorSpace = THREE.SRGBColorSpace;
        const clockMat = new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false, side: THREE.DoubleSide });
        const clockGroup = new THREE.Group();
        const cp = this.route.offsetAt(station.stopS - 38, 7.25, 1.25, new THREE.Vector3());
        clockGroup.position.copy(cp);
        clockGroup.quaternion.copy(basisQuaternion(this.route, station.stopS - 38, false));
        const clockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x464d4d, roughness: 0.6, metalness: 0.35 }));
        clockPole.position.y = 1.3;
        clockGroup.add(clockPole);
        const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.32, 40), clockMat);
        clockFace.position.y = 2.55;
        clockGroup.add(clockFace);
        const clockRing = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.018, 8, 40), new THREE.MeshStandardMaterial({ color: 0x2a3030, roughness: 0.6, metalness: 0.3 }));
        clockRing.position.y = 2.55;
        clockGroup.add(clockRing);
        const clockHalo = new THREE.Mesh(
          new THREE.CircleGeometry(0.42, 24),
          new THREE.MeshBasicMaterial({ color: 0xffd79a, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })
        );
        clockHalo.position.set(0, 2.55, -0.035);
        clockGroup.add(clockHalo);
        this.clockHalos = (this.clockHalos ?? 0) + 1;
        group.add(clockGroup);
        this.stationClocks ??= [];
        this.stationClocks.push({ ctx: clockCtx, texture: clockTex, lastSecond: -1 });
      }

      // 候车乘客
      const nPassengers = 14 + Math.floor(this.rand() * 8);
      for (let k = 0; k < nPassengers; k++) {
        const s = station.stopS - 12 - this.rand() * 86;
        const lateral = 3.75 + this.rand() * 3.3;
        const p = this.route.offsetAt(s, lateral, 1.25, new THREE.Vector3());
        const bodyPos = new THREE.Vector3(p.x, p.y + 0.5, p.z);
        const headPos = new THREE.Vector3(p.x, p.y + 1.12, p.z);
        const phase = this.rand() * Math.PI * 2;
        const scale = 0.92 + this.rand() * 0.14;
        const coat = coats[Math.floor(this.rand() * coats.length)];
        passengerBodies.push({
          position: bodyPos,
          color: coat,
          coat,
          trousers: trousers[Math.floor(this.rand() * trousers.length)],
          skin: skins[Math.floor(this.rand() * skins.length)],
          hair: hairs[Math.floor(this.rand() * hairs.length)],
          buildX: 0.9 + this.rand() * 0.22,
          buildZ: 0.9 + this.rand() * 0.16,
          scale,
          s,
          lateral,
          phase,
          stationIndex: station.index,
          boardEligible: this.rand() < 0.55,
          umbrella: this.rand() < 0.66,
          umbrellaColor: [0x1b2b36, 0x2f3540, 0x4b2e2b, 0x24363a, 0x4a4033][Math.floor(this.rand() * 5)],
          backpack: this.rand() < 0.38,
          backpackColor: [0x2c3b4a, 0x4b3c2d, 0x39453a, 0x5a3a35, 0x30343a][Math.floor(this.rand() * 5)],
          hat: this.rand() < 0.22,
          hatColor: [0x26333d, 0x4a3a2d, 0x5c2f2b, 0x2e4436, 0x3d3a45][Math.floor(this.rand() * 5)],
          phone: this.rand() < 0.3,
        });
        passengerHeads.push({ position: headPos, scale, s, lateral, phase });
      }

      // 下车乘客：到站开门后从车门走向站台深处。
      for (let k = 0; k < 10; k++) {
        const startS = station.stopS - 1.5 - this.rand() * 4;
        const lateral = 2.55;
        const phase = this.rand() * Math.PI * 2;
        const scale = 0.92 + this.rand() * 0.14;
        const coat = coats[Math.floor(this.rand() * coats.length)];
        alightBodies.push({
          startS,
          s: startS,
          lateral,
          phase,
          scale,
          stationIndex: station.index,
          active: false,
          t: 0,
          color: coat,
          coat,
          trousers: trousers[Math.floor(this.rand() * trousers.length)],
          skin: skins[Math.floor(this.rand() * skins.length)],
          hair: hairs[Math.floor(this.rand() * hairs.length)],
          buildX: 0.9 + this.rand() * 0.22,
          buildZ: 0.9 + this.rand() * 0.16,
        });
        alightHeads.push({ phase });
      }
    }

    if (tactileSpots.length) {
      const dotGeo = new THREE.CylinderGeometry(0.027, 0.031, 0.012, 6);
      const dotMat = new THREE.MeshStandardMaterial({ color: 0xf0c14f, roughness: 0.78 });
      const dots = new THREE.InstancedMesh(dotGeo, dotMat, tactileSpots.length);
      dots.frustumCulled = false;
      dots.castShadow = false;
      tactileSpots.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        dots.setMatrixAt(i, dummy.matrix);
      });
      this.tactileDotsMesh = dots;
      this.scene.add(dots);
    }

    if (seamSpots.length) {
      const seamGeo = new THREE.BoxGeometry(5.9, 0.004, 0.026);
      const seams = new THREE.InstancedMesh(
        seamGeo,
        new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 0.95 }),
        seamSpots.length
      );
      seams.frustumCulled = false;
      seamSpots.forEach((p, i) => {
        dummy.position.copy(p.position);
        dummy.quaternion.copy(p.quaternion);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        seams.setMatrixAt(i, dummy.matrix);
      });
      this.pavingSeamsMesh = seams;
      this.scene.add(seams);
    }

    if (drainSpots.length) {
      const drainGeo = new THREE.BoxGeometry(0.52, 0.008, 0.32);
      const drains = new THREE.InstancedMesh(
        drainGeo,
        new THREE.MeshStandardMaterial({ color: 0x333b3b, roughness: 0.5, metalness: 0.55 }),
        drainSpots.length
      );
      drains.frustumCulled = false;
      drainSpots.forEach((p, i) => {
        dummy.position.copy(p.position);
        dummy.quaternion.copy(p.quaternion);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        drains.setMatrixAt(i, dummy.matrix);
      });
      this.drainGratesMesh = drains;
      this.scene.add(drains);
    }

    if (lightConeSpots.length) {
      const cones = new THREE.InstancedMesh(lightConeGeo, lightConeMat, lightConeSpots.length);
      cones.frustumCulled = false;
      cones.renderOrder = 2;
      lightConeSpots.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        cones.setMatrixAt(i, dummy.matrix);
      });
      this.stationLightConeMesh = cones;
      this.stationLightCones = lightConeSpots;
      this.scene.add(cones);
    }

    if (pigeonSpots.length) {
      const body = new THREE.SphereGeometry(0.105, 8, 6).scale(1.2, 0.9, 1.5);
      body.translate(0, 0.12, 0);
      const head = new THREE.SphereGeometry(0.062, 7, 5);
      head.translate(0, 0.2, -0.13);
      const tail = new THREE.BoxGeometry(0.1, 0.035, 0.2);
      tail.translate(0, 0.12, 0.17);
      const pigeonGeo = mergeGeometries([body, head, tail]);
      const pigeons = new THREE.InstancedMesh(
        pigeonGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.82 }),
        pigeonSpots.length
      );
      pigeons.frustumCulled = false;
      pigeons.castShadow = true;
      const pigeonColor = new THREE.Color();
      pigeonSpots.forEach((p, i) => {
        pigeons.setColorAt(i, pigeonColor.setHex(p.color));
      });
      if (pigeons.instanceColor) pigeons.instanceColor.needsUpdate = true;
      const pigeonShadowGeo = new THREE.CircleGeometry(0.16, 8).rotateX(-Math.PI / 2);
      const pigeonShadows = new THREE.InstancedMesh(
        pigeonShadowGeo,
        new THREE.MeshBasicMaterial({ color: 0x111711, transparent: true, opacity: 0.16, depthWrite: false }),
        pigeonSpots.length
      );
      pigeonShadows.frustumCulled = false;
      this.pigeonAgents = pigeonSpots;
      this.pigeonsMesh = pigeons;
      this.pigeonShadowMesh = pigeonShadows;
      this.scene.add(pigeons);
      this.scene.add(pigeonShadows);
    }

    if (leafSpots.length) {
      const leafGeo = new THREE.PlaneGeometry(0.12, 0.07).rotateX(-Math.PI / 2);
      const leaves = new THREE.InstancedMesh(
        leafGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide }),
        leafSpots.length
      );
      leaves.frustumCulled = false;
      const leafColor = new THREE.Color();
      leafSpots.forEach((p, i) => {
        dummy.position.copy(p.position);
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
        leaves.setColorAt(i, leafColor.setHex(p.color));
      });
      if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
      this.leafMesh = leaves;
      this.scene.add(leaves);
    }

    if (puddleSpots.length) {
      const puddleGeo = new THREE.CircleGeometry(0.7, 14);
      puddleGeo.rotateX(-Math.PI / 2);
      const puddles = new THREE.InstancedMesh(
        puddleGeo,
        new THREE.MeshStandardMaterial({
          color: 0x8ea6ad,
          roughness: 0.08,
          metalness: 0.85,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        }),
        puddleSpots.length
      );
      puddles.frustumCulled = false;
      puddles.visible = false;
      puddleSpots.forEach((p, i) => {
        dummy.position.copy(p.position);
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.set(p.scale, 1, p.scale * 0.7);
        dummy.updateMatrix();
        puddles.setMatrixAt(i, dummy.matrix);
      });
      this.puddleMesh = puddles;
      this.scene.add(puddles);
    }

    const humanMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
    const color = new THREE.Color();
    const makeHumanSet = (agents, parts = humanoid) => {
      const set = {
        coat: new THREE.InstancedMesh(parts.coat, humanMat, agents.length),
        pants: new THREE.InstancedMesh(parts.pants, humanMat, agents.length),
        head: new THREE.InstancedMesh(parts.head, humanMat, agents.length),
        hair: new THREE.InstancedMesh(parts.hair, humanMat, agents.length),
      };
      set.list = [set.coat, set.pants, set.head, set.hair];
      for (const mesh of set.list) {
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
      }
      agents.forEach((p, i) => {
        dummy.position.set(0, -50, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        for (const mesh of set.list) mesh.setMatrixAt(i, dummy.matrix);
        set.coat.setColorAt(i, color.setHex(p.coat ?? p.color));
        set.pants.setColorAt(i, color.setHex(p.trousers ?? 0x30343a));
        set.head.setColorAt(i, color.setHex(p.skin ?? 0xc7a58a));
        set.hair.setColorAt(i, color.setHex(p.hair ?? 0x2b211b));
      });
      for (const mesh of set.list) {
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      return set;
    };

    const waitingCrowd = makeHumanSet(passengerBodies);
    this.passengerBodiesMesh = waitingCrowd.coat;
    this.passengerHeadsMesh = waitingCrowd.head;
    this.passengerHumanMeshes = waitingCrowd.list;
    this.passengerAgents = passengerBodies;

    const shadowGeo = new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2);
    const crowdShadowMesh = new THREE.InstancedMesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x111711, transparent: true, opacity: 0.2, depthWrite: false }),
      passengerBodies.length
    );
    crowdShadowMesh.frustumCulled = false;
    passengerBodies.forEach((p, i) => {
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      crowdShadowMesh.setMatrixAt(i, dummy.matrix);
    });
    this.crowdShadowMesh = crowdShadowMesh;
    this.scene.add(crowdShadowMesh);

    const packBox = new THREE.BoxGeometry(0.28, 0.38, 0.15);
    const packFlap = new THREE.BoxGeometry(0.24, 0.11, 0.04);
    packFlap.translate(0, 0.15, 0.075);
    const backpackMesh = new THREE.InstancedMesh(
      mergeGeometries([packBox, packFlap]),
      new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02 }),
      passengerBodies.length
    );
    backpackMesh.frustumCulled = false;
    backpackMesh.castShadow = true;
    passengerBodies.forEach((p, i) => {
      backpackMesh.setColorAt(i, color.setHex(p.backpackColor ?? 0x30343a));
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      backpackMesh.setMatrixAt(i, dummy.matrix);
    });
    if (backpackMesh.instanceColor) backpackMesh.instanceColor.needsUpdate = true;
    this.backpackMesh = backpackMesh;
    this.scene.add(backpackMesh);

    const hatCrown = new THREE.SphereGeometry(0.15, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
    hatCrown.translate(0, 1.62, 0);
    const hatBrim = new THREE.CylinderGeometry(0.185, 0.185, 0.015, 12);
    hatBrim.translate(0, 1.58, 0);
    const hatMesh = new THREE.InstancedMesh(
      mergeGeometries([hatCrown, hatBrim]),
      new THREE.MeshStandardMaterial({ roughness: 0.82 }),
      passengerBodies.length
    );
    hatMesh.frustumCulled = false;
    hatMesh.castShadow = true;
    passengerBodies.forEach((p, i) => {
      hatMesh.setColorAt(i, color.setHex(p.hatColor ?? 0x30343a));
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      hatMesh.setMatrixAt(i, dummy.matrix);
    });
    if (hatMesh.instanceColor) hatMesh.instanceColor.needsUpdate = true;
    this.hatMesh = hatMesh;
    this.scene.add(hatMesh);

    const phoneGeo = new THREE.BoxGeometry(0.045, 0.11, 0.02);
    phoneGeo.translate(0.27, 0.96, 0.14);
    const phoneMesh = new THREE.InstancedMesh(
      phoneGeo,
      new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.45, metalness: 0.3, emissive: 0x223344, emissiveIntensity: 0.5 }),
      passengerBodies.length
    );
    phoneMesh.frustumCulled = false;
    passengerBodies.forEach((p, i) => {
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      phoneMesh.setMatrixAt(i, dummy.matrix);
    });
    this.phoneMesh = phoneMesh;
    this.scene.add(phoneMesh);

    // 雨天站台雨伞：单个 InstancedMesh，避免给每个乘客加 draw call。
    const umbrellaCanopy = new THREE.SphereGeometry(0.62, 14, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
    umbrellaCanopy.scale(1, 0.55, 1);
    const umbrellaShaft = new THREE.CylinderGeometry(0.012, 0.012, 0.82, 6);
    umbrellaShaft.translate(0, -0.4, 0);
    const umbrellaGeo = mergeGeometries([umbrellaCanopy, umbrellaShaft]);
    const umbrellaMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02, vertexColors: false, side: THREE.DoubleSide });
    const umbrellas = new THREE.InstancedMesh(umbrellaGeo, umbrellaMat, passengerBodies.length);
    umbrellas.frustumCulled = false;
    umbrellas.visible = false;
    umbrellas.castShadow = false;
    passengerBodies.forEach((p, i) => {
      umbrellas.setColorAt(i, color.setHex(p.umbrellaColor));
      dummy.position.set(p.position.x, p.position.y + 1.35, p.position.z);
      dummy.rotation.set(0, p.phase, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      umbrellas.setMatrixAt(i, dummy.matrix);
    });
    this.passengerUmbrellasMesh = umbrellas;
    this.scene.add(umbrellas);

    const alightCrowd = makeHumanSet(alightBodies);
    this.alightBodiesMesh = alightCrowd.coat;
    this.alightHeadsMesh = alightCrowd.head;
    this.alightHumanMeshes = alightCrowd.list;
    this.alightAgents = alightBodies;
    alightBodies.forEach((agent, index) => { agent.glbPose = index % CROWD_ALIGHT_POSES.length; });
    this.#loadAlightGlb(alightBodies);

    const seatedCrowd = makeHumanSet(seatedAgents, humanoid.seated);
    seatedAgents.forEach((p, i) => {
      dummy.position.copy(p.position);
      dummy.rotation.set(0, p.phase, 0);
      dummy.scale.set(p.scale * (p.buildX ?? 1), p.scale, p.scale * (p.buildZ ?? 1));
      dummy.updateMatrix();
      for (const mesh of seatedCrowd.list) mesh.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of seatedCrowd.list) mesh.instanceMatrix.needsUpdate = true;
    this.seatedHumanMeshes = seatedCrowd.list;
    this.seatedAgents = seatedAgents;
    seatedAgents.forEach((agent, index) => { agent.glbPose = index % CROWD_SITTING_POSES.length; });
    this.#loadSeatedGlb(seatedAgents);

    const seatedShadowGeo = new THREE.CircleGeometry(0.38, 10).rotateX(-Math.PI / 2);
    const seatedShadows = new THREE.InstancedMesh(
      seatedShadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x111711, transparent: true, opacity: 0.18, depthWrite: false }),
      seatedAgents.length
    );
    seatedShadows.frustumCulled = false;
    seatedAgents.forEach((agent, i) => {
      dummy.position.copy(agent.position);
      dummy.position.y += 0.012;
      dummy.rotation.set(0, agent.phase, 0);
      dummy.scale.setScalar(agent.scale * 0.75);
      dummy.updateMatrix();
      seatedShadows.setMatrixAt(i, dummy.matrix);
    });
    this.seatedShadowMesh = seatedShadows;
    this.scene.add(seatedShadows);

    this.luggageSpots = luggageSpots;
    if (luggageSpots.length) {
      const caseBox = new THREE.BoxGeometry(0.26, 0.34, 0.16);
      const handle = new THREE.BoxGeometry(0.16, 0.04, 0.04);
      handle.translate(0, 0.2, 0);
      const luggageGeo = mergeGeometries([caseBox, handle]);
      const luggageMesh = new THREE.InstancedMesh(
        luggageGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05 }),
        luggageSpots.length
      );
      luggageMesh.castShadow = true;
      luggageMesh.frustumCulled = false;
      luggageSpots.forEach((p, i) => {
        dummy.position.copy(p.position);
        dummy.position.y += 0.17 * p.scale;
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        luggageMesh.setMatrixAt(i, dummy.matrix);
        luggageMesh.setColorAt(i, color.setHex(p.color));
      });
      if (luggageMesh.instanceColor) luggageMesh.instanceColor.needsUpdate = true;
      this.luggageMesh = luggageMesh;
      this.scene.add(luggageMesh);
    }

    passengerBodies.forEach((agent, index) => { agent.glbPose = index % CROWD_GLB_POSES.length; });
    this.#loadCrowdGlb(passengerBodies);
    this.#loadFabHeroes();
    this.#loadFabLuggage();
    this.#loadFabBench();
    this.#loadFabBin();
    this.#loadFabTrees();
    this.#loadFabRealTrees();
    this.#loadFabLamp();
    this.#loadFabBike();
    this.#loadFabVending();
    this.#loadFabPlant();
    this.#loadFabSignal();
    this.#loadFabGate();
    this.#loadFabClock();
    this.#loadFabDoor();
  }

  async #loadCrowdGlb(agents) {
    if (!agents.length) return;
    const loader = new GLTFLoader();
    const loaded = await Promise.all(CROWD_GLB_POSES.map((spec, index) => new Promise((resolve) => {
      loader.load(
        new URL(`../assets/models/crowd/${spec.file}`, import.meta.url).href,
        (gltf) => resolve({ gltf, spec, index }),
        undefined,
        () => resolve(null)
      );
    })));
    const meshes = [];
    const dummy = new THREE.Object3D();
    for (const entry of loaded) {
      if (!entry) continue;
      const { gltf, spec, index } = entry;
      const parts = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((object) => {
        if (!object.isMesh || !object.geometry) return;
        let geo = object.geometry.clone();
        geo.applyMatrix4(object.matrixWorld);
        if (geo.index) geo = geo.toNonIndexed();
        for (const name of Object.keys(geo.attributes)) {
          if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
        }
        const count = geo.attributes.position.count;
        const colors = new Float32Array(count * 3);
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const source = material?.color ? material.color.clone() : new THREE.Color(0x8a8a8a);
        if (material?.name === 'Shirt') source.setHex(spec.shirt);
        for (let i = 0; i < count; i++) {
          colors[i * 3] = source.r;
          colors[i * 3 + 1] = source.g;
          colors[i * 3 + 2] = source.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        parts.push(geo);
      });
      if (!parts.length) continue;
      const geometry = mergeGeometries(parts);
      if (!geometry) continue;
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 });
      const candidates = agents.filter((agent) => agent.glbPose === index);
      if (!candidates.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, candidates.length);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      candidates.forEach((agent, slot) => {
        agent.glbSlot = slot;
        const p = this.route.offsetAt(agent.s, agent.lateral, 1.25, new THREE.Vector3());
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, agent.phase, 0);
        dummy.scale.set(agent.scale * (agent.buildX ?? 1), agent.scale, agent.scale * (agent.buildZ ?? 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(slot, dummy.matrix);
      });
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      meshes.push(mesh);
    }
    if (!meshes.length) return;
    this.crowdGlbMeshes = meshes;
    for (const mesh of this.passengerHumanMeshes ?? []) mesh.visible = false;
    if (this.hatMesh) this.hatMesh.visible = false;
    if (this.phoneMesh) this.phoneMesh.visible = false;
    if (this.backpackMesh) this.backpackMesh.visible = false;
  }

  async #loadSeatedGlb(agents) {
    if (!agents.length) return;
    const loader = new GLTFLoader();
    const loaded = await Promise.all(CROWD_SITTING_POSES.map((spec, index) => new Promise((resolve) => {
      loader.load(
        new URL(`../assets/models/crowd/${spec.file}`, import.meta.url).href,
        (gltf) => resolve({ gltf, spec, index }),
        undefined,
        () => resolve(null)
      );
    })));
    const meshes = [];
    const dummy = new THREE.Object3D();
    for (const entry of loaded) {
      if (!entry) continue;
      const { gltf, spec, index } = entry;
      const parts = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((object) => {
        if (!object.isMesh || !object.geometry) return;
        let geo = object.geometry.clone();
        geo.applyMatrix4(object.matrixWorld);
        if (geo.index) geo = geo.toNonIndexed();
        for (const name of Object.keys(geo.attributes)) {
          if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
        }
        const count = geo.attributes.position.count;
        const colors = new Float32Array(count * 3);
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const source = material?.color ? material.color.clone() : new THREE.Color(0x8a8a8a);
        if (material?.name === 'Shirt') source.setHex(spec.shirt);
        for (let i = 0; i < count; i++) {
          colors[i * 3] = source.r;
          colors[i * 3 + 1] = source.g;
          colors[i * 3 + 2] = source.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        parts.push(geo);
      });
      if (!parts.length) continue;
      const geometry = mergeGeometries(parts);
      if (!geometry) continue;
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 });
      const candidates = agents.filter((agent) => agent.glbPose === index);
      if (!candidates.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, candidates.length);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      candidates.forEach((agent, slot) => {
        dummy.position.copy(agent.position);
        dummy.rotation.set(0, agent.phase, 0);
        dummy.scale.set(agent.scale * (agent.buildX ?? 1), agent.scale, agent.scale * (agent.buildZ ?? 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(slot, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      meshes.push(mesh);
    }
    if (!meshes.length) return;
    this.seatedGlbMeshes = meshes;
    for (const mesh of this.seatedHumanMeshes ?? []) mesh.visible = false;
  }

  async #loadAlightGlb(agents) {
    if (!agents.length) return;
    const loader = new GLTFLoader();
    const loaded = await Promise.all(CROWD_ALIGHT_POSES.map((spec, index) => new Promise((resolve) => {
      loader.load(
        new URL(`../assets/models/crowd/${spec.file}`, import.meta.url).href,
        (gltf) => resolve({ gltf, spec, index }),
        undefined,
        () => resolve(null)
      );
    })));
    const meshes = [];
    const dummy = new THREE.Object3D();
    for (const entry of loaded) {
      if (!entry) continue;
      const { gltf, spec, index } = entry;
      const parts = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((object) => {
        if (!object.isMesh || !object.geometry) return;
        let geo = object.geometry.clone();
        geo.applyMatrix4(object.matrixWorld);
        if (geo.index) geo = geo.toNonIndexed();
        for (const name of Object.keys(geo.attributes)) {
          if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
        }
        const count = geo.attributes.position.count;
        const colors = new Float32Array(count * 3);
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const source = material?.color ? material.color.clone() : new THREE.Color(0x8a8a8a);
        if (material?.name === 'Shirt') source.setHex(spec.shirt);
        for (let i = 0; i < count; i++) {
          colors[i * 3] = source.r;
          colors[i * 3 + 1] = source.g;
          colors[i * 3 + 2] = source.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        parts.push(geo);
      });
      if (!parts.length) continue;
      const geometry = mergeGeometries(parts);
      if (!geometry) continue;
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 });
      const candidates = agents.filter((agent) => agent.glbPose === index);
      if (!candidates.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, candidates.length);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      candidates.forEach((agent, slot) => {
        agent.glbSlot = slot;
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(slot, dummy.matrix);
      });
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      meshes.push(mesh);
    }
    if (!meshes.length) return;
    this.alightGlbMeshes = meshes;
    for (const mesh of this.alightHumanMeshes ?? []) mesh.visible = false;
  }

  #updatePigeons(dt) {
    if (!this.pigeonsMesh || !this.pigeonAgents) return;
    const dummy = this._pigeonDummy ??= new THREE.Object3D();
    for (let i = 0; i < this.pigeonAgents.length; i++) {
      const bird = this.pigeonAgents[i];
      bird.s += Math.sin(this.time * 0.23 + bird.phase) * dt * bird.speed * 0.2;
      const lateral = bird.lateral + Math.cos(this.time * 0.31 + bird.phase) * 0.35;
      const p = this.route.offsetAt(bird.s, lateral, 1.25, new THREE.Vector3());
      const peck = Math.max(0, Math.sin(this.time * 2.4 + bird.phase)) * 0.035;
      dummy.position.set(p.x, p.y + 0.02 - peck, p.z);
      dummy.rotation.set(0, bird.phase + Math.sin(this.time * 0.5 + bird.phase) * 0.4, 0);
      dummy.scale.setScalar(bird.scale);
      dummy.updateMatrix();
      this.pigeonsMesh.setMatrixAt(i, dummy.matrix);
      if (this.pigeonShadowMesh) {
        dummy.position.set(p.x, p.y + 0.015, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(bird.scale * 0.7);
        dummy.updateMatrix();
        this.pigeonShadowMesh.setMatrixAt(i, dummy.matrix);
      }
    }
    this.pigeonsMesh.instanceMatrix.needsUpdate = true;
    if (this.pigeonShadowMesh) this.pigeonShadowMesh.instanceMatrix.needsUpdate = true;
  }

  #loadFabLuggage() {
    this.fabLuggage = [];
    if (!this.luggageSpots?.length) return;
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_suitcase.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const mesh = this.#instancedFrom(source, this.luggageSpots.length);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        this.luggageSpots.forEach((spot, index) => {
          dummy.position.copy(spot.position);
          dummy.position.y += 0.005;
          dummy.rotation.set(0, spot.rotation, 0);
          dummy.scale.setScalar(0.45 * spot.scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabLuggage.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (this.luggageMesh) this.luggageMesh.visible = false;
        this.fabLuggageMesh = mesh;
        this.scene.add(mesh);
      },
      undefined,
      () => { /* procedural luggage remains the fallback */ }
    );
  }

  #loadFabHeroes() {
    this.fabHeroes = [];
    this.fabHeroAssetMissing = false;
    if (!new URLSearchParams(window.location.search).has('fab')) {
      this.fabHeroAssetMissing = true;
      return;
    }
    const loader = new GLTFLoader();
    const heroUrl = new URL('../assets/models/crowd/fab_riya_hero.glb', import.meta.url).href;
    fetch(heroUrl, { method: 'HEAD' }).then((response) => {
      if (!response.ok) { this.fabHeroAssetMissing = true; return; }
      loader.load(
        heroUrl,
        (gltf) => {
        const spots = [
          { station: 0, offset: 28, lateral: 6.1, yaw: 0.6 },
          { station: 5, offset: 34, lateral: 6.5, yaw: -0.5 },
        ];
        this.fabHeroes = [];
        for (const spot of spots) {
          const station = this.route.stations[spot.station];
          if (!station) continue;
          const s = station.stopS - spot.offset;
          const p = this.route.offsetAt(s, spot.lateral, 1.25, new THREE.Vector3());
          const trackPoint = this.route.offsetAt(s, 0, 1.25, new THREE.Vector3());
          const hero = gltf.scene.clone(true);
          normalizeObjectToHeight(hero, 1.65);
          hero.position.copy(p);
          hero.lookAt(trackPoint.x, p.y + 1.1, trackPoint.z);
          hero.traverse((object) => {
            if (!object.isMesh) return;
            object.castShadow = false;
            object.receiveShadow = false;
          });
          this.scene.add(hero);
          this.fabHeroes.push(hero);
        }
      },
        undefined,
        () => { this.fabHeroAssetMissing = true; /* CC0 crowd remains the fallback */ }
      );
    }).catch(() => { this.fabHeroAssetMissing = true; });
  }

  #instancedFrom(source, count) {
    return new THREE.InstancedMesh(bakeSourceGeometry(source), source.material, count);
  }

  #loadFabBench() {
    this.fabBenches = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_bench.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const count = this.route.stations.length * 3;
        const dummy = new THREE.Object3D();
        const mesh = this.#instancedFrom(source, count);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        let index = 0;
        for (const station of this.route.stations) {
          for (const offset of [30, 56, 82]) {
            const s = station.stopS - offset;
            const p = this.route.offsetAt(s, 7.35, 1.25, new THREE.Vector3());
            dummy.position.copy(p);
            dummy.quaternion.copy(basisQuaternion(this.route, s, true));
            dummy.scale.setScalar(0.9);
            dummy.updateMatrix();
            mesh.setMatrixAt(index, dummy.matrix);
            this.fabBenches.push(mesh);
            index++;
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
        this.fabBenchMesh = mesh;
        this.scene.add(mesh);
        for (const object of this.extraBenches ?? []) object.visible = false;
      },
      undefined,
      () => { /* procedural bench remains the fallback */ }
    );
  }

  #loadFabBin() {
    this.fabBins = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_bin.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const mesh = this.#instancedFrom(source, this.route.stations.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const dummy = new THREE.Object3D();
        this.route.stations.forEach((station, index) => {
          const s = station.stopS - 48;
          const p = this.route.offsetAt(s, 7.7, 1.25, new THREE.Vector3());
          dummy.position.copy(p);
          dummy.quaternion.copy(basisQuaternion(this.route, s, true));
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabBins.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        this.fabBinMesh = mesh;
        this.scene.add(mesh);
        for (const object of this.proceduralBins ?? []) object.visible = false;
      },
      undefined,
      () => { /* procedural bins remain the fallback */ }
    );
  }

  #loadFabTrees() {
    this.fabTrees = [];
    this.fabTreeAssetMissing = false;
    if (!new URLSearchParams(window.location.search).has('fab')) {
      this.fabTreeAssetMissing = true;
      return;
    }
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_tree.glb', import.meta.url).href,
      (gltf) => {
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
        });
        for (let k = 0; k < 10; k++) {
          const s = (k / 10) * this.route.length + 120;
          const side = k % 2 === 0 ? 1 : -1;
          const lateral = side * (17 + (k % 4) * 6);
          const p = this.route.offsetAt(s, lateral, 0, new THREE.Vector3());
          const y = this.terrainHeightAt(p.x, p.z);
          if (y < 0.8 || this.route.isInTunnel(s)) continue;
          const tree = gltf.scene.clone(true);
          tree.position.set(p.x, y - 0.05, p.z);
          tree.rotation.y = k * 1.7;
          tree.scale.setScalar(3.2 + (k % 3) * 0.7);
          this.scene.add(tree);
          this.fabTrees.push(tree);
        }
      },
      undefined,
      () => { this.fabTreeAssetMissing = true; }
    );
  }

  #loadFabLamp() {
    this.fabLamps = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_lamp.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const mesh = this.#instancedFrom(source, this.route.stations.length);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        this.route.stations.forEach((station, index) => {
          const s = station.stopS - 12;
          const p = this.route.offsetAt(s, 8.45, 1.25, new THREE.Vector3());
          dummy.position.copy(p);
          dummy.quaternion.copy(basisQuaternion(this.route, s, true));
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabLamps.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        this.fabLampMesh = mesh;
        this.scene.add(mesh);
      },
      undefined,
      () => { /* procedural lamps remain the fallback */ }
    );
  }

  #updateFabLod(cameraPosition) {
    if (!cameraPosition) return;
    this.fabLodActive = true;
    const near = 380 * 380;
    for (const group of [this.fabTrees]) {
      for (const object of group ?? []) {
        object.visible = object.position.distanceToSquared(cameraPosition) < near;
      }
    }
    for (const mesh of this.scene.children) {
      if (!mesh.userData?.stationCanopy) continue;
      if (!mesh.userData.canopyBounds) {
        mesh.geometry.computeBoundingBox();
        mesh.userData.canopyBounds = mesh.geometry.boundingBox?.clone() ?? null;
      }
      const bounds = mesh.userData.canopyBounds;
      if (bounds) mesh.visible = bounds.distanceToPoint(cameraPosition) > 30;
    }
    for (const entry of this.stationGroups ?? []) {
      this.route.offsetAt(entry.station.stopS, 0, 0, this._stationLodPoint ??= new THREE.Vector3());
      const ground = this._stationLodPoint.y;
      const dx = cameraPosition.x - this._stationLodPoint.x;
      const dz = cameraPosition.z - this._stationLodPoint.z;
      const close = dx * dx + dz * dz < 30 * 30;
      entry.group.visible = !(close && cameraPosition.y > ground + 4);
    }
    const stationPoint = this._stationLodPoint ??= new THREE.Vector3();
    let stationNear = false;
    for (const station of this.route.stations) {
      this.route.offsetAt(station.stopS, 0, 0, stationPoint);
      if (stationPoint.distanceToSquared(cameraPosition) < near) {
        stationNear = true;
        break;
      }
    }
    this.fabStationPropsVisible = stationNear;
    for (const mesh of [this.fabBenchMesh, this.fabBinMesh, this.fabLampMesh, this.fabBikeMesh, this.fabPlantMesh, this.fabVendingMesh, this.fabSignalMesh, this.fabGateMesh, this.fabLuggageMesh]) {
      if (mesh) mesh.visible = stationNear;
    }
    const heroNear = 180 * 180;
    for (const hero of this.fabHeroes ?? []) {
      hero.visible = hero.position.distanceToSquared(cameraPosition) < heroNear;
    }
  }

  #loadFabRealTrees() {
    this.fabRealTrees = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_trees2.glb', import.meta.url).href,
      (gltf) => {
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
        });
        for (let k = 0; k < 4; k++) {
          const s = 700 + k * 1550;
          const side = k % 2 === 0 ? 1 : -1;
          const lateral = side * (26 + (k % 3) * 8);
          const p = this.route.offsetAt(s, lateral, 0, new THREE.Vector3());
          const y = this.terrainHeightAt(p.x, p.z);
          if (y < 0.8 || this.route.isInTunnel(s)) continue;
          const tree = gltf.scene.clone(true);
          tree.position.set(p.x, y - 0.05, p.z);
          tree.rotation.y = k * 1.9;
          tree.scale.setScalar(0.72 + (k % 2) * 0.16);
          this.scene.add(tree);
          this.fabRealTrees.push(tree);
        }
      },
      undefined,
      () => { /* billboard forest remains the fallback */ }
    );
  }

  #loadFabBike() {
    this.fabBikes = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_bike.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const mesh = this.#instancedFrom(source, this.route.stations.length);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        this.route.stations.forEach((station, index) => {
          const s = station.stopS - 34;
          const p = this.route.offsetAt(s, 8.15, 1.25, new THREE.Vector3());
          dummy.position.copy(p);
          dummy.quaternion.copy(basisQuaternion(this.route, s, true));
          dummy.rotateY(Math.PI / 2);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabBikes.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        this.fabBikeMesh = mesh;
        this.scene.add(mesh);
        for (const object of this.proceduralBikes ?? []) object.visible = false;
      },
      undefined,
      () => { /* procedural bikes remain the fallback */ }
    );
  }

  #loadFabVending() {
    this.fabVending = [];
    this.fabVendingAssetMissing = false;
    if (!new URLSearchParams(window.location.search).has('fab')) {
      this.fabVendingAssetMissing = true;
      return;
    }
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_vending.glb', import.meta.url).href,
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const box = new THREE.Box3().setFromObject(source);
        const center = box.getCenter(new THREE.Vector3());
        const geometry = source.geometry.clone();
        geometry.applyMatrix4(source.matrixWorld);
        geometry.translate(-center.x, -box.min.y, -center.z);
        geometry.scale(0.86, 0.86, 0.86);
        const mesh = new THREE.InstancedMesh(geometry, source.material, this.route.stations.length);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        this.route.stations.forEach((station, index) => {
          const s = station.stopS - 72;
          const p = this.route.offsetAt(s, 8.05, 1.25, new THREE.Vector3());
          dummy.position.copy(p);
          dummy.quaternion.copy(basisQuaternion(this.route, s, true));
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabVending.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        this.fabVendingMesh = mesh;
        this.scene.add(mesh);
        for (const object of this.proceduralVending ?? []) object.visible = false;
      },
      undefined,
      () => { this.fabVendingAssetMissing = true; }
    );
  }

  #loadFabPlant() {
    this.fabPlants = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_plant.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const count = this.route.stations.length * 2;
        const mesh = this.#instancedFrom(source, count);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        let index = 0;
        for (const station of this.route.stations) {
          for (const offset of [50, 70]) {
            const s = station.stopS - offset;
            const p = this.route.offsetAt(s, 8.45, 1.25, new THREE.Vector3());
            dummy.position.copy(p);
            dummy.quaternion.copy(basisQuaternion(this.route, s, true));
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            mesh.setMatrixAt(index, dummy.matrix);
            this.fabPlants.push(mesh);
            index++;
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
        this.fabPlantMesh = mesh;
        this.scene.add(mesh);
      },
      undefined,
      () => { /* station remains usable without the plants */ }
    );
  }

  #loadFabSignal() {
    this.fabSignals = [];
    this.fabSignalAssetMissing = false;
    if (!new URLSearchParams(window.location.search).has('fab')) {
      this.fabSignalAssetMissing = true;
      return;
    }
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_signal.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const mesh = this.#instancedFrom(source, this.route.stations.length);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        this.route.stations.forEach((station, index) => {
          const s = station.stopS - 8;
          const p = this.route.offsetAt(s, 8.55, 1.25, new THREE.Vector3());
          dummy.position.copy(p);
          dummy.quaternion.copy(basisQuaternion(this.route, s, false));
          dummy.scale.setScalar(2.2);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabSignals.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        this.fabSignalMesh = mesh;
        this.scene.add(mesh);
      },
      undefined,
      () => { this.fabSignalAssetMissing = true; }
    );
  }

  #loadFabGate() {
    this.fabGates = [];
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_gate.glb', import.meta.url).href,
      (gltf) => {
        let source = null;
        gltf.scene.traverse((object) => {
          if (!source && object.isMesh) source = object;
        });
        if (!source) return;
        const mesh = this.#instancedFrom(source, this.route.stations.length);
        mesh.castShadow = true;
        const dummy = new THREE.Object3D();
        this.route.stations.forEach((station, index) => {
          const s = station.stopS - 100;
          const p = this.route.offsetAt(s, 9.4, 1.25, new THREE.Vector3());
          dummy.position.copy(p);
          dummy.quaternion.copy(basisQuaternion(this.route, s, true));
          dummy.scale.setScalar(20);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          this.fabGates.push(mesh);
        });
        mesh.instanceMatrix.needsUpdate = true;
        this.fabGateMesh = mesh;
        this.scene.add(mesh);
      },
      undefined,
      () => { /* station remains usable without fare gates */ }
    );
  }

  #loadFabClock() {
    this.fabClocks = [];
    if (!this.stationBuildings?.length) return;
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_clock.glb', import.meta.url).href,
      (gltf) => {
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = false;
        });
        for (const building of this.stationBuildings) {
          const clock = gltf.scene.clone(true);
          clock.rotation.y = Math.PI;
          clock.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(clock);
          const center = box.getCenter(new THREE.Vector3());
          const height = box.max.y - box.min.y;
          const holder = new THREE.Group();
          holder.position.set(0, 3.25, 3.86);
          holder.scale.setScalar(height > 0.01 ? 0.65 / height : 0.01);
          clock.position.set(-center.x, -center.y, -center.z);
          holder.add(clock);
          building.add(holder);
          this.fabClocks.push(holder);
        }
      },
      undefined,
      () => { /* procedural station clock remains the fallback */ }
    );
  }

  #loadFabDoor() {
    this.fabDoors = [];
    this.fabDoorAssetMissing = false;
    if (!new URLSearchParams(window.location.search).has('fab')) {
      this.fabDoorAssetMissing = true;
      return;
    }
    const loader = new GLTFLoader();
    loader.load(
      new URL('../assets/models/crowd/fab_door.glb', import.meta.url).href,
      (gltf) => {
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
        });
        for (const building of this.stationBuildings ?? []) {
          const door = gltf.scene.clone(true);
          door.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(door);
          const center = box.getCenter(new THREE.Vector3());
          const holder = new THREE.Group();
          holder.position.set(0, 0, 3.9);
          holder.scale.setScalar(0.13);
          door.position.set(-center.x, -box.min.y, -center.z);
          holder.add(door);
          building.add(holder);
          this.fabDoors.push(holder);
        }
      },
      undefined,
      () => { this.fabDoorAssetMissing = true; }
    );
  }

  #buildSignals() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a4f4e, roughness: 0.62, metalness: 0.4 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x111416, roughness: 0.8 });
    const lensGeo = new THREE.CircleGeometry(0.085, 16);
    const colors = {
      red: 0xff4c3d,
      yellow: 0xffd24a,
      green: 0x43e07f,
      off: 0x1b2022,
    };

    for (const data of this.route.signals) {
      const group = new THREE.Group();
      const p = this.route.offsetAt(data.s, 4.45, 0, new THREE.Vector3());
      group.position.set(p.x, p.y, p.z);
      group.quaternion.copy(basisQuaternion(this.route, data.s, false));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 4.1, 7), poleMat);
      pole.position.y = 2.05;
      pole.castShadow = true;
      group.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.14, 0.2), headMat);
      head.position.set(0, 3.45, 0.1);
      group.add(head);
      const mats = {};
      const lamps = {};
      const offsets = { red: 0.34, yellow: 0, green: -0.34 };
      for (const [key, y] of Object.entries(offsets)) {
        const mat = new THREE.MeshBasicMaterial({ color: colors.off, toneMapped: false });
        const lens = new THREE.Mesh(lensGeo, mat);
        lens.position.set(0, 3.45 + y, 0.205);
        group.add(lens);
        mats[key] = mat;
        lamps[key] = lens;
        const hood = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10, 1, true, Math.PI * 0.1, Math.PI * 0.8),
          headMat
        );
        hood.rotation.x = Math.PI / 2;
        hood.position.set(0, 3.45 + y + 0.05, 0.28);
        group.add(hood);
      }
      const plateTex = signalPlateTexture(data.id + 1);
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.27),
        new THREE.MeshBasicMaterial({ map: plateTex, toneMapped: false })
      );
      plate.position.set(0, 2.72, 0.21);
      group.add(plate);
      this.scene.add(group);

      const signal = {
        ...data,
        group,
        mats,
        lamps,
        colors,
        state: 'green',
        setState(state) {
          if (this.state === state) return;
          this.state = state;
          for (const key of ['red', 'yellow', 'green']) {
            const on = key === state;
            this.mats[key].color.setHex(on ? colors[key] : colors.off);
          }
        },
      };
      signal.setState('green');
      this.signals.push(signal);
    }
  }

  #buildLimitBoards() {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5a5c56, roughness: 0.7, metalness: 0.3 });
    for (const board of this.route.limitBoards) {
      if (board.limitKmh >= ROUTE.baseLimitKmh) continue;
      const group = new THREE.Group();
      const p = this.route.offsetAt(board.s, -4.6, 0, new THREE.Vector3());
      group.position.set(p.x, p.y, p.z);
      group.quaternion.copy(basisQuaternion(this.route, board.s, false));
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.1, 6), postMat);
      post.position.y = 1.55;
      group.add(post);
      const tex = limitTexture(board.limitKmh);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 1.05),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false })
      );
      sign.position.set(0, 2.9, 0.05);
      group.add(sign);
      this.scene.add(group);
    }
  }

  #buildTunnel() {
    const start = this.route.tunnel.startS;
    const end = this.route.tunnel.endS;
    if (end <= start) return;

    const tunnelMat = new THREE.MeshStandardMaterial({
      color: 0x4a4944,
      roughness: 0.98,
      side: THREE.DoubleSide,
    });
    const profile = [];
    profile.push([5.55, -0.6]);
    profile.push([5.55, 1.2]);
    const arc = 14;
    for (let i = 1; i < arc; i++) {
      const theta = (Math.PI * i) / arc;
      profile.push([Math.cos(theta) * 5.55, 1.2 + Math.sin(theta) * 5.55]);
    }
    profile.push([-5.55, 1.2]);
    profile.push([-5.55, -0.6]);
    this.#buildSwept(profile, start, end, { step: 4, material: tunnelMat, receiveShadow: false });

    // 洞口：由拱环、侧墙和顶墙拼成，避免布尔开洞
    const portalMat = new THREE.MeshStandardMaterial({ color: 0x66645b, roughness: 0.98 });
    const archShape = new THREE.Shape();
    archShape.moveTo(6.2, 1.2);
    archShape.absarc(0, 1.2, 6.2, 0, Math.PI, false);
    archShape.lineTo(-5.2, 1.2);
    archShape.absarc(0, 1.2, 5.2, Math.PI, 0, true);
    archShape.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 1.4, bevelEnabled: false });
    archGeo.translate(0, 0, -0.7);
    const pierGeo = new THREE.BoxGeometry(4.0, 1.8, 1.4);
    const sideGeo = new THREE.BoxGeometry(3.0, 6.2, 1.4);
    const topGeo = new THREE.BoxGeometry(18.4, 3.2, 1.4);
    for (const [s, facingForward] of [[start, false], [end, true]]) {
      const portal = new THREE.Group();
      const p = this.route.offsetAt(s, 0, 0, new THREE.Vector3());
      portal.position.set(p.x, p.y, p.z);
      portal.quaternion.copy(basisQuaternion(this.route, s, facingForward));
      const arch = new THREE.Mesh(archGeo, portalMat);
      arch.position.y = 0;
      arch.castShadow = true;
      arch.receiveShadow = true;
      portal.add(arch);
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(pierGeo, portalMat);
        pier.position.set(side * 7.2, 0.3, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        portal.add(pier);
        const wing = new THREE.Mesh(sideGeo, portalMat);
        wing.position.set(side * 7.7, 4.3, 0);
        wing.castShadow = true;
        wing.receiveShadow = true;
        portal.add(wing);
      }
      const top = new THREE.Mesh(topGeo, portalMat);
      top.position.set(0, 9.0, 0);
      top.castShadow = true;
      top.receiveShadow = true;
      portal.add(top);
      this.scene.add(portal);
    }

    // 隧道上方的覆土拱壳：中空，洞口不会被土丘堵住
    const outerR = 8.6;
    const outerProfile = [[outerR, 0.45], [outerR, 1.3]];
    const outerArc = 18;
    for (let i = 1; i < outerArc; i++) {
      const theta = (Math.PI * i) / outerArc;
      outerProfile.push([Math.cos(theta) * outerR, 1.3 + Math.sin(theta) * outerR]);
    }
    outerProfile.push([-outerR, 1.3]);
    outerProfile.push([-outerR, 0.45]);
    const hillShell = this.#buildSwept(outerProfile, start, end, {
      step: 4,
      material: new THREE.MeshStandardMaterial({ color: 0x5f6f47, roughness: 1, flatShading: true, side: THREE.DoubleSide }),
      receiveShadow: true,
      castShadow: this.qualitySettings.shadows,
    });
    if (hillShell) hillShell.renderOrder = 0;

    // 隧道顶部的碎石脊线，打破光滑感
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x6c6752, roughness: 1, flatShading: true });
    const ridgeProfile = [[3.5, 7.4], [0, 9.6], [-3.5, 7.4]];
    this.#buildSwept(ridgeProfile, start + 4, end - 4, {
      step: 6,
      material: ridgeMat,
      receiveShadow: true,
    });

    // 洞内灯带
    const lampGeo = new THREE.BoxGeometry(0.5, 0.08, 0.22);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffdfa8, toneMapped: false });
    const count = Math.floor((end - start) / 18);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, count);
    for (let i = 0; i < count; i++) {
      const s = start + 9 + i * 18;
      const p = this.route.offsetAt(s, 0, 5.95, new THREE.Vector3());
      dummy.position.copy(p);
      dummy.quaternion.copy(basisQuaternion(this.route, s, true));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
      if (i % 6 === 0) {
        const light = new THREE.PointLight(0xffcf92, 32, 30, 2);
        light.position.copy(p);
        light.position.y -= 0.4;
        this.scene.add(light);
        this.tunnelLights.push(light);
      }
    }
    lamps.frustumCulled = false;
    this.scene.add(lamps);
  }

  #buildTrees() {
    const useBillboards = !!(this.textures.treeBroadleaf && this.textures.treeConifer && this.textures.treeGreen && this.textures.treeBirch);
    const color = new THREE.Color();
    if (!useBillboards) {
    const treeCount = this.qualitySettings.trees;
    const trunkGeo = new THREE.CylinderGeometry(0.13, 0.22, 2.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: this.textures.bark ? 0xffffff : 0x57473a,
      roughness: 1,
      map: this.textures.bark ?? null,
      normalMap: this.textures.barkNormal ?? null,
      normalScale: new THREE.Vector2(0.8, 0.8),
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

    const canopyGeo = new THREE.IcosahedronGeometry(1, 2);
    const canopyMat = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      flatShading: false,
      vertexColors: false,
      map: this.textures.foliageA ?? null,
      normalMap: this.textures.foliageANormal ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
    });
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount * 2);

    const coneGeo = new THREE.ConeGeometry(1, 1, 9, 2);
    const coneMat = new THREE.MeshStandardMaterial({
      roughness: 1,
      flatShading: false,
      vertexColors: false,
      map: this.textures.foliageB ?? null,
      normalMap: this.textures.foliageBNormal ?? null,
      normalScale: new THREE.Vector2(0.8, 0.8),
    });
    const cones = new THREE.InstancedMesh(coneGeo, coneMat, treeCount);

    const palette = [0xd0782e, 0xd99a2a, 0xb79a2d, 0x7f9137, 0xb84a22, 0xe0b64a, 0x6b7f37, 0xa8642b];
    const coniferPalette = [0x3f5b3a, 0x4d6640, 0x355040, 0x596b3e];
    const color = new THREE.Color();
    let ti = 0;
    let ci = 0;
    let li = 0;
    let attempts = 0;
    while (ti < treeCount && attempts < treeCount * 40) {
      attempts++;
      let x;
      let z;
      if (this.rand() < 0.66) {
        const s = this.rand() * this.route.length;
        if (this.route.isInTunnel(s) || this.route.tunnelFactor(s) > 0.15) continue;
        const side = this.rand() < 0.5 ? -1 : 1;
        const lateral = 14 + Math.pow(this.rand(), 0.72) * 135;
        const p = this.route.offsetAt(s, side * lateral, 0, _p);
        x = p.x;
        z = p.z;
      } else {
        const angle = this.rand() * Math.PI * 2;
        const radius = 700 + Math.pow(this.rand(), 0.6) * 1500;
        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius;
      }
      const near = this.nearestTrack(x, z);
      if (near.distance < 13) continue;
      if (this.isNearStationRadius(x, z)) continue;
      const y = this.terrainHeightAt(x, z);
      if (y < 0.8) continue;
      const scale = 1.0 + this.rand() * 1.6;
      dummy.position.set(x, y + 1.1 * scale, z);
      dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
      dummy.scale.set(scale * (0.9 + this.rand() * 0.2), scale, scale * (0.9 + this.rand() * 0.2));
      dummy.updateMatrix();
      trunks.setMatrixAt(ti, dummy.matrix);

      if (this.rand() < 0.68 && li + 2 <= treeCount * 2) {
        const cs = (2.2 + this.rand() * 1.8) * scale;
        const tone = palette[Math.floor(this.rand() * palette.length)];
        dummy.position.set(x, y + 2.1 * scale + cs * 0.52, z);
        dummy.rotation.set(this.rand() * 0.35, this.rand() * Math.PI * 2, this.rand() * 0.35);
        dummy.scale.set(cs * (0.85 + this.rand() * 0.3), cs * (0.78 + this.rand() * 0.3), cs * (0.85 + this.rand() * 0.3));
        dummy.updateMatrix();
        canopies.setMatrixAt(li, dummy.matrix);
        canopies.setColorAt(li, color.setHex(tone));
        li++;
        if (this.rand() < 0.72) {
          const cs2 = cs * (0.55 + this.rand() * 0.25);
          const ox = (this.rand() - 0.5) * cs * 1.05;
          const oz = (this.rand() - 0.5) * cs * 1.05;
          dummy.position.set(x + ox, y + 2.1 * scale + cs * 0.52 + cs * (0.3 + this.rand() * 0.25), z + oz);
          dummy.rotation.set(this.rand() * 0.4, this.rand() * Math.PI * 2, this.rand() * 0.4);
          dummy.scale.set(cs2, cs2 * (0.8 + this.rand() * 0.25), cs2);
          dummy.updateMatrix();
          canopies.setMatrixAt(li, dummy.matrix);
          canopies.setColorAt(li, color.setHex(this.rand() < 0.35 ? palette[Math.floor(this.rand() * palette.length)] : tone));
          li++;
        }
      } else if (ci < treeCount) {
        const ch = (5.5 + this.rand() * 4.5) * scale;
        dummy.position.set(x, y + 2.0 * scale + ch * 0.5, z);
        dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
        dummy.scale.set(ch * 0.34, ch, ch * 0.34);
        dummy.updateMatrix();
        cones.setMatrixAt(ci, dummy.matrix);
        cones.setColorAt(ci, color.setHex(coniferPalette[Math.floor(this.rand() * coniferPalette.length)]));
        ci++;
      }
      ti++;
    }
    trunks.count = ti;
    canopies.count = li;
    cones.count = ci;
    trunks.castShadow = false;
    canopies.castShadow = this.qualitySettings.shadows;
    cones.castShadow = this.qualitySettings.shadows;
    for (const m of [trunks, canopies, cones]) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.scene.add(m);
    }
    }

    // 近线路边灌木
    const bushGeo = new THREE.IcosahedronGeometry(1, 0);
    const bushMat = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: false });
    const bushCount = 420;
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    const bushPalette = [0x6f7742, 0x8a7a3c, 0x9b5a2e, 0x5e703d];
    let bi = 0;
    let ba = 0;
    while (bi < bushCount && ba < 5000) {
      ba++;
      const s = this.rand() * this.route.length;
      if (this.route.isInTunnel(s)) continue;
      if (this.isNearStationRadiusPoint(s, 20)) continue;
      const side = this.rand() > 0.5 ? 1 : -1;
      const lateral = side * (7.5 + this.rand() * 20);
      const p = this.route.offsetAt(s, lateral, -0.75, new THREE.Vector3());
      const near = this.nearestTrack(p.x, p.z);
      if (near.distance < 5.8) continue;
      const sc = 0.5 + this.rand() * 1.4;
      dummy.position.set(p.x, Math.max(this.terrainHeightAt(p.x, p.z) + 0.35, p.y + 0.4), p.z);
      dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
      dummy.scale.set(sc * 1.5, sc * 0.75, sc * 1.3);
      dummy.updateMatrix();
      bushes.setMatrixAt(bi, dummy.matrix);
      bushes.setColorAt(bi, color.setHex(bushPalette[Math.floor(this.rand() * bushPalette.length)]));
      bi++;
    }
    bushes.count = bi;
    bushes.frustumCulled = false;
    this.scene.add(bushes);

    // 轨道两侧的草丛
    const grassGeo = new THREE.ConeGeometry(0.07, 0.42, 3);
    const grassMat = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: false });
    const grassCount = this.quality === 'high' ? 2600 : this.quality === 'balanced' ? 1300 : 500;
    const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    const grassPalette = [0x7b8445, 0x8f8a45, 0xa08d43, 0x647740];
    let gi = 0;
    let ga = 0;
    while (gi < grassCount && ga < grassCount * 8) {
      ga++;
      const s = this.rand() * this.route.length;
      if (this.route.isInTunnel(s)) continue;
      const side = this.rand() > 0.5 ? 1 : -1;
      const lateral = side * (5.8 + Math.pow(this.rand(), 0.8) * 40);
      const p = this.route.offsetAt(s, lateral, 0, _p);
      const h = this.terrainHeightAt(p.x, p.z);
      if (h < 0.5) continue;
      const sc = 0.6 + this.rand() * 1.6;
      dummy.position.set(p.x, h + 0.2 * sc, p.z);
      dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      grass.setMatrixAt(gi, dummy.matrix);
      grass.setColorAt(gi, color.setHex(grassPalette[Math.floor(this.rand() * grassPalette.length)]));
      gi++;
    }
    grass.count = gi;
    grass.frustumCulled = false;
    this.scene.add(grass);

    // 湖岸芦苇
    const reedGeo = new THREE.ConeGeometry(0.035, 1.25, 3);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x7d7a43, roughness: 1 });
    const reedCount = 800;
    const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
    let ri = 0;
    for (let i = 0; i < reedCount * 3 && ri < reedCount; i++) {
      const angle = this.rand() * Math.PI * 2;
      const radius = 600 + this.rand() * 100;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const h = this.terrainHeightAt(x, z);
      if (h < -1.2 || h > 1.3) continue;
      const sc = 0.7 + this.rand() * 1.2;
      dummy.position.set(x, h + 0.6 * sc, z);
      dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      reeds.setMatrixAt(ri, dummy.matrix);
      ri++;
    }
    reeds.count = ri;
    reeds.frustumCulled = false;
    this.scene.add(reeds);

    // 岩石
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 300);
    const rockPalette = [0x77756b, 0x8a8275, 0x666860, 0x918776];
    let ro = 0;
    for (let i = 0; i < 1000 && ro < 300; i++) {
      let x;
      let z;
      if (this.rand() < 0.5) {
        const s = this.rand() * this.route.length;
        if (this.route.isInTunnel(s)) continue;
        const side = this.rand() > 0.5 ? 1 : -1;
        const p = this.route.offsetAt(s, side * (9 + this.rand() * 34), 0, _p);
        x = p.x;
        z = p.z;
      } else {
        const angle = this.rand() * Math.PI * 2;
        const radius = 620 + this.rand() * 150;
        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius;
      }
      const h = this.terrainHeightAt(x, z);
      const sc = 0.35 + this.rand() * 1.5;
      dummy.position.set(x, h + sc * 0.35, z);
      dummy.rotation.set(this.rand() * 0.5, this.rand() * Math.PI * 2, this.rand() * 0.5);
      dummy.scale.set(sc * (0.8 + this.rand() * 0.5), sc * (0.6 + this.rand() * 0.4), sc * (0.8 + this.rand() * 0.5));
      dummy.updateMatrix();
      rocks.setMatrixAt(ro, dummy.matrix);
      rocks.setColorAt(ro, color.setHex(rockPalette[Math.floor(this.rand() * rockPalette.length)]));
      ro++;
    }
    rocks.count = ro;
    rocks.castShadow = false;
    rocks.receiveShadow = true;
    rocks.frustumCulled = false;
    this.scene.add(rocks);
  }

  isNearStationRadiusPoint(s, range) {
    for (const station of this.route.stations) {
      if (Math.abs(this.route.signedDelta(s, station.stopS)) < range) return true;
    }
    return false;
  }

  isNearStationRadius(x, z, range = 130) {
    for (const station of this.route.stations) {
      const p = this.route.pointAt(station.stopS, new THREE.Vector3());
      if (Math.hypot(x - p.x, z - p.z) < range) return true;
    }
    return false;
  }


  #buildBillboardTrees() {
    const configs = [
      { tex: this.textures.treeBroadleaf, w: 8.0, h: 8.0, weight: 0.36 },
      { tex: this.textures.treeGreen, w: 7.6, h: 8.2, weight: 0.26 },
      { tex: this.textures.treeConifer, w: 6.2, h: 9.4, weight: 0.22 },
      { tex: this.textures.treeBirch, w: 5.8, h: 8.7, weight: 0.16 },
    ].filter((c) => !!c.tex);
    if (!configs.length) return;

    const total = Math.max(120, Math.floor(this.qualitySettings.trees * 0.9));
    const meshes = [];
    let assigned = 0;
    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      const count = i === configs.length - 1 ? total - assigned : Math.floor(total * cfg.weight);
      assigned += count;
      if (!count) continue;
      const material = new THREE.MeshBasicMaterial({
        map: cfg.tex,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        fog: true,
        toneMapped: true,
      });
      const mesh = new THREE.InstancedMesh(makeCrossPlaneGeometry(cfg.w, cfg.h, 3), material, count);
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.userData.count = count;
      mesh.userData.filled = 0;
      meshes.push({ cfg, mesh });
    }

    const shadowMesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x111711, transparent: true, opacity: 0.22, depthWrite: false }),
      total
    );
    shadowMesh.frustumCulled = false;
    let shadowIndex = 0;
    const color = new THREE.Color();

    for (const { cfg, mesh } of meshes) {
      const count = mesh.userData.count;
      let placed = 0;
      let attempts = 0;
      while (placed < count && attempts < count * 70) {
        attempts++;
        let x;
        let z;
        if (this.rand() < 0.7) {
          const s = this.rand() * this.route.length;
          if (this.route.isInTunnel(s) || this.route.tunnelFactor(s) > 0.12) continue;
          const side = this.rand() < 0.5 ? -1 : 1;
          const lateral = 13 + Math.pow(this.rand(), 0.7) * 175;
          if (Math.abs(this.route.signedDelta(s, this.levelCrossingS)) < 26 && lateral < 34) continue;
          const p = this.route.offsetAt(s, side * lateral, 0, _p);
          x = p.x;
          z = p.z;
        } else {
          const angle = this.rand() * Math.PI * 2;
          const radius = 680 + Math.pow(this.rand(), 0.65) * 1550;
          x = Math.cos(angle) * radius;
          z = Math.sin(angle) * radius;
        }
        const near = this.nearestTrack(x, z);
        if (near.distance < 11) continue;
        if (this.isNearStationRadius(x, z, 78)) continue;
        const y = this.terrainHeightAt(x, z);
        if (y < 0.8) continue;
        const scale = 0.8 + this.rand() * 0.95;
        dummy.position.set(x, y - 0.06, z);
        dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(placed, dummy.matrix);
        const warm = 0.9 + this.rand() * 0.14;
        color.setRGB(warm, warm * (0.9 + this.rand() * 0.1), warm * (0.8 + this.rand() * 0.12));
        mesh.setColorAt(placed, color);
        dummy.position.set(x, y + 0.03, z);
        dummy.rotation.set(0, this.rand() * Math.PI * 2, 0);
        const shadowScale = 2.6 * scale;
        dummy.scale.set(shadowScale, 1, shadowScale * 0.8);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(shadowIndex++, dummy.matrix);
        placed++;
      }
      mesh.count = placed;
      mesh.userData.filled = placed;
      this.scene.add(mesh);
    }
    shadowMesh.count = shadowIndex;
    this.scene.add(shadowMesh);
  }

  #buildMountainRing() {
    const tex = this.textures.mountainRing;
    if (!tex) return;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3.0, 1.0);
    tex.needsUpdate = true;
    const radius = 3000;
    const height = 900;
    const geo = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      alphaTest: 0.45,
      side: THREE.BackSide,
      fog: true,
      toneMapped: true,
    });
    this.mountainRing = new THREE.Mesh(geo, mat);
    this.mountainRing.position.y = height * 0.5 - 100;
    this.mountainRing.frustumCulled = false;
    this.scene.add(this.mountainRing);
  }


  #buildLevelCrossing() {
    const s = this.levelCrossingS;
    const group = new THREE.Group();
    const frame = this.route.frameAt(s, {});
    group.position.copy(frame.position);
    group.quaternion.copy(basisQuaternion(this.route, s, true));
    this.scene.add(group);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x363936, roughness: 0.92, metalness: 0.02 });
    const road = new THREE.Mesh(new THREE.BoxGeometry(58, 0.08, 7), roadMat);
    road.position.y = 0.04;
    road.receiveShadow = true;
    group.add(road);
    for (const side of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(58, 0.012, 0.12), new THREE.MeshBasicMaterial({ color: 0xd9d4c4, toneMapped: false }));
      line.position.set(0, 0.09, side * 3.15);
      group.add(line);
    }
    const deckCanvas = document.createElement('canvas');
    deckCanvas.width = 256; deckCanvas.height = 256;
    const dctx = deckCanvas.getContext('2d');
    dctx.fillStyle = '#1c1f1e'; dctx.fillRect(0, 0, 256, 256);
    dctx.strokeStyle = '#d6a52f'; dctx.lineWidth = 18;
    for (let i = -256; i < 512; i += 64) {
      dctx.beginPath(); dctx.moveTo(i, 0); dctx.lineTo(i + 256, 256); dctx.stroke();
    }
    const deckTex = new THREE.CanvasTexture(deckCanvas);
    deckTex.colorSpace = THREE.SRGBColorSpace;
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshBasicMaterial({ map: deckTex, toneMapped: false }));
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = 0.095;
    group.add(deck);

    // 道口信号机（两侧红灯 + 交叉标志）
    this.crossingLights = [];
    for (const side of [-1, 1]) {
      const mast = new THREE.Group();
      mast.position.set(side * 7.0, 0, side * 3.8);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.0, 8), new THREE.MeshStandardMaterial({ color: 0x3a3f3e, roughness: 0.6, metalness: 0.4 }));
      pole.position.y = 1.5;
      mast.add(pole);
      const cross = new THREE.Group();
      cross.position.y = 2.7;
      for (const sign of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: sign > 0 ? 0xd23c31 : 0xf0ece0, toneMapped: false }));
        bar.rotation.z = sign * 0.7;
        cross.add(bar);
      }
      mast.add(cross);
      for (const lightY of [2.2, 2.55]) {
        const lightMat = new THREE.MeshBasicMaterial({ color: 0x2a0d09, toneMapped: false });
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), lightMat);
        light.position.set(side * 0.22, lightY, 0.08);
        mast.add(light);
        this.crossingLights.push(lightMat);
      }
      group.add(mast);
    }

    // 面向列车的道口预告牌
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 256; signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#f2efe3'; sctx.fillRect(0, 0, 256, 128);
    sctx.strokeStyle = '#b43a2f'; sctx.lineWidth = 10; sctx.strokeRect(5, 5, 246, 118);
    sctx.fillStyle = '#1a1e1f'; sctx.font = '700 48px "PingFang SC", sans-serif'; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
    sctx.fillText('道 口', 128, 64);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false, side: THREE.DoubleSide }));
    sign.position.set(4.4, 2.6, -5.6);
    sign.rotation.y = Math.PI;
    group.add(sign);
    this.levelCrossing = { s, group };
  }

  #drawDepartureBoard(board) {
    const ctx = board.ctx;
    if (!ctx) return;
    const w = 720, h = 260;
    const seconds = Math.floor(this.worldClock ?? 0) % 86400;
    const hh = String(Math.floor(seconds / 3600)).padStart(2, '0');
    const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
    ctx.fillStyle = '#061012';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0a1b20';
    ctx.fillRect(0, 0, w, 48);
    ctx.fillStyle = '#e8c77a';
    ctx.font = '650 26px "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('秋山线  AKIYAMA LINE', 22, 25);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fe5c4';
    ctx.font = '600 26px "SF Mono", "PingFang SC", monospace';
    ctx.fillText(`${hh}:${mm}`, w - 20, 25);
    ctx.strokeStyle = 'rgba(158, 229, 196, 0.22)';
    ctx.beginPath();
    ctx.moveTo(20, 58);
    ctx.lineTo(w - 20, 58);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3ede0';
    ctx.font = '650 38px "PingFang SC", sans-serif';
    ctx.fillText('环线列车', 22, 104);
    ctx.fillStyle = '#a9b3b2';
    ctx.font = '400 25px "PingFang SC", sans-serif';
    ctx.fillText(`下一站  ${board.nextName}`, 22, 158);
    ctx.fillStyle = '#e8c77a';
    ctx.font = '600 22px "PingFang SC", sans-serif';
    ctx.fillText('1 站台', 22, 208);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fe5c4';
    ctx.fillText('准点', w - 22, 208);
    ctx.fillText(this.stationName ?? '', w - 22, 158);
    board.texture.needsUpdate = true;
  }

  #drawStationClock(clock) {
    const ctx = clock.ctx;
    const w = 256;
    ctx.clearRect(0, 0, w, w);
    ctx.fillStyle = '#f0ede2';
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#202526'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#202526';
    const seconds = ((this.worldClock % 86400) + 86400) % 86400;
    const h = Math.floor(seconds / 3600) % 24;
    const m = Math.floor(seconds / 60) % 60;
    const sec = Math.floor(seconds % 60);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const inner = i % 5 === 0 ? 88 : 101;
      ctx.lineWidth = i % 5 === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
      ctx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
      ctx.stroke();
    }
    const minuteAngle = (m / 60) * Math.PI * 2 - Math.PI / 2;
    const hourAngle = ((h % 12) / 12 + m / 720) * Math.PI * 2 - Math.PI / 2;
    const secondAngle = (sec / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#202526'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + Math.cos(hourAngle) * 60, 128 + Math.sin(hourAngle) * 60); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + Math.cos(minuteAngle) * 92, 128 + Math.sin(minuteAngle) * 92); ctx.stroke();
    ctx.strokeStyle = '#b43a2f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + Math.cos(secondAngle) * 98, 128 + Math.sin(secondAngle) * 98); ctx.stroke();
    ctx.fillStyle = '#b43a2f'; ctx.beginPath(); ctx.arc(128, 128, 5, 0, Math.PI * 2); ctx.fill();
    clock.texture.needsUpdate = true;
  }

  #buildMountains() {
    if (this.textures.mountainRing) return;
    const nearMat = new THREE.MeshStandardMaterial({ color: 0x6a7a66, roughness: 1, flatShading: true });
    const farMat = new THREE.MeshStandardMaterial({ color: 0x87949a, roughness: 1, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.9, flatShading: true });
    const group = new THREE.Group();

    // 近处丘陵山脊
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + this.rand() * 0.16;
      const radius = 1580 + this.rand() * 420;
      const height = 40 + this.rand() * 75;
      const base = 240 + this.rand() * 280;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const ground = this.terrainHeightAt(x, z);
      const mountain = new THREE.Mesh(ruggedMountainGeometry(base, height, this.rand() * 8, 8 + Math.floor(this.rand() * 3)), nearMat);
      mountain.position.set(x, ground + height * 0.5 - 12, z);
      mountain.rotation.y = this.rand() * Math.PI;
      group.add(mountain);
    }

    // 远处高山（有照片级山脊环时不重复堆叠低模远山）
    if (!this.textures.mountainRing) for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 + this.rand() * 0.14;
      const radius = 2050 + this.rand() * 460;
      const height = 110 + this.rand() * 180;
      const base = 280 + this.rand() * 340;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const ground = this.terrainHeightAt(x, z);
      const mountain = new THREE.Mesh(ruggedMountainGeometry(base, height, this.rand() * 8, 9 + Math.floor(this.rand() * 3)), farMat);
      mountain.position.set(x, ground + height * 0.5 - 18, z);
      mountain.rotation.y = this.rand() * Math.PI;
      group.add(mountain);
      if (height > 225 && this.rand() > 0.25) {
        const snow = new THREE.Mesh(ruggedMountainGeometry(base * 0.3, height * 0.24, this.rand() * 8, 7), snowMat);
        snow.position.set(x, ground + height * 0.88 - 18, z);
        snow.rotation.y = mountain.rotation.y;
        group.add(snow);
      }
    }
    this.scene.add(group);
  }

  #buildHouses() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b4135, roughness: 0.9, flatShading: true });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffcf87, toneMapped: false });
    const group = new THREE.Group();
    const villageAngle = 2.28;
    for (let i = 0; i < 16; i++) {
      const angle = villageAngle + (this.rand() - 0.5) * 0.22;
      const radius = 930 + this.rand() * 190;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = this.terrainHeightAt(x, z);
      const w = 5 + this.rand() * 5;
      const d = 4.5 + this.rand() * 3.5;
      const h = 3.2 + this.rand() * 1.8;
      const house = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      body.position.y = h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w * 0.78, h * 0.5, d * 0.78);
      roof.position.y = h + h * 0.24;
      roof.castShadow = true;
      house.add(roof);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), winMat);
      win.position.set(0, h * 0.55, d / 2 + 0.01);
      house.add(win);
      house.position.set(x, y, z);
      house.rotation.y = this.rand() * Math.PI * 2;
      group.add(house);
    }
    this.scene.add(group);
  }

  #buildClouds() {
    const tex = cloudTexture();
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: 0xffe1c2,
        transparent: true,
        opacity: 0.58 + this.rand() * 0.24,
        depthWrite: false,
        toneMapped: true,
      });
      const sprite = new THREE.Sprite(mat);
      const angle = this.rand() * Math.PI * 2;
      const dist = 1300 + this.rand() * 1300;
      sprite.position.set(Math.cos(angle) * dist, 430 + this.rand() * 500, Math.sin(angle) * dist);
      const s = 460 + this.rand() * 700;
      sprite.scale.set(s, s * 0.3, 1);
      sprite.userData.baseX = sprite.position.x;
      sprite.userData.phase = this.rand() * Math.PI * 2;
      sprite.userData.baseOpacity = mat.opacity;
      this.scene.add(sprite);
      this.clouds.push(sprite);
    }
  }

  setClock(hourFloat) {
    this.worldClock = hourFloat * 3600;
    const night = this.nightMode || hourFloat >= 19;
    const elevation = THREE.MathUtils.degToRad(night ? 34 : 16.5 - Math.max(0, hourFloat - 16.33) * 4.2);
    const azimuth = THREE.MathUtils.degToRad(night ? 205 : 18);
    const dir = new THREE.Vector3(
      Math.cos(elevation) * Math.sin(azimuth),
      Math.sin(elevation),
      Math.cos(elevation) * Math.cos(azimuth)
    ).normalize();
    this.sunDirection = dir;
    this.sun.color.setHSL(0.075, 0.6, 0.72);
    if (this.waterUniforms) {
      this.waterUniforms.uSky.value.setHSL(0.06, 0.65, 0.58);
      this.waterUniforms.uSun.value.copy(this.sun.color);
    }
  }

  setSignalStates(states) {
    for (const signal of this.signals) {
      const state = states.get(signal.id);
      if (state) signal.setState(state);
    }
  }


  #buildRain() {
    const count = 2400;
    const positions = new Float32Array(count * 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({
      color: 0xb9cfdd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: true,
    });
    this.rainMesh = new THREE.LineSegments(geometry, material);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    this.scene.add(this.rainMesh);
    this.rainPositions = positions;
    this.rainDrops = [];
    for (let i = 0; i < count; i++) {
      this.rainDrops.push({
        x: (this.rand() - 0.5) * 70,
        y: this.rand() * 40,
        z: (this.rand() - 0.5) * 70,
        speed: 20 + this.rand() * 16,
        length: 0.45 + this.rand() * 0.8,
      });
    }
  }

  #registerWet(material, wetRoughness, wetColorHex) {
    this.wetMaterials.push({
      material,
      dryRoughness: material.roughness,
      wetRoughness,
      dryColor: material.color.clone(),
      wetColor: new THREE.Color(wetColorHex),
    });
  }

  setNightMode(on) {
    this.nightMode = !!on;
    if (this.skyMaterial) {
      const night = this.textures.nightSky;
      this.skyMaterial.uniforms.uSkyMap.value = on && night ? night : this.skyTexture;
    }
    if (this.waterUniforms) {
      const night = this.textures.nightSky;
      this.waterUniforms.uSkyMap.value = on && night ? night : this.skyTexture;
    }
    if (this.mountainRing) {
      this.mountainRing.material.color.setHex(on ? 0x3b4d63 : 0xffffff);
    }
    if (!on) this.sun.color.copy(this.daySunColor);
    this.setWeather(this.raining);
  }

  #applyNightLighting() {
    for (const cloud of this.clouds ?? []) {
      cloud.material.color.setHex(0x2b3850);
      cloud.material.opacity = (cloud.userData.baseOpacity ?? 0.6) * 0.24;
    }
    this.sun.color.copy(this.nightSunColor);
    this.sun.intensity = this.raining ? 0.28 : 0.55;
    this.baseHemi = this.raining ? 0.22 : 0.26;
    this.baseAmbient = this.raining ? 0.13 : 0.11;
    this.hemi.color.setHex(0x5d789d);
    this.hemi.groundColor.setHex(0x171d24);
    this.hemi.intensity = this.baseHemi;
    this.ambient.intensity = this.baseAmbient;
    this.scene.fog.color.setHex(this.raining ? 0x121d28 : 0x0a1421);
    this.scene.fog.near = this.raining ? 320 : 540;
    this.scene.fog.far = this.raining ? 2200 : 3200;
    if (this.skyMaterial) this.skyMaterial.uniforms.uIntensity.value = this.textures.nightSky ? 0.78 : 0.32;
    this.scene.environmentIntensity = 0.14;
    if (this.mountainRing) this.mountainRing.visible = !this.raining;
  }

  setFogMode(on) {
    this.fogMode = !!on;
    this.setWeather(this.raining);
  }

  #applyFogLighting() {
    const night = this.nightMode;
    this.sun.color.copy(night ? this.nightSunColor : this.daySunColor);
    this.sun.intensity = night ? 0.3 : 0.95;
    this.baseHemi = night ? 0.25 : 0.55;
    this.baseAmbient = night ? 0.14 : 0.28;
    this.hemi.color.setHex(night ? 0x5d789d : 0xb6d2ef);
    this.hemi.groundColor.setHex(night ? 0x171d24 : 0x6a5940);
    this.hemi.intensity = this.baseHemi;
    this.ambient.intensity = this.baseAmbient;
    this.scene.fog.color.setHex(night ? 0x141b22 : 0xa7adb0);
    this.scene.fog.near = night ? 90 : 120;
    this.scene.fog.far = night ? 800 : 1100;
    if (this.skyMaterial) this.skyMaterial.uniforms.uIntensity.value = night ? 0.3 : 0.52;
    this.scene.environmentIntensity = night ? 0.14 : 0.26;
    if (this.mountainRing) this.mountainRing.visible = false;
    for (const cloud of this.clouds ?? []) {
      cloud.material.color.setHex(night ? 0x2b3850 : 0xd9d5cd);
      cloud.material.opacity = (cloud.userData.baseOpacity ?? 0.6) * 0.55;
    }
  }

  #buildLightning() {
    const variants = [];
    for (let v = 0; v < 3; v++) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 512);
      ctx.strokeStyle = '#eef7ff';
      ctx.shadowColor = '#8dc8ff';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let x = 128 + (this.rand() - 0.5) * 40;
      let y = -10;
      ctx.moveTo(x, y);
      while (y < 520) {
        y += 18 + this.rand() * 34;
        x += (this.rand() - 0.5) * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let b = 0; b < 5; b++) {
        const bx = 60 + this.rand() * 136;
        const by = 100 + this.rand() * 300;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + (this.rand() - 0.5) * 60, by + 30 + this.rand() * 70);
        ctx.lineTo(bx + (this.rand() - 0.5) * 90, by + 90 + this.rand() * 100);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      variants.push(tex);
    }
    this.lightningTextures = variants;
    const material = new THREE.SpriteMaterial({
      map: variants[0],
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.lightningSprite = new THREE.Sprite(material);
    this.lightningSprite.visible = false;
    this.lightningSprite.scale.set(95, 250, 1);
    this.lightningSprite.renderOrder = 30;
    this.scene.add(this.lightningSprite);
    this.lightningLight = new THREE.PointLight(0xdceeff, 0, 2200, 1.6);
    this.scene.add(this.lightningLight);
  }

  triggerLightning(cameraPosition = null, focus = null) {
    if (!this.lightningSprite) return;
    let pos = focus ?? cameraPosition ?? this.lightningLight.position;
    if (focus && cameraPosition) {
      const ahead = focus.clone().sub(cameraPosition);
      ahead.y = 0;
      if (ahead.lengthSq() > 0.001) pos = focus.clone().addScaledVector(ahead.normalize(), 95 + this.rand() * 120);
    }
    const x = pos.x + (this.rand() - 0.5) * 110;
    const z = pos.z + (this.rand() - 0.5) * 110;
    const y = pos.y + 45 + this.rand() * 55;
    this.lightningSprite.position.set(x, y, z);
    this.lightningSprite.material.map = this.lightningTextures[Math.floor(this.rand() * this.lightningTextures.length)];
    this.lightningSprite.material.needsUpdate = true;
    this.lightningSprite.material.opacity = 0.95;
    this.lightningSprite.visible = true;
    this.lightningLight.position.set(x, y, z);
    this.lightningLight.intensity = 45;
    this.lightningFlash = 1;
    this.onLightning?.({ power: 0.75 + this.rand() * 0.25 });
  }

  clearLightning() {
    this.lightningFlash = 0;
    if (this.lightningSprite) {
      this.lightningSprite.visible = false;
      this.lightningSprite.material.opacity = 0;
    }
    if (this.lightningLight) this.lightningLight.intensity = 0;
  }

  #updateLightning(dt, cameraPosition, tunnel, trainPosition) {
    if (!this.lightningSprite) return;
    if (this.raining && tunnel < 0.25) {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.nextLightning = 7 + this.rand() * 13;
        this.triggerLightning(cameraPosition, trainPosition);
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.8);
      const flash = this.lightningFlash;
      this.lightningSprite.material.opacity = flash * 0.95;
      this.lightningSprite.visible = flash > 0.02;
      this.lightningLight.intensity = flash * 45;
    }
  }

  setAlightingDemand(stationIndex, count) {
    this.alightDemand ??= new Map();
    this.alightDemand.set(stationIndex, Math.max(0, Math.round(count)));
  }

  setWeather(raining) {
    this.raining = !!raining;
    if (this.puddleMesh) this.puddleMesh.visible = this.raining;
    if (!this.raining) this.clearLightning();
    else this.nextLightning = Math.min(this.nextLightning, 4 + this.rand() * 5);
    this.baseHemi = this.raining ? 0.6 : 0.7;
    this.baseAmbient = this.raining ? 0.32 : 0.24;
    this.hemi.intensity = this.baseHemi;
    this.ambient.intensity = this.baseAmbient;
    if (this.raining) {
      this.sun.intensity = 1.7;
      this.scene.fog.color.setHex(0xa9b2b5);
      this.scene.fog.near = 320;
      this.scene.fog.far = 2400;
      if (this.skyMaterial) this.skyMaterial.uniforms.uIntensity.value = 0.5;
      this.scene.environmentIntensity = 0.35;
      this.rainMesh.visible = true;
      this.rainMesh.material.opacity = 0.32;
      if (this.mountainRing) this.mountainRing.visible = false;
    } else {
      this.sun.intensity = 3.2;
      this.scene.fog.color.setHex(0xe9bb91);
      this.scene.fog.near = 900;
      this.scene.fog.far = 4300;
      if (this.skyMaterial) this.skyMaterial.uniforms.uIntensity.value = 1.0;
      this.scene.environmentIntensity = 0.5;
      if (this.mountainRing) this.mountainRing.visible = true;
    }
    for (const entry of this.wetMaterials) {
      entry.material.roughness = this.raining ? entry.wetRoughness : entry.dryRoughness;
      entry.material.color.copy(this.raining ? entry.wetColor : entry.dryColor);
    }
    if (this.fogMode) {
      this.#applyFogLighting();
    } else if (this.nightMode) {
      this.#applyNightLighting();
    } else {
      this.sun.color.copy(this.daySunColor);
      this.hemi.color.setHex(0xb6d2ef);
      this.hemi.groundColor.setHex(0x6a5940);
      if (this.mountainRing) {
        this.mountainRing.material.color.setHex(0xffffff);
        this.mountainRing.visible = !this.raining;
      }
      for (const cloud of this.clouds ?? []) {
        cloud.material.color.setHex(0xffe1c2);
        cloud.material.opacity = cloud.userData.baseOpacity ?? 0.6;
      }
    }
  }

  #updateRain(dt, cameraPosition, tunnel) {
    if (!this.rainMesh) return;
    const target = this.raining ? 0.36 * (1 - tunnel) : 0;
    const material = this.rainMesh.material;
    material.opacity += (target - material.opacity) * Math.min(1, dt * 4);
    this.rainMesh.visible = material.opacity > 0.005;
    if (!this.rainMesh.visible) return;
    const positions = this.rainPositions;
    const cx = cameraPosition.x;
    const cy = cameraPosition.y;
    const cz = cameraPosition.z;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const drop = this.rainDrops[i];
      drop.y -= drop.speed * dt;
      drop.x += 4.5 * dt;
      drop.z += 1.2 * dt;
      if (drop.y < 0) drop.y += 40;
      if (drop.x > 35) drop.x -= 70;
      if (drop.z > 35) drop.z -= 70;
      const px = cx + drop.x;
      const py = cy - 6 + drop.y;
      const pz = cz + drop.z;
      const o = i * 6;
      positions[o] = px;
      positions[o + 1] = py;
      positions[o + 2] = pz;
      positions[o + 3] = px + 0.18;
      positions[o + 4] = py - drop.length;
      positions[o + 5] = pz + 0.05;
    }
    this.rainMesh.geometry.attributes.position.needsUpdate = true;
  }

  update(dt, { trainPosition, trainS, cameraPosition, timeOfDay, doorsOpen = false, trainSpeedKmh = 0 }) {
    this.time += dt;
    if (timeOfDay !== undefined) this.setClock(timeOfDay);

    if (this.skyMesh) this.skyMesh.position.copy(cameraPosition);

    if (this.sunDirection) {
      const focus = trainPosition.clone();
      this.sun.position.copy(focus).addScaledVector(this.sunDirection, 260);
      this.sun.target.position.copy(focus);
      this.sun.target.updateMatrixWorld();
      if (this.sunFlare) {
        this.sunFlare.position.copy(cameraPosition).addScaledVector(this.sunDirection, 2600);
        this.sunFlare.visible = !this.nightMode && !this.fogMode && !this.raining;
      }
    }

    // 隧道内变暗，车灯由列车自己控制；这里只把环境光略微压低
    const tunnel = this.route.tunnelFactor(trainS);
    this.hemi.intensity = THREE.MathUtils.lerp(this.baseHemi, 0.22, tunnel);
    this.ambient.intensity = THREE.MathUtils.lerp(this.baseAmbient, 0.14, tunnel);
    this.#updateRain(dt, cameraPosition, tunnel);
    this.#updateLightning(dt, cameraPosition, tunnel, trainPosition);

    // 站台乘客缓慢走动；车门打开时，部分乘客走向列车并登车
    if (this.passengerBodiesMesh && this.passengerAgents) {
      const agents = this.passengerAgents;
      let nearStation = null;
      if (doorsOpen && trainSpeedKmh < 1) {
        for (const station of this.route.stations) {
          if (Math.abs(this.route.signedDelta(trainS, station.stopS)) < 42) {
            nearStation = station;
            break;
          }
        }
      }
      if (nearStation && this.boardingStation !== nearStation.index) {
        this.boardingStation = nearStation.index;
        this.boardingTime = 0;
      } else if (!nearStation) {
        this.boardingStation = null;
        this.boardingTime = 0;
      }
      if (this.boardingStation != null) this.boardingTime = (this.boardingTime ?? 0) + dt;
      if (nearStation && this.alightStation !== nearStation.index) {
        this.alightStation = nearStation.index;
        const demand = this.alightDemand?.get(nearStation.index) ?? 5;
        let started = 0;
        for (const agent of this.alightAgents ?? []) {
          if (agent.stationIndex === nearStation.index && started < demand) {
            agent.active = true;
            agent.t = 0;
            agent.s = agent.startS;
            started++;
          }
        }
      } else if (!nearStation) {
        this.alightStation = null;
      }
      const boardK = Math.min(1, (this.boardingTime ?? 0) / 2.8);
      for (let i = 0; i < agents.length; i++) {
        const agent = agents[i];
        const boarding = this.boardingStation === agent.stationIndex && agent.boardEligible;
        let s = agent.s + Math.sin(this.time * 0.28 + agent.phase) * 1.8;
        let lateral = agent.lateral;
        let scale = agent.scale;
        if (boarding) {
          const ease = boardK * boardK * (3 - 2 * boardK);
          s += (nearStation.stopS - agent.s) * ease * 0.18;
          lateral = agent.lateral + (2.48 - agent.lateral) * ease;
          if (boardK > 0.9) scale = 0;
        }
        const p = this.route.offsetAt(s, lateral, 1.25, _p);
        const bob = Math.max(0, Math.sin(this.time * 2.1 + agent.phase)) * 0.008;
        dummy.position.set(p.x, p.y + bob, p.z);
        dummy.rotation.set(
          Math.sin(this.time * 1.15 + agent.phase) * 0.008,
          agent.phase + (boarding ? boardK * 1.2 : 0),
          Math.cos(this.time * 0.9 + agent.phase) * 0.009
        );
        dummy.scale.set(scale * (agent.buildX ?? 1), scale, scale * (agent.buildZ ?? 1));
        dummy.updateMatrix();
        for (const mesh of this.passengerHumanMeshes ?? []) mesh.setMatrixAt(i, dummy.matrix);
        if (this.crowdGlbMeshes) {
          const poseMesh = this.crowdGlbMeshes[agent.glbPose];
          if (poseMesh && agent.glbSlot != null) poseMesh.setMatrixAt(agent.glbSlot, dummy.matrix);
        }
        if (this.crowdShadowMesh) {
          dummy.position.set(p.x, p.y + 0.012, p.z);
          dummy.rotation.set(0, agent.phase, 0);
          dummy.scale.setScalar(scale > 0.2 ? scale * 0.55 : 0);
          dummy.updateMatrix();
          this.crowdShadowMesh.setMatrixAt(i, dummy.matrix);
        }
        if (this.hatMesh) {
          if (agent.hat && scale > 0.2) this.hatMesh.setMatrixAt(i, dummy.matrix);
          else {
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            this.hatMesh.setMatrixAt(i, dummy.matrix);
          }
        }
        if (this.phoneMesh) {
          if (agent.phone && scale > 0.2) {
            dummy.position.set(p.x, p.y + bob, p.z);
            dummy.rotation.set(0, agent.phase + (boarding ? boardK * 1.2 : 0), 0);
            dummy.scale.set(scale * (agent.buildX ?? 1), scale, scale * (agent.buildZ ?? 1));
            dummy.updateMatrix();
            this.phoneMesh.setMatrixAt(i, dummy.matrix);
          } else {
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            this.phoneMesh.setMatrixAt(i, dummy.matrix);
          }
        }
        if (this.backpackMesh) {
          const hasPack = agent.backpack && scale > 0.2;
          const yaw = agent.phase + (boarding ? boardK * 1.2 : 0);
          dummy.position.set(p.x - Math.sin(yaw) * 0.19 * scale, p.y + 1.02 + bob, p.z - Math.cos(yaw) * 0.19 * scale);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.setScalar(hasPack ? scale : 0);
          dummy.updateMatrix();
          this.backpackMesh.setMatrixAt(i, dummy.matrix);
        }
        if (this.passengerUmbrellasMesh) {
          const hasUmbrella = agent.umbrella && scale > 0.2;
          dummy.position.set(p.x, p.y + 1.82 + bob, p.z);
          dummy.rotation.set(0, agent.phase + (boarding ? boardK * 0.4 : 0), 0);
          dummy.scale.setScalar(hasUmbrella ? agent.scale : 0);
          dummy.updateMatrix();
          this.passengerUmbrellasMesh.setMatrixAt(i, dummy.matrix);
        }
      }
      for (const mesh of this.passengerHumanMeshes ?? []) mesh.instanceMatrix.needsUpdate = true;
      for (const mesh of this.crowdGlbMeshes ?? []) mesh.instanceMatrix.needsUpdate = true;
      if (this.crowdShadowMesh) this.crowdShadowMesh.instanceMatrix.needsUpdate = true;
      if (this.backpackMesh) this.backpackMesh.instanceMatrix.needsUpdate = true;
      if (this.hatMesh) this.hatMesh.instanceMatrix.needsUpdate = true;
      if (this.phoneMesh) this.phoneMesh.instanceMatrix.needsUpdate = true;
      if (this.passengerUmbrellasMesh) {
        this.passengerUmbrellasMesh.visible = this.raining;
        this.passengerUmbrellasMesh.instanceMatrix.needsUpdate = true;
      }
      if (this.alightBodiesMesh && this.alightAgents) {
        for (let i = 0; i < this.alightAgents.length; i++) {
          const agent = this.alightAgents[i];
          let scale = 0;
          if (agent.active) {
            agent.t = Math.min(1, agent.t + dt / 2.8);
            agent.s = agent.startS - agent.t * 13;
            const lateral = 2.55 + agent.t * 1.15;
            const p = this.route.offsetAt(agent.s, lateral, 1.25, _p);
            scale = agent.t < 0.82 ? 1 : Math.max(0, 1 - (agent.t - 0.82) / 0.18);
            dummy.position.set(p.x, p.y, p.z);
            dummy.rotation.set(0, agent.phase + Math.PI, 0);
            dummy.scale.set(scale * agent.scale * (agent.buildX ?? 1), scale * agent.scale, scale * agent.scale * (agent.buildZ ?? 1));
            dummy.updateMatrix();
            for (const mesh of this.alightHumanMeshes ?? []) mesh.setMatrixAt(i, dummy.matrix);
            if (this.alightGlbMeshes) {
              const poseMesh = this.alightGlbMeshes[agent.glbPose];
              if (poseMesh && agent.glbSlot != null) poseMesh.setMatrixAt(agent.glbSlot, dummy.matrix);
            }
            if (agent.t >= 1) agent.active = false;
          } else {
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            for (const mesh of this.alightHumanMeshes ?? []) mesh.setMatrixAt(i, dummy.matrix);
            if (this.alightGlbMeshes) {
              const poseMesh = this.alightGlbMeshes[agent.glbPose];
              if (poseMesh && agent.glbSlot != null) poseMesh.setMatrixAt(agent.glbSlot, dummy.matrix);
            }
          }
        }
        for (const mesh of this.alightHumanMeshes ?? []) mesh.instanceMatrix.needsUpdate = true;
        for (const mesh of this.alightGlbMeshes ?? []) mesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.levelCrossing) {
      const distance = Math.abs(this.route.signedDelta(trainS, this.levelCrossing.s));
      const active = distance < 520;
      const on = active && Math.floor(this.time * 2.4) % 2 === 0;
      for (const light of this.crossingLights) light.color.setHex(on ? 0xff3b2f : 0x2a0d09);
    }
    if (this.stationClocks) {
      const second = Math.floor(this.worldClock);
      for (const clock of this.stationClocks) {
        if (clock.lastSecond !== second) {
          clock.lastSecond = second;
          this.#drawStationClock(clock);
        }
      }
    }
    if (this.departureBoards) {
      const second = Math.floor(this.worldClock);
      for (const board of this.departureBoards) {
        if (board.lastSecond !== second) {
          board.lastSecond = second;
          this.#drawDepartureBoard(board);
        }
      }
    }

    if (this.waterUniforms) {
      this.waterUniforms.uTime.value = this.time;
      if (this.sunDirection) this.waterUniforms.uSunDir.value.copy(this.sunDirection);
    }
    this.#updateBirds(dt);
    this.#updatePigeons(dt);
    this.#updateFabLod(cameraPosition);
    this.branch?.update?.(dt);

    for (let i = 0; i < this.clouds.length; i++) {
      const cloud = this.clouds[i];
      cloud.position.x = cloud.userData.baseX + Math.sin(this.time * 0.008 + cloud.userData.phase) * 40;
    }
  }
}
