import * as THREE from 'three';
import gsap from 'gsap';
import type { DestinationId, QualityPreset } from '@/contracts';
import type { AssetManager } from '@/world/core/AssetManager';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import type { SceneMountContext, WorldScene } from '@/world/core/SceneManager';
import type { VillageColliderProxy } from './villageTopology';

export const LETTER_HOUSE_SPAWN = { x: 0, y: 0, z: 3.4 };
export const LETTER_HOUSE_DESK_POS = { x: 0, y: 0, z: -2.4 };
export const LETTER_HOUSE_EXIT_POS = { x: 0, y: 0, z: 4.9 };

export const LETTER_HOUSE_COLLIDER_PROXIES: readonly VillageColliderProxy[] = [
  // Interior perimeter walls (14m wide x 12m deep study room)
  {
    id: 'lh-wall-north',
    shape: 'cuboid',
    position: { x: 0, y: 2.5, z: -6.0 },
    halfExtents: { x: 7.2, y: 2.5, z: 0.4 },
  },
  {
    id: 'lh-wall-south',
    shape: 'cuboid',
    position: { x: 0, y: 2.5, z: 6.0 },
    halfExtents: { x: 7.2, y: 2.5, z: 0.4 },
  },
  {
    id: 'lh-wall-west',
    shape: 'cuboid',
    position: { x: -7.0, y: 2.5, z: 0 },
    halfExtents: { x: 0.4, y: 2.5, z: 6.2 },
  },
  {
    id: 'lh-wall-east',
    shape: 'cuboid',
    position: { x: 7.0, y: 2.5, z: 0 },
    halfExtents: { x: 0.4, y: 2.5, z: 6.2 },
  },
  // Central wooden letter desk
  {
    id: 'lh-letter-desk',
    shape: 'cuboid',
    position: { x: 0, y: 0.6, z: -2.4 },
    halfExtents: { x: 1.55, y: 0.6, z: 0.85 },
  },
] as const;

/**
 * The Letter House 3D interior scene.
 * Warm candlelit cream-and-evergreen study with the centerpiece wooden letter desk
 * and an animated wax-sealed 3D envelope. Never paints long letter prose onto 3D surfaces.
 */
export class LetterHouseScene implements WorldScene {
  readonly id: DestinationId = 'letter-house';

  private readonly tracker = new ResourceTracker();
  private readonly root = new THREE.Group();
  private threeScene: THREE.Scene | null = null;
  private reducedMotion = false;

  private candleLight: THREE.PointLight | null = null;
  private candleFlame: THREE.Mesh | null = null;
  private envelopeFlapPivot: THREE.Group | null = null;
  private waxSeal: THREE.Mesh | null = null;
  private letterSheet: THREE.Mesh | null = null;
  private activeEnvelopeTimeline: gsap.core.Timeline | null = null;

  constructor() {
    this.root.name = 'LetterHouseRoot';
  }

  async preload(_assets: AssetManager, onProgress?: (pct: number) => void): Promise<void> {
    onProgress?.(40);
    onProgress?.(100);
  }

  async mount(ctx: SceneMountContext): Promise<void> {
    this.threeScene = ctx.threeScene;
    this.reducedMotion = ctx.reducedMotion;

    const mats = this.createMaterials();
    this.buildStudyArchitecture(mats);
    this.buildBookshelvesAndDecor(mats);
    this.buildLetterDeskAndEnvelope(mats);

    this.tracker.trackObject(this.root);
    this.threeScene.add(this.root);
  }

  async enter(): Promise<void> {
    this.resetEnvelope();
  }

  update(_dt: number, elapsed: number): void {
    if (this.reducedMotion) {
      if (this.candleLight) this.candleLight.intensity = 3.6;
      return;
    }

    if (this.candleLight) {
      this.candleLight.intensity = 3.6 + Math.sin(elapsed * 6.4) * 0.32 + Math.cos(elapsed * 9.1) * 0.16;
    }
    if (this.candleFlame) {
      const s = 1 + Math.sin(elapsed * 8.5) * 0.08;
      this.candleFlame.scale.set(1, s, 1);
    }
  }

