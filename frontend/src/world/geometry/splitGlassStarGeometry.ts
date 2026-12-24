import * as THREE from 'three';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';

interface CapsuleSegment {
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly r: number;
}

/** Smooth polynomial minimum (creates seamless liquid blown-glass fillets between fused arms). */
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
}

/** Exact signed distance to a 3D rounded capsule segment. */
function sdCapsule(
  px: number,
  py: number,
  pz: number,
  seg: CapsuleSegment,
): number {
  const pax = px - seg.ax;
  const pay = py - seg.ay;
  const paz = pz - seg.az;
  const bax = seg.bx - seg.ax;
  const bay = seg.by - seg.ay;
  const baz = seg.bz - seg.az;
  const baDot = bax * bax + bay * bay + baz * baz;
  const h = baDot > 1e-8 ? Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / baDot)) : 0;
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  const dz = paz - baz * h;
  return Math.hypot(dx, dy, dz) - seg.r;
}

type SdfFn = (x: number, y: number, z: number) => number;

function makeSmoothUnionSdf(segments: readonly CapsuleSegment[], smoothK: number): SdfFn {
  return (x: number, y: number, z: number): number => {
    let d = sdCapsule(x, y, z, segments[0]!);
    for (let i = 1; i < segments.length; i++) {
      d = smin(d, sdCapsule(x, y, z, segments[i]!), smoothK);
    }
    return d;
  };
}

/**
 * Extracts a mirror-smooth indexed BufferGeometry from a smooth-min SDF using
 * Three.js MarchingCubes + 2 Newton surface projection iterations + exact analytical SDF normals.
 */
function buildSmoothSdfMeshGeometry(
  sdf: SdfFn,
  resolution = 66,
  scale = 1.92,
): THREE.BufferGeometry {
  const dummyMat = new THREE.MeshBasicMaterial();
  const mc = new MarchingCubes(resolution, dummyMat, false, false, 65000);
  mc.isolation = 0.0;

  const size = mc.size;
  const size2 = mc.size2;
  const delta = mc.delta;
  const field = mc.field;

  // Populate field: positive inside the glass, negative outside, 0 on surface
  for (let z = 0; z < size; z++) {
    const fz = z * delta - 1.0;
    const zOff = z * size2;
    for (let y = 0; y < size; y++) {
      const fy = y * delta - 1.0;
      const yOff = zOff + y * size;
      for (let x = 0; x < size; x++) {
        const fx = x * delta - 1.0;
        // Keep a 1-voxel outer air border so mesh is always watertight
        if (
          x === 0 ||
          y === 0 ||
          z === 0 ||
          x === size - 1 ||
          y === size - 1 ||
          z === size - 1
        ) {
          field[yOff + x] = -1.0;
        } else {
          field[yOff + x] = -sdf(fx, fy, fz);
        }
      }
    }
  }

  mc.update();

  const drawRangeCount = mc.geometry.drawRange.count;
  const srcIndex = mc.geometry.index;
  const srcPos = mc.geometry.getAttribute('position') as THREE.BufferAttribute;

  if (!srcIndex || drawRangeCount === 0) {
    mc.geometry.dispose();
    dummyMat.dispose();
    return new THREE.BufferGeometry();
  }

  // Find maximum referenced vertex index so we compact cleanly into a static geometry
  let maxVert = 0;
  for (let i = 0; i < drawRangeCount; i++) {
    const idx = srcIndex.getX(i);
    if (idx > maxVert) maxVert = idx;
  }
  const vertCount = maxVert + 1;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const eps = 0.0025;

  // Project each surface vertex onto the exact SDF zero-level-set & compute C-infinity smooth normals
  for (let v = 0; v < vertCount; v++) {
    let vx = srcPos.getX(v);
    let vy = srcPos.getY(v);
    let vz = srcPos.getZ(v);

    for (let iter = 0; iter < 2; iter++) {
      const d = sdf(vx, vy, vz);
      const gx = sdf(vx + eps, vy, vz) - sdf(vx - eps, vy, vz);
      const gy = sdf(vx, vy + eps, vz) - sdf(vx, vy - eps, vz);
      const gz = sdf(vx, vy, vz + eps) - sdf(vx, vy, vz - eps);
      const glen = Math.hypot(gx, gy, gz);
      if (glen > 1e-6) {
        const nx = gx / glen;
        const ny = gy / glen;
        const nz = gz / glen;
        vx -= d * nx;
        vy -= d * ny;
        vz -= d * nz;
        if (iter === 1) {
          normals[v * 3] = nx;
          normals[v * 3 + 1] = ny;
          normals[v * 3 + 2] = nz;
        }
      }
    }

    positions[v * 3] = vx * scale;
    positions[v * 3 + 1] = vy * scale;
    positions[v * 3 + 2] = vz * scale;
  }

  const indices =
    vertCount >= 65535
      ? new Uint32Array(drawRangeCount)
      : new Uint16Array(drawRangeCount);
  for (let i = 0; i < drawRangeCount; i++) {
    indices[i] = srcIndex.getX(i);
  }

  // Dispose temporary dynamic MarchingCubes allocations immediately
  mc.geometry.dispose();
  dummyMat.dispose();

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  outGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  outGeo.setIndex(new THREE.BufferAttribute(indices, 1));
  outGeo.computeBoundingSphere();
  return outGeo;
}

