import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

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
    this.onReady = onReady;
    this.onError = onError;
    this.group = new THREE.Group();
    this.group.name = 'high-spec-train';
    this.group.visible = false;
    this.trainRoot.add(this.group);
    this.sets = [];
    this.mixers = [];
    this.doorActions = [];
    this.doorProgress = 0;
    this.cabView = false;
    this.ready = false;
    this.loading = false;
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
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = true;
        if (child.material) {
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          for (const mat of materials) {
            if (mat.map) mat.map.anisotropy = 4;
            if (mat.emissiveMap) mat.emissiveMap.anisotropy = 4;
          }
        }
      });

      const front = template.clone(true);
      front.rotation.y = -Math.PI / 2;
      front.position.set(0, baseY, frontStart);
      front.name = 'transperth-set-front';
      this.group.add(front);
      this.#registerSet(front, gltf.animations);

      const rear = template.clone(true);
      rear.rotation.y = Math.PI / 2;
      rear.position.set(0, baseY, frontStart + setLen + gapBetweenSets);
      rear.name = 'transperth-set-rear';
      this.group.add(rear);
      this.#registerSet(rear, gltf.animations);

      const centreZ = frontStart + setLen + gapBetweenSets / 2;
      this.#buildGangway(centreZ, baseY);
      this.group.visible = !this.cabView;
      this.ready = true;
      this.loading = false;
      this.onReady?.({ setLength: setLen });
    } catch (err) {
      this.loading = false;
      this.group.visible = false;
      console.warn('[high-spec train] disabled, keeping procedural exterior:', err);
      this.onError?.(err);
    }
  }

  #registerSet(root, clips) {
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

  #buildGangway(z, baseY) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x121619,
      roughness: 0.95,
      metalness: 0.12,
    });
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(3.1, 4.02, 5.15), mat);
    bellows.position.set(0, baseY + 2.01, z);
    bellows.castShadow = true;
    bellows.receiveShadow = true;
    this.group.add(bellows);

    const ribMat = new THREE.MeshStandardMaterial({ color: 0x30363a, roughness: 0.78, metalness: 0.34 });
    for (let i = -3; i <= 3; i++) {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.76, 0.07), ribMat);
        rib.position.set(side * 1.57, baseY + 2.0, z + i * 0.68);
        this.group.add(rib);
      }
      const topRib = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.07, 0.07), ribMat);
      topRib.position.set(0, baseY + 3.83, z + i * 0.68);
      this.group.add(topRib);
    }

    // A dark connection box under the bellows hides the two inner couplers.
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 5.4), mat);
    coupler.position.set(0, baseY + 0.95, z);
    this.group.add(coupler);
  }

  setCabView(cab) {
    this.cabView = !!cab;
    this.group.visible = this.ready && !this.cabView;
  }

  update(dt, doorProgress) {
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
  }

  dispose() {
    this.group.removeFromParent();
    for (const mixer of this.mixers) mixer.stopAllAction();
  }
}
