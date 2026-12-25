import * as THREE from 'three';
import gsap from 'gsap';
import type { DestinationId, QualityPreset } from '@/contracts';
import type { AssetManager } from '@/world/core/AssetManager';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import type { SceneMountContext, WorldScene } from '@/world/core/SceneManager';
import {
  createLetterHouseTexturePack,
  type LetterHouseTexturePack,
} from '@/world/environment/proceduralTextures';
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

interface DustMoteState {
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

/**
 * The Letter House 3D interior scene.
 * Handcrafted candlelit oak-and-evergreen winter study featuring wide-plank oak flooring,
 * heritage woven wallpaper, paneled wainscoting & coffered rafters, an heirloom Nordic rug,
 * a mullioned twilight winter window with garland & velvet drapes, varied leather-bound bookcases,
 * brass wall sconces, floating golden dust motes, and the centerpiece writing desk with a
 * gold-tooled leather blotter, brass inkwell & quill, dripping beeswax candle, and animated
 * wax-sealed 3D envelope. Never renders long letter prose onto 3D surfaces.
 */
export class LetterHouseScene implements WorldScene {
  readonly id: DestinationId = 'letter-house';

  private readonly tracker = new ResourceTracker();
  private readonly root = new THREE.Group();
  private threeScene: THREE.Scene | null = null;
  private reducedMotion = false;

  private candleLight: THREE.PointLight | null = null;
  private candleFlame: THREE.Group | null = null;
  private candleHalo: THREE.Sprite | null = null;
  private dustPoints: THREE.Points | null = null;
  private dustPositions: Float32Array | null = null;
  private readonly dustStates: DustMoteState[] = [];

  private envelopeFlapPivot: THREE.Group | null = null;
  private waxSeal: THREE.Group | null = null;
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

    const tex = createLetterHouseTexturePack(this.tracker);
    const mats = this.createMaterials(tex);

    this.buildStudyArchitecture(mats, tex);
    this.buildWinterWindowAndGarland(mats, tex);
    this.buildBookshelvesAndDecor(mats, tex);
    this.buildLetterDeskAndEnvelope(mats, tex);
    this.buildCandlelightDustMotes(tex);

    this.tracker.trackObject(this.root);
    this.threeScene.add(this.root);
  }

  async enter(): Promise<void> {
    this.resetEnvelope();
  }