/**
 * Generates the iconic two-piece liquid blown-glass split asterisk sculpture:
 * - Left half: straight inner glass spine smoothly fused with 3 radiating rounded left arms
 * - Right half: matching parallel inner glass spine smoothly fused with 3 radiating right arms
 */
export function createSplitGlassStarGeometries(resolution = 66): {
  leftHalf: THREE.BufferGeometry;
  rightHalf: THREE.BufferGeometry;
} {
  // Left molten-glass half (sits tightly to the left of the crisp parallel diagonal channel)
  const leftSegments: readonly CapsuleSegment[] = [
    // Straight parallel spine along the split gap
    { ax: -0.155, ay: -0.78, az: 0, bx: -0.155, by: 0.78, bz: 0, r: 0.13 },
    // Upper-left radiating finger
    { ax: -0.165, ay: 0.17, az: 0, bx: -0.68, by: 0.49, bz: 0, r: 0.128 },
    // Mid-left radiating finger
    { ax: -0.165, ay: -0.02, az: 0, bx: -0.78, by: -0.08, bz: 0, r: 0.132 },
    // Lower-left radiating finger
    { ax: -0.165, ay: -0.19, az: 0, bx: -0.56, by: -0.62, bz: 0, r: 0.128 },
  ];

  // Right molten-glass half (faces across the crisp parallel split gap)
  const rightSegments: readonly CapsuleSegment[] = [
    // Matching parallel straight spine bar facing the split gap
    { ax: 0.155, ay: -0.73, az: 0, bx: 0.155, by: 0.79, bz: 0, r: 0.124 },
    // Upper-right radiating finger
    { ax: 0.165, ay: 0.18, az: 0, bx: 0.56, by: 0.56, bz: 0, r: 0.122 },
    // Mid-right radiating finger
    { ax: 0.165, ay: 0.01, az: 0, bx: 0.72, by: 0.04, bz: 0, r: 0.122 },
    // Lower-right radiating finger
    { ax: 0.165, ay: -0.16, az: 0, bx: 0.62, by: -0.46, bz: 0, r: 0.122 },
  ];

  const leftHalf = buildSmoothSdfMeshGeometry(makeSmoothUnionSdf(leftSegments, 0.21), resolution);
  const rightHalf = buildSmoothSdfMeshGeometry(makeSmoothUnionSdf(rightSegments, 0.2), resolution);

  return { leftHalf, rightHalf };
}
