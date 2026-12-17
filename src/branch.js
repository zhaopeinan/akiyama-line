import * as THREE from '../vendor/three.module.js';

const UP = new THREE.Vector3(0, 1, 0);

export class BranchLine {
  constructor(scene, route) {
    this.scene = scene;
    this.route = route;
    this.group = new THREE.Group();
    this.group.name = 'songgu-branch';
    this.scene.add(this.group);
    const station = route.stations[5];
    if (!station) return;
    this.startS = route.wrapS(station.stopS + 40);
    const start = route.offsetAt(this.startS, 0, 0, new THREE.Vector3());
    const tangent = route.tangentAt(this.startS, new THREE.Vector3());
    const right = new THREE.Vector3().crossVectors(UP, tangent).normalize();
    const direction = tangent.clone().multiplyScalar(Math.cos(0.38)).addScaledVector(right, Math.sin(0.38)).normalize();
    const points = [
      start.clone(),
      start.clone().addScaledVector(direction, 120).addScaledVector(right, 18),
      start.clone().addScaledVector(direction, 260).addScaledVector(right, 64),
      start.clone().addScaledVector(direction, 430).addScaledVector(right, 150),
    ];
    this.points = points;
    this.curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
    this.curve.updateArcLengths();
    this.length = this.curve.getLength();
    this.terminus = this.curve.getPointAt(1);
    this.terminusTangent = this.curve.getTangentAt(1).normalize();
    this.#buildBallast();
    this.#buildRails();
    this.#buildSleepers();
    this.#buildTerminus();
  }

  #buildBallast() {
    const segments = 140;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(UP, tangent).normalize();
      for (const side of [-1, 1]) {
        const v = p.clone().addScaledVector(right, side * 1.9);
        positions.push(v.x, v.y - 0.22, v.z);
        uvs.push(side < 0 ? 0 : 1, t * 22);
      }
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    this.ballast = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: 0x615a50, roughness: 0.98 })
    );
    this.ballast.receiveShadow = true;
    this.group.add(this.ballast);
  }

  #buildRails() {
    this.railMeshes = [];
    const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a2, roughness: 0.34, metalness: 0.9 });
    for (const side of [-0.7175, 0.7175]) {
      const railPoints = [];
      for (let i = 0; i <= 140; i++) {
        const t = i / 140;
        const p = this.curve.getPointAt(t);
        const tangent = this.curve.getTangentAt(t).normalize();
        const right = new THREE.Vector3().crossVectors(UP, tangent).normalize();
        railPoints.push(p.clone().addScaledVector(right, side).setY(p.y + 0.16));
      }
      const railCurve = new THREE.CatmullRomCurve3(railPoints, false, 'catmullrom', 0.5);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 180, 0.065, 6, false), railMat);
      rail.castShadow = true;
      this.group.add(rail);
      this.railMeshes.push(rail);
    }
  }

  #buildSleepers() {
    const spacing = 0.7;
    const count = Math.floor(this.length / spacing);
    this.sleeperCount = count;
    this.sleepers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.6, 0.16, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x726d63, roughness: 0.95 }),
      count
    );
    const dummy = new THREE.Object3D();
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const p = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(UP, tangent).normalize();
      const up = new THREE.Vector3().crossVectors(tangent, right).normalize();
      m4.makeBasis(right, up, tangent);
      dummy.position.set(p.x, p.y + 0.04, p.z);
      dummy.quaternion.setFromRotationMatrix(m4);
      dummy.updateMatrix();
      this.sleepers.setMatrixAt(i, dummy.matrix);
    }
    this.sleepers.receiveShadow = true;
    this.group.add(this.sleepers);
  }

  #buildTerminus() {
    const group = new THREE.Group();
    group.name = 'branch-terminus';
    group.position.copy(this.terminus);
    group.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.terminusTangent));
    const concrete = new THREE.MeshStandardMaterial({ color: 0x9a9285, roughness: 0.92 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a4242, roughness: 0.55, metalness: 0.3 });
    const platform = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 24), concrete);
    platform.position.set(3.2, 0.22, 8);
    platform.receiveShadow = true;
    group.add(platform);
    const shed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0x5e5548, roughness: 0.88 }));
    shed.position.set(4.6, 2.0, 8);
    shed.castShadow = true;
    group.add(shed);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 10.6), dark);
    roof.position.set(4.6, 3.7, 8);
    group.add(roof);
    const buffer = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 0.5), new THREE.MeshStandardMaterial({ color: 0xb23a2e, roughness: 0.7 }));
    buffer.position.set(0, 0.9, 1);
    group.add(buffer);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 14), dark);
    canopy.position.set(3.3, 4.05, 8);
    canopy.castShadow = true;
    group.add(canopy);
    this.terminusCanopy = canopy;
    this.terminusLampCount = 0;
    for (const z of [3, 8, 13]) {
      for (const x of [1.4, 5.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.0, 7), dark);
        post.position.set(x, 2.0, z);
        group.add(post);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd79a, toneMapped: false }));
        lamp.position.set(x, 3.95, z);
        group.add(lamp);
        this.terminusLampCount++;
      }
    }
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#172326';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#d8a94a';
    sctx.lineWidth = 4;
    sctx.strokeRect(5, 5, 502, 118);
    sctx.fillStyle = '#f4e8d2';
    sctx.font = 'bold 42px serif';
    sctx.textAlign = 'center';
    sctx.fillText('松谷支线', 256, 60);
    sctx.fillStyle = '#d8a94a';
    sctx.font = 'bold 22px sans-serif';
    sctx.fillText('SONGGU BRANCH · MINE', 256, 96);
    const signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false }));
    sign.position.set(3.3, 2.75, 2.4);
    sign.rotation.y = Math.PI;
    group.add(sign);
    this.terminusSign = sign;
    const portal = new THREE.Mesh(new THREE.BoxGeometry(7, 5.5, 1.2), new THREE.MeshStandardMaterial({ color: 0x3b3934, roughness: 0.95 }));
    portal.position.set(-2.5, 2.75, 18);
    group.add(portal);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 0.2), new THREE.MeshBasicMaterial({ color: 0x070b0d }));
    mouth.position.set(-2.5, 1.8, 18.65);
    group.add(mouth);
    this.terminusGroup = group;
    this.group.add(group);
    this.terminusShed = shed;
  }
}
