import * as THREE from '../vendor/three.module.js';
import { ROUTE, SPEED_FEATURES, TUNNEL } from './tuning.js';

const UP = new THREE.Vector3(0, 1, 0);

export const STATIONS = ROUTE.stationDefs.map((def, index) => ({ ...def, index }));

export class Route {
  constructor() {
    const pts = ROUTE.points.map(([x, z, y]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.curve.updateArcLengths();
    this.length = this.curve.getLength();
    this.step = 2;
    this.sampleCount = Math.max(64, Math.ceil(this.length / this.step));
    this.sampleStep = this.length / this.sampleCount;
    this.samples = [];

    for (let i = 0; i < this.sampleCount; i++) {
      const u = i / this.sampleCount;
      const p = this.curve.getPointAt(u);
      const t = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(UP, t).normalize();
      this.samples.push({ s: i * this.sampleStep, p, t, right, grade: t.y });
    }

    this.stations = STATIONS.map((def) => ({
      ...def,
      stopS: this.wrapS(def.t * this.length),
      platformStart: this.wrapS(def.t * this.length - ROUTE.platformBehindM),
      platformEnd: this.wrapS(def.t * this.length + ROUTE.platformAheadM),
    })).sort((a, b) => a.stopS - b.stopS);
    this.stations.forEach((station, index) => { station.index = index; });

    this.tunnel = {
      centerS: TUNNEL.t * this.length,
      half: TUNNEL.halfM,
    };
    this.tunnel.startS = this.wrapS(this.tunnel.centerS - TUNNEL.halfM);
    this.tunnel.endS = this.wrapS(this.tunnel.centerS + TUNNEL.halfM);

    this.speedSegments = this.#buildSpeedSegments();
    this.signals = this.#buildSignals();
    this.limitBoards = this.#buildLimitBoards();
  }

  wrapS(s) {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  // 从 from 沿运行方向到 to 的距离，0..L
  ahead(from, to) {
    const L = this.length;
    return ((to - from) % L + L) % L;
  }

  // 两点之间沿轨道的最短有符号距离，-L/2..L/2
  signedDelta(a, b) {
    const L = this.length;
    return ((a - b + L / 2) % L + L) % L - L / 2;
  }

  indexAt(s) {
    const f = this.wrapS(s) / this.sampleStep;
    const i = Math.floor(f);
    return { i: i % this.sampleCount, j: (i + 1) % this.sampleCount, a: f - Math.floor(f) };
  }

  pointAt(s, out = new THREE.Vector3()) {
    const { i, j, a } = this.indexAt(s);
    const p0 = this.samples[i].p;
    const p1 = this.samples[j].p;
    return out.copy(p0).lerp(p1, a);
  }

  tangentAt(s, out = new THREE.Vector3()) {
    const { i, j, a } = this.indexAt(s);
    return out.copy(this.samples[i].t).lerp(this.samples[j].t, a).normalize();
  }

  rightAt(s, out = new THREE.Vector3()) {
    return out.crossVectors(UP, this.tangentAt(s, out)).normalize();
  }

  gradeAt(s) {
    const { i, j, a } = this.indexAt(s);
    return (this.samples[i].grade * (1 - a) + this.samples[j].grade * a) * 1000; // 千分比
  }

  curvatureAt(s) {
    const d = 6;
    const t0 = this.tangentAt(this.wrapS(s - d), new THREE.Vector3());
    const t1 = this.tangentAt(this.wrapS(s + d), new THREE.Vector3());
    // 有符号水平转角 / 弧长
    const yaw0 = Math.atan2(t0.x, t0.z);
    const yaw1 = Math.atan2(t1.x, t1.z);
    let dy = yaw1 - yaw0;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    return dy / (d * 2);
  }

  frameAt(s, out = {}) {
    const pos = this.pointAt(s, out.position || (out.position = new THREE.Vector3()));
    const forward = this.tangentAt(s, out.forward || (out.forward = new THREE.Vector3()));
    const right = out.right || (out.right = new THREE.Vector3());
    right.crossVectors(UP, forward).normalize();
    const up = out.up || (out.up = new THREE.Vector3());
    up.crossVectors(forward, right).normalize();
    out.s = this.wrapS(s);
    return out;
  }

  // 在轨道局部坐标里取世界坐标：lateral 沿行进方向右侧，vertical 沿轨道法向上方
  offsetAt(s, lateral, vertical, out = new THREE.Vector3()) {
    const { i, j, a } = this.indexAt(s);
    const p0 = this.samples[i].p;
    const p1 = this.samples[j].p;
    out.copy(p0).lerp(p1, a);
    const r0 = this.samples[i].right;
    const r1 = this.samples[j].right;
    const rx = r0.x * (1 - a) + r1.x * a;
    const rz = r0.z * (1 - a) + r1.z * a;
    const rl = Math.hypot(rx, rz) || 1;
    out.x += (rx / rl) * lateral;
    out.z += (rz / rl) * lateral;
    out.y += vertical;
    return out;
  }

  limitAt(s) {
    const ss = this.wrapS(s);
    const segs = this.speedSegments;
    for (let k = 0; k < segs.length; k++) {
      const seg = segs[k];
      const end = seg.end;
      if (end > seg.start) {
        if (ss >= seg.start && ss < end) return seg.limitKmh;
      } else if (ss >= seg.start || ss < end) {
        return seg.limitKmh;
      }
    }
    return ROUTE.baseLimitKmh;
  }

  nextLimitChange(s) {
    const ss = this.wrapS(s);
    let best = null;
    for (const seg of this.speedSegments) {
      const d = this.ahead(ss, seg.start);
      if (d > 0.5 && d < (best?.distance ?? Infinity)) {
        best = { distance: d, limitKmh: seg.limitKmh, startS: seg.start, label: seg.label };
      }
    }
    return best;
  }

  currentLimitSegment(s) {
    const ss = this.wrapS(s);
    for (const seg of this.speedSegments) {
      const end = seg.end;
      if (end > seg.start) {
        if (ss >= seg.start && ss < end) return seg;
      } else if (ss >= seg.start || ss < end) return seg;
    }
    return this.speedSegments[0];
  }

  #buildSpeedSegments() {
    const L = this.length;
    const step = 5;
    const n = Math.ceil(L / step);
    const limits = new Array(n);
    for (let i = 0; i < n; i++) {
      const s = i * step;
      let limit = ROUTE.baseLimitKmh;
      for (const station of this.stations) {
        const toStation = this.ahead(s, station.stopS);
        const fromStation = this.ahead(station.stopS, s);
        if (toStation <= ROUTE.stationApproachM || fromStation <= ROUTE.stationDepartureM) {
          limit = Math.min(limit, ROUTE.stationLimitKmh);
        }
      }
      for (const feature of SPEED_FEATURES) {
        const center = feature.t * L;
        const delta = Math.abs(this.signedDelta(s, center));
        if (delta <= feature.halfM + 55) limit = Math.min(limit, feature.limitKmh);
      }
      limits[i] = limit;
    }
    // 环线：找到与起点相同的一段，保证 0 处的段正确
    const segments = [];
    let current = null;
    for (let i = 0; i < n; i++) {
      const s = i * step;
      const limit = limits[i];
      if (!current || current.limitKmh !== limit) {
        if (current) {
          current.end = s;
          segments.push(current);
        }
        current = { start: s, end: L, limitKmh: limit, label: this.#limitLabel(limit) };
      }
    }
    if (current) {
      current.end = L;
      segments.push(current);
    }
    // 合并尾部与首部相同限速：让首段跨越 0 点，变成一个环绕段
    if (segments.length > 1 && segments[0].limitKmh === segments[segments.length - 1].limitKmh) {
      const tail = segments.pop();
      segments[0].start = tail.start;
    }
    return segments;
  }

  #limitLabel(limit) {
    if (limit >= ROUTE.baseLimitKmh) return '区间限速';
    if (limit <= 60) return '隧道限速';
    if (limit <= 70) return '曲线限速';
    if (limit <= 80) return '进站限速';
    return '临时限速';
  }

  #buildSignals() {
    const signals = [];
    const add = (s, type, stationIndex = -1) => {
      signals.push({ s: this.wrapS(s), type, stationIndex, id: signals.length });
    };
    for (const station of this.stations) {
      add(station.stopS - ROUTE.approachSignalBeforeM, 'approach', station.index);
      add(station.stopS + ROUTE.departureSignalAfterM, 'departure', station.index);
    }
    for (const t of [0.155, 0.36, 0.49, 0.715, 0.87]) {
      const s = t * this.length;
      let clash = false;
      for (const sig of signals) {
        if (Math.min(this.ahead(sig.s, s), this.ahead(s, sig.s)) < 110) clash = true;
      }
      if (!clash) add(s, 'block');
    }
    signals.sort((a, b) => a.s - b.s);
    signals.forEach((sig, i) => { sig.id = i; });
    return signals;
  }

  #buildLimitBoards() {
    const boards = [];
    for (let i = 0; i < this.speedSegments.length; i++) {
      const seg = this.speedSegments[i];
      const prev = this.speedSegments[(i - 1 + this.speedSegments.length) % this.speedSegments.length];
      if (!prev || seg.limitKmh !== prev.limitKmh) {
        boards.push({ s: seg.start, limitKmh: seg.limitKmh, label: seg.label });
      }
    }
    return boards;
  }

