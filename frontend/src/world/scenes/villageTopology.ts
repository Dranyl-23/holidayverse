import type { DestinationId, Vector3Like } from '@/contracts';

export interface VillageLandmarkSpec {
  readonly id: DestinationId;
  readonly name: string;
  readonly shortLabel: string;
  readonly tagline: string;
  readonly position: Vector3Like;
  readonly entrancePosition: Vector3Like;
  readonly cameraFocusOffset: Vector3Like;
  readonly footprintRadius: number;
  readonly phaseStatus: 'available' | 'preview' | 'coming_soon';
  readonly accentColor: string;
}

export interface VillageColliderProxy {
  readonly id: string;
  readonly shape: 'cuboid' | 'cylinder';
  readonly position: Vector3Like;
  /** For cuboid: { x: halfWidth, y: halfHeight, z: halfDepth }. For cylinder: { x: radius, y: halfHeight, z: radius } */
  readonly halfExtents: Vector3Like;
  readonly rotationY?: number;
}

export interface PlazaBenchSpec {
  readonly id: string;
  readonly label: string;
  readonly position: Vector3Like;
  readonly rotationY: number;
  readonly seatPosition: Vector3Like;
  readonly standPosition: Vector3Like;
}

export const VILLAGE_BOUNDS_HALF_EXTENT = 44;

const BENCH_RADIUS = 8.2;
const BENCH_ANGLES: ReadonlyArray<{ id: string; label: string; angle: number }> = [
  { id: 'bench-se', label: 'South-East Plaza Bench', angle: Math.PI * 0.25 },
  { id: 'bench-sw', label: 'South-West Plaza Bench', angle: Math.PI * 0.75 },
  { id: 'bench-nw', label: 'North-West Plaza Bench', angle: Math.PI * 1.25 },
  { id: 'bench-ne', label: 'North-East Plaza Bench', angle: Math.PI * 1.75 },
];

export const PLAZA_BENCHES: readonly PlazaBenchSpec[] = BENCH_ANGLES.map(({ id, label, angle }) => {
  const cx = Math.cos(angle) * BENCH_RADIUS;
  const cz = Math.sin(angle) * BENCH_RADIUS;
  // Forward unit vector facing inward toward the Central Christmas Tree
  const fx = -Math.cos(angle);
  const fz = -Math.sin(angle);
  const rotationY = Math.atan2(fx, fz);

  return {
    id,
    label,
    position: { x: cx, y: 0.015, z: cz },
    rotationY,
    seatPosition: { x: cx + fx * 0.17, y: 0.015, z: cz + fz * 0.17 },
    standPosition: { x: cx + fx * 1.18, y: 0, z: cz + fz * 1.18 },
  };
});

export const VILLAGE_LANDMARKS: readonly VillageLandmarkSpec[] = [
  {
    id: 'christmas-village',
    name: 'Christmas Village Plaza',
    shortLabel: 'Central Plaza',
    tagline: 'Snow-dusted gathering square anchored by the evergreen centerpiece tree.',
    position: { x: 0, y: 0, z: 0 },
    entrancePosition: { x: 0, y: 0, z: 9 },
    cameraFocusOffset: { x: 16, y: 9.2, z: 23 },
    footprintRadius: 5.5,
    phaseStatus: 'available',
    accentColor: '#ff4310',
  },
  {
    id: 'letter-house',
    name: 'The Letter House',
    shortLabel: 'Letter House',
    tagline: 'Letters You Needed — open wax-sealed letters or write and leave your own note.',
    position: { x: 0, y: 0, z: -24 },
    entrancePosition: { x: 0, y: 0, z: -18.5 },
    cameraFocusOffset: { x: 6, y: 6.5, z: 12.5 },
    footprintRadius: 5.2,
    phaseStatus: 'available',
    accentColor: '#ff4310',
  },
  {
    id: 'new-years-observatory',
    name: "New Year's Observatory",
    shortLabel: 'Observatory',
    tagline: 'Elevated dome counting down to January 1, 2027 in Philippine Time (UTC+8).',
    position: { x: 24, y: 0, z: -20 },
    entrancePosition: { x: 17.5, y: 0, z: -14.5 },
    cameraFocusOffset: { x: -10, y: 7.5, z: 12 },
    footprintRadius: 5.0,
    phaseStatus: 'available',
    accentColor: '#00b865',
  },
  {
    id: 'cozy-cabin',
    name: 'The Cozy Cabin',
    shortLabel: 'Cozy Cabin',
    tagline: 'Live fireside hangout spot to gather with visitors, chat, and mix winter sounds.',
    position: { x: -26, y: 0, z: -6 },
    entrancePosition: { x: -20.5, y: 0, z: -4.5 },
    cameraFocusOffset: { x: 12, y: 6.2, z: 8.5 },
    footprintRadius: 4.8,
    phaseStatus: 'available',
    accentColor: '#ff6d3b',
  },
  {
    id: 'gift-workshop',
    name: 'Mystery Gift Workshop',
    shortLabel: 'Gift Workshop',
    tagline: 'Festive timber workshop filled with curated seasonal surprises.',
    position: { x: 26, y: 0, z: -6 },
    entrancePosition: { x: 20.5, y: 0, z: -4.5 },
    cameraFocusOffset: { x: -12, y: 6.2, z: 8.5 },
    footprintRadius: 4.8,
    phaseStatus: 'available',
    accentColor: '#ff4310',
  },
  {
    id: 'wishing-garden',
    name: 'The Wishing Garden',
    shortLabel: 'Wishing Garden',
    tagline: 'Star-lit winter garden where approved public wishes glow softly.',
    position: { x: -20, y: 0, z: 20 },
    entrancePosition: { x: -15.5, y: 0, z: 15.5 },
    cameraFocusOffset: { x: 10, y: 6.0, z: -10 },
    footprintRadius: 4.6,
    phaseStatus: 'available',
    accentColor: '#00b865',
  },
  {
    id: 'kindness-square',
    name: 'Kindness Square',
    shortLabel: 'Kindness Square',
    tagline: 'Open lantern pavilion for shared gratitude and kindness chains.',
    position: { x: 20, y: 0, z: 20 },
    entrancePosition: { x: 15.5, y: 0, z: 15.5 },
    cameraFocusOffset: { x: -10, y: 6.0, z: -10 },
    footprintRadius: 4.6,
    phaseStatus: 'available',
    accentColor: '#006034',
  },
  {
    id: 'memory-lane',
    name: 'Memory Lane',
    shortLabel: 'Memory Lane',
    tagline: 'Frosted-glass colonnade for 2026 highlights and private time capsules.',
    position: { x: 0, y: 0, z: 28 },
    entrancePosition: { x: 0, y: 0, z: 22 },
    cameraFocusOffset: { x: 8, y: 6.0, z: -12 },
    footprintRadius: 5.0,
    phaseStatus: 'available',
    accentColor: '#00b865',
  },
] as const;