  onQualityChange(_preset: QualityPreset): void {
    // Low draw-call interior remains smooth across all presets
  }

  onReducedMotionChange(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  /**
   * Plays the 3D wax-seal lift + envelope flap opening + parchment emergence sequence.
   * Respects reducedMotion with an immediate gentle reveal pose.
   */
  playEnvelopeOpenAnimation(reducedMotion: boolean): Promise<void> {
    this.killEnvelopeTimeline();
    this.resetEnvelope();

    if (!this.envelopeFlapPivot || !this.waxSeal || !this.letterSheet) {
      return Promise.resolve();
    }

    if (reducedMotion || this.reducedMotion) {
      this.waxSeal.position.y = 0.24;
      this.waxSeal.scale.setScalar(0.01);
      this.envelopeFlapPivot.rotation.x = -Math.PI * 0.9;
      this.letterSheet.position.set(0, 0.26, -0.22);
      this.letterSheet.rotation.x = -0.18;
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      const tl = gsap.timeline({
        onComplete: () => {
          this.activeEnvelopeTimeline = null;
          resolve();
        },
        onInterrupt: () => {
          this.activeEnvelopeTimeline = null;
          resolve();
        },
      });

      tl.to(this.waxSeal!.position, {
        y: 0.28,
        duration: 0.34,
        ease: 'back.out(1.6)',
      })
        .to(
          this.waxSeal!.rotation,
          {
            y: 0.4,
            duration: 0.34,
            ease: 'power2.out',
          },
          '<',
        )
        .to(
          this.waxSeal!.scale,
          {
            x: 0.01,
            y: 0.01,
            z: 0.01,
            duration: 0.24,
            ease: 'power2.in',
          },
          '-=0.14',
        )
        .to(
          this.envelopeFlapPivot!.rotation,
          {
            x: -Math.PI * 0.9,
            duration: 0.5,
            ease: 'power3.inOut',
          },
          '-=0.12',
        )
        .to(
          this.letterSheet!.position,
          {
            y: 0.28,
            z: -0.24,
            duration: 0.48,
            ease: 'power3.out',
          },
          '-=0.2',
        )
        .to(
          this.letterSheet!.rotation,
          {
            x: -0.18,
            duration: 0.44,
            ease: 'power2.out',
          },
          '<0.04',
        );

      this.activeEnvelopeTimeline = tl;
    });
  }

  resetEnvelope(): void {
    this.killEnvelopeTimeline();
    if (this.waxSeal) {
      this.waxSeal.position.set(0, 0.045, 0.02);
      this.waxSeal.rotation.set(0, 0, 0);
      this.waxSeal.scale.setScalar(1);
    }
    if (this.envelopeFlapPivot) {
      this.envelopeFlapPivot.rotation.set(0, 0, 0);
    }
    if (this.letterSheet) {
      this.letterSheet.position.set(0, 0.018, 0);
      this.letterSheet.rotation.set(0, 0, 0);
    }
  }

  async exit(): Promise<void> {
    this.killEnvelopeTimeline();
  }

  dispose(): void {
    this.killEnvelopeTimeline();
    if (this.threeScene) {
      this.threeScene.remove(this.root);
      this.threeScene = null;
    }
    this.root.clear();
    this.candleLight = null;
    this.candleFlame = null;
    this.envelopeFlapPivot = null;
    this.waxSeal = null;
    this.letterSheet = null;
    this.tracker.disposeAll();
  }

  private killEnvelopeTimeline(): void {
    this.activeEnvelopeTimeline?.kill();
    this.activeEnvelopeTimeline = null;
  }

