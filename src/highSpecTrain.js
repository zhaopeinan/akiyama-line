import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

const _wheelSpin = new THREE.Quaternion();
const WHEEL_AXIS = new THREE.Vector3(0, 1, 0);

function recolorExteriorMap(source) {
  try {
    const image = source.image;
    if (!image || !image.width) return source;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const d = mx - mn;
      const v = mx / 255;
      const sat = mx ? d / mx : 0;
      let hue = 0;
      if (d) {
        if (mx === r) hue = ((g - b) / d) % 6;
        else if (mx === g) hue = (b - r) / d + 2;
        else hue = (r - g) / d + 4;
        hue /= 6;
        if (hue < 0) hue += 1;
      }
      if (sat < 0.16 && v > 0.48) {
        // Warm the silver body into Akiyama's cream while keeping shading.
        const shade = 0.72 + 0.28 * v;
        data[i] = Math.min(255, (r * 0.28 + 226 * 0.72) * shade);
        data[i + 1] = Math.min(255, (g * 0.28 + 212 * 0.72) * shade);
        data[i + 2] = Math.min(255, (b * 0.28 + 184 * 0.72) * shade);
      } else if (sat > 0.26 && hue > 0.22 && hue < 0.48) {
        // Transperth green safety line -> Akiyama red line.
        const shade = 0.7 + 0.3 * v;
        data[i] = Math.min(255, 170 * shade);
        data[i + 1] = Math.min(255, 55 * shade);
        data[i + 2] = Math.min(255, 45 * shade);
      } else if (sat > 0.34 && (hue < 0.045 || hue > 0.955) && v > 0.25) {
        // Red operator branding -> dark ink so it stops reading as Transperth.
        data[i] = 52;
        data[i + 1] = 58;
        data[i + 2] = 61;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.name = 'akiyama_livery';
    tex.colorSpace = source.colorSpace;
    tex.flipY = source.flipY;
    tex.wrapS = source.wrapS;
    tex.wrapT = source.wrapT;
    tex.repeat.copy(source.repeat);
    tex.offset.copy(source.offset);
    tex.rotation = source.rotation;
    tex.center.copy(source.center);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  } catch (err) {
    console.warn('[high-spec train] livery recolor skipped:', err);
    return source;
  }
}

/**
 * Optional high-detail exterior for the four-car train.
 *
 * The source asset is a two-car Transperth A-series set. Two copies are
 * coupled nose-to-nose at the centre; a gangway cover hides the two inner
 * cab ends. The model's built-in "Doors" clip is scrubbed by the train's
 * existing doorProgress value.
 */
export class HighSpecTrain {
  static CAR_SET_LENGTH = 49.223;

  constructor(trainRoot, { onReady, onError } = {}) {
    this.trainRoot = trainRoot;
    let quality = 'balanced';
    try { quality = localStorage.getItem('akiyama-quality') || 'balanced'; } catch { /* storage unavailable */ }
    this.quality = quality;
    this.textureSize = quality === 'low' ? 512 : (quality === 'balanced' ? 768 : 1024);
    this.secondaryTextureSize = 512;
    this.onReady = onReady;
    this.onError = onError;
    this.group = new THREE.Group();
    this.group.name = 'high-spec-train';
    this.group.visible = false;
    this.trainRoot.add(this.group);
    this.sets = [];
    this.mixers = [];
    this.doorActions = [];
    this.wheels = [];
    this.interiorMeshes = [];
    this.instancedGroups = [];
    this.instanceRecords = [];
    this.liveryTexture = null;
    this.decalMaterial = null;
    this.doorProgress = 0;
    this.cabView = false;
    this.ready = false;
    this.loading = false;
    this.viewDistance = 0;
    this.#load();
  }

  async #load() {
    this.loading = true;
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync('./assets/models/game/transperth_2car.glb');
      const template = gltf.scene;
      template.updateMatrixWorld(true);

      // The Sketchfab upload includes a large "Please Read" credit plane.
      // Keep the license text in CREDITS.md instead of the train itself.
      const remove = [];
      template.traverse((child) => {
        const mats = Array.isArray(child.material)
          ? child.material
          : (child.material ? [child.material] : []);
        if (/please\s*read|^plane$/i.test(child.name) || mats.some((m) => /please\s*read/i.test(m?.name || ''))) {
          remove.push(child);
        }
      });
      for (const child of remove) child.removeFromParent();
      template.updateMatrixWorld(true);

      template.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of materials) {
          if (mat.name !== 'exterior' || !mat.map || mat.userData.akiyamaLivery) continue;
          mat.map = recolorExteriorMap(mat.map);
          mat.userData.akiyamaLivery = true;
          mat.color.setHex(0xfff0d2);
          mat.roughness = Math.max(mat.roughness ?? 0.5, 0.46);
          mat.metalness = Math.min(mat.metalness ?? 0.2, 0.22);
          mat.needsUpdate = true;
          this.liveryTexture = mat.map;
        }
      });

      this.#downscaleTextures(template, this.textureSize, this.secondaryTextureSize);

      const bounds = new THREE.Box3().setFromObject(template);
      const baseY = -bounds.min.y;
      // The Sketchfab scene has a stale pre-rotation box when it is first
      // loaded. The actual two-car body is 49.22 m long; use the authored
      // length instead of the stale box.
      const setLen = HighSpecTrain.CAR_SET_LENGTH;
      const frontStart = setLen / 2;
      const gapBetweenSets = 0.55;

      template.traverse((child) => {
        if (!child.isMesh) return;
        const materials = Array.isArray(child.material) ? child.material : (child.material ? [child.material] : []);
        // The detailed meshes never enter the shadow pass; a single
        // invisible box proxy supplies the train silhouette instead.
        child.castShadow = false;
        child.receiveShadow = true;
        child.frustumCulled = true;
        for (const mat of materials) {
          if (mat.map) mat.map.anisotropy = 4;
          if (mat.emissiveMap) mat.emissiveMap.anisotropy = 4;
        }
      });

      const front = template.clone(true);
      front.rotation.y = -Math.PI / 2;
      front.position.set(0, baseY, frontStart);
      front.name = 'transperth-set-front';
      this.group.add(front);
      this.#registerSet(front, gltf.animations);
      this.#buildSetDetails(front);

      const rear = template.clone(true);
      rear.rotation.y = Math.PI / 2;
      rear.position.set(0, baseY, frontStart + setLen + gapBetweenSets);
      rear.name = 'transperth-set-rear';
      this.group.add(rear);
      this.#registerSet(rear, gltf.animations);
      this.#buildSetDetails(rear);
      this.#instanceAnimatedMeshes();

      const centreZ = frontStart + setLen / 2 + gapBetweenSets / 2;
      this.#buildGangway(centreZ, baseY);
      this.#buildShadowProxy(setLen, gapBetweenSets, baseY);
      this.#buildFrontSign();
      this.group.visible = !this.cabView;
      this.ready = true;
      this.loading = false;
      this.setViewDistance(this.viewDistance);
      this.onReady?.({ setLength: setLen });
    } catch (err) {
      this.loading = false;
      this.group.visible = false;
      console.warn('[high-spec train] disabled, keeping procedural exterior:', err);
      this.onError?.(err);
    }
  }

  #registerSet(root, clips) {
    root.traverse((child) => {
      if (/^wheel/i.test(child.name) && child.children.length && !child.isMesh) {
        this.wheels.push({ object: child, base: child.quaternion.clone() });
      }
      if (child.isMesh) {
        const mats = Array.isArray(child.material) ? child.material : (child.material ? [child.material] : []);
        if (mats.some((mat) => /^interior/i.test(mat?.name || ''))) {
          this.interiorMeshes.push(child);
        }
      }
    });
    const mixer = new THREE.AnimationMixer(root);
    let doorAction = null;
    const clip = clips.find((c) => /door/i.test(c.name)) ?? clips[0];
    if (clip) {
      doorAction = mixer.clipAction(clip);
      doorAction.play();
      doorAction.paused = true;
      doorAction.time = 0;
      mixer.update(0);
    }
    this.sets.push(root);
    this.mixers.push(mixer);
    if (doorAction) this.doorActions.push(doorAction);
    this.group.add(root);
  }

  #instanceAnimatedMeshes() {
    const buckets = new Map();
    for (const set of this.sets) {
      set.traverse((mesh) => {
        if (!mesh.isMesh || Array.isArray(mesh.material) || !mesh.geometry?.attributes?.position) return;
        let animated = false;
        for (let node = mesh; node && node !== set; node = node.parent) {
          if (/^(door|wheel)/i.test(node.name || '')) { animated = true; break; }
        }
        if (!animated) return;
        const geo = mesh.geometry;
        const key = `${mesh.material.uuid}|${geo.attributes.position.count}|${geo.index ? geo.index.count : 'n'}`;
        if (!buckets.has(key)) {
          buckets.set(key, {
            material: mesh.material,
            geometry: geo,
            records: [],
            name: /wheel/i.test(mesh.name) ? 'wheels' : 'doors',
          });
        }
        buckets.get(key).records.push({ mesh, matrix: new THREE.Matrix4() });
      });
    }

    for (const bucket of buckets.values()) {
      if (bucket.records.length < 2) continue;
      const instanced = new THREE.InstancedMesh(bucket.geometry, bucket.material, bucket.records.length);
      instanced.name = `instanced-${bucket.name}-${bucket.records.length}`;
      instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      instanced.castShadow = false;
      instanced.receiveShadow = true;
      instanced.frustumCulled = false;
      this.group.add(instanced);
      bucket.records.forEach((record, index) => {
        record.instanced = instanced;
        record.index = index;
        record.mesh.visible = false;
        this.instanceRecords.push(record);
      });
      this.instancedGroups.push(instanced);
    }
    this.#syncInstances();
  }

  #syncInstances() {
    if (!this.instanceRecords.length) return;
    this.group.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    for (const record of this.instanceRecords) {
      record.matrix.multiplyMatrices(inverse, record.mesh.matrixWorld);
      record.instanced.setMatrixAt(record.index, record.matrix);
    }
    for (const instanced of this.instancedGroups) {
      instanced.instanceMatrix.needsUpdate = true;
    }
  }

  #downscaleTextures(root, size, secondarySize = size) {
    const cache = new Map();
    const keys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
    root.traverse((child) => {
      if (!child.isMesh) return;
      const mats = Array.isArray(child.material) ? child.material : (child.material ? [child.material] : []);
      for (const mat of mats) {
        for (const key of keys) {
          const tex = mat[key];
          const image = tex?.image;
          const target = (key === 'map' || key === 'emissiveMap') ? size : secondarySize;
          if (!tex || !image?.width || image.width <= target) continue;
          let replacement = cache.get(`${tex.uuid}:${target}`);
          if (!replacement) {
            const canvas = document.createElement('canvas');
            canvas.width = target;
            canvas.height = target;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0, target, target);
            replacement = new THREE.CanvasTexture(canvas);
            replacement.name = `${tex.name || 'texture'}-${target}`;
            replacement.colorSpace = tex.colorSpace;
            replacement.flipY = tex.flipY;
            replacement.wrapS = tex.wrapS;
            replacement.wrapT = tex.wrapT;
            replacement.repeat.copy(tex.repeat);
            replacement.offset.copy(tex.offset);
            replacement.center.copy(tex.center);
            replacement.rotation = tex.rotation;
            replacement.anisotropy = 1;
            replacement.needsUpdate = true;
            cache.set(`${tex.uuid}:${target}`, replacement);
          }
          mat[key] = replacement;
          mat.needsUpdate = true;
        }
      }
    });
  }

  #buildShadowProxy(setLen, gap, baseY) {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 3.7, setLen * 2 + gap),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    );
    proxy.name = 'shadow-proxy';
    proxy.position.set(0, baseY + 2.0, setLen + gap / 2);
    proxy.castShadow = true;
    proxy.receiveShadow = false;
    proxy.frustumCulled = false;
    this.shadowProxy = proxy;
    this.group.add(proxy);
  }

  #makeBellowsTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#20282b';
    ctx.fillRect(0, 0, 512, 256);
    for (let x = 0; x < 512; x += 32) {
      const grad = ctx.createLinearGradient(x, 0, x + 32, 0);
      grad.addColorStop(0, '#151b1d');
      grad.addColorStop(0.42, '#39454a');
      grad.addColorStop(0.72, '#2a3438');
      grad.addColorStop(1, '#111719');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 32, 256);
      ctx.strokeStyle = 'rgba(120, 137, 142, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 14, 0);
      ctx.lineTo(x + 14, 256);
      ctx.stroke();
    }
    ctx.fillStyle = '#4c5a5e';
    ctx.fillRect(0, 0, 512, 7);
    ctx.fillRect(0, 249, 512, 7);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.4, 1);
    tex.anisotropy = 4;
    return tex;
  }

  #buildGangway(z, baseY) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd5dcda,
      map: this.#makeBellowsTexture(),
      roughness: 0.94,
      metalness: 0.1,
    });
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.9, 1.45), mat);
    bellows.name = 'gangway-bellows';
    bellows.position.set(0, baseY + 2.35, z);
    bellows.castShadow = false;
    bellows.receiveShadow = true;
    this.group.add(bellows);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x929c9c, roughness: 0.42, metalness: 0.58 });
    for (const end of [-0.73, 0.73]) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.95, 0.1), frameMat);
        post.position.set(side * 1.43, baseY + 2.35, z + end);
        this.group.add(post);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.1, 0.1), frameMat);
      top.position.set(0, baseY + 3.8, z + end);
      this.group.add(top);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.1, 0.1), frameMat);
      sill.position.set(0, baseY + 0.9, z + end);
      this.group.add(sill);
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 1.55), frameMat);
    roof.position.set(0, baseY + 3.86, z);
    this.group.add(roof);

    // Continue the red/blue waistlines across the flexible connection.
    const red = new THREE.MeshBasicMaterial({ color: 0xa8352e, toneMapped: false });
    const blue = new THREE.MeshBasicMaterial({ color: 0x2c6c9c, toneMapped: false });
    for (const side of [-1, 1]) {
      const redLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 1.5), red);
      redLine.position.set(side * 1.475, 1.72, z);
      this.group.add(redLine);
      const blueLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.07, 1.5), blue);
      blueLine.position.set(side * 1.477, 1.82, z);
      this.group.add(blueLine);
    }

    // A dark connection box under the bellows hides the two inner couplers.
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 1.75), new THREE.MeshStandardMaterial({ color: 0x151b1d, roughness: 0.92 }));
    coupler.position.set(0, baseY + 0.95, z);
    this.group.add(coupler);
  }

  #buildSetDetails(set) {
    if (!this.decalMaterial) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(11, 19, 21, 0.88)';
      ctx.beginPath();
      ctx.roundRect(8, 10, 1008, 140, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(196, 76, 60, 0.9)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#f3ead5';
      ctx.font = '700 68px "PingFang SC", "Hiragino Sans GB", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('秋山线', 48, 84);
      ctx.fillStyle = '#b9d4cf';
      ctx.font = '600 34px "Helvetica Neue", sans-serif';
      ctx.fillText('AKIYAMA LINE', 300, 88);
      ctx.fillStyle = '#c44c3e';
      ctx.beginPath();
      ctx.arc(902, 80, 17, 0, Math.PI * 2);
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.decalMaterial = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
    }
    const setLen = HighSpecTrain.CAR_SET_LENGTH;
    const carLen = setLen / 2;
    const geo = new THREE.PlaneGeometry(3.2, 0.5);
    const centres = [-setLen * 0.25, setLen * 0.25];
    const red = new THREE.MeshBasicMaterial({ color: 0xa8352e, toneMapped: false });
    const blue = new THREE.MeshBasicMaterial({ color: 0x2c6c9c, toneMapped: false });
    for (const x of centres) {
      for (const side of [-1, 1]) {
        const decal = new THREE.Mesh(geo, this.decalMaterial);
        decal.name = 'akiyama-side-decal';
        decal.position.set(x, 1.92, side * 1.555);
        decal.rotation.y = side > 0 ? 0 : Math.PI;
        decal.scale.x = side > 0 ? 1 : -1;
        decal.renderOrder = 3;
        set.add(decal);
        const line = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.9, 0.14, 0.018), red);
        line.position.set(x, 1.72, side * 1.555);
        set.add(line);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.9, 0.07, 0.018), blue);
        trim.position.set(x, 1.82, side * 1.555);
        set.add(trim);
      }
    }
  }

  #buildFrontSign() {
    const destCanvas = document.createElement('canvas');
    destCanvas.width = 512;
    destCanvas.height = 96;
    const d = destCanvas.getContext('2d');
    d.fillStyle = '#070b0a';
    d.fillRect(0, 0, 512, 96);
    d.strokeStyle = '#4a5a53';
    d.lineWidth = 4;
    d.strokeRect(4, 4, 504, 88);
    d.fillStyle = '#ffb648';
    d.font = '700 46px "PingFang SC", "Hiragino Sans GB", sans-serif';
    d.textAlign = 'center';
    d.textBaseline = 'middle';
    d.fillText('秋山环线', 256, 48);
    const destTex = new THREE.CanvasTexture(destCanvas);
    destTex.colorSpace = THREE.SRGBColorSpace;
    destTex.anisotropy = 4;
    const dest = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.22),
      new THREE.MeshBasicMaterial({ map: destTex, toneMapped: false })
    );
    dest.position.set(0, 3.18, -0.035);
    dest.name = 'front-destination';
    dest.rotation.y = Math.PI;
    dest.renderOrder = 4;
    this.group.add(dest);

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 256;
    badgeCanvas.height = 256;
    const b = badgeCanvas.getContext('2d');
    b.clearRect(0, 0, 256, 256);
    b.fillStyle = '#ece2cb';
    b.beginPath();
    b.arc(128, 128, 118, 0, Math.PI * 2);
    b.fill();
    b.strokeStyle = '#a8352e';
    b.lineWidth = 14;
    b.beginPath();
    b.arc(128, 128, 104, 0, Math.PI * 2);
    b.stroke();
    b.fillStyle = '#1d5c69';
    b.font = '700 116px "PingFang SC", "Hiragino Sans GB", sans-serif';
    b.textAlign = 'center';
    b.textBaseline = 'middle';
    b.fillText('秋', 128, 132);
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    badgeTex.anisotropy = 4;
    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.17, 24),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, toneMapped: false })
    );
    badge.position.set(0, 2.55, -0.04);
    badge.name = 'front-badge';
    badge.rotation.y = Math.PI;
    badge.renderOrder = 4;
    this.group.add(badge);
  }

  setViewDistance(distance) {
    this.viewDistance = distance;
    const showInterior = distance < (this.quality === 'low' ? 60 : 120);
    for (const mesh of this.interiorMeshes) mesh.visible = showInterior;
  }

  setCabView(cab) {
    this.cabView = !!cab;
    this.group.visible = this.ready && !this.cabView;
  }

  update(dt, doorProgress, wheelRotation = 0) {
    if (!this.ready) return;
    this.doorProgress = doorProgress;
    // The A-series clip is a full open/close demo. t=0 is closed and the
    // first open extreme is around 1.5 s; we scrub only that segment.
    const t = THREE.MathUtils.clamp(doorProgress, 0, 1) * 1.52;
    for (const action of this.doorActions) {
      action.paused = true;
      action.time = t;
    }
    for (const mixer of this.mixers) mixer.update(0);
    if (this.wheels.length) {
      _wheelSpin.setFromAxisAngle(WHEEL_AXIS, wheelRotation);
      for (const wheel of this.wheels) {
        wheel.object.quaternion.copy(wheel.base).multiply(_wheelSpin);
      }
    }
    this.#syncInstances();
  }

  dispose() {
    this.group.removeFromParent();
    for (const mixer of this.mixers) mixer.stopAllAction();
  }
}
