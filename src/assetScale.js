import * as THREE from '../vendor/three.module.js';

const _size = new THREE.Vector3();
const _box = new THREE.Box3();
const _scale = new THREE.Vector3();

export function normalizeObjectToHeight(object, targetHeight) {
  object.updateMatrixWorld(true);
  _box.setFromObject(object);
  _box.getSize(_size);
  if (!(_size.y > 0.0001)) return 1;
  const factor = targetHeight / _size.y;
  object.scale.multiplyScalar(factor);
  object.updateMatrixWorld(true);
  return factor;
}

export function normalizeObjectToSize(object, target) {
  object.updateMatrixWorld(true);
  _box.setFromObject(object);
  _box.getSize(_size);
  _scale.set(
    target.x && _size.x > 0.0001 ? target.x / _size.x : 1,
    target.y && _size.y > 0.0001 ? target.y / _size.y : 1,
    target.z && _size.z > 0.0001 ? target.z / _size.z : 1
  );
  object.scale.multiply(_scale);
  object.updateMatrixWorld(true);
  return _scale;
}

export function bakeSourceGeometry(source) {
  source.updateWorldMatrix(true, false);
  const geometry = source.geometry.clone();
  geometry.applyMatrix4(source.matrixWorld);
  return geometry;
}
