import * as THREE from 'three';
import type { DestinationId, QualityPreset } from '@/contracts';
import type { AssetManager } from '@/world/core/AssetManager';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import type { SceneMountContext, WorldScene } from '@/world/core/SceneManager';
import {
  VILLAGE_BOUNDS_HALF_EXTENT,
  VILLAGE_LANDMARKS,
  getLandmarkById,
} from './villageTopology';

/**
 * HolidayVerse 2026 — Christmas Village Central Plaza Scene.
 * Styled per UI_UX_GUIDELINES.md: warm cream snow (#F5F1E9), forest evergreen pines (#005A32),
 * cream stone/timber landmarks (#EFE8DA), warm candlelight windows (#FFE1A8),
 * frosted-glass accents, and glossy holly-vermilion (#FF4310) signature details.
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

  // Bounded New Year's Observatory celebration fireworks burst particles
  private fireworksMesh: THREE.InstancedMesh | null = null;
  private fireworksLife = 0;
  private readonly fireworkVelocities: Array<{ vx: number; vy: number; vz: number }> = [];
  private readonly fireworkOrigin = new THREE.Vector3(24, 15.5, -20);
  private readonly fireworkDummy = new THREE.Object3D();

  constructor() {
    this.root.name = 'VillagePlazaRoot';
  }

  async preload(assets: AssetManager, onProgress?: (pct: number) => void): Promise<void> {
    onProgress?.(20);
    // Load asset manifest gracefully (Phase 2 uses procedural/stylized architecture;
    // licensed GLB models registered in manifest.json stream seamlessly here in later upgrades)
    await assets.loadManifest().catch(() => null);
    onProgress?.(100);
  }

  async mount(ctx: SceneMountContext): Promise<void> {
    this.threeScene = ctx.threeScene;
    this.reducedMotion = ctx.reducedMotion;

    const palette = this.createSharedMaterials();

    this.buildSnowGroundAndPaths(palette);
    this.buildCentralChristmasTree(palette);
    this.buildSignpostRing(palette);
    this.buildLetterHouseLandmark(palette);
    this.buildObservatoryLandmark(palette);
    this.buildCozyCabinLandmark(palette);
    this.buildGiftWorkshopLandmark(palette);
    this.buildWishingGardenLandmark(palette);
    this.buildKindnessSquareLandmark(palette);
    this.buildMemoryLaneLandmark(palette);
    this.buildInstancedForestAndLanterns(palette);
    this.buildPerimeterFence(palette);
    this.buildObservatoryFireworks();

    this.tracker.trackObject(this.root);
    this.threeScene.add(this.root);
  }

  async enter(): Promise<void> {
    // Ready for player spawn or overview framing
  }

  update(dt: number, elapsed: number): void {
    const motionScale = this.reducedMotion ? 0 : 1;

    if (this.treeTopper && motionScale > 0) {
      this.treeTopper.rotation.y += dt * 0.65;
      this.treeTopper.position.y = 11.4 + Math.sin(elapsed * 1.8) * 0.12;
    }

    if (this.observatoryDome && motionScale > 0) {
      this.observatoryDome.rotation.y = Math.sin(elapsed * 0.25) * 0.65;
    }

    if (this.wishingStars && motionScale > 0) {
      this.wishingStars.rotation.y += dt * 0.35;
      this.wishingStars.position.y = 3.2 + Math.sin(elapsed * 1.4) * 0.18;
    }

    if (this.hearthGlow && motionScale > 0) {
      const mat = this.hearthGlow.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.emissiveIntensity = 1.65 + Math.sin(elapsed * 5.2) * 0.28;
      }
    }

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
        this.fireworksMesh.visible = false;
      }
    }
  }

  triggerObservatoryFireworks(): void {
    if (!this.fireworksMesh) return;
    this.fireworksLife = 2.6;
    this.fireworksMesh.visible = true;
  }

  onQualityChange(_preset: QualityPreset): void {
    // Geometry & instancing stay budgeted cleanly across all presets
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
    this.fireworksMesh = null;
    this.fireworkVelocities.length = 0;
    this.tracker.disposeAll();
  }

  private createSharedMaterials() {
    const snow = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf5f1e9,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );

    const cobble = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xd8d0c3,
        roughness: 0.95,
        metalness: 0.04,
      }),
    );

    const evergreen = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x005a32,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );

    const evergreenDeep = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x033820,
        roughness: 0.72,
        metalness: 0.06,
      }),
    );

    const creamWall = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf2ece1,
        roughness: 0.82,
        metalness: 0.03,
      }),
    );

    const warmTimber = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x6f4b32,
        roughness: 0.85,
        metalness: 0.04,
      }),
    );

    const stone = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xb7b2a8,
        roughness: 0.9,
        metalness: 0.05,
      }),
    );

    const vermilionGloss = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xff4310,
        emissive: 0x5c1300,
        emissiveIntensity: 0.45,
        roughness: 0.24,
        metalness: 0.14,
      }),
    );

    const emeraldBright = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x00b865,
        emissive: 0x00542d,
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.12,
      }),
    );

    // Studio-lit frosted acrylic/glass without expensive multi-pass transmission copy
    const frostedGlass = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xdff5eb,
        emissive: 0x0d3826,
        emissiveIntensity: 0.16,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
        transparent: true,
        opacity: 0.8,
      }),
    );

    const windowGlow = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffe4b3,
        emissive: 0xffba5c,
        emissiveIntensity: 1.55,
        roughness: 0.25,
      }),
    );

    const brass = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xd5a858,
        roughness: 0.34,
        metalness: 0.68,
      }),
    );

    return {
      snow,
      cobble,
      evergreen,
      evergreenDeep,
      creamWall,
      warmTimber,
      stone,
      vermilionGloss,
      emeraldBright,
      frostedGlass,
      windowGlow,
      brass,
    };
  }

  private buildSnowGroundAndPaths(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    // Primary warm-cream snow meadow
    const groundGeo = this.tracker.trackGeometry(new THREE.CircleGeometry(72, 48));
    const ground = new THREE.Mesh(groundGeo, palette.snow);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.name = 'SnowGround';
    this.root.add(ground);

    // Central circular cobblestone plaza apron
    const plazaRingGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(11.5, 11.8, 0.14, 40));
    const plazaRing = new THREE.Mesh(plazaRingGeo, palette.cobble);
    plazaRing.position.y = 0.05;
    plazaRing.receiveShadow = true;
    this.root.add(plazaRing);

    // Radial paths connecting plaza center to every outer landmark
    const pathMat = palette.cobble;
    for (const landmark of VILLAGE_LANDMARKS) {
      if (landmark.id === 'christmas-village') continue;

      const dx = landmark.entrancePosition.x;
      const dz = landmark.entrancePosition.z;
      const dist = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);

      const pathGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.6, 0.09, Math.max(2, dist - 7)));
      const path = new THREE.Mesh(pathGeo, pathMat);
      path.position.set(dx * 0.55, 0.04, dz * 0.55);
      path.rotation.y = angle;
      path.receiveShadow = true;
      this.root.add(path);
    }

    // Gentle snowbanks framing the outer village perimeter
    const moundGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(9, 16, 10));
    const moundCoords: Array<[number, number, number, number]> = [
      [-38, -2.5, -34, 1.5],
      [38, -2.4, -32, 1.4],
      [-40, -2.6, 30, 1.6],
      [40, -2.5, 32, 1.5],
    ];

    for (const [x, y, z, scale] of moundCoords) {
      const mound = new THREE.Mesh(moundGeo, palette.snow);
      mound.position.set(x, y, z);
      mound.scale.set(scale * 1.45, scale * 0.45, scale * 1.45);
      mound.receiveShadow = true;
      this.root.add(mound);
    }
  }

  private buildCentralChristmasTree(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const group = new THREE.Group();
    group.name = 'CentralChristmasTree';

    // Circular stone planter base
    const base = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(3.2, 3.6, 0.75, 24)),
      palette.stone,
    );
    base.position.y = 0.38;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // Trunk
    const trunk = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.55, 0.78, 2.2, 12)),
      palette.warmTimber,
    );
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    group.add(trunk);

    // 4 sculpted evergreen bough tiers
    const tiers: Array<[number, number, number]> = [
      [3.7, 3.1, 3.3],
      [3.0, 2.9, 5.4],
      [2.25, 2.6, 7.3],
      [1.45, 2.3, 9.1],
    ];

    for (const [radius, height, y] of tiers) {
      const cone = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.ConeGeometry(radius, height, 10)),
        palette.evergreen,
      );
      cone.position.y = y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
    }

    // Instanced vermilion + frosted-glass ornaments spiralling up the tree
    const ornamentCount = 36;
    const orbGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.22, 12, 10));
    const vermilionOrbs = new THREE.InstancedMesh(orbGeo, palette.vermilionGloss, ornamentCount / 2);
    const glassOrbs = new THREE.InstancedMesh(orbGeo, palette.frostedGlass, ornamentCount / 2);
    const dummy = new THREE.Object3D();

    let vIdx = 0;
    let gIdx = 0;
    for (let i = 0; i < ornamentCount; i++) {
      const t = i / ornamentCount;
      const y = 2.5 + t * 7.1;
      const radius = (1 - t) * 3.1 + 0.55;
      const angle = i * 1.15;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.15);
      dummy.updateMatrix();

      if (i % 2 === 0 && vIdx < ornamentCount / 2) {
        vermilionOrbs.setMatrixAt(vIdx++, dummy.matrix);
      } else if (gIdx < ornamentCount / 2) {
        glassOrbs.setMatrixAt(gIdx++, dummy.matrix);
      }
    }
    vermilionOrbs.instanceMatrix.needsUpdate = true;
    glassOrbs.instanceMatrix.needsUpdate = true;
    group.add(vermilionOrbs, glassOrbs);

    // Signature glossy vermilion 3D Asterisk/North-Star topper (matches brand mark)
    const topper = new THREE.Group();
    topper.position.y = 11.4;
    const barGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.18, 1.45, 6, 12));
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(barGeo, palette.vermilionGloss);
      bar.rotation.z = (i * Math.PI) / 3;
      topper.add(bar);
    }
    const core = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.32, 12, 12)),
      palette.windowGlow,
    );
    topper.add(core);
    this.treeTopper = topper;
    group.add(topper);

    this.root.add(group);
  }

  private buildSignpostRing(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const postGroup = new THREE.Group();
    postGroup.name = 'PlazaSignposts';

    const positions: Array<[number, number, number]> = [
      [0, -10.5, 0],
      [9.5, -5.5, -Math.PI * 0.35],
      [-9.5, -5.5, Math.PI * 0.35],
      [0, 10.5, Math.PI],
    ];

    const poleGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 8));
    const armGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.5, 0.34, 0.08));
    const capGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.16, 8, 8));

    for (const [x, z, rotY] of positions) {
      const sign = new THREE.Group();
      sign.position.set(x, 0, z);
      sign.rotation.y = rotY;

      const pole = new THREE.Mesh(poleGeo, palette.warmTimber);
      pole.position.y = 1.3;
      pole.castShadow = true;

      const armTop = new THREE.Mesh(armGeo, palette.creamWall);
      armTop.position.set(0.32, 2.2, 0);
      armTop.castShadow = true;

      const armLower = new THREE.Mesh(armGeo, palette.evergreen);
      armLower.position.set(-0.28, 1.72, 0);
      armLower.rotation.y = 0.35;
      armLower.castShadow = true;

      const cap = new THREE.Mesh(capGeo, palette.vermilionGloss);
      cap.position.y = 2.65;

      sign.add(pole, armTop, armLower, cap);
      postGroup.add(sign);
    }

    this.root.add(postGroup);
  }

  private buildLetterHouseLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('letter-house');
    const group = new THREE.Group();
    group.name = 'Landmark_LetterHouse';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Cream cottage body
    const body = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(8.2, 4.2, 6.2)),
      palette.creamWall,
    );
    body.position.y = 2.1;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Pitched deep evergreen roof + snow trim
    const roof = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(6.4, 3.4, 4)),
      palette.evergreenDeep,
    );
    roof.position.y = 5.85;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.85);
    roof.castShadow = true;
    group.add(roof);

    // Warm arched study doorway & glowing windows
    const door = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.6, 2.5, 0.25)),
      palette.warmTimber,
    );
    door.position.set(0, 1.25, 3.12);
    group.add(door);

    const winGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.4, 1.4, 0.16));
    for (const wx of [-2.4, 2.4]) {
      const win = new THREE.Mesh(winGeo, palette.windowGlow);
      win.position.set(wx, 2.3, 3.12);
      group.add(win);
    }

    // Iconic vermilion wax-seal emblem above Letter House entrance
    const seal = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.65, 0.65, 0.18, 20)),
      palette.vermilionGloss,
    );
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0, 3.45, 3.22);
    group.add(seal);

    // Porch landing
    const porch = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.6, 0.35, 1.8)),
      palette.stone,
    );
    porch.position.set(0, 0.17, 3.9);
    porch.receiveShadow = true;
    group.add(porch);

    this.root.add(group);
  }

  private buildObservatoryLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('new-years-observatory');
    const group = new THREE.Group();
    group.name = 'Landmark_Observatory';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Fitted circular stone terrace plinth (never extends into walkable ground)
    const plinth = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(5.2, 5.8, 0.55, 28)),
      palette.stone,
    );
    plinth.position.y = 0.275;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Cylindrical stone tower
    const tower = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(3.6, 4.1, 4.6, 24)),
      palette.creamWall,
    );
    tower.position.y = 2.8;
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    // Brass observation balcony ring
    const ring = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(3.8, 0.22, 10, 32)),
      palette.brass,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 5.15;
    group.add(ring);

    // Emerald rotating observatory dome with telescope slit
    const dome = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(3.45, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
      palette.evergreenDeep,
    );
    dome.position.y = 5.1;
    dome.castShadow = true;

    const telescope = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.32, 0.44, 3.6, 12)),
      palette.brass,
    );
    telescope.position.set(0, 1.8, 2.2);
    telescope.rotation.x = Math.PI * 0.28;
    dome.add(telescope);

    this.observatoryDome = dome;
    group.add(dome);

    // Glowing countdown clock beacon panel mounted cleanly on the plaza-facing exterior wall
    const beaconFrame = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.7, 1.05, 0.24)),
      palette.evergreenDeep,
    );
    beaconFrame.position.set(-2.9, 3.2, 2.9);
    beaconFrame.rotation.y = -Math.PI * 0.25;
    group.add(beaconFrame);

    const beacon = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.35, 0.72, 0.1)),
      palette.emeraldBright,
    );
    beacon.position.set(-2.99, 3.2, 2.99);
    beacon.rotation.y = -Math.PI * 0.25;
    group.add(beacon);

    this.root.add(group);
  }

  private buildCozyCabinLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('cozy-cabin');
    const group = new THREE.Group();
    group.name = 'Landmark_CozyCabin';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);
    group.rotation.y = Math.PI * 0.42;

    const cabin = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(6.8, 3.4, 5.8)),
      palette.warmTimber,
    );
    cabin.position.y = 1.7;
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    group.add(cabin);

    const roof = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(5.5, 3.2, 4)),
      palette.snow,
    );
    roof.position.y = 4.9;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // Stone chimney
    const chimney = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(1.1, 4.4, 1.1)),
      palette.stone,
    );
    chimney.position.set(-2.1, 4.2, -1.2);
    chimney.castShadow = true;
    group.add(chimney);

    // Animated warm fireplace window glow
    const hearthMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffc680,
        emissive: 0xff6b2b,
        emissiveIntensity: 1.65,
        roughness: 0.25,
      }),
    );
    const hearthWin = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(2.2, 1.4, 0.18)),
      hearthMat,
    );
    hearthWin.position.set(0, 1.85, 2.95);
    this.hearthGlow = hearthWin;
    group.add(hearthWin);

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
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.0, 3.8, 5.6)),
      palette.creamWall,
    );
    hall.position.y = 1.9;
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    const roof = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.6, 0.6, 6.2)),
      palette.evergreen,
    );
    roof.position.y = 4.05;
    roof.castShadow = true;
    group.add(roof);

    // Festive sculptural gift boxes displayed out front
    const boxGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.1, 1.1, 1.1));
    const ribbonGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.16, 0.22, 1.16));
    const boxOffsets: Array<[number, number, number]> = [
      [-1.8, 0.55, 3.4],
      [1.8, 0.55, 3.4],
      [1.8, 1.5, 3.4],
    ];

    for (const [bx, by, bz] of boxOffsets) {
      const box = new THREE.Mesh(boxGeo, palette.evergreenDeep);
      box.position.set(bx, by, bz);
      box.castShadow = true;
      const ribbon = new THREE.Mesh(ribbonGeo, palette.vermilionGloss);
      ribbon.position.set(bx, by, bz);
      group.add(box, ribbon);
    }

    const displayWindow = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(3.2, 1.5, 0.16)),
      palette.windowGlow,
    );
    displayWindow.position.set(0, 2.0, 2.85);
    group.add(displayWindow);

    this.root.add(group);
  }

  private buildWishingGardenLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('wishing-garden');
    const group = new THREE.Group();
    group.name = 'Landmark_WishingGarden';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Circular stone garden terrace
    const terrace = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(4.4, 4.7, 0.28, 28)),
      palette.stone,
    );
    terrace.position.y = 0.14;
    terrace.receiveShadow = true;
    group.add(terrace);

    // Central frosted-glass wishing well
    const well = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(1.35, 1.5, 1.25, 20)),
      palette.frostedGlass,
    );
    well.position.y = 0.9;
    group.add(well);

    // Archway framing the well
    const arch = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(2.6, 0.2, 10, 28, Math.PI)),
      palette.evergreen,
    );
    arch.position.y = 1.6;
    arch.rotation.y = Math.PI * 0.25;
    group.add(arch);

    // Orbiting cluster of glowing wish stars above the well
    const starCluster = new THREE.Group();
    starCluster.position.y = 3.2;
    const starGeo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.24, 0));
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const radius = 1.45 + (i % 2) * 0.55;
      const star = new THREE.Mesh(starGeo, i % 3 === 0 ? palette.vermilionGloss : palette.windowGlow);
      star.position.set(Math.cos(angle) * radius, (i % 3) * 0.35, Math.sin(angle) * radius);
      starCluster.add(star);
    }
    this.wishingStars = starCluster;
    group.add(starCluster);

    this.root.add(group);
  }

  private buildKindnessSquareLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('kindness-square');
    const group = new THREE.Group();
    group.name = 'Landmark_KindnessSquare';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);
    group.rotation.y = -Math.PI * 0.25;

    const deck = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(6.8, 0.3, 4.8)),
      palette.stone,
    );
    deck.position.y = 0.15;
    deck.receiveShadow = true;
    group.add(deck);

    // Four pavilion timber pillars
    const pillarGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.18, 0.2, 3.6, 10));
    for (const [px, pz] of [
      [-2.8, -1.8],
      [2.8, -1.8],
      [-2.8, 1.8],
      [2.8, 1.8],
    ] as const) {
      const pillar = new THREE.Mesh(pillarGeo, palette.warmTimber);
      pillar.position.set(px, 2.0, pz);
      pillar.castShadow = true;
      group.add(pillar);
    }

    // Evergreen canopy roof
    const canopy = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(7.2, 0.42, 5.2)),
      palette.evergreenDeep,
    );
    canopy.position.y = 3.95;
    canopy.castShadow = true;
    group.add(canopy);

    // Illuminated Gratitude Board panel
    const board = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.2, 2.1, 0.22)),
      palette.creamWall,
    );
    board.position.set(0, 1.85, -1.6);
    group.add(board);

    const headerBar = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(4.2, 0.32, 0.26)),
      palette.emeraldBright,
    );
    headerBar.position.set(0, 2.85, -1.6);
    group.add(headerBar);

    this.root.add(group);
  }

  private buildMemoryLaneLandmark(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const spec = getLandmarkById('memory-lane');
    const group = new THREE.Group();
    group.name = 'Landmark_MemoryLane';
    group.position.set(spec.position.x, spec.position.y, spec.position.z);

    // Frosted-glass gallery colonnade arches
    const frameGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.45, 3.8, 0.45));
    const glassPanelGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.7, 2.5, 0.14));

    for (const x of [-3.4, 0, 3.4]) {
      const leftPost = new THREE.Mesh(frameGeo, palette.creamWall);
      leftPost.position.set(x - 1.0, 1.9, 0);
      leftPost.castShadow = true;

      const rightPost = new THREE.Mesh(frameGeo, palette.creamWall);
      rightPost.position.set(x + 1.0, 1.9, 0);
      rightPost.castShadow = true;

      const panel = new THREE.Mesh(glassPanelGeo, palette.frostedGlass);
      panel.position.set(x, 2.0, 0);

      group.add(leftPost, rightPost, panel);
    }

    // Top lintel with vermilion time-capsule finial
    const lintel = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(9.4, 0.45, 1.1)),
      palette.evergreen,
    );
    lintel.position.y = 3.95;
    lintel.castShadow = true;
    group.add(lintel);

    const capsuleBeacon = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.32, 0.9, 6, 12)),
      palette.vermilionGloss,
    );
    capsuleBeacon.position.set(0, 4.75, 0);
    group.add(capsuleBeacon);

    this.root.add(group);
  }

  private buildInstancedForestAndLanterns(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    // Instanced perimeter pine trees (2 draw calls total), strictly avoiding landmark footprints
    const treePlacements: Array<{ x: number; z: number; scale: number; angle: number }> = [];
    const candidateCount = 80;
    for (let i = 0; i < candidateCount; i++) {
      const ring = i < 44 ? 39.0 + (i % 4) * 2.2 : 47.0 + (i % 3) * 2.8;
      const angle = (i / (i < 44 ? 44 : 36)) * Math.PI * 2 + (i % 5) * 0.08;
      const x = Math.cos(angle) * ring;
      const z = Math.sin(angle) * ring;
      const scale = 0.8 + (i % 5) * 0.16;

      const tooCloseToLandmark = VILLAGE_LANDMARKS.some((lm) => {
        const dist = Math.hypot(x - lm.position.x, z - lm.position.z);
        return dist < lm.footprintRadius + 5.2;
      });
      if (tooCloseToLandmark) continue;

      treePlacements.push({ x, z, scale, angle });
    }

    const trunkGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.36, 1.6, 6));
    const coneGeo = this.tracker.trackGeometry(new THREE.ConeGeometry(1.85, 5.2, 7));

    const trunks = new THREE.InstancedMesh(trunkGeo, palette.warmTimber, treePlacements.length);
    const cones = new THREE.InstancedMesh(coneGeo, palette.evergreen, treePlacements.length);
    trunks.castShadow = true;
    cones.castShadow = true;
    cones.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < treePlacements.length; i++) {
      const tree = treePlacements[i]!;
      dummy.position.set(tree.x, 0.8 * tree.scale, tree.z);
      dummy.scale.setScalar(tree.scale);
      dummy.rotation.y = tree.angle;
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tree.x, 3.6 * tree.scale, tree.z);
      dummy.updateMatrix();
      cones.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    cones.instanceMatrix.needsUpdate = true;
    this.root.add(trunks, cones);

    // 24 instanced warm glowing lanterns ringing plaza & landmark paths
    const lanternCount = 24;
    const postGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.08, 0.11, 2.9, 8));
    const globeGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.24, 10, 8));
    const posts = new THREE.InstancedMesh(postGeo, palette.evergreenDeep, lanternCount);
    const globes = new THREE.InstancedMesh(globeGeo, palette.windowGlow, lanternCount);

    for (let i = 0; i < lanternCount; i++) {
      const radius = i < 12 ? 12.2 : 18.5;
      const angle = ((i % 12) / 12) * Math.PI * 2 + (i >= 12 ? Math.PI / 12 : 0);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      dummy.position.set(x, 1.45, z);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 3.05, z);
      dummy.updateMatrix();
      globes.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    globes.instanceMatrix.needsUpdate = true;
    this.root.add(posts, globes);
  }

  private buildPerimeterFence(
    palette: ReturnType<VillagePlazaScene['createSharedMaterials']>,
  ): void {
    const postsPerSide = 14;
    const totalPosts = postsPerSide * 4;
    const postGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.28, 1.35, 0.28));
    const fencePosts = new THREE.InstancedMesh(postGeo, palette.warmTimber, totalPosts);

    const dummy = new THREE.Object3D();
    const limit = VILLAGE_BOUNDS_HALF_EXTENT - 2;
    let idx = 0;

    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < postsPerSide; i++) {
        const t = -limit + (i / (postsPerSide - 1)) * (limit * 2);
        const x = s === 0 || s === 1 ? t : s === 2 ? -limit : limit;
        const z = s === 0 ? -limit : s === 1 ? limit : t;

        dummy.position.set(x, 0.68, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        fencePosts.setMatrixAt(idx++, dummy.matrix);
      }
    }

    fencePosts.instanceMatrix.needsUpdate = true;
    this.root.add(fencePosts);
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
}