export function getLandmarkById(id: DestinationId): VillageLandmarkSpec {
  const found = VILLAGE_LANDMARKS.find((item) => item.id === id);
  return found ?? VILLAGE_LANDMARKS[0]!;
}

/**
 * Simplified physics collider proxies exported cleanly for Phase 3 Rapier 3D PhysicsManager.
 * Kept strictly separate from visual meshes per threejs-engineering.md.
 */
export const VILLAGE_COLLIDER_PROXIES: readonly VillageColliderProxy[] = [
  // Central Christmas Tree trunk/base
  {
    id: 'collider-central-tree',
    shape: 'cylinder',
    position: { x: 0, y: 2.0, z: 0 },
    halfExtents: { x: 2.4, y: 2.0, z: 2.4 },
  },
  // Cozy plaza benches (match visual timber benches so avatar walks around or sits cleanly)
  ...PLAZA_BENCHES.map((bench) => ({
    id: `collider-${bench.id}`,
    shape: 'cuboid' as const,
    position: { x: bench.position.x, y: 0.5, z: bench.position.z },
    halfExtents: { x: 1.05, y: 0.5, z: 0.34 },
    rotationY: bench.rotationY,
  })),
  // Landmark building footprints
  {
    id: 'collider-letter-house',
    shape: 'cuboid',
    position: { x: 0, y: 2.6, z: -24 },
    halfExtents: { x: 4.4, y: 2.6, z: 3.6 },
  },
  {
    id: 'collider-observatory',
    shape: 'cylinder',
    position: { x: 24, y: 3.8, z: -20 },
    halfExtents: { x: 4.2, y: 3.8, z: 4.2 },
  },
  {
    id: 'collider-cozy-cabin',
    shape: 'cuboid',
    position: { x: -26, y: 2.4, z: -6 },
    halfExtents: { x: 3.8, y: 2.4, z: 3.4 },
    rotationY: Math.PI * 0.42,
  },
  {
    id: 'collider-gift-workshop',
    shape: 'cuboid',
    position: { x: 26, y: 2.4, z: -6 },
    halfExtents: { x: 3.9, y: 2.4, z: 3.3 },
    rotationY: -Math.PI * 0.42,
  },
  {
    id: 'collider-wishing-well',
    shape: 'cylinder',
    position: { x: -20, y: 1.4, z: 20 },
    halfExtents: { x: 2.0, y: 1.4, z: 2.0 },
  },
  {
    id: 'collider-kindness-pavilion',
    shape: 'cuboid',
    position: { x: 20, y: 2.0, z: 20 },
    halfExtents: { x: 3.6, y: 2.0, z: 2.6 },
    rotationY: -Math.PI * 0.25,
  },
  {
    id: 'collider-memory-lane',
    shape: 'cuboid',
    position: { x: 0, y: 2.2, z: 28 },
    halfExtents: { x: 4.6, y: 2.2, z: 3.2 },
  },
  // Invisible village perimeter boundary walls
  {
    id: 'collider-perimeter-north',
    shape: 'cuboid',
    position: { x: 0, y: 3, z: -VILLAGE_BOUNDS_HALF_EXTENT },
    halfExtents: { x: VILLAGE_BOUNDS_HALF_EXTENT, y: 3, z: 1 },
  },
  {
    id: 'collider-perimeter-south',
    shape: 'cuboid',
    position: { x: 0, y: 3, z: VILLAGE_BOUNDS_HALF_EXTENT },
    halfExtents: { x: VILLAGE_BOUNDS_HALF_EXTENT, y: 3, z: 1 },
  },
  {
    id: 'collider-perimeter-west',
    shape: 'cuboid',
    position: { x: -VILLAGE_BOUNDS_HALF_EXTENT, y: 3, z: 0 },
    halfExtents: { x: 1, y: 3, z: VILLAGE_BOUNDS_HALF_EXTENT },
  },
  {
    id: 'collider-perimeter-east',
    shape: 'cuboid',
    position: { x: VILLAGE_BOUNDS_HALF_EXTENT, y: 3, z: 0 },
    halfExtents: { x: 1, y: 3, z: VILLAGE_BOUNDS_HALF_EXTENT },
  },
] as const;
