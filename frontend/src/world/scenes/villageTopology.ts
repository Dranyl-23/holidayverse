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

export const VILLAGE_BOUNDS_HALF_EXTENT = 44;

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
    phaseStatus: 'preview',
    accentColor: '#ff4310',
  },
  {
    id: 'letter-house',
    name: 'The Letter House',
    shortLabel: 'Letter House',
    tagline: 'Letters You Needed — warm candlelit study with curated wax-sealed letters.',
    position: { x: 0, y: 0, z: -24 },
    entrancePosition: { x: 0, y: 0, z: -18.5 },
    cameraFocusOffset: { x: 6, y: 6.5, z: 12.5 },
    footprintRadius: 5.2,
    phaseStatus: 'coming_soon',
    accentColor: '#ff4310',
  },
  {
    id: 'new-years-observatory',
    name: "New Year's Observatory",
    shortLabel: 'Observatory',
    tagline: 'Elevated dome counting down to January 1, 2027 in Philippine Time (UTC+8).',
    position: { x: 24, y: 2.2, z: -20 },
    entrancePosition: { x: 19.5, y: 0.4, z: -15.5 },
    cameraFocusOffset: { x: -10, y: 7.5, z: 12 },
    footprintRadius: 5.0,
    phaseStatus: 'coming_soon',
    accentColor: '#00b865',
  },
  {
    id: 'cozy-cabin',
    name: 'The Cozy Cabin',
    shortLabel: 'Cozy Cabin',
    tagline: 'Quiet hearth fireplace and optional winter soundscape for resting.',
    position: { x: -26, y: 0, z: -6 },
    entrancePosition: { x: -20.5, y: 0, z: -4.5 },
    cameraFocusOffset: { x: 12, y: 6.2, z: 8.5 },
    footprintRadius: 4.8,
    phaseStatus: 'coming_soon',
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
    phaseStatus: 'coming_soon',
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
    phaseStatus: 'coming_soon',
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
    phaseStatus: 'coming_soon',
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
    phaseStatus: 'coming_soon',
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
