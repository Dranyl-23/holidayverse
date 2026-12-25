import * as THREE from 'three';
import type { DestinationId, QualityPreset } from '@/contracts';
import type { AssetManager } from '@/world/core/AssetManager';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import type { SceneMountContext, WorldScene } from '@/world/core/SceneManager';
import {
  createSignboardTexture,
  createVillageTexturePack,
  type ProceduralTexturePack,
  type SignboardLabelSpec,
} from '@/world/environment/proceduralTextures';
import {
  PLAZA_BENCHES,
  VILLAGE_BOUNDS_HALF_EXTENT,
  VILLAGE_LANDMARKS,
  getLandmarkById,
} from './villageTopology';

/**
 * HolidayVerse 2026 — High-Detail Alpine Christmas Village Central Plaza Scene.
 * Features procedural PBR snow/cobblestone/stone/timber/spruce materials, sculpted alpine hills,
 * Victorian cast-iron streetlamps with volumetric glow halos & ground light pools,
 * a fairy-lit 6-tier centerpiece Christmas tree with gift boxes & benches,
 * detailed exteriors for all 7 outer destinations, and instanced 3-tier alpine spruces.
 */
export class VillagePlazaScene implements WorldScene {
  readonly id: DestinationId = 'christmas-village';

  private readonly tracker = new ResourceTracker();
  private readonly root = new THREE.Group();
  private threeScene: THREE.Scene | null = null;
  private reducedMotion = false;

  // Animated focal references
  private treeTopper: THREE.Group | null = null;
  private observatoryDome: THREE.Mesh | null = null;
  private wishingStars: THREE.Group | null = null;
  private hearthGlow: THREE.Mesh | null = null;
  private fairyLightMat: THREE.MeshStandardMaterial | null = null;
  private chimneySmokePuffs: THREE.Mesh[] = [];
  private glowMaterialCache = new Map<string, THREE.SpriteMaterial>();

  // Bounded New Year's Observatory celebration fireworks multi-wave burst particles
  private fireworksMesh: THREE.InstancedMesh | null = null;
  private fireworksLife = 0;
  private queuedFireworkWaves = 0;
  private fireworkWaveIndex = 0;
  private readonly fireworkVelocities: Array<{ vx: number; vy: number; vz: number }> = [];
  private readonly fireworkOrigin = new THREE.Vector3(24, 15.5, -20);
  private readonly fireworkOrigins: readonly THREE.Vector3[] = [
    new THREE.Vector3(24, 15.5, -20),
    new THREE.Vector3(8, 17.5, -14),
    new THREE.Vector3(-12, 16.5, -16),
    new THREE.Vector3(16, 18.0, -8),
    new THREE.Vector3(0, 17.2, -18),
  ];
  private readonly fireworkDummy = new THREE.Object3D();

  // Bounded rising 3D Wish Lanterns launched from The Wishing Garden (1 draw call)
  private wishLanternMesh: THREE.InstancedMesh | null = null;
  private readonly wishLanterns: Array<{
    active: boolean;
    age: number;
    maxAge: number;
    startX: number;
    startZ: number;
    swayPhase: number;
    riseSpeed: number;
  }> = [];
  private readonly lanternDummy = new THREE.Object3D();

  constructor() {
    this.root.name = 'VillagePlazaRoot';
  }

  async preload(assets: AssetManager, onProgress?: (pct: number) => void): Promise<void> {
    onProgress?.(25);
    await assets.loadManifest().catch(() => null);
    onProgress?.(100);
  }

  async mount(ctx: SceneMountContext): Promise<void> {
    this.threeScene = ctx.threeScene;
    this.reducedMotion = ctx.reducedMotion;

    const textures = createVillageTexturePack(this.tracker);
    const palette = this.createSharedMaterials(textures);

    this.buildAlpineGroundAndPaths(palette);
    this.buildCentralChristmasTree(palette, textures);
    this.buildPlazaBenchesAndSignposts(palette);
    this.buildLetterHouseLandmark(palette, textures);
    this.buildObservatoryLandmark(palette, textures);
    this.buildCozyCabinLandmark(palette, textures);
    this.buildGiftWorkshopLandmark(palette);
    this.buildWishingGardenLandmark(palette, textures);
    this.buildKindnessSquareLandmark(palette, textures);
    this.buildMemoryLaneLandmark(palette, textures);
    this.buildInstancedSpruceForestAndLamps(palette, textures);
    this.buildRoofIciclesAndSnowBoulders(palette);
    this.buildPerimeterFence(palette);
    this.buildObservatoryFireworks();
    this.buildWishLanternPool();

    this.tracker.trackObject(this.root);
    this.threeScene.add(this.root);
  }

  async enter(): Promise<void> {
    // Ready for player arrival
  }

  update(dt: number, elapsed: number): void {
    const motionScale = this.reducedMotion ? 0 : 1;

    if (this.treeTopper && motionScale > 0) {
      this.treeTopper.rotation.y += dt * 0.55;
      this.treeTopper.position.y = 11.7 + Math.sin(elapsed * 1.6) * 0.1;
    }

    if (this.fairyLightMat && motionScale > 0) {
      this.fairyLightMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 3.2) * 0.35;
    }

    if (this.observatoryDome && motionScale > 0) {
      this.observatoryDome.rotation.y = Math.sin(elapsed * 0.22) * 0.65;
    }

    if (this.wishingStars && motionScale > 0) {
      this.wishingStars.rotation.y += dt * 0.34;
      this.wishingStars.position.y = 3.35 + Math.sin(elapsed * 1.4) * 0.16;
    }