  signalAhead(s) {
    const ss = this.wrapS(s);
    let best = null;
    for (const sig of this.signals) {
      const d = this.ahead(ss, sig.s);
      if (d > 0.2 && d < (best?.distance ?? Infinity)) best = { signal: sig, distance: d };
    }
    return best;
  }

  stationAhead(s, includeCurrent = true) {
    const ss = this.wrapS(s);
    let best = null;
    for (const station of this.stations) {
      const d = this.ahead(ss, station.stopS);
      if (!includeCurrent && d > this.length - ROUTE.stopZoneM) continue;
      if (d < (best?.distance ?? Infinity)) best = { station, distance: d };
    }
    return best;
  }

  nextStationAfter(s, stationIndex) {
    const nextIndex = (stationIndex + 1) % this.stations.length;
    return this.stations[nextIndex];
  }

  isInTunnel(s) {
    const d = Math.abs(this.signedDelta(this.wrapS(s), this.tunnel.centerS));
    return d <= this.tunnel.half;
  }

  tunnelFactor(s) {
    const d = Math.abs(this.signedDelta(this.wrapS(s), this.tunnel.centerS));
    const edge = this.tunnel.half;
    if (d > edge + 40) return 0;
    if (d <= edge) return 1;
    return 1 - (d - edge) / 40;
  }

  isNearStation(s, range = 150) {
    for (const station of this.stations) {
      if (Math.abs(this.signedDelta(s, station.stopS)) < range) return station;
    }
    return null;
  }
}