  update(_dt: number, elapsed: number): void {
    if (this.reducedMotion) {
      if (this.candleLight) this.candleLight.intensity = 3.2;
      if (this.candleHalo) this.candleHalo.scale.set(0.72, 0.72, 1);
      return;
    }

    const flicker = Math.sin(elapsed * 6.2) * 0.24 + Math.cos(elapsed * 9.7) * 0.12;
    if (this.candleLight) {
      this.candleLight.intensity = 3.2 + flicker;
    }
    if (this.candleFlame) {
      const sy = 1 + Math.sin(elapsed * 8.4) * 0.09;
      const sx = 1 - Math.sin(elapsed * 8.4) * 0.04;
      this.candleFlame.scale.set(sx, sy, sx);
      this.candleFlame.rotation.z = Math.sin(elapsed * 5.2) * 0.05;
    }
    if (this.candleHalo) {
      const hs = 0.72 + Math.sin(elapsed * 6.8) * 0.06;
      this.candleHalo.scale.set(hs, hs, 1);
    }

    // Gentle lazily drifting golden candlelight dust motes
    if (this.dustPoints && this.dustPositions) {
      const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.dustStates.length; i++) {
        const m = this.dustStates[i]!;
        const idx = i * 3;
        this.dustPositions[idx] = m.baseX + Math.sin(elapsed * m.speed + m.phase) * 0.24;
        this.dustPositions[idx + 1] =
          m.baseY + Math.cos(elapsed * m.speed * 0.8 + m.phase * 1.3) * 0.18;
        this.dustPositions[idx + 2] = m.baseZ + Math.sin(elapsed * m.speed * 0.65 - m.phase) * 0.22;
      }
      attr.needsUpdate = true;
    }
  }

  onQualityChange(_preset: QualityPreset): void {
    // Low draw-call instanced interior remains smooth across all presets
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
    this.candleHalo = null;
    this.dustPoints = null;
    this.dustPositions = null;
    this.dustStates.length = 0;
    this.envelopeFlapPivot = null;
    this.waxSeal = null;
    this.letterSheet = null;
    this.tracker.disposeAll();
  }

  private killEnvelopeTimeline(): void {
    this.activeEnvelopeTimeline?.kill();
    this.activeEnvelopeTimeline = null;
  }

  private createMaterials(tex: LetterHouseTexturePack) {
    const floorWood = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xd9c7b2,
        map: tex.oakFloorMap,
        bumpMap: tex.oakFloorBump,
        bumpScale: 0.06,
        roughnessMap: tex.oakFloorRoughness,
        roughness: 0.72,
        metalness: 0.05,
        envMapIntensity: 0.45,
      }),
    );

    const studyRug = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.studyRugMap,
        bumpMap: tex.studyRugBump,
        bumpScale: 0.04,
        roughness: 0.94,
        metalness: 0.02,
        envMapIntensity: 0.2,
      }),
    );

    const creamWallpaper = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf4eee3,
        map: tex.studyWallMap,
        bumpMap: tex.studyWallBump,
        bumpScale: 0.035,
        roughness: 0.9,
        metalness: 0.02,
        envMapIntensity: 0.2,
      }),
    );

    const evergreenPanel = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x063f25,
        bumpMap: tex.woodBump,
        bumpScale: 0.03,
        roughness: 0.72,
        metalness: 0.06,
        envMapIntensity: 0.32,
      }),
    );

    const evergreenVelvet = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x07462a,
        roughness: 0.88,
        sheen: 0.65,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(0x288557),
        envMapIntensity: 0.25,
      }),
    );

    const pineGarland = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x0c5934,
        roughness: 0.86,
        metalness: 0.03,
      }),
    );

    const walnutTimber = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x9b7250,
        map: tex.woodMap,
        bumpMap: tex.woodBump,
        bumpScale: 0.07,
        roughness: 0.68,
        metalness: 0.06,
        envMapIntensity: 0.42,
      }),
    );

    const darkTimber = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x3f2819,
        bumpMap: tex.woodBump,
        bumpScale: 0.06,
        roughness: 0.74,
        metalness: 0.06,
        envMapIntensity: 0.35,
      }),
    );

    const leatherBlotter = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.leatherBlotterMap,
        roughness: 0.68,
        metalness: 0.08,
        envMapIntensity: 0.32,
      }),
    );

    const parchment = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xebe0cb,
        roughness: 0.92,
        envMapIntensity: 0.18,
      }),
    );

    const envelopePaper = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe3d4ba,
        roughness: 0.9,
        envMapIntensity: 0.18,
      }),
    );

    const beeswax = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4e3be,
        emissive: 0x522a08,
        emissiveIntensity: 0.16,
        roughness: 0.52,
        clearcoat: 0.22,
        envMapIntensity: 0.25,
      }),
    );

    const vermilionWax = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6360c,
        emissive: 0x3b0b00,
        emissiveIntensity: 0.22,
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        envMapIntensity: 0.45,
      }),
    );

    const brass = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xd6aa58,
        roughness: 0.28,
        metalness: 0.84,
        envMapIntensity: 0.75,
      }),
    );

    const flameOuter = this.tracker.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xffa63d,
        transparent: true,
        opacity: 0.88,
      }),
    );

    const flameCore = this.tracker.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xfff5d6,
      }),
    );

    const sconceGlass = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfff0c8,
        emissive: 0xffb34f,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      }),
    );

    const fairyBulb = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfff7dc,
        emissive: 0xffc45e,
        emissiveIntensity: 1.9,
        roughness: 0.16,
      }),
    );

    const windowBackdrop = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.winterWindowMap,
        emissive: 0xbad9d2,
        emissiveMap: tex.winterWindowMap,
        emissiveIntensity: 0.78,
        roughness: 0.42,
      }),
    );

    const windowGlass = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xdcf0ec,
        roughness: 0.1,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.18,
        envMapIntensity: 0.85,
      }),
    );

    const snowDrift = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xeaf4f5,
        roughness: 0.82,
        metalness: 0.02,
      }),
    );

    const inkGlass = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x102820,
        roughness: 0.12,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      }),
    );

    const paintingCanvas = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.framedPaintingMap,
        roughness: 0.72,
      }),
    );

    return {
      floorWood,
      studyRug,
      creamWallpaper,
      evergreenPanel,
      evergreenVelvet,
      pineGarland,
      walnutTimber,
      darkTimber,
      leatherBlotter,
      parchment,
      envelopePaper,
      beeswax,
      vermilionWax,
      brass,
      flameOuter,
      flameCore,
      sconceGlass,
      fairyBulb,
      windowBackdrop,
      windowGlass,
      snowDrift,
      inkGlass,
      paintingCanvas,
    };
  }

  private buildStudyArchitecture(
    mats: ReturnType<LetterHouseScene['createMaterials']>,
    _tex: LetterHouseTexturePack,
  ): void {
    // Waxed wide-plank oak floor
    const floor = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(14.4, 0.2, 12.4)),
      mats.floorWood,
    );
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    this.root.add(floor);

    // Heirloom woven Nordic-evergreen study rug sitting flush on oak floor + woven cream fringe
    const rug = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.6, 0.028, 6.6)),
      mats.studyRug,
    );
    rug.position.set(0, 0.014, -0.45);
    rug.receiveShadow = true;
    this.root.add(rug);

    const fringeGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(7.6, 0.014, 0.12));
    for (const fz of [-3.81, 2.91]) {
      const fringe = new THREE.Mesh(fringeGeo, mats.parchment);
      fringe.position.set(0, 0.008, fz);
      this.root.add(fringe);
    }

    // Timber ceiling with 4 sturdy carved walnut ceiling rafters
    const ceiling = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(14.4, 0.24, 12.4)),
      mats.darkTimber,
    );
    ceiling.position.y = 5.1;
    this.root.add(ceiling);

    const beamGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(14.0, 0.28, 0.34));
    for (const bz of [-4.2, -1.4, 1.4, 4.2]) {
      const beam = new THREE.Mesh(beamGeo, mats.walnutTimber);
      beam.position.set(0, 4.86, bz);
      this.root.add(beam);
    }

    // Perimeter walls: woven heritage linen wallpaper + evergreen wainscot + walnut trim rails
    const wallSpecs: Array<[number, number, number, number, number]> = [
      [0, -6.0, 14.2, 0.3, 0], // North wall behind desk
      [0, 6.0, 14.2, 0.3, 0], // South wall with exit door
      [-7.0, 0, 12.2, 0.3, Math.PI / 2], // West wall
      [7.0, 0, 12.2, 0.3, Math.PI / 2], // East wall
    ];

    for (const [x, z, width, depth, rotY] of wallSpecs) {
      const wallGroup = new THREE.Group();
      wallGroup.position.set(x, 0, z);
      wallGroup.rotation.y = rotY;

      const upper = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 3.6, depth)),
        mats.creamWallpaper,
      );
      upper.position.y = 3.25;
      upper.receiveShadow = true;

      const wainscot = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 1.48, depth + 0.06)),
        mats.evergreenPanel,
      );
      wainscot.position.y = 0.74;
      wainscot.receiveShadow = true;

      // Carved walnut chair rail, baseboard, and ceiling crown molding
      const chairRail = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 0.1, depth + 0.14)),
        mats.darkTimber,
      );
      chairRail.position.y = 1.5;

      const baseboard = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 0.18, depth + 0.12)),
        mats.darkTimber,
      );
      baseboard.position.y = 0.09;

      const crown = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(width, 0.16, depth + 0.16)),
        mats.darkTimber,
      );
      crown.position.y = 4.92;

      wallGroup.add(upper, wainscot, chairRail, baseboard, crown);
      this.root.add(wallGroup);
    }

    // Vertical wainscoting stile ribs along the north & side walls for architectural depth (1 instanced call)
    const stileGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.1, 1.24, 0.06));
    const stilePositions: Array<[number, number, number, number]> = [];
    for (let sx = -6.0; sx <= 6.0; sx += 1.5) {
      stilePositions.push([sx, 0.8, -5.81, 0]);
    }
    for (let sz = -4.8; sz <= 4.8; sz += 1.6) {
      stilePositions.push([-6.81, 0.8, sz, Math.PI / 2]);
      stilePositions.push([6.81, 0.8, sz, Math.PI / 2]);
    }
    const stiles = new THREE.InstancedMesh(stileGeo, mats.darkTimber, stilePositions.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < stilePositions.length; i++) {
      const [sx, sy, sz, ry] = stilePositions[i]!;
      dummy.position.set(sx, sy, sz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      stiles.setMatrixAt(i, dummy.matrix);
    }
    stiles.instanceMatrix.needsUpdate = true;
    this.root.add(stiles);

    // Crafted paneled south exit door with brass kickplate, handle & evergreen holiday wreath
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0, 0, 5.82);

    const doorCasing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.05, 3.05, 0.22)),
      mats.darkTimber,
    );
    doorCasing.position.y = 1.525;

    const doorPanel = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.72, 2.84, 0.26)),
      mats.walnutTimber,
    );
    doorPanel.position.y = 1.44;

    const kickPlate = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.56, 0.22, 0.28)),
      mats.brass,
    );
    kickPlate.position.y = 0.16;

    const handlePlate = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.12, 0.34, 0.05)),
      mats.brass,
    );
    handlePlate.position.set(0.62, 1.28, -0.14);

    const handleKnob = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.065, 12, 10)),
      mats.brass,
    );
    handleKnob.position.set(0.62, 1.28, -0.2);

    const wreath = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.32, 0.085, 10, 20)),
      mats.pineGarland,
    );
    wreath.position.set(0, 2.02, -0.17);

    const wreathBow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.22, 0.14, 0.09)),
      mats.vermilionWax,
    );
    wreathBow.position.set(0, 1.72, -0.22);

    doorGroup.add(doorCasing, doorPanel, kickPlate, handlePlate, handleKnob, wreath, wreathBow);
    this.root.add(doorGroup);
  }

  private buildWinterWindowAndGarland(
    mats: ReturnType<LetterHouseScene['createMaterials']>,
    _tex: LetterHouseTexturePack,
  ): void {
    const winGroup = new THREE.Group();
    winGroup.position.set(0, 3.02, -5.82);

    // Deep recessed walnut casing + protruding snow-dusted interior window ledge
    const outerFrame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.85, 2.48, 0.2)),
      mats.darkTimber,
    );
    const sill = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.15, 0.14, 0.44)),
      mats.darkTimber,
    );
    sill.position.set(0, -1.24, 0.14);

    // Moonlit snowy alpine vista backdrop sitting cleanly in front of the backing casing (z = +0.10)
    const backdrop = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.PlaneGeometry(3.45, 2.12)),
      mats.windowBackdrop,
    );
    backdrop.position.z = 0.115;

    // Subtle frosted snow accumulation along the bottom window glass rim
    const glassSnow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.42, 0.13, 0.06)),
      mats.snowDrift,
    );
    glassSnow.position.set(0, -1.0, 0.145);

    // Translucent glass pane catching gentle candlelight reflections
    const glassPane = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.PlaneGeometry(3.45, 2.12)),
      mats.windowGlass,
    );
    glassPane.position.z = 0.145;

    // Authentic 6-pane wooden muntin crossbars
    const hMuntin = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.52, 0.085, 0.09)),
      mats.darkTimber,
    );
    hMuntin.position.set(0, 0.08, 0.165);

    const vMuntinGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.085, 2.18, 0.09));
    const vMuntinL = new THREE.Mesh(vMuntinGeo, mats.darkTimber);
    vMuntinL.position.set(-0.62, 0, 0.165);
    const vMuntinR = new THREE.Mesh(vMuntinGeo, mats.darkTimber);
    vMuntinR.position.set(0.62, 0, 0.165);

    winGroup.add(outerFrame, sill, backdrop, glassSnow, glassPane, hMuntin, vMuntinL, vMuntinR);

    // Brass curtain rod + draped deep-evergreen velvet curtains with gold tiebacks
    const rod = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.032, 0.032, 4.7, 10)),
      mats.brass,
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 1.38, 0.24);
    winGroup.add(rod);

    const finialGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.072, 12, 10));
    const drapeUpperGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.18, 1.45, 12));
    const drapeLowerGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.18, 0.28, 1.45, 12));
    const tiebackGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.2, 0.028, 8, 16));

    for (const side of [-1, 1] as const) {
      const finial = new THREE.Mesh(finialGeo, mats.brass);
      finial.position.set(side * 2.38, 1.38, 0.24);

      const upperDrape = new THREE.Mesh(drapeUpperGeo, mats.evergreenVelvet);
      upperDrape.scale.set(1.0, 1.0, 0.55);
      upperDrape.position.set(side * 1.98, 0.62, 0.24);
      upperDrape.rotation.z = side * 0.06;

      const lowerDrape = new THREE.Mesh(drapeLowerGeo, mats.evergreenVelvet);
      lowerDrape.scale.set(1.0, 1.0, 0.55);
      lowerDrape.position.set(side * 2.04, -0.78, 0.24);
      lowerDrape.rotation.z = -side * 0.04;

      const tie = new THREE.Mesh(tiebackGeo, mats.brass);
      tie.rotation.x = Math.PI / 2;
      tie.position.set(side * 2.02, -0.06, 0.24);

      winGroup.add(finial, upperDrape, lowerDrape, tie);
    }

    // Lush evergreen pine garland draped along the window cornice with warm glowing fairy micro-bulbs
    const garlandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.12, 1.18, 0.28),
      new THREE.Vector3(-1.1, 1.34, 0.3),
      new THREE.Vector3(0, 1.14, 0.32),
      new THREE.Vector3(1.1, 1.34, 0.3),
      new THREE.Vector3(2.12, 1.18, 0.28),
    ]);
    const garlandTube = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TubeGeometry(garlandCurve, 28, 0.11, 8, false)),
      mats.pineGarland,
    );
    winGroup.add(garlandTube);

    // 11 warm glowing micro-bulbs nestled along the window garland (1 instanced draw call)
    const bulbCount = 11;
    const bulbGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.042, 8, 6));
    const bulbs = new THREE.InstancedMesh(bulbGeo, mats.fairyBulb, bulbCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bulbCount; i++) {
      const pt = garlandCurve.getPoint(0.06 + (i / (bulbCount - 1)) * 0.88);
      dummy.position.set(pt.x, pt.y - 0.04, pt.z + 0.09);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    }
    bulbs.instanceMatrix.needsUpdate = true;
    winGroup.add(bulbs);

    // Center holly-vermilion garland bow
    const bowCenter = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.085, 10, 8)),
      mats.vermilionWax,
    );
    bowCenter.position.set(0, 1.14, 0.42);
    const bowLoopGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.11, 0.038, 8, 14));
    for (const side of [-1, 1] as const) {
      const loop = new THREE.Mesh(bowLoopGeo, mats.vermilionWax);
      loop.position.set(side * 0.12, 1.15, 0.42);
      loop.rotation.set(0.2, side * 0.3, side * 0.25);
      winGroup.add(loop);
    }
    winGroup.add(bowCenter);

    this.root.add(winGroup);
  }

  private buildBookshelvesAndDecor(
    mats: ReturnType<LetterHouseScene['createMaterials']>,
    tex: LetterHouseTexturePack,
  ): void {
    // Twin heirloom walnut bookcases with cornice crowns & recessed shelf compartments
    const backGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.5, 3.6, 0.14));
    const sideGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.16, 3.6, 0.66));
    const shelfBoardGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.42, 0.09, 0.62));
    const crownGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.74, 0.18, 0.78));

    for (const sx of [-4.45, 4.45]) {
      const caseGroup = new THREE.Group();
      caseGroup.position.set(sx, 0, -5.45);

      const back = new THREE.Mesh(backGeo, mats.darkTimber);
      back.position.set(0, 1.8, -0.26);
      const sideL = new THREE.Mesh(sideGeo, mats.walnutTimber);
      sideL.position.set(-1.18, 1.8, 0);
      sideL.castShadow = true;
      const sideR = new THREE.Mesh(sideGeo, mats.walnutTimber);
      sideR.position.set(1.18, 1.8, 0);
      sideR.castShadow = true;
      const crown = new THREE.Mesh(crownGeo, mats.darkTimber);
      crown.position.set(0, 3.64, 0.04);

      caseGroup.add(back, sideL, sideR, crown);

      for (let r = 0; r < 5; r++) {
        const board = new THREE.Mesh(shelfBoardGeo, mats.walnutTimber);
        board.position.set(0, 0.36 + r * 0.78, 0);
        caseGroup.add(board);
      }

      this.root.add(caseGroup);
    }

    // 64 individually sized, subtly tilted leather-bound books batched into 1 InstancedMesh draw call
    const bookGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    const bookMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );
    const bookPalette = [
      new THREE.Color(0x0b4b2e), // evergreen leather
      new THREE.Color(0x8e2416), // crimson leather
      new THREE.Color(0x23384a), // midnight navy
      new THREE.Color(0x7c502c), // chestnut leather
      new THREE.Color(0xb68b42), // antique ochre
      new THREE.Color(0xd5c4a1), // linen cream
    ];

    const booksPerShelf = 8;
    const totalBooks = 2 * 4 * booksPerShelf;
    const booksMesh = new THREE.InstancedMesh(bookGeo, bookMat, totalBooks);
    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let cIdx = 0; cIdx < 2; cIdx++) {
      const sx = cIdx === 0 ? -4.45 : 4.45;
      for (let row = 0; row < 4; row++) {
        const shelfTopY = 0.405 + row * 0.78;
        let cursorX = -0.96;
        for (let b = 0; b < booksPerShelf; b++) {
          const seed = (cIdx * 37 + row * 19 + b * 11) % 17;
          const bw = 0.16 + (seed % 4) * 0.028;
          const bh = 0.42 + (seed % 5) * 0.048;
          const bd = 0.32 + (seed % 3) * 0.03;
          const isLeaning = b === booksPerShelf - 1 && row % 2 === 1;

          dummy.position.set(
            sx + cursorX + bw * 0.5 + (isLeaning ? 0.06 : 0),
            shelfTopY + bh * 0.5,
            -5.38 + (seed % 3) * 0.02,
          );
          dummy.rotation.set(0, 0, isLeaning ? -0.22 : ((seed % 3) - 1) * 0.02);
          dummy.scale.set(bw, bh, bd);
          dummy.updateMatrix();
          booksMesh.setMatrixAt(idx, dummy.matrix);
          booksMesh.setColorAt(idx, bookPalette[(idx + row * 2) % bookPalette.length]!);
          idx++;
          cursorX += bw + 0.035;
        }
      }
    }
    booksMesh.instanceMatrix.needsUpdate = true;
    if (booksMesh.instanceColor) booksMesh.instanceColor.needsUpdate = true;
    this.root.add(booksMesh);

    // Pair of antique brass wall sconces flanking the twilight window with warm glass shades
    const backplateGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14));
    const armGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 8));
    const shadeGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.075, 0.22, 12));

    const sconceHaloMat = tex.glowSpriteMap
      ? this.tracker.trackMaterial(
          new THREE.SpriteMaterial({
            map: tex.glowSpriteMap,
            color: 0xffc874,
            transparent: true,
            opacity: 0.48,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        )
      : null;

    for (const sx of [-2.55, 2.55]) {
      const sconce = new THREE.Group();
      sconce.position.set(sx, 2.95, -5.8);

      const plate = new THREE.Mesh(backplateGeo, mats.brass);
      plate.rotation.x = Math.PI / 2;

      const arm = new THREE.Mesh(armGeo, mats.brass);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, -0.04, 0.12);

      const shade = new THREE.Mesh(shadeGeo, mats.sconceGlass);
      shade.position.set(0, 0.08, 0.22);

      sconce.add(plate, arm, shade);
      if (sconceHaloMat) {
        const halo = new THREE.Sprite(sconceHaloMat);
        halo.position.set(0, 0.1, 0.26);
        halo.scale.set(0.95, 0.95, 1);
        sconce.add(halo);
      }
      this.root.add(sconce);
    }

    // Framed alpine winter village painting mounted on the west study wall
    const frameGroup = new THREE.Group();
    frameGroup.position.set(-6.8, 2.95, -1.2);
    frameGroup.rotation.y = Math.PI / 2;

    const frameOuter = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.15, 1.62, 0.1)),
      mats.brass,
    );
    const canvasMesh = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.PlaneGeometry(1.88, 1.36)),
      mats.paintingCanvas,
    );
    canvasMesh.position.z = 0.06;
    frameGroup.add(frameOuter, canvasMesh);
    this.root.add(frameGroup);

    // Balanced warm overhead study bounce light (keeps parchment & walls cozy without overexposure)
    const ambient = new THREE.PointLight(0xffd39b, 2.9, 17, 1.75);
    ambient.position.set(0, 4.35, 0.65);
    this.root.add(ambient);
  }

  private buildLetterDeskAndEnvelope(
    mats: ReturnType<LetterHouseScene['createMaterials']>,
    tex: LetterHouseTexturePack,
  ): void {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(LETTER_HOUSE_DESK_POS.x, 0, LETTER_HOUSE_DESK_POS.z);

    // Beveled walnut writing desktop with molded rim & drawer apron
    const top = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.86, 0.11, 1.5)),
      mats.walnutTimber,
    );
    top.position.y = 1.065;
    top.castShadow = true;
    top.receiveShadow = true;
    deskGroup.add(top);

    const apron = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.64, 0.24, 1.3)),
      mats.darkTimber,
    );
    apron.position.y = 0.9;
    apron.castShadow = true;
    deskGroup.add(apron);

    // Two recessed drawer fronts with antique brass bail pulls on visitor-facing (+Z) side
    const drawerFaceGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.06, 0.16, 0.04));
    const pullGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.055, 0.012, 8, 14, Math.PI));
    for (const dx of [-0.66, 0.66]) {
      const face = new THREE.Mesh(drawerFaceGeo, mats.walnutTimber);
      face.position.set(dx, 0.9, 0.66);

      const pull = new THREE.Mesh(pullGeo, mats.brass);
      pull.position.set(dx, 0.9, 0.69);
      pull.rotation.z = Math.PI;
      deskGroup.add(face, pull);
    }

    // Tapered turned legs with antique brass foot ferrules
    const legGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.075, 0.052, 0.98, 12));
    const ferruleGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.056, 0.052, 0.12, 12));
    for (const [lx, lz] of [
      [-1.22, -0.56],
      [1.22, -0.56],
      [-1.22, 0.56],
      [1.22, 0.56],
    ] as const) {
      const leg = new THREE.Mesh(legGeo, mats.darkTimber);
      leg.position.set(lx, 0.49, lz);
      leg.castShadow = true;
      const ferrule = new THREE.Mesh(ferruleGeo, mats.brass);
      ferrule.position.set(lx, 0.06, lz);
      deskGroup.add(leg, ferrule);
    }

    // Gold-tooled deep-evergreen leather writing blotter framing the centerpiece letter
    const blotter = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.32, 0.016, 0.88)),
      mats.leatherBlotter,
    );
    blotter.position.set(0, 1.124, 0.12);
    blotter.receiveShadow = true;
    deskGroup.add(blotter);

    // Antique fluted brass chamberstick saucer, melted beeswax pillar & layered flickering flame
    const candleGroup = new THREE.Group();
    candleGroup.position.set(0.96, 1.12, -0.22);

    const saucer = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.18, 0.13, 0.045, 20)),
      mats.brass,
    );
    saucer.position.y = 0.022;

    const fingerRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.055, 0.012, 8, 14)),
      mats.brass,
    );
    fingerRing.position.set(0.19, 0.048, 0);

    const cup = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.078, 0.095, 0.085, 16)),
      mats.brass,
    );
    cup.position.y = 0.08;

    const candle = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.056, 0.062, 0.34, 14)),
      mats.beeswax,
    );
    candle.position.y = 0.28;

    const meltedRim = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.054, 0.016, 8, 14)),
      mats.beeswax,
    );
    meltedRim.rotation.x = Math.PI / 2;
    meltedRim.position.y = 0.445;

    const wick = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.005, 0.006, 0.04, 6)),
      mats.darkTimber,
    );
    wick.position.y = 0.465;

    // Dual-layer sculpted candle flame
    const flameGroup = new THREE.Group();
    flameGroup.position.y = 0.48;
    const outerFlame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(0.038, 0.13, 10)),
      mats.flameOuter,
    );
    outerFlame.position.y = 0.065;
    const innerFlame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(0.02, 0.082, 8)),
      mats.flameCore,
    );
    innerFlame.position.y = 0.048;
    flameGroup.add(outerFlame, innerFlame);
    this.candleFlame = flameGroup;

    if (tex.glowSpriteMap) {
      const haloMat = this.tracker.trackMaterial(
        new THREE.SpriteMaterial({
          map: tex.glowSpriteMap,
          color: 0xffc66e,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const halo = new THREE.Sprite(haloMat);
      halo.position.y = 0.55;
      halo.scale.set(0.72, 0.72, 1);
      this.candleHalo = halo;
      candleGroup.add(halo);
    }

    const deskGlow = new THREE.PointLight(0xffa94d, 3.2, 7.8, 2.0);
    deskGlow.position.set(0, 0.82, 0.12);
    this.candleLight = deskGlow;

    candleGroup.add(saucer, fingerRing, cup, candle, meltedRim, wick, flameGroup, deskGlow);
    deskGroup.add(candleGroup);

    // Faceted inkwell + curved cream feather quill resting beside the blotter
    const inkwellGroup = new THREE.Group();
    inkwellGroup.position.set(0.62, 1.12, -0.34);

    const inkBottle = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.062, 0.072, 0.11, 8)),
      mats.inkGlass,
    );
    inkBottle.position.y = 0.055;
    const inkCollar = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.045, 0.052, 0.032, 10)),
      mats.brass,
    );
    inkCollar.position.y = 0.125;

    const quillCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0.06, 0.28, -0.03),
      new THREE.Vector3(0.16, 0.45, -0.06),
    ]);
    const quillStem = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TubeGeometry(quillCurve, 12, 0.008, 6, false)),
      mats.parchment,
    );
    const quillVane = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(0.048, 0.28, 6)),
      mats.parchment,
    );
    quillVane.scale.set(0.38, 1.0, 1.25);
    quillVane.position.set(0.11, 0.36, -0.045);
    quillVane.rotation.set(0.15, 0.4, -0.42);

    inkwellGroup.add(inkBottle, inkCollar, quillStem, quillVane);
    deskGroup.add(inkwellGroup);

    // Ribbon-tied stack of waiting vintage letters with tiny vermilion seal on left side of desk
    const stackGroup = new THREE.Group();
    stackGroup.position.set(-0.96, 1.12, -0.14);
    stackGroup.rotation.y = 0.18;

    const letterLayerGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.48, 0.036, 0.34));
    for (let i = 0; i < 3; i++) {
      const layer = new THREE.Mesh(letterLayerGeo, i % 2 === 0 ? mats.envelopePaper : mats.parchment);
      layer.position.y = 0.018 + i * 0.037;
      layer.rotation.y = (i - 1) * 0.045;
      stackGroup.add(layer);
    }
    const stackRibbon = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.075, 0.125, 0.355)),
      mats.vermilionWax,
    );
    stackRibbon.position.y = 0.058;
    stackGroup.add(stackRibbon);
    deskGroup.add(stackGroup);

    // Centerpiece wax-sealed 3D Envelope resting on the green leather blotter (animated via GSAP)
    const envelope = new THREE.Group();
    envelope.position.set(0, 1.148, 0.12);

    const envBody = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.68, 0.032, 0.46)),
      mats.envelopePaper,
    );
    envBody.castShadow = true;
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

    // Iconic holly-vermilion wax seal with delicate inner embossed brass-gold emblem ring
    const sealGroup = new THREE.Group();
    sealGroup.position.set(0, 0.045, 0.02);

    const sealDisc = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.068, 0.074, 0.024, 20)),
      mats.vermilionWax,
    );
    const sealRim = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.052, 0.008, 8, 20)),
      mats.brass,
    );
    sealRim.rotation.x = Math.PI / 2;
    sealRim.position.y = 0.013;

    sealGroup.add(sealDisc, sealRim);
    this.waxSeal = sealGroup;
    envelope.add(sealGroup);

    deskGroup.add(envelope);
    this.root.add(deskGroup);
  }

  private buildCandlelightDustMotes(tex: LetterHouseTexturePack): void {
    const moteCount = 54;
    const positions = new Float32Array(moteCount * 3);
    this.dustStates.length = 0;

    for (let i = 0; i < moteCount; i++) {
      const s1 = Math.sin(i * 19.31 + 1.2) * 43758.5453;
      const s2 = Math.sin(i * 73.17 + 4.7) * 43758.5453;
      const s3 = Math.sin(i * 41.89 + 2.9) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);
      const r3 = s3 - Math.floor(s3);

      const state: DustMoteState = {
        baseX: (r1 * 2 - 1) * 5.2,
        baseY: 0.95 + r2 * 3.2,
        baseZ: -4.4 + r3 * 7.8,
        phase: r1 * Math.PI * 2,
        speed: 0.32 + r2 * 0.35,
      };
      this.dustStates.push(state);
      positions[i * 3] = state.baseX;
      positions[i * 3 + 1] = state.baseY;
      positions[i * 3 + 2] = state.baseZ;
    }

    const geo = this.tracker.trackGeometry(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = this.tracker.trackMaterial(
      new THREE.PointsMaterial({
        map: tex.glowSpriteMap,
        color: 0xffe2a8,
        size: 0.085,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    const points = new THREE.Points(geo, mat);
    points.name = 'CandlelightDustMotes';
    this.dustPositions = positions;
    this.dustPoints = points;
    this.root.add(points);
  }
}