    if (this.hearthGlow && motionScale > 0) {
      const mat = this.hearthGlow.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.emissiveIntensity = 1.75 + Math.sin(elapsed * 5.2) * 0.32;
      }
    }

    // Gentle rising cozy chimney smoke wisps
    if (this.chimneySmokePuffs.length > 0 && motionScale > 0) {
      for (let i = 0; i < this.chimneySmokePuffs.length; i++) {
        const puff = this.chimneySmokePuffs[i]!;
        const phase = ((elapsed * 0.28 + i * 0.25) % 1);
        puff.position.y = 6.75 + phase * 3.1;
        puff.position.x = -2.1 + Math.sin(elapsed * 0.8 + i * 1.7) * 0.35 * phase;
        const s = 0.45 + phase * 1.15;
        puff.scale.setScalar(s);
        const mat = puff.material;
        if (mat instanceof THREE.MeshBasicMaterial) {
          mat.opacity = Math.sin(phase * Math.PI) * 0.22;
        }
      }
    }

    // Bounded New Year's Observatory multi-wave celebration fireworks
    if (this.fireworksMesh && this.fireworksLife > 0) {
      this.fireworksLife = Math.max(0, this.fireworksLife - dt);
      const t = 1 - this.fireworksLife / 2.6;
      const scale = Math.max(0.01, (1 - t) * (this.reducedMotion ? 0.5 : 1));

      for (let i = 0; i < this.fireworkVelocities.length; i++) {
        const vel = this.fireworkVelocities[i]!;
        const x = this.fireworkOrigin.x + vel.vx * t * 2.2;
        const y = this.fireworkOrigin.y + vel.vy * t * 2.2 - 3.6 * t * t;
        const z = this.fireworkOrigin.z + vel.vz * t * 2.2;

        this.fireworkDummy.position.set(x, Math.max(6, y), z);
        this.fireworkDummy.scale.setScalar(scale);
        this.fireworkDummy.updateMatrix();
        this.fireworksMesh.setMatrixAt(i, this.fireworkDummy.matrix);
      }
      this.fireworksMesh.instanceMatrix.needsUpdate = true;
      if (this.fireworksLife === 0) {
        if (this.queuedFireworkWaves > 0) {
          this.queuedFireworkWaves -= 1;
          this.startNextFireworkBurst();
        } else {
          this.fireworksMesh.visible = false;
        }
      }
    }

    // Gentle rising 3D glowing Wish Lanterns floating above The Wishing Garden
    if (this.wishLanternMesh && this.wishLanterns.length > 0) {
      let anyActive = false;
      for (let i = 0; i < this.wishLanterns.length; i++) {
        const lantern = this.wishLanterns[i]!;
        if (!lantern.active) {
          this.lanternDummy.position.set(0, -100, 0);
          this.lanternDummy.scale.setScalar(0.001);
          this.lanternDummy.updateMatrix();
          this.wishLanternMesh.setMatrixAt(i, this.lanternDummy.matrix);
          continue;
        }

        lantern.age += dt * (this.reducedMotion ? 0.45 : 1);
        const progress = lantern.age / lantern.maxAge;
        if (progress >= 1) {
          lantern.active = false;
          this.lanternDummy.position.set(0, -100, 0);
          this.lanternDummy.scale.setScalar(0.001);
          this.lanternDummy.updateMatrix();
          this.wishLanternMesh.setMatrixAt(i, this.lanternDummy.matrix);
          continue;
        }

        anyActive = true;
        const fadeScale =
          progress < 0.12
            ? progress / 0.12
            : progress > 0.82
              ? Math.max(0.01, (1 - progress) / 0.18)
              : 1;
        const swayX = Math.sin(elapsed * 0.9 + lantern.swayPhase) * (0.4 + progress * 1.4);
        const swayZ = Math.cos(elapsed * 0.75 + lantern.swayPhase) * (0.35 + progress * 1.2);
        const y = 2.6 + lantern.age * lantern.riseSpeed;

        this.lanternDummy.position.set(lantern.startX + swayX, y, lantern.startZ + swayZ);
        this.lanternDummy.rotation.set(
          Math.sin(elapsed + lantern.swayPhase) * 0.08,
          elapsed * 0.4 + lantern.swayPhase,
          Math.cos(elapsed + lantern.swayPhase) * 0.08,
        );
        this.lanternDummy.scale.setScalar(fadeScale);
        this.lanternDummy.updateMatrix();
        this.wishLanternMesh.setMatrixAt(i, this.lanternDummy.matrix);
      }
      this.wishLanternMesh.visible = anyActive;
      this.wishLanternMesh.instanceMatrix.needsUpdate = true;
    }
  }

  triggerObservatoryFireworks(waves = 1): void {
    if (!this.fireworksMesh) return;
    const clampedWaves = Math.max(1, Math.min(5, Math.round(waves)));
    this.queuedFireworkWaves = Math.max(0, clampedWaves - 1);
    this.startNextFireworkBurst();
  }

  /**
   * Releases a warm glowing 3D paper sky lantern rising gently from The Wishing Garden well.
   */
  releaseWishLantern(): void {
    if (!this.wishLanternMesh || this.wishLanterns.length === 0) return;
    const well = getLandmarkById('wishing-garden').position;
    // Reuse first inactive slot, or recycle the oldest lantern cleanly within bounded pool
    let slot = this.wishLanterns.find((l) => !l.active);
    if (!slot) {
      slot = this.wishLanterns.reduce((oldest, curr) => (curr.age > oldest.age ? curr : oldest));
    }
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 15 + Math.random() * 4;
    slot.startX = well.x + (Math.random() - 0.5) * 1.6;
    slot.startZ = well.z + (Math.random() - 0.5) * 1.6;
    slot.swayPhase = Math.random() * Math.PI * 2;
    slot.riseSpeed = 0.95 + Math.random() * 0.3;
    this.wishLanternMesh.visible = true;
  }

  private startNextFireworkBurst(): void {
    if (!this.fireworksMesh) return;
    const origin = this.fireworkOrigins[this.fireworkWaveIndex % this.fireworkOrigins.length]!;
    this.fireworkWaveIndex += 1;
    this.fireworkOrigin.copy(origin);
    this.fireworksLife = 2.6;
    this.fireworksMesh.visible = true;
  }

  onQualityChange(_preset: QualityPreset): void {
    // Instanced geometry & PBR maps stay cleanly budgeted across presets
  }

  onReducedMotionChange(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  async exit(): Promise<void> {
    // Nothing async to unwind in plaza exterior
  }

  dispose(): void {
    if (this.threeScene) {
      this.threeScene.remove(this.root);
      this.threeScene = null;
    }
    this.root.clear();
    this.treeTopper = null;
    this.observatoryDome = null;
    this.wishingStars = null;
    this.hearthGlow = null;
    this.fairyLightMat = null;
    this.chimneySmokePuffs = [];
    this.glowMaterialCache.clear();
    this.fireworksMesh = null;
    this.fireworkVelocities.length = 0;
    this.queuedFireworkWaves = 0;
    this.wishLanternMesh = null;
    this.wishLanterns.length = 0;
    this.tracker.disposeAll();
  }

  private createSharedMaterials(tex: ProceduralTexturePack) {
    const snow = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f6,
        map: tex.snowMap,
        bumpMap: tex.snowBump,
        bumpScale: 0.08,
        roughnessMap: tex.snowRoughness,
        roughness: 0.86,
        metalness: 0.04,
        envMapIntensity: 0.72,
      }),
    );

    const snowRoof = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf7fafb,
        bumpMap: tex.snowBump,
        bumpScale: 0.06,
        roughness: 0.78,
        metalness: 0.04,
        envMapIntensity: 0.85,
      }),
    );

    const cobble = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe8e1d5,
        map: tex.cobbleMap,
        bumpMap: tex.cobbleBump,
        bumpScale: 0.16,
        roughnessMap: tex.cobbleRoughness,
        roughness: 0.92,
        metalness: 0.07,
        envMapIntensity: 0.96,
      }),
    );

    const roofSlate = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x0b4b2c,
        map: tex.roofSlateMap,
        bumpMap: tex.roofSlateBump,
        bumpScale: 0.14,
        roughness: 0.72,
        metalness: 0.1,
        envMapIntensity: 0.88,
      }),
    );

    const iceCrystal = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6f8ff,
        emissive: 0x265963,
        emissiveIntensity: 0.18,
        roughness: 0.1,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.78,
        envMapIntensity: 1.45,
      }),
    );

    const evergreen = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x127a48,
        map: tex.pineMap,
        bumpMap: tex.pineBump,
        bumpScale: 0.16,
        roughness: 0.82,
        metalness: 0.03,
      }),
    );

    const evergreenDeep = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x053a22,
        roughness: 0.68,
        metalness: 0.08,
        envMapIntensity: 0.85,
      }),
    );

    const creamWall = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf5efe4,
        map: tex.stoneWallMap,
        bumpMap: tex.stoneWallBump,
        bumpScale: 0.11,
        roughness: 0.85,
        metalness: 0.04,
      }),
    );

    const warmTimber = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x805638,
        map: tex.woodMap,
        bumpMap: tex.woodBump,
        bumpScale: 0.14,
        roughness: 0.82,
        metalness: 0.05,
      }),
    );

    const darkTimber = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x3b2416,
        bumpMap: tex.woodBump,
        bumpScale: 0.09,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );

    const stone = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xc2bcb2,
        map: tex.stoneWallMap,
        bumpMap: tex.stoneWallBump,
        bumpScale: 0.15,
        roughness: 0.88,
        metalness: 0.06,
      }),
    );

    const wroughtIron = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x15241c,
        roughness: 0.34,
        metalness: 0.72,
        envMapIntensity: 1.25,
      }),
    );

    const vermilionGloss = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xff3b0a,
        emissive: 0x611200,
        emissiveIntensity: 0.5,
        roughness: 0.16,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.35,
      }),
    );

    const goldMetallic = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf0c76e,
        emissive: 0x382400,
        emissiveIntensity: 0.18,
        roughness: 0.2,
        metalness: 0.88,
        envMapIntensity: 1.5,
      }),
    );

    const emeraldBright = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x00c26b,
        emissive: 0x006636,
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.15,
      }),
    );

    const frostedGlass = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xdff6ec,
        emissive: 0x0e3b29,
        emissiveIntensity: 0.18,
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.76,
        envMapIntensity: 1.4,
      }),
    );

    const windowGlow = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffe8be,
        map: tex.windowGlowMap,
        emissive: 0xffb754,
        emissiveMap: tex.windowGlowMap,
        emissiveIntensity: 1.65,
        roughness: 0.2,
      }),
    );

    const lampGlassGlow = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfff5d8,
        emissive: 0xffc05e,
        emissiveIntensity: 1.72,
        roughness: 0.18,
      }),
    );

    const fairyLights = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfff6d4,
        emissive: 0xffc65c,
        emissiveIntensity: 2.35,
        roughness: 0.12,
      }),
    );
    this.fairyLightMat = fairyLights;

    const brass = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xdcb05c,
        roughness: 0.26,
        metalness: 0.84,
        envMapIntensity: 1.45,
      }),
    );

    return {
      snow,
      snowRoof,
      cobble,
      roofSlate,
      iceCrystal,
      evergreen,
      evergreenDeep,
      creamWall,
      warmTimber,
      darkTimber,
      stone,
      wroughtIron,
      vermilionGloss,
      goldMetallic,
      emeraldBright,
      frostedGlass,
      windowGlow,
      lampGlassGlow,
      fairyLights,
      brass,
    };
  }

  private addGlowHalo(
    parent: THREE.Object3D,
    tex: ProceduralTexturePack,
    x: number,
    y: number,
    z: number,
    scale: number,
    color = 0xffcf7a,
    opacity = 0.65,
  ): void {
    if (!tex.glowSpriteMap) return;
    const cacheKey = `${color}:${opacity.toFixed(2)}`;
    let mat = this.glowMaterialCache.get(cacheKey);
    if (!mat) {
      mat = this.tracker.trackMaterial(
        new THREE.SpriteMaterial({
          map: tex.glowSpriteMap,
          color,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.glowMaterialCache.set(cacheKey, mat);
    }
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, 1);
    parent.add(sprite);
  }

  private buildAlpineGroundAndPaths(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    // Sculpted snow bowl: flat inside walkable village (r <= 34m), gently rolling alpine hills beyond
    const groundGeo = this.tracker.trackGeometry(new THREE.PlaneGeometry(168, 168, 72, 72));
    groundGeo.rotateX(-Math.PI / 2);

    const pos = groundGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      if (dist > 34) {
        const t = Math.min(1, (dist - 34) / 38);
        const ridge =
          (Math.sin(x * 0.085) * Math.cos(z * 0.085) * 0.5 + 0.5) * 5.8 +
          (Math.sin(x * 0.16 - z * 0.12) * 0.5 + 0.5) * 2.4;
        pos.setY(i, t * t * (2.6 + ridge));
      } else {
        // Subtle snow micro-undulation kept <= 0 so boot soles never sink beneath snow patches
        const micro = dist > 13.5 ? -Math.abs(Math.sin(x * 0.35) * Math.cos(z * 0.35)) * 0.025 : 0;
        pos.setY(i, micro);
      }
    }
    groundGeo.computeVertexNormals();

    const ground = new THREE.Mesh(groundGeo, palette.snow);
    ground.receiveShadow = true;
    ground.name = 'SnowGround';
    this.root.add(ground);

    // Central circular cobblestone plaza apron sitting flush with physics ground (top surface Y = +0.015)
    const plazaRingGeo = this.tracker.trackGeometry(
      new THREE.CylinderGeometry(11.5, 11.75, 0.14, 56),
    );
    const plazaRing = new THREE.Mesh(plazaRingGeo, palette.cobble);
    plazaRing.position.y = -0.055;
    plazaRing.receiveShadow = true;
    this.root.add(plazaRing);

    const plazaCurb = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(11.62, 0.14, 10, 64)),
      palette.stone,
    );
    plazaCurb.rotation.x = Math.PI / 2;
    plazaCurb.position.y = -0.04;
    plazaCurb.receiveShadow = true;
    this.root.add(plazaCurb);

    // Decorative inner brass-and-stone compass inlay ring flush with cobblestones
    const innerRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(6.8, 0.055, 8, 56)),
      palette.brass,
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.005;
    this.root.add(innerRing);

    // Radial cobblestone avenues sitting flush (top surface Y = +0.013) so feet never clip into paving
    for (const landmark of VILLAGE_LANDMARKS) {
      if (landmark.id === 'christmas-village') continue;

      const dx = landmark.entrancePosition.x;
      const dz = landmark.entrancePosition.z;
      const dist = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const pathLen = Math.max(2, dist - 7.5);

      const pathGroup = new THREE.Group();
      pathGroup.position.set(dx * 0.56, -0.032, dz * 0.56);
      pathGroup.rotation.y = angle;

      const path = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(2.8, 0.09, pathLen)),
        palette.cobble,
      );
      path.receiveShadow = true;
      pathGroup.add(path);

      const curbGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.22, 0.11, pathLen));
      for (const side of [-1.46, 1.46]) {
        const curb = new THREE.Mesh(curbGeo, palette.stone);
        curb.position.set(side, 0.015, 0);
        curb.receiveShadow = true;
        pathGroup.add(curb);
      }

      this.root.add(pathGroup);
    }
  }

  private buildCentralChristmasTree(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const group = new THREE.Group();
    group.name = 'CentralChristmasTree';

    // Carved circular limestone planter wall with stepped stone cap & brass band
    const planterBase = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(3.25, 3.65, 0.78, 32)),
      palette.stone,
    );
    planterBase.position.y = 0.39;
    planterBase.castShadow = true;
    planterBase.receiveShadow = true;
    group.add(planterBase);

    const planterRim = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(3.32, 0.16, 10, 36)),
      palette.creamWall,
    );
    planterRim.rotation.x = Math.PI / 2;
    planterRim.position.y = 0.78;
    group.add(planterRim);

    const brassBand = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(3.46, 0.045, 8, 36)),
      palette.brass,
    );
    brassBand.rotation.x = Math.PI / 2;
    brassBand.position.y = 0.45;
    group.add(brassBand);

    // Snow cushion inside planter
    const planterSnow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(3.12, 3.12, 0.14, 24)),
      palette.snowRoof,
    );
    planterSnow.position.y = 0.78;
    planterSnow.receiveShadow = true;
    group.add(planterSnow);

    // Textured bark trunk
    const trunk = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.54, 0.78, 2.3, 14)),
      palette.warmTimber,
    );
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    group.add(trunk);

    // 6 richly layered scalloped snow-dusted alpine spruce bough tiers
    const tiers: Array<[number, number, number, number]> = [
      [3.95, 2.65, 2.85, 0],
      [3.42, 2.55, 4.35, 0.25],
      [2.85, 2.45, 5.8, 0.5],
      [2.28, 2.3, 7.15, 0.75],
      [1.7, 2.15, 8.45, 1.0],
      [1.08, 1.95, 9.65, 1.25],
    ];

    for (const [radius, height, y, rotOffset] of tiers) {
      const geo = this.tracker.trackGeometry(new THREE.ConeGeometry(radius, height, 18, 2));
      // Subtle organic scalloped branch tips along lower ring
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        if (vy < 0) {
          const ang = Math.atan2(vz, vx);
          const scallop = 1 + Math.sin(ang * 9) * 0.095;
          posAttr.setX(i, vx * scallop);
          posAttr.setZ(i, vz * scallop);
          posAttr.setY(i, vy + Math.cos(ang * 9) * 0.12);
        }
      }
      geo.computeVertexNormals();

      const cone = new THREE.Mesh(geo, palette.evergreen);
      cone.position.y = y;
      cone.rotation.y = rotOffset;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);

      // Soft drifted snow accent collars hugging each tier's outer ridge
      const snowCollar = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.TorusGeometry(radius * 0.74, 0.085, 7, 24)),
        palette.snowRoof,
      );
      snowCollar.rotation.x = Math.PI / 2;
      snowCollar.position.y = y - height * 0.24;
      group.add(snowCollar);
    }

    // Draped beaded champagne-gold catenary garlands scalloping around the lower 5 spruce tiers (1 draw call)
    const garlandBeadsPerLoop = 48;
    const garlandLoops = 5;
    const beadGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.062, 8, 6));
    const garlandMesh = new THREE.InstancedMesh(
      beadGeo,
      palette.goldMetallic,
      garlandBeadsPerLoop * garlandLoops,
    );
    const dummy = new THREE.Object3D();
    let beadIdx = 0;

    for (let tierIdx = 0; tierIdx < garlandLoops; tierIdx++) {
      const [tierR, tierH, tierY] = tiers[tierIdx]!;
      const swagCount = Math.max(5, 9 - tierIdx);
      const baseY = tierY - tierH * 0.18;
      const baseR = tierR * 0.82;
      for (let b = 0; b < garlandBeadsPerLoop; b++) {
        const ang = (b / garlandBeadsPerLoop) * Math.PI * 2;
        const swag = Math.abs(Math.sin(ang * swagCount * 0.5));
        const sagY = -swag * 0.34;
        const radialPush = 0.08 + swag * 0.1;
        dummy.position.set(
          Math.cos(ang) * (baseR + radialPush),
          baseY + sagY,
          Math.sin(ang) * (baseR + radialPush),
        );
        dummy.scale.setScalar(0.85 + (b % 2) * 0.25);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        garlandMesh.setMatrixAt(beadIdx++, dummy.matrix);
      }
    }
    garlandMesh.instanceMatrix.needsUpdate = true;
    group.add(garlandMesh);

    // 144 glowing warm-gold spiral fairy light micro-bulbs wrapping the entire tree
    const fairyCount = 144;
    const bulbGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.075, 8, 6));
    const fairyMesh = new THREE.InstancedMesh(bulbGeo, palette.fairyLights, fairyCount);

    for (let i = 0; i < fairyCount; i++) {
      const t = i / (fairyCount - 1);
      const y = 1.95 + t * 8.15;
      const radius = (1 - t) * 3.52 + 0.42;
      const angle = t * Math.PI * 14;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.18);
      dummy.updateMatrix();
      fairyMesh.setMatrixAt(i, dummy.matrix);
    }
    fairyMesh.instanceMatrix.needsUpdate = true;
    group.add(fairyMesh);

    // 48 instanced metallic holiday baubles (vermilion lacquer, brushed gold, frosted glass)
    const ornamentCount = 48;
    const orbGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.21, 14, 12));
    const vermilionOrbs = new THREE.InstancedMesh(orbGeo, palette.vermilionGloss, 16);
    const goldOrbs = new THREE.InstancedMesh(orbGeo, palette.goldMetallic, 16);
    const glassOrbs = new THREE.InstancedMesh(orbGeo, palette.frostedGlass, 16);

    let vIdx = 0;
    let mIdx = 0;
    let gIdx = 0;
    for (let i = 0; i < ornamentCount; i++) {
      const t = i / ornamentCount;
      const y = 2.15 + t * 7.6;
      const radius = (1 - t) * 3.45 + 0.46;
      const angle = i * 1.48;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.scale.setScalar(0.82 + (i % 3) * 0.16);
      dummy.updateMatrix();

      if (i % 3 === 0 && vIdx < 16) {
        vermilionOrbs.setMatrixAt(vIdx++, dummy.matrix);
      } else if (i % 3 === 1 && mIdx < 16) {
        goldOrbs.setMatrixAt(mIdx++, dummy.matrix);
      } else if (gIdx < 16) {
        glassOrbs.setMatrixAt(gIdx++, dummy.matrix);
      }
    }
    vermilionOrbs.instanceMatrix.needsUpdate = true;
    goldOrbs.instanceMatrix.needsUpdate = true;
    glassOrbs.instanceMatrix.needsUpdate = true;
    group.add(vermilionOrbs, goldOrbs, glassOrbs);

    // Festive wrapped gift boxes with satin bow loops clustered around the stone planter base
    const unitBoxGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    const bowLoopGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.11, 0.032, 8, 14));
    const giftSpecs: Array<[number, number, number, number, number, number]> = [
      [1.8, 1.15, 2.2, 0.72, 0.56, 0.72],
      [-2.0, 1.1, 1.9, 0.68, 0.52, 0.62],
      [2.4, 1.08, -1.6, 0.62, 0.48, 0.62],
      [-1.7, 1.12, -2.1, 0.76, 0.58, 0.64],
      [0.3, 1.05, 2.55, 0.58, 0.46, 0.58],
      [-0.6, 1.16, -2.4, 0.64, 0.62, 0.64],
    ];
    for (let i = 0; i < giftSpecs.length; i++) {
      const [gx, gy, gz, gw, gh, gd] = giftSpecs[i]!;
      const wrapMat =
        i % 3 === 0 ? palette.vermilionGloss : i % 3 === 1 ? palette.evergreenDeep : palette.creamWall;
      const ribMat = i % 2 === 0 ? palette.goldMetallic : palette.vermilionGloss;

      const boxGroup = new THREE.Group();
      boxGroup.position.set(gx, gy, gz);
      boxGroup.rotation.y = i * 0.65;

      const box = new THREE.Mesh(unitBoxGeo, wrapMat);
      box.scale.set(gw, gh, gd);
      box.castShadow = true;

      const rib1 = new THREE.Mesh(unitBoxGeo, ribMat);
      rib1.scale.set(gw + 0.04, gh + 0.03, 0.1);
      const rib2 = new THREE.Mesh(unitBoxGeo, ribMat);
      rib2.scale.set(0.1, gh + 0.03, gd + 0.04);

      const bowL = new THREE.Mesh(bowLoopGeo, ribMat);
      bowL.position.set(-0.08, gh * 0.5 + 0.06, 0);
      bowL.rotation.set(0.25, 0.25, 0.45);
      const bowR = new THREE.Mesh(bowLoopGeo, ribMat);
      bowR.position.set(0.08, gh * 0.5 + 0.06, 0);
      bowR.rotation.set(0.25, -0.25, -0.45);

      boxGroup.add(box, rib1, rib2, bowL, bowR);
      group.add(boxGroup);
    }

    // Sculpted 8-point faceted champagne-gold & warm-amber Bethlehem North Star topper
    const topper = new THREE.Group();
    topper.position.y = 11.7;

    const mainRayGeo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.26, 0));
    mainRayGeo.scale(0.62, 3.3, 0.42);
    const diagRayGeo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.22, 0));
    diagRayGeo.scale(0.54, 2.25, 0.36);

    for (let i = 0; i < 2; i++) {
      const mainRay = new THREE.Mesh(mainRayGeo, palette.goldMetallic);
      mainRay.rotation.z = (i * Math.PI) / 2;
      topper.add(mainRay);

      const crossRay = new THREE.Mesh(mainRayGeo, palette.goldMetallic);
      crossRay.rotation.y = Math.PI / 2;
      crossRay.rotation.x = (i * Math.PI) / 2;
      topper.add(crossRay);
    }
    for (let i = 0; i < 2; i++) {
      const diagRay = new THREE.Mesh(diagRayGeo, palette.fairyLights);
      diagRay.rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
      topper.add(diagRay);
    }

    const core = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.32, 1)),
      palette.lampGlassGlow,
    );
    topper.add(core);
    this.addGlowHalo(topper, tex, 0, 0, 0, 4.8, 0xffd584, 0.78);
    this.addGlowHalo(topper, tex, 0, 0, 0, 2.3, 0xfff7dd, 0.65);

    this.treeTopper = topper;
    group.add(topper);

    this.root.add(group);
  }

  private buildPlazaBenchesAndSignposts(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    // 4 Cozy interactive alpine timber & wrought-iron park benches aligned with PLAZA_BENCHES topology
    const seatGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.1, 0.12, 0.62));
    const backGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.1, 0.44, 0.1));
    const legGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.12, 0.48, 0.56));

    for (const benchSpec of PLAZA_BENCHES) {
      const bench = new THREE.Group();
      bench.name = benchSpec.id;
      bench.position.set(benchSpec.position.x, benchSpec.position.y, benchSpec.position.z);
      bench.rotation.y = benchSpec.rotationY;

      const seat = new THREE.Mesh(seatGeo, palette.warmTimber);
      seat.position.y = 0.48;
      seat.castShadow = true;

      const back = new THREE.Mesh(backGeo, palette.warmTimber);
      back.position.set(0, 0.78, -0.26);
      back.rotation.x = -0.16;
      back.castShadow = true;

      const legL = new THREE.Mesh(legGeo, palette.wroughtIron);
      legL.position.set(-0.82, 0.24, 0);
      const legR = new THREE.Mesh(legGeo, palette.wroughtIron);
      legR.position.set(0.82, 0.24, 0);

      bench.add(seat, back, legL, legR);
      this.root.add(bench);
    }

    // 4 Painted directional wayfinding signposts with readable double-sided navigation slats
    const postGroup = new THREE.Group();
    postGroup.name = 'PlazaSignposts';

    interface SlatConfig {
      y: number;
      xOffset: number;
      rotY: number;
      front: SignboardLabelSpec;
      back: SignboardLabelSpec;
    }

    const signpostSpecs: ReadonlyArray<{
      x: number;
      z: number;
      rotY: number;
      slats: readonly SlatConfig[];
    }> = [
      // North Signpost (beside Letter House avenue)
      {
        x: -3.3,
        z: -10.0,
        rotY: 0.18,
        slats: [
          {
            y: 2.52,
            xOffset: 0,
            rotY: 0,
            front: { text: 'Letter House', arrow: 'up', variant: 'cream' },
            back: { text: 'Central Plaza', arrow: 'up', variant: 'cream' },
          },
          {
            y: 2.02,
            xOffset: 0.98,
            rotY: 0.06,
            front: { text: 'Observatory', arrow: 'right', variant: 'evergreen' },
            back: { text: 'Observatory', arrow: 'left', variant: 'evergreen' },
          },
          {
            y: 1.56,
            xOffset: -0.98,
            rotY: -0.06,
            front: { text: 'Cozy Cabin', arrow: 'left', variant: 'cream' },
            back: { text: 'Cozy Cabin', arrow: 'right', variant: 'cream' },
          },
        ],
      },
      // East Signpost (facing plaza toward Gift Workshop)
      {
        x: 9.8,
        z: -3.4,
        rotY: -Math.PI * 0.45,
        slats: [
          {
            y: 2.52,
            xOffset: 0,
            rotY: 0,
            front: { text: 'Gift Workshop', arrow: 'up', variant: 'cream' },
            back: { text: 'Central Plaza', arrow: 'up', variant: 'cream' },
          },
          {
            y: 2.02,
            xOffset: -0.98,
            rotY: -0.06,
            front: { text: 'Observatory', arrow: 'left', variant: 'evergreen' },
            back: { text: 'Observatory', arrow: 'right', variant: 'evergreen' },
          },
          {
            y: 1.56,
            xOffset: 0.98,
            rotY: 0.06,
            front: { text: 'Kindness Sq', arrow: 'right', variant: 'cream' },
            back: { text: 'Kindness Sq', arrow: 'left', variant: 'cream' },
          },
        ],
      },
      // West Signpost (facing plaza toward Cozy Cabin)
      {
        x: -9.8,
        z: -3.4,
        rotY: Math.PI * 0.45,
        slats: [
          {
            y: 2.52,
            xOffset: 0,
            rotY: 0,
            front: { text: 'Cozy Cabin', arrow: 'up', variant: 'cream' },
            back: { text: 'Central Plaza', arrow: 'up', variant: 'cream' },
          },
          {
            y: 2.02,
            xOffset: 0.98,
            rotY: 0.06,
            front: { text: 'Letter House', arrow: 'right', variant: 'evergreen' },
            back: { text: 'Letter House', arrow: 'left', variant: 'evergreen' },
          },
          {
            y: 1.56,
            xOffset: -0.98,
            rotY: -0.06,
            front: { text: 'Wishing Garden', arrow: 'left', variant: 'cream' },
            back: { text: 'Wishing Garden', arrow: 'right', variant: 'cream' },
          },
        ],
      },
      // South Signpost (beside spawn plaza entrance)
      {
        x: 3.3,
        z: 10.0,
        rotY: -0.26,
        slats: [
          {
            y: 2.52,
            xOffset: 0,
            rotY: 0,
            front: { text: 'Letter House', arrow: 'up', variant: 'cream' },
            back: { text: 'Memory Lane', arrow: 'up', variant: 'cream' },
          },
          {
            y: 2.02,
            xOffset: -0.98,
            rotY: -0.06,
            front: { text: 'Wishing Garden', arrow: 'left', variant: 'evergreen' },
            back: { text: 'Wishing Garden', arrow: 'right', variant: 'evergreen' },
          },
          {
            y: 1.56,
            xOffset: 0.98,
            rotY: 0.06,
            front: { text: 'Kindness Sq', arrow: 'right', variant: 'cream' },
            back: { text: 'Kindness Sq', arrow: 'left', variant: 'cream' },
          },
        ],
      },
    ];

    const baseGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.3, 0.32, 8));
    // Pole rises cleanly to the underside of the top header board (y = 2.33) so it never covers any text
    const poleGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.1, 0.13, 2.34, 10));
    const armGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.86, 0.38, 0.09));
    const capGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.15, 10, 10));

    const signFaceCache = new Map<string, THREE.MeshStandardMaterial>();
    const makeFaceMat = (spec: SignboardLabelSpec): THREE.MeshStandardMaterial => {
      const key = `${spec.variant}:${spec.arrow}:${spec.text}`;
      const cached = signFaceCache.get(key);
      if (cached) return cached;

      const map = createSignboardTexture(this.tracker, spec);
      const mat = this.tracker.trackMaterial(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map,
          emissive: new THREE.Color(spec.variant === 'cream' ? 0x2a241b : 0x0a2216),
          emissiveMap: map,
          emissiveIntensity: 0.42,
          roughness: 0.65,
          metalness: 0.04,
        }),
      );
      signFaceCache.set(key, mat);
      return mat;
    };

    for (const sp of signpostSpecs) {
      const sign = new THREE.Group();
      sign.position.set(sp.x, 0, sp.z);
      sign.rotation.y = sp.rotY;

      const pedestal = new THREE.Mesh(baseGeo, palette.stone);
      pedestal.position.y = 0.16;

      const pole = new THREE.Mesh(poleGeo, palette.darkTimber);
      pole.position.y = 1.17;
      pole.castShadow = true;

      const cap = new THREE.Mesh(capGeo, palette.vermilionGloss);
      cap.position.y = 2.84;

      sign.add(pedestal, pole, cap);

      for (const slat of sp.slats) {
        const edgeMat = slat.front.variant === 'cream' ? palette.warmTimber : palette.evergreenDeep;
        const frontMat = makeFaceMat(slat.front);
        const backMat = makeFaceMat(slat.back);
        const arm = new THREE.Mesh(armGeo, [
          edgeMat,
          edgeMat,
          edgeMat,
          edgeMat,
          frontMat,
          backMat,
        ]);
        arm.position.set(slat.xOffset, slat.y, 0);
        arm.rotation.y = slat.rotY;
        arm.castShadow = true;
        sign.add(arm);
      }

      postGroup.add(sign);
    }

    this.root.add(postGroup);
  }

  private buildLetterHouseLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const spec = getLandmarkById('letter-house');
    const group = new THREE.Group();
    group.name = 'Landmark_LetterHouse';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Dressed stone foundation plinth
    const foundation = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(8.6, 0.55, 6.6)),
      palette.stone,
    );
    foundation.position.y = 0.275;
    foundation.receiveShadow = true;
    group.add(foundation);

    // Cream ashlar cottage walls
    const body = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(8.2, 4.1, 6.2)),
      palette.creamWall,
    );
    body.position.y = 2.5;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Architectural dark timber corner pilasters & eave beams
    const cornerGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.32, 4.2, 0.32));
    for (const [cx, cz] of [
      [-4.05, 3.05],
      [4.05, 3.05],
      [-4.05, -3.05],
      [4.05, -3.05],
    ] as const) {
      const beam = new THREE.Mesh(cornerGeo, palette.darkTimber);
      beam.position.set(cx, 2.5, cz);
      group.add(beam);
    }

    // Steep snow-draped shingled alpine pitched roof + snow cap eaves
    const roof = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(6.7, 3.6, 4)),
      palette.roofSlate,
    );
    roof.position.y = 6.25;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.85);
    roof.castShadow = true;
    group.add(roof);

    const roofSnow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(6.42, 3.45, 4)),
      palette.snowRoof,
    );
    roofSnow.position.y = 6.42;
    roofSnow.rotation.y = Math.PI / 4;
    roofSnow.scale.set(1.03, 0.96, 0.82);
    group.add(roofSnow);

    // Warm stone chimney
    const chimney = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.05, 3.4, 1.05)),
      palette.stone,
    );
    chimney.position.set(-2.5, 6.1, -1.4);
    chimney.castShadow = true;
    group.add(chimney);

    // Carved timber front door + brass handle + porch roof canopy
    const doorFrame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.9, 2.75, 0.22)),
      palette.darkTimber,
    );
    doorFrame.position.set(0, 1.65, 3.12);
    group.add(doorFrame);

    const door = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.55, 2.5, 0.26)),
      palette.warmTimber,
    );
    door.position.set(0, 1.58, 3.15);
    group.add(door);

    const doorknob = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.08, 10, 8)),
      palette.brass,
    );
    doorknob.position.set(0.54, 1.48, 3.34);
    group.add(doorknob);

    // Festive evergreen doorway wreath with holly-vermilion ribbon bow
    const lhWreath = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.34, 0.09, 10, 20)),
      palette.evergreen,
    );
    lhWreath.position.set(0, 2.08, 3.32);
    const lhBow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.22, 0.14, 0.08)),
      palette.vermilionGloss,
    );
    lhBow.position.set(0, 1.76, 3.36);
    group.add(lhWreath, lhBow);

    // Mullioned candlelit cottage windows with snow-dusted sills & timber shutters
    const winGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.45, 1.45, 0.16));
    const sillGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.75, 0.18, 0.34));
    const shutterGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.32, 1.45, 0.1));

    for (const wx of [-2.55, 2.55]) {
      const win = new THREE.Mesh(winGeo, palette.windowGlow);
      win.position.set(wx, 2.55, 3.13);
      group.add(win);

      const sill = new THREE.Mesh(sillGeo, palette.snowRoof);
      sill.position.set(wx, 1.78, 3.22);
      group.add(sill);

      for (const sx of [-0.92, 0.92]) {
        const shutter = new THREE.Mesh(shutterGeo, palette.evergreenDeep);
        shutter.position.set(wx + sx, 2.55, 3.16);
        group.add(shutter);
      }

      this.addGlowHalo(group, tex, wx, 2.55, 3.45, 3.0, 0xffc266, 0.42);
    }

    // Iconic embossed vermilion & brass wax-seal emblem above Letter House entrance
    const sealRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.68, 0.075, 12, 28)),
      palette.goldMetallic,
    );
    sealRing.position.set(0, 3.72, 3.24);
    group.add(sealRing);

    const seal = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 24)),
      palette.vermilionGloss,
    );
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0, 3.72, 3.22);
    group.add(seal);

    // Stone porch landing + twin timber canopy columns + warm hanging porch lantern
    const porch = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.0, 0.38, 2.0)),
      palette.stone,
    );
    porch.position.set(0, 0.19, 4.0);
    porch.receiveShadow = true;
    group.add(porch);

    const porchPostGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.13, 2.8, 10));
    for (const px of [-1.65, 1.65]) {
      const col = new THREE.Mesh(porchPostGeo, palette.darkTimber);
      col.position.set(px, 1.7, 4.75);
      col.castShadow = true;
      group.add(col);
    }

    const porchCanopy = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.2, 0.28, 2.15)),
      palette.snowRoof,
    );
    porchCanopy.position.set(0, 3.15, 4.05);
    porchCanopy.rotation.x = 0.12;
    group.add(porchCanopy);

    const porchBulb = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.15, 12, 10)),
      palette.lampGlassGlow,
    );
    porchBulb.position.set(0, 2.75, 4.55);
    group.add(porchBulb);
    this.addGlowHalo(group, tex, 0, 2.75, 4.55, 1.9, 0xffca70, 0.42);

    this.root.add(group);
  }

  private buildObservatoryLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const spec = getLandmarkById('new-years-observatory');
    const group = new THREE.Group();
    group.name = 'Landmark_Observatory';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Fitted circular dressed-stone terrace plinth
    const plinth = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(5.2, 5.8, 0.58, 36)),
      palette.stone,
    );
    plinth.position.y = 0.29;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Cylindrical ashlar limestone tower
    const tower = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(3.6, 4.1, 4.7, 32)),
      palette.creamWall,
    );
    tower.position.y = 2.85;
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    // 8 carved stone pilasters ringing the tower exterior
    const pilasterGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.42, 4.65, 0.34));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const pilaster = new THREE.Mesh(pilasterGeo, palette.stone);
      pilaster.position.set(Math.cos(ang) * 3.85, 2.85, Math.sin(ang) * 3.85);
      pilaster.rotation.y = -ang;
      group.add(pilaster);
    }

    // Ornate brass observation balcony deck + vertical brass balustrade rail
    const deckRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(4.15, 3.85, 0.24, 36)),
      palette.stone,
    );
    deckRing.position.y = 5.15;
    group.add(deckRing);

    const handrail = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(4.02, 0.08, 10, 40)),
      palette.brass,
    );
    handrail.rotation.x = Math.PI / 2;
    handrail.position.y = 5.82;
    group.add(handrail);

    const railPostGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 6));
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const post = new THREE.Mesh(railPostGeo, palette.brass);
      post.position.set(Math.cos(ang) * 4.02, 5.5, Math.sin(ang) * 4.02);
      group.add(post);
    }

    // Ribbed emerald rotating observatory dome + brass telescope & optical lens
    const dome = new THREE.Mesh(
      this.tracker.trackGeometry(
        new THREE.SphereGeometry(3.48, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      ),
      palette.evergreenDeep,
    );
    dome.position.y = 5.2;
    dome.castShadow = true;

    const domeRib = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(3.5, 0.08, 8, 32, Math.PI)),
      palette.brass,
    );
    domeRib.rotation.y = Math.PI / 2;
    dome.add(domeRib);

    const telescope = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.3, 0.44, 3.7, 16)),
      palette.brass,
    );
    telescope.position.set(0, 1.85, 2.2);
    telescope.rotation.x = Math.PI * 0.28;
    dome.add(telescope);

    const lens = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16)),
      palette.frostedGlass,
    );
    lens.position.y = 1.86;
    telescope.add(lens);

    this.observatoryDome = dome;
    group.add(dome);

    // Readable brass-framed 2027 Countdown architectural plaque facing the plaza
    const beaconFrame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.85, 1.15, 0.24)),
      palette.brass,
    );
    beaconFrame.position.set(-2.95, 3.25, 2.95);
    beaconFrame.rotation.y = -Math.PI * 0.25;
    group.add(beaconFrame);

    const plaqueMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.observatoryPlaqueMap,
        emissive: 0x62f5a8,
        emissiveMap: tex.observatoryPlaqueMap,
        emissiveIntensity: 0.72,
        roughness: 0.22,
      }),
    );
    const beacon = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.58, 0.92, 0.1)),
      plaqueMat,
    );
    beacon.position.set(-3.04, 3.25, 3.04);
    beacon.rotation.y = -Math.PI * 0.25;
    group.add(beacon);

    this.root.add(group);
  }

  private buildCozyCabinLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const spec = getLandmarkById('cozy-cabin');
    const group = new THREE.Group();
    group.name = 'Landmark_CozyCabin';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);
    group.rotation.y = Math.PI * 0.42;

    // Stone foundation
    const base = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.2, 0.45, 6.2)),
      palette.stone,
    );
    base.position.y = 0.225;
    base.receiveShadow = true;
    group.add(base);

    // Cedar log cabin walls + projecting corner log ends
    const cabin = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(6.8, 3.35, 5.8)),
      palette.warmTimber,
    );
    cabin.position.y = 2.05;
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    group.add(cabin);

    const cornerLogGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.18, 0.18, 3.4, 10));
    for (const [cx, cz] of [
      [-3.45, 2.95],
      [3.45, 2.95],
      [-3.45, -2.95],
      [3.45, -2.95],
    ] as const) {
      const log = new THREE.Mesh(cornerLogGeo, palette.darkTimber);
      log.position.set(cx, 2.05, cz);
      group.add(log);
    }

    // Thick snow-blanketed alpine chalet roof
    const roof = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(5.85, 3.25, 4)),
      palette.snowRoof,
    );
    roof.position.y = 5.2;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // River-stone chimney with animated rising warm hearth smoke wisps
    const chimney = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.15, 4.6, 1.15)),
      palette.stone,
    );
    chimney.position.set(-2.1, 4.35, -1.2);
    chimney.castShadow = true;
    group.add(chimney);

    const smokeGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.36, 10, 8));
    for (let i = 0; i < 4; i++) {
      const smokeMat = this.tracker.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: 0xe6efe9,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        }),
      );
      const puff = new THREE.Mesh(smokeGeo, smokeMat);
      puff.position.set(-2.1, 6.8 + i * 0.7, -1.2);
      this.chimneySmokePuffs.push(puff);
      group.add(puff);
    }

    // Warm animated mullioned fireplace hearth window + glowing snow reflection pool
    const hearthMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffd190,
        map: tex.hearthWindowMap,
        emissive: 0xff6b26,
        emissiveMap: tex.hearthWindowMap,
        emissiveIntensity: 1.75,
        roughness: 0.22,
      }),
    );
    const hearthWin = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.35, 1.48, 0.18)),
      hearthMat,
    );
    hearthWin.position.set(0, 2.0, 2.95);
    this.hearthGlow = hearthWin;
    group.add(hearthWin);
    this.addGlowHalo(group, tex, 0, 2.0, 3.35, 3.8, 0xff8a3d, 0.5);

    // Festive evergreen wreath above the glowing hearth window
    const cabinWreath = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.32, 0.085, 10, 20)),
      palette.evergreen,
    );
    cabinWreath.position.set(0, 3.25, 2.96);
    const cabinBow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.2, 0.13, 0.08)),
      palette.vermilionGloss,
    );
    cabinBow.position.set(0, 2.95, 3.0);
    group.add(cabinWreath, cabinBow);

    // Stacked firewood pile by cabin corner
    const splitLogGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 8));
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const log = new THREE.Mesh(splitLogGeo, palette.darkTimber);
        log.rotation.x = Math.PI / 2;
        log.position.set(2.2 + col * 0.24, 0.56 + row * 0.2, 3.22);
        group.add(log);
      }
    }

    this.root.add(group);
  }

  private buildGiftWorkshopLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('gift-workshop');
    const group = new THREE.Group();
    group.name = 'Landmark_GiftWorkshop';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);
    group.rotation.y = -Math.PI * 0.42;

    const hall = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.0, 3.9, 5.6)),
      palette.creamWall,
    );
    hall.position.y = 1.95;
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    const roof = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.6, 0.5, 6.2)),
      palette.roofSlate,
    );
    roof.position.y = 4.1;
    roof.castShadow = true;
    group.add(roof);

    const snowCap = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.45, 0.24, 6.05)),
      palette.snowRoof,
    );
    snowCap.position.y = 4.44;
    group.add(snowCap);

    // Striped festive vermilion & cream shop awning over showcase window
    for (let i = 0; i < 6; i++) {
      const stripe = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.BoxGeometry(0.62, 0.16, 1.15)),
        i % 2 === 0 ? palette.vermilionGloss : palette.creamWall,
      );
      stripe.position.set(-1.55 + i * 0.62, 3.15, 3.25);
      stripe.rotation.x = 0.28;
      group.add(stripe);
    }

    // Glowing mullioned toyshop showcase window
    const displayWindow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.4, 1.65, 0.16)),
      palette.windowGlow,
    );
    displayWindow.position.set(0, 2.0, 2.86);
    group.add(displayWindow);

    // Sculptural ribboned gift stacks flanking the entrance
    const boxGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.08, 1.08, 1.08));
    const ribbonH = this.tracker.trackGeometry(new THREE.BoxGeometry(1.14, 0.2, 1.14));
    const ribbonV = this.tracker.trackGeometry(new THREE.BoxGeometry(0.2, 1.14, 1.14));
    const boxOffsets: Array<[number, number, number, boolean]> = [
      [-2.15, 0.54, 3.4, true],
      [2.15, 0.54, 3.4, false],
      [2.15, 1.48, 3.4, true],
    ];

    for (const [bx, by, bz, isGreen] of boxOffsets) {
      const box = new THREE.Mesh(boxGeo, isGreen ? palette.evergreenDeep : palette.vermilionGloss);
      box.position.set(bx, by, bz);
      box.castShadow = true;
      const r1 = new THREE.Mesh(ribbonH, isGreen ? palette.vermilionGloss : palette.goldMetallic);
      const r2 = new THREE.Mesh(ribbonV, isGreen ? palette.vermilionGloss : palette.goldMetallic);
      box.add(r1, r2);
      group.add(box);
    }

    this.root.add(group);
  }

  private buildWishingGardenLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const spec = getLandmarkById('wishing-garden');
    const group = new THREE.Group();
    group.name = 'Landmark_WishingGarden';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Carved circular stone garden terrace + brass inlay ring
    const terrace = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(4.45, 4.75, 0.3, 36)),
      palette.stone,
    );
    terrace.position.y = 0.15;
    terrace.receiveShadow = true;
    group.add(terrace);

    // Stone & frosted-crystal wishing well with arched timber shingle canopy
    const wellRim = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(1.42, 1.56, 1.15, 24)),
      palette.stone,
    );
    wellRim.position.y = 0.85;
    wellRim.castShadow = true;
    group.add(wellRim);

    const wellGlowPool = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(1.18, 1.18, 0.12, 20)),
      palette.frostedGlass,
    );
    wellGlowPool.position.y = 1.4;
    group.add(wellGlowPool);

    const arch = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(2.65, 0.18, 12, 32, Math.PI)),
      palette.evergreen,
    );
    arch.position.y = 1.65;
    arch.rotation.y = Math.PI * 0.25;
    group.add(arch);

    // Orbiting cluster of glowing wish stars with soft additive radiance
    const starCluster = new THREE.Group();
    starCluster.position.y = 3.35;
    const starGeo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.22, 0));
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const radius = 1.4 + (i % 2) * 0.58;
      const sx = Math.cos(angle) * radius;
      const sy = (i % 3) * 0.36;
      const sz = Math.sin(angle) * radius;
      const isVermilion = i % 3 === 0;
      const star = new THREE.Mesh(
        starGeo,
        isVermilion ? palette.vermilionGloss : palette.lampGlassGlow,
      );
      star.position.set(sx, sy, sz);
      starCluster.add(star);
      this.addGlowHalo(
        starCluster,
        tex,
        sx,
        sy,
        sz,
        1.5,
        isVermilion ? 0xff7a4d : 0xffe099,
        0.58,
      );
    }
    this.wishingStars = starCluster;
    group.add(starCluster);

    this.root.add(group);
  }

  private buildKindnessSquareLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const spec = getLandmarkById('kindness-square');
    const group = new THREE.Group();
    group.name = 'Landmark_KindnessSquare';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);
    group.rotation.y = -Math.PI * 0.25;

    const deck = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(6.8, 0.32, 4.8)),
      palette.stone,
    );
    deck.position.y = 0.16;
    deck.receiveShadow = true;
    group.add(deck);

    // Four carved timber-and-stone pavilion pillars
    const pillarGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 12));
    const plinthGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.55, 0.5, 0.55));
    for (const [px, pz] of [
      [-2.8, -1.8],
      [2.8, -1.8],
      [-2.8, 1.8],
      [2.8, 1.8],
    ] as const) {
      const pBase = new THREE.Mesh(plinthGeo, palette.stone);
      pBase.position.set(px, 0.55, pz);
      const pillar = new THREE.Mesh(pillarGeo, palette.warmTimber);
      pillar.position.set(px, 2.05, pz);
      pillar.castShadow = true;
      group.add(pBase, pillar);
    }

    // Snow-topped shingled canopy roof + warm hanging lantern bulbs
    const canopy = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.3, 0.4, 5.3)),
      palette.roofSlate,
    );
    canopy.position.y = 3.95;
    canopy.castShadow = true;
    group.add(canopy);

    const canopySnow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.15, 0.2, 5.15)),
      palette.snowRoof,
    );
    canopySnow.position.y = 4.24;
    group.add(canopySnow);

    const bulbGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.14, 10, 8));
    for (const bx of [-1.8, 0, 1.8]) {
      const bulb = new THREE.Mesh(bulbGeo, palette.lampGlassGlow);
      bulb.position.set(bx, 3.55, 1.75);
      group.add(bulb);
      this.addGlowHalo(group, tex, bx, 3.55, 1.75, 1.8, 0xffd27a, 0.52);
    }

    // Timber-framed illuminated Gratitude Board panel
    const boardFrame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.5, 2.4, 0.22)),
      palette.darkTimber,
    );
    boardFrame.position.set(0, 1.9, -1.6);
    group.add(boardFrame);

    const board = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.15, 2.05, 0.26)),
      palette.creamWall,
    );
    board.position.set(0, 1.9, -1.58);
    group.add(board);

    const headerBar = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.15, 0.32, 0.28)),
      palette.emeraldBright,
    );
    headerBar.position.set(0, 2.86, -1.56);
    group.add(headerBar);

    this.root.add(group);
  }

  private buildMemoryLaneLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    const spec = getLandmarkById('memory-lane');
    const group = new THREE.Group();
    group.name = 'Landmark_MemoryLane';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Stone gallery deck
    const deck = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(9.8, 0.26, 2.4)),
      palette.stone,
    );
    deck.position.y = 0.13;
    deck.receiveShadow = true;
    group.add(deck);

    // Brass-trimmed frosted-glass gallery colonnade arches
    const frameGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.46, 3.85, 0.46));
    const glassPanelGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.72, 2.55, 0.14));
    const brassTrimGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.82, 2.66, 0.08));

    for (const x of [-3.4, 0, 3.4]) {
      const leftPost = new THREE.Mesh(frameGeo, palette.creamWall);
      leftPost.position.set(x - 1.0, 2.05, 0);
      leftPost.castShadow = true;

      const rightPost = new THREE.Mesh(frameGeo, palette.creamWall);
      rightPost.position.set(x + 1.0, 2.05, 0);
      rightPost.castShadow = true;

      const trim = new THREE.Mesh(brassTrimGeo, palette.brass);
      trim.position.set(x, 2.1, 0);

      const panel = new THREE.Mesh(glassPanelGeo, palette.frostedGlass);
      panel.position.set(x, 2.1, 0);

      group.add(leftPost, rightPost, trim, panel);
      this.addGlowHalo(group, tex, x, 2.1, 0.25, 2.2, 0xa8f2cf, 0.34);
    }

    // Snow-topped evergreen lintel + sculpted vermilion & brass time-capsule finial
    const lintel = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(9.6, 0.46, 1.15)),
      palette.evergreenDeep,
    );
    lintel.position.y = 4.1;
    lintel.castShadow = true;
    group.add(lintel);

    const lintelSnow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(9.45, 0.18, 1.05)),
      palette.snowRoof,
    );
    lintelSnow.position.y = 4.4;
    group.add(lintelSnow);

    const capsuleBeacon = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.32, 0.92, 10, 16)),
      palette.vermilionGloss,
    );
    capsuleBeacon.position.set(0, 5.0, 0);
    group.add(capsuleBeacon);

    const capsuleRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.46, 0.055, 10, 24)),
      palette.goldMetallic,
    );
    capsuleRing.rotation.x = Math.PI / 2;
    capsuleRing.position.set(0, 5.0, 0);
    group.add(capsuleRing);

    this.root.add(group);
  }

  private buildInstancedSpruceForestAndLamps(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    // 1. Multi-tier instanced snow-dusted alpine spruce forest (4 draw calls for ~78 trees!)
    const treePlacements: Array<{ x: number; y: number; z: number; scale: number; angle: number }> = [];
    const candidateCount = 86;
    for (let i = 0; i < candidateCount; i++) {
      const isOuter = i >= 46;
      const ring = !isOuter ? 38.5 + (i % 4) * 2.2 : 47.5 + (i % 4) * 3.1;
      const angle = (i / (!isOuter ? 46 : 40)) * Math.PI * 2 + (i % 5) * 0.09;
      const x = Math.cos(angle) * ring;
      const z = Math.sin(angle) * ring;
      const scale = 0.85 + (i % 5) * 0.17;

      const tooCloseToLandmark = VILLAGE_LANDMARKS.some((lm) => {
        const dist = Math.hypot(x - lm.position.x, z - lm.position.z);
        return dist < lm.footprintRadius + 5.4;
      });
      if (tooCloseToLandmark) continue;

      // Match gentle hill elevation outside r = 34m so outer spruces sit naturally on slopes
      const dist = Math.hypot(x, z);
      const t = Math.max(0, Math.min(1, (dist - 34) / 38));
      const ridge =
        (Math.sin(x * 0.085) * Math.cos(z * 0.085) * 0.5 + 0.5) * 5.8 +
        (Math.sin(x * 0.16 - z * 0.12) * 0.5 + 0.5) * 2.4;
      const baseY = dist > 34 ? t * t * (2.6 + ridge) - 0.2 : 0;

      treePlacements.push({ x, y: baseY, z, scale, angle });
    }

    const trunkGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.38, 1.8, 8));
    const lowerTierGeo = this.tracker.trackGeometry(new THREE.ConeGeometry(2.15, 2.9, 9));
    const midTierGeo = this.tracker.trackGeometry(new THREE.ConeGeometry(1.62, 2.6, 9));
    const topTierGeo = this.tracker.trackGeometry(new THREE.ConeGeometry(1.02, 2.2, 9));

    const count = treePlacements.length;
    const trunks = new THREE.InstancedMesh(trunkGeo, palette.warmTimber, count);
    const lowerTiers = new THREE.InstancedMesh(lowerTierGeo, palette.evergreen, count);
    const midTiers = new THREE.InstancedMesh(midTierGeo, palette.evergreen, count);
    const topTiers = new THREE.InstancedMesh(topTierGeo, palette.evergreen, count);

    trunks.castShadow = true;
    lowerTiers.castShadow = true;
    lowerTiers.receiveShadow = true;
    midTiers.castShadow = true;
    topTiers.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const tree = treePlacements[i]!;
      dummy.rotation.set(0, tree.angle, 0);
      dummy.scale.setScalar(tree.scale);

      dummy.position.set(tree.x, tree.y + 0.9 * tree.scale, tree.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tree.x, tree.y + 2.55 * tree.scale, tree.z);
      dummy.updateMatrix();
      lowerTiers.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tree.x, tree.y + 4.1 * tree.scale, tree.z);
      dummy.rotation.y = tree.angle + 0.4;
      dummy.updateMatrix();
      midTiers.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tree.x, tree.y + 5.45 * tree.scale, tree.z);
      dummy.rotation.y = tree.angle + 0.8;
      dummy.updateMatrix();
      topTiers.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    lowerTiers.instanceMatrix.needsUpdate = true;
    midTiers.instanceMatrix.needsUpdate = true;
    topTiers.instanceMatrix.needsUpdate = true;
    this.root.add(trunks, lowerTiers, midTiers, topTiers);

    // 2. 24 Authentic Victorian cast-iron streetlamps with wrought-iron cross-arms + overhead plaza festoon lights
    const lanternCount = 24;
    const baseGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.18, 0.28, 0.55, 8));
    const postGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.065, 0.1, 2.7, 10));
    const crossArmGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.58, 0.055, 0.055));
    const collarGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.21, 0.032, 8, 14));
    const headGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.16, 0.42, 6));
    const capGeo = this.tracker.trackGeometry(new THREE.ConeGeometry(0.32, 0.26, 6));

    const bases = new THREE.InstancedMesh(baseGeo, palette.wroughtIron, lanternCount);
    const posts = new THREE.InstancedMesh(postGeo, palette.wroughtIron, lanternCount);
    const crossArms = new THREE.InstancedMesh(crossArmGeo, palette.wroughtIron, lanternCount);
    const collars = new THREE.InstancedMesh(collarGeo, palette.wroughtIron, lanternCount);
    const heads = new THREE.InstancedMesh(headGeo, palette.lampGlassGlow, lanternCount);
    const caps = new THREE.InstancedMesh(capGeo, palette.brass, lanternCount);
    posts.castShadow = true;

    const poolGeo = this.tracker.trackGeometry(new THREE.PlaneGeometry(4.4, 4.4));
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = tex.lightPoolMap
      ? this.tracker.trackMaterial(
          new THREE.MeshBasicMaterial({
            map: tex.lightPoolMap,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        )
      : null;
    const pools = poolMat ? new THREE.InstancedMesh(poolGeo, poolMat, lanternCount) : null;

    // Ensure no lamp ever sits inside a radial cobblestone walkway or directly behind the spawn camera
    const walkwayAngles = VILLAGE_LANDMARKS.filter((l) => l.id !== 'christmas-village').map((l) =>
      Math.atan2(l.entrancePosition.z, l.entrancePosition.x),
    );
    const isNearWalkway = (ang: number, rad: number): boolean => {
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      if (Math.abs(px) < 2.6 && pz > 8 && pz < 23) return true; // Keep south spawn vista wide open
      return walkwayAngles.some((wAng) => {
        const diff = Math.abs(Math.atan2(Math.sin(ang - wAng), Math.cos(ang - wAng)));
        return diff * rad < 2.3;
      });
    };

    const lampHaloPositions = new Float32Array(lanternCount * 3);
    const innerLampCoords: Array<{ x: number; z: number; angle: number }> = [];

    for (let i = 0; i < lanternCount; i++) {
      const isInner = i < 12;
      const radius = isInner ? 12.2 : 19.2;
      let angle = ((i % 12) / 12) * Math.PI * 2 + Math.PI / 12;
      if (isNearWalkway(angle, radius)) {
        angle += isInner ? 0.16 : 0.14;
      }
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (isInner) {
        innerLampCoords.push({ x, z, angle });
      }

      dummy.scale.setScalar(1);
      dummy.rotation.set(0, -angle, 0);

      dummy.position.set(x, 0.275, z);
      dummy.updateMatrix();
      bases.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 1.65, z);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 2.78, z);
      dummy.updateMatrix();
      crossArms.setMatrixAt(i, dummy.matrix);

      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.position.set(x, 2.96, z);
      dummy.updateMatrix();
      collars.setMatrixAt(i, dummy.matrix);

      dummy.rotation.set(0, 0, 0);
      dummy.position.set(x, 3.16, z);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 3.48, z);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);

      lampHaloPositions[i * 3] = x;
      lampHaloPositions[i * 3 + 1] = 3.16;
      lampHaloPositions[i * 3 + 2] = z;

      if (pools) {
        dummy.position.set(x, 0.025, z);
        dummy.updateMatrix();
        pools.setMatrixAt(i, dummy.matrix);
      }
    }

    bases.instanceMatrix.needsUpdate = true;
    posts.instanceMatrix.needsUpdate = true;
    crossArms.instanceMatrix.needsUpdate = true;
    collars.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    this.root.add(bases, posts, crossArms, collars, heads, caps);
    if (pools) {
      pools.instanceMatrix.needsUpdate = true;
      this.root.add(pools);
    }

    // Batch all 24 warm volumetric streetlamp halos into a single GPU Points draw call
    if (tex.glowSpriteMap) {
      const haloGeo = this.tracker.trackGeometry(new THREE.BufferGeometry());
      haloGeo.setAttribute('position', new THREE.BufferAttribute(lampHaloPositions, 3));
      const haloMat = this.tracker.trackMaterial(
        new THREE.PointsMaterial({
          map: tex.glowSpriteMap,
          color: 0xffcd73,
          size: 2.35,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const lampHalos = new THREE.Points(haloGeo, haloMat);
      lampHalos.name = 'InstancedLampHalos';
      this.root.add(lampHalos);
    }

    // 3. European Christmas market overhead festoon fairy-light canopy (3 batched draw calls total!)
    this.buildOverheadFestoonCanopy(innerLampCoords, palette, tex);
  }

  private buildOverheadFestoonCanopy(
    innerLamps: ReadonlyArray<{ x: number; z: number; angle: number }>,
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
    tex: ProceduralTexturePack,
  ): void {
    if (innerLamps.length < 4) return;

    const cableSegments: number[] = [];
    const bulbPositions: THREE.Vector3[] = [];

    const addCatenarySpan = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      sag: number,
      wireSteps: number,
      bulbCount: number,
    ) => {
      let prev = a.clone();
      for (let s = 1; s <= wireSteps; s++) {
        const t = s / wireSteps;
        const curr = new THREE.Vector3().lerpVectors(a, b, t);
        curr.y -= Math.sin(t * Math.PI) * sag;
        cableSegments.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
        prev = curr;
      }
      for (let k = 1; k <= bulbCount; k++) {
        const t = k / (bulbCount + 1);
        const pt = new THREE.Vector3().lerpVectors(a, b, t);
        pt.y -= Math.sin(t * Math.PI) * sag + 0.06;
        bulbPositions.push(pt);
      }
    };

    // Perimeter ring festoon spans connecting adjacent inner plaza streetlamps
    for (let i = 0; i < innerLamps.length; i++) {
      const a = innerLamps[i]!;
      const b = innerLamps[(i + 1) % innerLamps.length]!;
      addCatenarySpan(
        new THREE.Vector3(a.x, 3.22, a.z),
        new THREE.Vector3(b.x, 3.22, b.z),
        0.58,
        8,
        5,
      );
    }

    // 6 graceful radial canopy spans sweeping up from alternating streetlamps to the upper Christmas tree
    for (let i = 0; i < innerLamps.length; i += 2) {
      const lamp = innerLamps[i]!;
      const crownAng = Math.atan2(lamp.z, lamp.x);
      addCatenarySpan(
        new THREE.Vector3(lamp.x, 3.32, lamp.z),
        new THREE.Vector3(Math.cos(crownAng) * 1.15, 8.95, Math.sin(crownAng) * 1.15),
        1.15,
        10,
        7,
      );
    }

    // Single draw call for all dark iron festoon cables
    const cableGeo = this.tracker.trackGeometry(new THREE.BufferGeometry());
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cableSegments, 3));
    const cableMat = this.tracker.trackMaterial(
      new THREE.LineBasicMaterial({ color: 0x13221a, transparent: true, opacity: 0.78 }),
    );
    const cables = new THREE.LineSegments(cableGeo, cableMat);
    cables.name = 'FestoonCables';
    this.root.add(cables);

    // Single InstancedMesh draw call for all warm glowing Edison festoon bulbs
    const bulbGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.068, 8, 6));
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, palette.fairyLights, bulbPositions.length);
    const dummy = new THREE.Object3D();
    const glowArray = new Float32Array(bulbPositions.length * 3);

    for (let i = 0; i < bulbPositions.length; i++) {
      const p = bulbPositions[i]!;
      dummy.position.copy(p);
      dummy.scale.setScalar(0.9 + (i % 3) * 0.14);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bulbMesh.setMatrixAt(i, dummy.matrix);

      glowArray[i * 3] = p.x;
      glowArray[i * 3 + 1] = p.y;
      glowArray[i * 3 + 2] = p.z;
    }
    bulbMesh.instanceMatrix.needsUpdate = true;
    bulbMesh.name = 'FestoonEdisonBulbs';
    this.root.add(bulbMesh);

    // Single Points draw call for soft golden bokeh glow around each festoon bulb
    if (tex.glowSpriteMap) {
      const glowGeo = this.tracker.trackGeometry(new THREE.BufferGeometry());
      glowGeo.setAttribute('position', new THREE.BufferAttribute(glowArray, 3));
      const glowMat = this.tracker.trackMaterial(
        new THREE.PointsMaterial({
          map: tex.glowSpriteMap,
          color: 0xffcf75,
          size: 0.82,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const festoonGlow = new THREE.Points(glowGeo, glowMat);
      festoonGlow.name = 'FestoonBulbGlows';
      this.root.add(festoonGlow);
    }
  }

  /**
   * Batched translucent crystal roof icicles & alpine snow-dusted boulders along perimeter hills
   * (2 single instanced draw calls for ~90 natural winter micro-details).
   */
  private buildRoofIciclesAndSnowBoulders(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const icicleTransforms: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];

    // Letter House porch canopy eaves & front cornice
    const lh = getLandmarkById('letter-house').position;
    for (let i = 0; i < 11; i++) {
      const t = -1.85 + (i / 10) * 3.7;
      const len = 0.24 + ((i * 7) % 5) * 0.065;
      icicleTransforms.push({ x: lh.x + t, y: 2.98 - len * 0.5, z: lh.z + 5.1, sx: 1, sy: len });
    }
    for (let i = 0; i < 14; i++) {
      const t = -3.8 + (i / 13) * 7.6;
      const len = 0.28 + ((i * 11) % 5) * 0.075;
      icicleTransforms.push({ x: lh.x + t, y: 4.52 - len * 0.5, z: lh.z + 3.22, sx: 1, sy: len });
    }

    // Memory Lane lintel cornice icicles
    const ml = getLandmarkById('memory-lane').position;
    for (let i = 0; i < 16; i++) {
      const t = -4.3 + (i / 15) * 8.6;
      const len = 0.22 + ((i * 5) % 4) * 0.07;
      icicleTransforms.push({ x: ml.x + t, y: 3.85 - len * 0.5, z: ml.z - 0.58, sx: 1, sy: len });
    }

    const icicleGeo = this.tracker.trackGeometry(new THREE.ConeGeometry(0.042, 1.0, 5));
    icicleGeo.rotateX(Math.PI);
    const icicleMesh = new THREE.InstancedMesh(
      icicleGeo,
      palette.iceCrystal,
      icicleTransforms.length,
    );
    const dummy = new THREE.Object3D();

    for (let i = 0; i < icicleTransforms.length; i++) {
      const ic = icicleTransforms[i]!;
      dummy.position.set(ic.x, ic.y, ic.z);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(ic.sx, ic.sy, ic.sx);
      dummy.updateMatrix();
      icicleMesh.setMatrixAt(i, dummy.matrix);
    }
    icicleMesh.instanceMatrix.needsUpdate = true;
    this.root.add(icicleMesh);

    // Snow-frosted granite boulders nestled around the outer alpine tree-line slopes
    const boulderCount = 26;
    const boulderGeo = this.tracker.trackGeometry(new THREE.DodecahedronGeometry(0.95, 1));
    const boulders = new THREE.InstancedMesh(boulderGeo, palette.stone, boulderCount);
    let bIdx = 0;
    for (let i = 0; i < boulderCount; i++) {
      const ang = (i / boulderCount) * Math.PI * 2 + 0.17;
      const rad = 35.5 + (i % 4) * 2.6;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const dist = Math.hypot(x, z);
      const t = Math.max(0, Math.min(1, (dist - 34) / 38));
      const ridge =
        (Math.sin(x * 0.085) * Math.cos(z * 0.085) * 0.5 + 0.5) * 5.8 +
        (Math.sin(x * 0.16 - z * 0.12) * 0.5 + 0.5) * 2.4;
      const y = t * t * (2.6 + ridge) + 0.15;

      dummy.position.set(x, y, z);
      dummy.rotation.set(i * 0.4, i * 1.1, i * 0.3);
      dummy.scale.set(1.0 + (i % 3) * 0.35, 0.55 + (i % 2) * 0.22, 0.9 + ((i + 1) % 3) * 0.3);
      dummy.updateMatrix();
      boulders.setMatrixAt(bIdx++, dummy.matrix);
    }
    boulders.instanceMatrix.needsUpdate = true;
    boulders.receiveShadow = true;
    this.root.add(boulders);
  }

  private buildPerimeterFence(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const postsPerSide = 14;
    const totalPosts = postsPerSide * 4;
    const postGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.28, 1.35, 0.28));
    const fencePosts = new THREE.InstancedMesh(postGeo, palette.warmTimber, totalPosts);

    const limit = VILLAGE_BOUNDS_HALF_EXTENT - 2;
    const spanLen = (limit * 2) / (postsPerSide - 1);
    const railGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(spanLen + 0.08, 0.11, 0.09));
    const totalRails = (postsPerSide - 1) * 4 * 2;
    const fenceRails = new THREE.InstancedMesh(railGeo, palette.warmTimber, totalRails);

    const dummy = new THREE.Object3D();
    let idx = 0;
    let railIdx = 0;

    for (let s = 0; s < 4; s++) {
      const isZEdge = s === 0 || s === 1;
      for (let i = 0; i < postsPerSide; i++) {
        const t = -limit + (i / (postsPerSide - 1)) * (limit * 2);
        const x = isZEdge ? t : s === 2 ? -limit : limit;
        const z = s === 0 ? -limit : s === 1 ? limit : t;

        dummy.position.set(x, 0.68, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        fencePosts.setMatrixAt(idx++, dummy.matrix);

        if (i < postsPerSide - 1) {
          const midT = t + spanLen * 0.5;
          const rx = isZEdge ? midT : s === 2 ? -limit : limit;
          const rz = s === 0 ? -limit : s === 1 ? limit : midT;
          for (const ry of [0.52, 1.04]) {
            dummy.position.set(rx, ry, rz);
            dummy.rotation.set(0, isZEdge ? 0 : Math.PI / 2, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            fenceRails.setMatrixAt(railIdx++, dummy.matrix);
          }
        }
      }
    }

    fencePosts.instanceMatrix.needsUpdate = true;
    fenceRails.instanceMatrix.needsUpdate = true;
    this.root.add(fencePosts, fenceRails);
  }

  private buildObservatoryFireworks(): void {
    const count = 72;
    const sparkGeo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.18, 0));
    const sparkMat = this.tracker.trackMaterial(
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    const mesh = new THREE.InstancedMesh(sparkGeo, sparkMat, count);
    mesh.visible = false;
    mesh.frustumCulled = false;

    const paletteColors = [
      new THREE.Color(0xff4310),
      new THREE.Color(0x00e07a),
      new THREE.Color(0xffe08a),
    ];

    this.fireworkVelocities.length = 0;
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const speed = 3.2 + (i % 4) * 1.1;
      this.fireworkVelocities.push({
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.cos(phi) * speed + 1.4,
        vz: Math.sin(phi) * Math.sin(theta) * speed,
      });
      mesh.setColorAt(i, paletteColors[i % paletteColors.length]!);
    }

    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }

    this.fireworksMesh = mesh;
    this.root.add(mesh);
  }

  private buildWishLanternPool(): void {
    const poolSize = 8;
    const geo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.16, 0.44, 8));
    const mat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffe6b3,
        emissive: 0xffa63d,
        emissiveIntensity: 1.95,
        roughness: 0.32,
      }),
    );
    const mesh = new THREE.InstancedMesh(geo, mat, poolSize);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.name = 'RisingWishLanterns';

    this.wishLanterns.length = 0;
    for (let i = 0; i < poolSize; i++) {
      this.wishLanterns.push({
        active: false,
        age: 0,
        maxAge: 16,
        startX: 0,
        startZ: 0,
        swayPhase: 0,
        riseSpeed: 1.0,
      });
      this.lanternDummy.position.set(0, -100, 0);
      this.lanternDummy.scale.setScalar(0.001);
      this.lanternDummy.updateMatrix();
      mesh.setMatrixAt(i, this.lanternDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;

    this.wishLanternMesh = mesh;
    this.root.add(mesh);
  }
}
