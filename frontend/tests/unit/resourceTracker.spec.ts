import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ResourceTracker } from '@/world/core/ResourceTracker';

describe('ResourceTracker', () => {
  it('tracks geometries, materials, textures, and listeners and disposes all cleanly', () => {
    const tracker = new ResourceTracker();

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const mat = new THREE.MeshStandardMaterial({ map: tex });
    const mesh = new THREE.Mesh(geo, mat);

    const geoDispose = vi.spyOn(geo, 'dispose');
    const matDispose = vi.spyOn(mat, 'dispose');
    const texDispose = vi.spyOn(tex, 'dispose');

    const group = new THREE.Group();
    group.add(mesh);
    tracker.trackObject(group);

    const listener = vi.fn();
    tracker.trackEventListener(window, 'resize', listener);

    const before = tracker.getCounts();
    expect(before.geometries).toBe(1);
    expect(before.materials).toBe(1);
    expect(before.textures).toBe(1);
    expect(before.cleanups).toBe(1);

    tracker.disposeAll();

    expect(geoDispose).toHaveBeenCalledTimes(1);
    expect(matDispose).toHaveBeenCalledTimes(1);
    expect(texDispose).toHaveBeenCalledTimes(1);

    const after = tracker.getCounts();
    expect(after).toEqual({
      geometries: 0,
      materials: 0,
      textures: 0,
      renderTargets: 0,
      cleanups: 0,
    });
  });
});