  private createMaterials() {
    const floorWood = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.88, envMapIntensity: 0.25 }),
    );
    const creamPlaster = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe3dac9, roughness: 0.92, envMapIntensity: 0.22 }),
    );
    const evergreenPanel = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x053d24, roughness: 0.8, envMapIntensity: 0.25 }),
    );
    const darkTimber = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x452d1d, roughness: 0.84, envMapIntensity: 0.22 }),
    );
    const parchment = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe9ddc7, roughness: 0.92, envMapIntensity: 0.18 }),
    );
    const envelopePaper = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.92, envMapIntensity: 0.18 }),
    );
    const vermilionWax = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe83b0e,
        emissive: 0x380a00,
        emissiveIntensity: 0.2,
        roughness: 0.28,
        metalness: 0.08,
        envMapIntensity: 0.35,
      }),
    );
    const brass = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xc99c4d, roughness: 0.36, metalness: 0.72, envMapIntensity: 0.45 }),
    );
    const flameGlow = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffe4ad,
        emissive: 0xff9a36,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      }),
    );
    const windowNight = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x0d3d28,
        emissive: 0x062618,
        emissiveIntensity: 0.6,
        roughness: 0.25,
      }),
    );

    return {
      floorWood,
      creamPlaster,
      evergreenPanel,
      darkTimber,
      parchment,
      envelopePaper,
      vermilionWax,
      brass,
      flameGlow,
      windowNight,
    };
  }

  private buildStudyArchitecture(mats: ReturnType<LetterHouseScene['createMaterials']>): void {
    // Timber floor
    const floor = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(14.4, 0.2, 12.4)),
      mats.floorWood,
    );
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    this.root.add(floor);

    // Woven deep-evergreen study rug under desk & visitor area
    const rug = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.2, 0.04, 6.4)),
      mats.evergreenPanel,
    );
    rug.position.set(0, 0.02, -0.4);
    rug.receiveShadow = true;
    this.root.add(rug);

    // Ceiling
    const ceiling = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(14.4, 0.25, 12.4)),
      mats.darkTimber,
    );
    ceiling.position.y = 5.1;
    this.root.add(ceiling);

    // Walls (cream upper plaster + evergreen wainscoting)
    const wallSpecs: Array<[number, number, number, number, number]> = [
      [0, -6.0, 14.2, 0.3, 0], // North wall behind desk
      [0, 6.0, 14.2, 0.3, 0], // South wall with exit door
      [-7.0, 0, 12.2, 0.3, Math.PI / 2], // West wall
      [7.0, 0, 12.2, 0.3, Math.PI / 2], // East wall
    ];

    for (const [x, z, width, depth, rotY] of wallSpecs) {
      const upper = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 3.6, depth)),
        mats.creamPlaster,
      );
      upper.position.set(x, 3.25, z);
      upper.rotation.y = rotY;
      upper.receiveShadow = true;

      const wainscot = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 1.5, depth + 0.05)),
        mats.evergreenPanel,
      );
      wainscot.position.set(x, 0.75, z);
      wainscot.rotation.y = rotY;

      this.root.add(upper, wainscot);
    }

    // North wall twilight winter window overlooking evergreen sky
    const winFrame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.4, 2.3, 0.2)),
      mats.darkTimber,
    );
    winFrame.position.set(0, 2.95, -5.8);
    const winGlass = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.0, 1.9, 0.24)),
      mats.windowNight,
    );
    winGlass.position.set(0, 2.95, -5.78);
    this.root.add(winFrame, winGlass);

    // South wall front exit door
    const door = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.75, 2.8, 0.2)),
      mats.darkTimber,
    );
    door.position.set(0, 1.4, 5.82);
    const handle = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.08, 10, 8)),
      mats.brass,
    );
    handle.position.set(0.62, 1.28, 5.68);
    this.root.add(door, handle);
  }

  private buildBookshelvesAndDecor(mats: ReturnType<LetterHouseScene['createMaterials']>): void {
    const shelfGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.4, 3.4, 0.65));
    const bookRowGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.0, 0.34, 0.42));

    for (const sx of [-4.2, 4.2]) {
      const shelf = new THREE.Mesh(shelfGeo, mats.darkTimber);
      shelf.position.set(sx, 1.7, -5.45);
      shelf.castShadow = true;
      this.root.add(shelf);

      for (let row = 0; row < 4; row++) {
        const books = new THREE.Mesh(
          bookRowGeo,
          row % 2 === 0 ? mats.evergreenPanel : mats.vermilionWax,
        );
        books.position.set(sx, 0.72 + row * 0.72, -5.36);
        this.root.add(books);
      }
    }

    // Soft warm study ambient bounce (balanced so parchment & walls stay rich without blooming)
    const ambient = new THREE.PointLight(0xffd8a6, 3.8, 16, 1.8);
    ambient.position.set(0, 4.3, 0.6);
    this.root.add(ambient);
  }

  private buildLetterDeskAndEnvelope(mats: ReturnType<LetterHouseScene['createMaterials']>): void {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(LETTER_HOUSE_DESK_POS.x, 0, LETTER_HOUSE_DESK_POS.z);

    // Wooden writing desk top & legs
    const top = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.8, 0.14, 1.45)),
      mats.darkTimber,
    );
    top.position.y = 1.05;
    top.castShadow = true;
    top.receiveShadow = true;
    deskGroup.add(top);

    const legGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.14, 1.05, 0.14));
    for (const [lx, lz] of [
      [-1.22, -0.58],
      [1.22, -0.58],
      [-1.22, 0.58],
      [1.22, 0.58],
    ] as const) {
      const leg = new THREE.Mesh(legGeo, mats.darkTimber);
      leg.position.set(lx, 0.525, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    }

    // Brass candlestick & warm candle flame on right side of desk
    const holder = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.08, 0.16, 0.14, 14)),
      mats.brass,
    );
    holder.position.set(0.95, 1.19, -0.22);

    const candle = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.055, 0.06, 0.34, 12)),
      mats.parchment,
    );
    candle.position.set(0.95, 1.42, -0.22);

    const flame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(0.045, 0.13, 8)),
      mats.flameGlow,
    );
    flame.position.set(0.95, 1.65, -0.22);
    this.candleFlame = flame;

    const deskGlow = new THREE.PointLight(0xffad54, 3.6, 7.5, 2.0);
    deskGlow.position.set(0.95, 1.95, -0.1);
    this.candleLight = deskGlow;

    deskGroup.add(holder, candle, flame, deskGlow);

    // Stack of waiting letters on left side of desk
    const stack = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.46, 0.12, 0.34)),
      mats.envelopePaper,
    );
    stack.position.set(-0.92, 1.18, -0.16);
    stack.rotation.y = 0.18;
    deskGroup.add(stack);

    // Centerpiece wax-sealed 3D Envelope (animated via GSAP on letter selection)
    const envelope = new THREE.Group();
    envelope.position.set(0, 1.14, 0.12);

    const envBody = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.68, 0.032, 0.46)),
      mats.envelopePaper,
    );
    envelope.add(envBody);

    // Emerging letter sheet tucked cleanly inside envelope
    const sheet = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.6, 0.015, 0.38)),
      mats.parchment,
    );
    sheet.position.set(0, 0.018, 0);
    this.letterSheet = sheet;
    envelope.add(sheet);

    // Hinged top envelope flap pivoting along back edge (z = -0.23)
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, 0.026, -0.23);
    const flapMesh = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.66, 0.014, 0.25)),
      mats.envelopePaper,
    );
    flapMesh.position.set(0, 0, 0.125);
    flapPivot.add(flapMesh);
    this.envelopeFlapPivot = flapPivot;
    envelope.add(flapPivot);

    // Iconic holly-vermilion wax seal resting over the flap seam
    const seal = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.068, 0.072, 0.024, 18)),
      mats.vermilionWax,
    );
    seal.position.set(0, 0.045, 0.02);
    this.waxSeal = seal;
    envelope.add(seal);

    deskGroup.add(envelope);

    this.root.add(deskGroup);
  }
}
