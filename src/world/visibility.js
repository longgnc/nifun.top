import * as T from "three";

// Instances are static in world space. Partition once, then compact only the
// visible cells into preallocated GPU buffers. Never mutate the source order.
function batch(mesh, soft) {
  const { range: limit = 240, detail = 0, proxy, proxyMaterial, reflect = true } = mesh.userData;
  const range = soft ? Math.min(limit, limit <= 80 ? 12 : 90) : limit;
  const owner = mesh.parent,
    count = mesh.count;
  const matrices = mesh.instanceMatrix.array.slice();
  const colors = mesh.instanceColor?.array.slice();
  function duplicate(geometry, material) {
    const other = new T.InstancedMesh(geometry, material, count);
    other.receiveShadow = mesh.receiveShadow;
    other.instanceMatrix.array.set(matrices);
    if (colors) other.instanceColor = mesh.instanceColor.clone();
    owner.add(other);
    return other;
  }
  const low = proxy && duplicate(proxy, proxyMaterial || mesh.material);
  const levels = low ? [mesh, low] : [mesh];
  if (!reflect || low) mesh.layers.set(1);
  if (low) {
    low.visible = false;
    low.layers.set(1);
    if (reflect && !soft) {
      // Mirror cameras have their own view. Always use the simpler silhouette.
      const reflection = duplicate(proxy, proxyMaterial || mesh.material);
      reflection.layers.set(2);
    }
  }
  for (const target of levels) {
    target.frustumCulled = false;
    target.instanceMatrix.setUsage(T.DynamicDrawUsage);
    target.instanceColor?.setUsage(T.DynamicDrawUsage);
  }
  mesh.geometry.computeBoundingSphere();
  const groups = new Map(),
    matrix = new T.Matrix4();
  const cellSize = count < 16 ? 0 : range < 80 ? 6 : 18;
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, matrix);
    const sphere = mesh.geometry.boundingSphere.clone().applyMatrix4(matrix);
    sphere.radius += 0.45;
    const { x, z } = sphere.center;
    const key = cellSize ? Math.floor(x / cellSize) * 4096 + Math.floor(z / cellSize) : i;
    if (!groups.has(key)) groups.set(key, { bounds: new T.Sphere(), items: [] });
    const cell = groups.get(key);
    cell.bounds.union(sphere);
    cell.items.push({ i, center: sphere.center, near: false });
  }
  return (frustum, eye, scale) => {
    for (const target of levels) target.count = 0;
    for (const { bounds, items } of groups.values()) {
      if (
        bounds.center.distanceToSquared(eye) > (range + bounds.radius) ** 2 ||
        !frustum.intersectsSphere(bounds)
      )
        continue;
      for (const item of items) {
        const dist = item.center.distanceToSquared(eye);
        if (dist > range * range) continue;
        if (low) item.near = dist < (detail * scale * (item.near ? 1.09 : 1)) ** 2;
        const target = item.near ? mesh : low || mesh;
        const dst = target.count++,
          src = item.i;
        const out = target.instanceMatrix.array;
        for (let k = 0; k < 16; k++) out[dst * 16 + k] = matrices[src * 16 + k];
        if (colors)
          for (let k = 0; k < 3; k++) target.instanceColor.array[dst * 3 + k] = colors[src * 3 + k];
      }
    }
    for (const target of levels) {
      target.visible = target.count > 0;
      if (!target.visible) continue;
      for (const attr of [target.instanceMatrix, target.instanceColor]) {
        if (!attr) continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, target.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  };
}

export function visibility(scene, soft = false) {
  const batches = scene.children
    .filter((m) => m.isInstancedMesh && m.frustumCulled)
    .map((mesh) => batch(mesh, soft));
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4();
  const eye = new T.Vector3(),
    rotation = new T.Quaternion();
  let lastScale = 0,
    projection = 0,
    aspect = 0;
  return (camera, scale) => {
    const f = camera.projectionMatrix.elements;
    if (
      scale === lastScale &&
      Math.abs(projection - f[5]) < 0.01 &&
      aspect === camera.aspect &&
      eye.distanceToSquared(camera.position) < 0.04 &&
      Math.abs(rotation.dot(camera.quaternion)) > 0.99998
    )
      return;
    eye.copy(camera.position);
    rotation.copy(camera.quaternion);
    lastScale = scale;
    projection = f[5];
    aspect = camera.aspect;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const plane of frustum.planes) plane.constant += 1.5;
    for (const update of batches) update(frustum, eye, scale);
  };
}
