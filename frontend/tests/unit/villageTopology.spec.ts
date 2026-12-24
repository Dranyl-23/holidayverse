import { describe, expect, it } from 'vitest';
import { DESTINATION_IDS } from '@/contracts';
import {
  VILLAGE_BOUNDS_HALF_EXTENT,
  VILLAGE_COLLIDER_PROXIES,
  VILLAGE_LANDMARKS,
} from '@/world/scenes/villageTopology';

describe('Village Spatial Topology', () => {
  it('places all 8 approved destinations within village perimeter bounds without overlapping footprints', () => {
    const ids = VILLAGE_LANDMARKS.map((l) => l.id);
    for (const expectedId of DESTINATION_IDS) {
      expect(ids).toContain(expectedId);
    }

    for (const landmark of VILLAGE_LANDMARKS) {
      expect(Math.abs(landmark.position.x)).toBeLessThan(VILLAGE_BOUNDS_HALF_EXTENT);
      expect(Math.abs(landmark.position.z)).toBeLessThan(VILLAGE_BOUNDS_HALF_EXTENT);
    }

    for (let i = 0; i < VILLAGE_LANDMARKS.length; i++) {
      for (let j = i + 1; j < VILLAGE_LANDMARKS.length; j++) {
        const a = VILLAGE_LANDMARKS[i]!;
        const b = VILLAGE_LANDMARKS[j]!;
        const dist = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
        expect(dist).toBeGreaterThan(a.footprintRadius + b.footprintRadius);
      }
    }
  });

  it('exports simplified physics collider proxies including all four perimeter boundary walls', () => {
    const ids = VILLAGE_COLLIDER_PROXIES.map((p) => p.id);
    expect(ids).toContain('collider-central-tree');
    expect(ids).toContain('collider-letter-house');
    expect(ids).toContain('collider-perimeter-north');
    expect(ids).toContain('collider-perimeter-south');
    expect(ids).toContain('collider-perimeter-west');
    expect(ids).toContain('collider-perimeter-east');
  });
});
