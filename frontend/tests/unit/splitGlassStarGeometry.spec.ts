import { describe, expect, it } from 'vitest';
import { createSplitGlassStarGeometries } from '@/world/geometry/splitGlassStarGeometry';

describe('createSplitGlassStarGeometries', () => {
  it('builds smooth indexed blown-glass SDF meshes for both split halves', () => {
    const { leftHalf, rightHalf } = createSplitGlassStarGeometries(28);

    const leftPos = leftHalf.getAttribute('position');
    const leftNorm = leftHalf.getAttribute('normal');
    const rightPos = rightHalf.getAttribute('position');
    const rightNorm = rightHalf.getAttribute('normal');

    expect(leftPos.count).toBeGreaterThan(200);
    expect(leftNorm.count).toBe(leftPos.count);
    expect(leftHalf.index?.count ?? 0).toBeGreaterThan(300);

    expect(rightPos.count).toBeGreaterThan(200);
    expect(rightNorm.count).toBe(rightPos.count);
    expect(rightHalf.index?.count ?? 0).toBeGreaterThan(300);

    // Ensure analytical normals are normalized unit vectors
    const nx = leftNorm.getX(0);
    const ny = leftNorm.getY(0);
    const nz = leftNorm.getZ(0);
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 2);

    leftHalf.dispose();
    rightHalf.dispose();
  });
});
