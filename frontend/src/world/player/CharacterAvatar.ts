import * as THREE from 'three';
import type { AvatarOutfitTheme, PlayerAnimationState } from '@/contracts';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import { createContactShadowTexture } from '@/world/environment/proceduralTextures';

export interface AvatarOutfitPalette {
  readonly id: AvatarOutfitTheme;
  readonly label: string;
  readonly subtitle: string;
  readonly coat: number;
  readonly coatSheen: number;
  readonly trim: number;
  readonly knit: number;
  readonly knitSheen: number;
  readonly accent: number;
  readonly accentEmissive: number;
  readonly boot: number;
  readonly swatchPrimary: string;
  readonly swatchSecondary: string;
  readonly swatchAccent: string;
}

export const AVATAR_OUTFIT_PALETTES: Record<AvatarOutfitTheme, AvatarOutfitPalette> = {
  evergreen: {
    id: 'evergreen',
    label: 'Evergreen Classic',
    subtitle: 'Cream wool & pine knit',
    coat: 0xf4eee3,
    coatSheen: 0xfff9f0,
    trim: 0xeae1d2,
    knit: 0x005c31,
    knitSheen: 0x289962,
    accent: 0xff4310,
    accentEmissive: 0x4a0f00,
    boot: 0x3b2519,
    swatchPrimary: '#f4eee3',
    swatchSecondary: '#005c31',
    swatchAccent: '#ff4310',
  },
  holly: {
    id: 'holly',
    label: 'Holly Berry',
    subtitle: 'Cranberry wool & gold mittens',
    coat: 0x93202a,
    coatSheen: 0xd45762,
    trim: 0xf5ece0,
    knit: 0x0c5132,
    knitSheen: 0x2c8c5e,
    accent: 0xeab54e,
    accentEmissive: 0x4d3105,
    boot: 0x2e1b13,
    swatchPrimary: '#93202a',
    swatchSecondary: '#0c5132',
    swatchAccent: '#eab54e',
  },
  frost: {
    id: 'frost',
    label: 'Midnight Frost',
    subtitle: 'Winter navy & glacier scarf',
    coat: 0x1f3858,
    coatSheen: 0x5682b5,
    trim: 0xebf1f7,
    knit: 0x4f84a8,
    knitSheen: 0x97c5e3,
    accent: 0xe85a47,
    accentEmissive: 0x47120c,
    boot: 0x212936,
    swatchPrimary: '#1f3858',
    swatchSecondary: '#4f84a8',
    swatchAccent: '#e85a47',
  },
  cocoa: {
    id: 'cocoa',
    label: 'Golden Cocoa',
    subtitle: 'Warm camel & toasted spruce',
    coat: 0x915b3a,
    coatSheen: 0xc98d65,
    trim: 0xf0e4d1,
    knit: 0x374c3b,
    knitSheen: 0x648269,
    accent: 0xde5c26,
    accentEmissive: 0x451806,
    boot: 0x2e1b11,
    swatchPrimary: '#915b3a',
    swatchSecondary: '#374c3b',
    swatchAccent: '#de5c26',
  },
};

/**
 * Storybook-detailed winter traveler avatar aligned with HolidayVerse's Editorial Evergreen palette:
 * tailored cream wool coat with shearling trim & belted brass buckle, forest evergreen knit cap &
 * flowing scarf, sculpted leather winter boots, holly-vermilion mittens, and a warm handheld brass lantern.
 */
export class CharacterAvatar {
  readonly root = new THREE.Group();

  private readonly tracker = new ResourceTracker();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftEyeGroup = new THREE.Group();
  private readonly rightEyeGroup = new THREE.Group();
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly scarfTail: THREE.Mesh;
  private readonly handLanternLight: THREE.PointLight;
  private readonly coatMat: THREE.MeshPhysicalMaterial;
  private readonly furTrimMat: THREE.MeshStandardMaterial;
  private readonly knitMat: THREE.MeshPhysicalMaterial;
  private readonly accentMat: THREE.MeshPhysicalMaterial;
  private readonly bootMat: THREE.MeshStandardMaterial;

  private outfitTheme: AvatarOutfitTheme = 'evergreen';
  private animClock = 0;
  private stridePhase = 0;
  private strideBlend = 0;
  private nextBlinkAt = 2.8;

  private readonly legBaseY = 0.64;

  constructor() {
    this.root.name = 'PlayerAvatar';

    const initial = AVATAR_OUTFIT_PALETTES.evergreen;
    const coatMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: initial.coat,
        roughness: 0.85,
        sheen: 0.55,
        sheenRoughness: 0.6,
        sheenColor: new THREE.Color(initial.coatSheen),
      }),
    );
    const furTrimMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: initial.trim, roughness: 0.94 }),
    );
    const evergreenMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: initial.knit,
        roughness: 0.78,
        sheen: 0.45,
        sheenColor: new THREE.Color(initial.knitSheen),
      }),
    );
    const vermilionMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: initial.accent,
        emissive: initial.accentEmissive,
        emissiveIntensity: 0.28,
        roughness: 0.36,
        clearcoat: 0.4,
      }),
    );
    const bootMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: initial.boot, roughness: 0.65, metalness: 0.08 }),
    );

    this.coatMat = coatMat;
    this.furTrimMat = furTrimMat;
    this.knitMat = evergreenMat;
    this.accentMat = vermilionMat;
    this.bootMat = bootMat;
    const brassMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe3b966, roughness: 0.26, metalness: 0.86 }),
    );
    const lanternGlassMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfff2cf,
        emissive: 0xffb347,
        emissiveIntensity: 1.45,
        roughness: 0.18,
      }),
    );
    const skinMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xf2ccb2,
        roughness: 0.62,
        sheen: 0.22,
        sheenRoughness: 0.75,
        sheenColor: new THREE.Color(0xffdfd0),
      }),
    );
    const noseMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xeab296, roughness: 0.58 }),
    );
    const blushMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe87b6b,
        roughness: 0.85,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    const scleraMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xfdfaf4, roughness: 0.22 }),
    );
    const irisMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x241711,
        roughness: 0.12,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      }),
    );
    const eyeCatchlightMat = this.tracker.trackMaterial(
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    const mouthMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x803d34, roughness: 0.48 }),
    );
    const hairMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x2c1e16, roughness: 0.82 }),
    );

    // Sculpted legs + rounded leather winter boots with flat soles aligned strictly at y = 0.0
    const legGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.102, 0.34, 8, 14));
    const cuffGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.112, 0.036, 10, 18));
    const bootUpperGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.108, 0.12, 0.16, 14));
    const bootToeGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.082, 0.105, 6, 12));
    const bootSoleGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.106, 0.112, 0.032, 12));
    const soleMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x22150e, roughness: 0.9 }),
    );

    const makeLeg = (x: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, this.legBaseY, 0);

      const leg = new THREE.Mesh(legGeo, evergreenMat);
      leg.position.y = -0.22;
      leg.castShadow = true;

      const cuff = new THREE.Mesh(cuffGeo, furTrimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.41;

      const bootUpper = new THREE.Mesh(bootUpperGeo, bootMat);
      bootUpper.position.y = -0.52;
      bootUpper.castShadow = true;

      const bootToe = new THREE.Mesh(bootToeGeo, bootMat);
      bootToe.rotation.x = Math.PI / 2;
      bootToe.position.set(0, -0.556, 0.075);
      bootToe.castShadow = true;

      const bootSole = new THREE.Mesh(bootSoleGeo, soleMat);
      bootSole.position.set(0, -0.624, 0.025);
      bootSole.scale.set(1, 1, 1.32);

      pivot.add(leg, cuff, bootUpper, bootToe, bootSole);
      return pivot;
    };

    this.leftLeg = makeLeg(-0.145);
    this.rightLeg = makeLeg(0.145);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Tailored flared winter wool coat + belt & brass buckle + plush hem trim
    // Slightly raised tailored hem (y = 0.68) keeps boots, cuffs, and walking stride clearly visible from behind
    const torso = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.225, 0.325, 0.68, 22)),
      coatMat,
    );
    torso.position.y = 1.02;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const coatHem = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.322, 0.038, 10, 28)),
      furTrimMat,
    );
    coatHem.rotation.x = Math.PI / 2;
    coatHem.position.y = 0.685;
    this.bodyPivot.add(coatHem);

    const belt = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.278, 0.034, 10, 24)),
      bootMat,
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.96;
    this.bodyPivot.add(belt);

    const buckle = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.096, 0.086, 0.056)),
      brassMat,
    );
    buckle.position.set(0, 0.96, 0.285);
    this.bodyPivot.add(buckle);

    // Subtle brushed-brass wool coat buttons down the upper front placket
    const buttonGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.023, 10, 8));
    for (const [by, bz] of [
      [1.21, 0.246],
      [1.1, 0.264],
      [0.83, 0.298],
    ] as const) {
      const btn = new THREE.Mesh(buttonGeo, brassMat);
      btn.scale.set(1, 1, 0.55);
      btn.position.set(0, by, bz);
      this.bodyPivot.add(btn);
    }

    // Cozy layered evergreen knit scarf + draped trailing end
    const scarfRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.22, 0.072, 12, 24)),
      evergreenMat,
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 1.33;
    this.bodyPivot.add(scarfRing);

    this.scarfTail = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.068, 0.3, 6, 10)),
      evergreenMat,
    );
    this.scarfTail.position.set(0.13, 1.12, -0.23);
    this.scarfTail.scale.set(1.15, 1, 0.5);
    this.bodyPivot.add(this.scarfTail);

    // Head group with expressive 3D face, ears, fringe hair, knit beanie & vermilion pom-pom
    this.headGroup.name = 'AvatarHead';
    this.headGroup.position.set(0, 1.56, 0);
    this.bodyPivot.add(this.headGroup);

    const head = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.225, 28, 24)),
      skinMat,
    );
    head.scale.set(0.99, 1.03, 0.98);
    head.castShadow = true;
    this.headGroup.add(head);

    // Soft sculpted ears peeking beneath the knit beanie
    const earGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.048, 12, 10));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.62, 0.98, 0.74);
      ear.position.set(side * 0.218, -0.012, -0.008);
      this.headGroup.add(ear);
    }

    // Warm hair covering the back/sides (open across front face) + soft front fringe locks
    const hairBack = new THREE.Mesh(
      this.tracker.trackGeometry(
        new THREE.SphereGeometry(0.232, 18, 14, Math.PI * 0.72, Math.PI * 1.56, Math.PI * 0.28, Math.PI * 0.56),
      ),
      hairMat,
    );
    hairBack.position.set(0, 0.005, -0.012);
    this.headGroup.add(hairBack);

    const bangGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.032, 0.062, 6, 10));
    const bangs: ReadonlyArray<[number, number, number, number, number]> = [
      [-0.125, 0.095, 0.165, 0.28, 0.45],
      [-0.048, 0.112, 0.192, 0.16, 0.22],
      [0.038, 0.114, 0.194, -0.14, -0.18],
      [0.122, 0.096, 0.168, -0.28, -0.45],
    ];
    for (const [bx, by, bz, rz, ry] of bangs) {
      const lock = new THREE.Mesh(bangGeo, hairMat);
      lock.scale.set(1.15, 0.95, 0.6);
      lock.position.set(bx, by, bz);
      lock.rotation.set(0.32, ry, rz);
      this.headGroup.add(lock);
    }

    // Expressive glossy eyes with twin specular catchlights & natural blink pivot
    const scleraGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.036, 16, 14));
    const irisGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.025, 16, 14));
    const glintMainGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.0075, 10, 8));
    const glintSubGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.004, 8, 8));

    const populateEye = (group: THREE.Group, side: -1 | 1): void => {
      group.position.set(side * 0.076, 0.012, 0.198);
      group.rotation.y = side * 0.25;

      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(0.92, 1.08, 0.45);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(0.92, 1.06, 0.48);
      iris.position.set(0, -0.001, 0.011);

      const glintMain = new THREE.Mesh(glintMainGeo, eyeCatchlightMat);
      glintMain.position.set(0.009, 0.011, 0.022);

      const glintSub = new THREE.Mesh(glintSubGeo, eyeCatchlightMat);
      glintSub.position.set(-0.008, -0.009, 0.021);

      group.add(sclera, iris, glintMain, glintSub);
      this.headGroup.add(group);
    };

    populateEye(this.leftEyeGroup, -1);
    populateEye(this.rightEyeGroup, 1);

    // Friendly curved eyebrows
    const browGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.0105, 0.042, 6, 10));
    for (const side of [-1, 1] as const) {
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(side * 0.076, 0.068, 0.196);
      brow.rotation.set(0.14, side * 0.28, Math.PI / 2 - side * 0.14);
      this.headGroup.add(brow);
    }

    // Warm winter-kissed button nose
    const nose = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.025, 14, 12)),
      noseMat,
    );
    nose.scale.set(1.05, 0.88, 0.95);
    nose.position.set(0, -0.024, 0.224);
    this.headGroup.add(nose);

    // Soft rosy winter cheeks hugging the face contour
    const cheekGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.042, 14, 10));
    for (const side of [-1, 1] as const) {
      const cheek = new THREE.Mesh(cheekGeo, blushMat);
      cheek.scale.set(1.12, 0.68, 0.16);
      cheek.position.set(side * 0.118, -0.036, 0.184);
      cheek.rotation.y = side * 0.56;
      this.headGroup.add(cheek);
    }

    // Warm welcoming curved smile hugging the lower face
    const smileArc = Math.PI * 0.72;
    const smile = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.046, 0.009, 10, 20, smileArc)),
      mouthMat,
    );
    smile.position.set(0, -0.038, 0.214);
    smile.rotation.set(0.22, 0, -Math.PI / 2 - smileArc / 2);
    this.headGroup.add(smile);

    // Folded evergreen knit beanie & plush vermilion pom-pom perched cleanly above the brow
    const hatDome = new THREE.Mesh(
      this.tracker.trackGeometry(
        new THREE.SphereGeometry(0.236, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      ),
      evergreenMat,
    );
    hatDome.position.y = 0.095;
    hatDome.castShadow = true;
    this.headGroup.add(hatDome);

    const hatBrim = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.226, 0.042, 10, 24)),
      evergreenMat,
    );
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.105;
    this.headGroup.add(hatBrim);

    const pom = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.076, 14, 12)),
      vermilionMat,
    );
    pom.position.y = 0.365;
    this.headGroup.add(pom);

    // Sculpted arms with rounded shoulders, fur sleeve cuffs, and vermilion mittens
    const shoulderGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.11, 12, 10));
    const armGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.082, 0.33, 8, 12));
    const sleeveCuffGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.088, 0.028, 8, 14));
    const mittenGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.092, 12, 10));

    const makeArm = (x: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.25, 0);

      const shoulder = new THREE.Mesh(shoulderGeo, coatMat);
      const arm = new THREE.Mesh(armGeo, coatMat);
      arm.position.y = -0.21;
      arm.castShadow = true;

      const sleeveCuff = new THREE.Mesh(sleeveCuffGeo, furTrimMat);
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.y = -0.37;

      const mitten = new THREE.Mesh(mittenGeo, vermilionMat);
      mitten.position.y = -0.44;

      pivot.add(shoulder, arm, sleeveCuff, mitten);
      return pivot;
    };

    this.leftArm = makeArm(-0.33);
    this.rightArm = makeArm(0.33);

    // Warm handheld brass pocket lantern with cage ribs & carrying ring casting soft golden glow
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-0.02, -0.58, 0.06);

    const lanternRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.036, 0.008, 6, 12)),
      brassMat,
    );
    lanternRing.position.y = 0.145;

    const lanternCap = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(0.088, 0.08, 6)),
      brassMat,
    );
    lanternCap.position.y = 0.095;

    const lanternBulb = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.064, 0.052, 0.14, 6)),
      lanternGlassMat,
    );

    const ribGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 5));
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + Math.PI / 4;
      const rib = new THREE.Mesh(ribGeo, brassMat);
      rib.position.set(Math.cos(ang) * 0.065, 0, Math.sin(ang) * 0.065);
      lanternGroup.add(rib);
    }

    const lanternBase = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.072, 0.084, 0.035, 6)),
      brassMat,
    );
    lanternBase.position.y = -0.085;

    this.handLanternLight = new THREE.PointLight(0xffba5c, 2.6, 6.5, 1.8);
    this.handLanternLight.position.set(0, 0, 0.05);

    lanternGroup.add(lanternRing, lanternCap, lanternBulb, lanternBase, this.handLanternLight);
    this.leftArm.add(lanternGroup);

    // Soft grounded contact shadow disc beneath the traveler's boots (eliminates any floating look)
    const contactTex = createContactShadowTexture(this.tracker);
    if (contactTex) {
      const shadowDisc = new THREE.Mesh(
        this.tracker.trackGeometry(new THREE.PlaneGeometry(0.95, 0.95)),
        this.tracker.trackMaterial(
          new THREE.MeshBasicMaterial({
            map: contactTex,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          }),
        ),
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.set(0, 0.022, 0.02);
      shadowDisc.name = 'AvatarContactShadow';
      this.root.add(shadowDisc);
    }

    this.bodyPivot.add(this.leftArm, this.rightArm);
    this.root.add(this.bodyPivot);
    this.tracker.trackObject(this.root);
  }

  updateAnimation(
    dt: number,
    state: PlayerAnimationState,
    reducedMotion: boolean,
    speedRatio = 1,
  ): void {
    const clampedDt = Math.max(0, Math.min(dt, 0.05));
    const smooth = 1 - Math.exp(-14 * clampedDt);
    const clampedSpeed = Math.max(0.45, Math.min(1.4, speedRatio));

    this.animClock += clampedDt;

    if (reducedMotion) {
      // Gentle Motion keeps steady lantern glow, zero eye/head jitter, and zero vertical body bounce,
      // while ALWAYS preserving clear, smooth leg & arm walking/running stride so the traveler never slides.
      this.handLanternLight.intensity = 2.6;
      this.leftEyeGroup.scale.y = 1;
      this.rightEyeGroup.scale.y = 1;
      this.headGroup.rotation.set(0, 0, 0);
      this.bodyPivot.rotation.set(0, 0, 0);
    } else {
      this.handLanternLight.intensity = 2.6 + Math.sin(this.animClock * 4.2) * 0.25;

      // Natural eye blink every ~3.4–4.8 seconds
      const blinkDuration = 0.16;
      const blinkElapsed = this.animClock - this.nextBlinkAt;
      if (blinkElapsed >= 0 && blinkElapsed < blinkDuration) {
        const t = blinkElapsed / blinkDuration;
        const eyeScaleY = 1 - Math.sin(t * Math.PI) * 0.9;
        this.leftEyeGroup.scale.y = eyeScaleY;
        this.rightEyeGroup.scale.y = eyeScaleY;
      } else {
        this.leftEyeGroup.scale.y = 1;
        this.rightEyeGroup.scale.y = 1;
        if (blinkElapsed >= blinkDuration) {
          this.nextBlinkAt = this.animClock + 3.4 + ((this.animClock * 1.37) % 1.5);
        }
      }
    }

    if (state === 'sit') {
      this.strideBlend += (0 - this.strideBlend) * smooth;
      this.leftLeg.rotation.x += (-1.42 - this.leftLeg.rotation.x) * smooth;
      this.rightLeg.rotation.x += (-1.42 - this.rightLeg.rotation.x) * smooth;
      this.leftLeg.position.y += (this.legBaseY - this.leftLeg.position.y) * smooth;
      this.rightLeg.position.y += (this.legBaseY - this.rightLeg.position.y) * smooth;
      this.leftArm.rotation.x += (-0.42 - this.leftArm.rotation.x) * smooth;
      this.rightArm.rotation.x += (-0.34 - this.rightArm.rotation.x) * smooth;
      if (reducedMotion) {
        this.bodyPivot.position.y = 0.02;
        this.scarfTail.rotation.x = 0.06;
      } else {
        const seatBob = 0.02 + Math.sin(this.animClock * 1.9) * 0.008;
        this.bodyPivot.position.y += (seatBob - this.bodyPivot.position.y) * smooth;
        this.bodyPivot.rotation.x += (0 - this.bodyPivot.rotation.x) * smooth;
        this.bodyPivot.rotation.z += (0 - this.bodyPivot.rotation.z) * smooth;
        this.scarfTail.rotation.x += (0.06 + Math.sin(this.animClock * 1.4) * 0.04 - this.scarfTail.rotation.x) * smooth;
        this.headGroup.rotation.y += (Math.sin(this.animClock * 0.65) * 0.14 - this.headGroup.rotation.y) * smooth;
        this.headGroup.rotation.z += (Math.sin(this.animClock * 0.5) * 0.03 - this.headGroup.rotation.z) * smooth;
        this.headGroup.rotation.x += (-0.06 + Math.sin(this.animClock * 0.9) * 0.02 - this.headGroup.rotation.x) * smooth;
      }
      return;
    }

    const isMoving = state === 'walk' || state === 'run';
    const targetBlend = isMoving ? 1 : 0;
    this.strideBlend += (targetBlend - this.strideBlend) * smooth;

    if (isMoving || this.strideBlend > 0.015) {
      const baseFreq = reducedMotion
        ? state === 'run'
          ? 9.2
          : 6.8
        : state === 'run'
          ? 11.4
          : 8.4;
      const freq = baseFreq * (state === 'run' ? 1 : 0.72 + 0.28 * clampedSpeed);
      const swing = reducedMotion
        ? state === 'run'
          ? 0.68
          : 0.5
        : state === 'run'
          ? 0.82
          : 0.62;

      this.stridePhase += clampedDt * freq;

      const s = Math.sin(this.stridePhase);
      // Negative rotation.x swings the leg forward (+Z); lift the forward-swinging boot cleanly above snow/cobble
      const leftTargetRot = -s * swing * this.strideBlend;
      const rightTargetRot = s * swing * this.strideBlend;
      const liftAmp = reducedMotion
        ? state === 'run'
          ? 0.062
          : 0.046
        : state === 'run'
          ? 0.092
          : 0.068;
      const leftLift = Math.max(0, s) * liftAmp * this.strideBlend;
      const rightLift = Math.max(0, -s) * liftAmp * this.strideBlend;

      this.leftLeg.rotation.x += (leftTargetRot - this.leftLeg.rotation.x) * smooth;
      this.rightLeg.rotation.x += (rightTargetRot - this.rightLeg.rotation.x) * smooth;
      this.leftLeg.position.y += (this.legBaseY + leftLift - this.leftLeg.position.y) * smooth;
      this.rightLeg.position.y += (this.legBaseY + rightLift - this.rightLeg.position.y) * smooth;

      // Natural contralateral arm swing (lantern hand steadier, free hand swings clearly)
      const leftArmTarget = -0.18 + s * swing * 0.44 * this.strideBlend;
      const rightArmTarget = -s * swing * 0.86 * this.strideBlend;
      this.leftArm.rotation.x += (leftArmTarget - this.leftArm.rotation.x) * smooth;
      this.rightArm.rotation.x += (rightArmTarget - this.rightArm.rotation.x) * smooth;

      if (reducedMotion) {
        // Zero vertical bounce or sway for vestibular comfort
        this.bodyPivot.position.y = 0;
        this.scarfTail.rotation.x += (0.18 * this.strideBlend - this.scarfTail.rotation.x) * smooth;
      } else {
        // C-infinity smooth stride bob + subtle weight shift & athletic lean when sprinting
        const bobAmp = state === 'run' ? 0.062 : 0.036;
        const smoothBob = ((1 - Math.cos(this.stridePhase * 2)) * 0.5) * bobAmp * this.strideBlend;
        this.bodyPivot.position.y += (smoothBob - this.bodyPivot.position.y) * smooth;

        const leanTarget = (state === 'run' ? 0.075 : 0.03) * this.strideBlend;
        const swayTarget = s * (state === 'run' ? 0.048 : 0.032) * this.strideBlend;
        this.bodyPivot.rotation.x += (leanTarget - this.bodyPivot.rotation.x) * smooth;
        this.bodyPivot.rotation.z += (swayTarget - this.bodyPivot.rotation.z) * smooth;

        this.scarfTail.rotation.x +=
          (0.28 * this.strideBlend + Math.sin(this.stridePhase) * 0.14 * this.strideBlend - this.scarfTail.rotation.x) *
          smooth;
        this.headGroup.rotation.y += (s * 0.04 * this.strideBlend - this.headGroup.rotation.y) * smooth;
        this.headGroup.rotation.z += (-s * 0.022 * this.strideBlend - this.headGroup.rotation.z) * smooth;
        this.headGroup.rotation.x += (0.03 * this.strideBlend - this.headGroup.rotation.x) * smooth;
      }
    } else if (state === 'interact') {
      this.leftLeg.rotation.x += (0 - this.leftLeg.rotation.x) * smooth;
      this.rightLeg.rotation.x += (0 - this.rightLeg.rotation.x) * smooth;
      this.leftLeg.position.y += (this.legBaseY - this.leftLeg.position.y) * smooth;
      this.rightLeg.position.y += (this.legBaseY - this.rightLeg.position.y) * smooth;
      this.leftArm.rotation.x += (-0.22 - this.leftArm.rotation.x) * smooth;
      if (reducedMotion) {
        this.rightArm.rotation.x += (-0.65 - this.rightArm.rotation.x) * smooth;
        this.bodyPivot.position.y = 0;
      } else {
        this.rightArm.rotation.x += (-0.82 + Math.sin(this.animClock * 4.5) * 0.12 - this.rightArm.rotation.x) * smooth;
        this.bodyPivot.position.y += (Math.sin(this.animClock * 2.2) * 0.012 - this.bodyPivot.position.y) * smooth;
        this.bodyPivot.rotation.x += (0 - this.bodyPivot.rotation.x) * smooth;
        this.bodyPivot.rotation.z += (0 - this.bodyPivot.rotation.z) * smooth;
        this.headGroup.rotation.set(-0.04, 0, Math.sin(this.animClock * 2.1) * 0.03);
      }
    } else {
      this.leftLeg.rotation.x += (0 - this.leftLeg.rotation.x) * smooth;
      this.rightLeg.rotation.x += (0 - this.rightLeg.rotation.x) * smooth;
      this.leftLeg.position.y += (this.legBaseY - this.leftLeg.position.y) * smooth;
      this.rightLeg.position.y += (this.legBaseY - this.rightLeg.position.y) * smooth;
      this.leftArm.rotation.x += (-0.18 - this.leftArm.rotation.x) * smooth;
      this.rightArm.rotation.x += (0 - this.rightArm.rotation.x) * smooth;
      if (reducedMotion) {
        this.bodyPivot.position.y = 0;
        this.scarfTail.rotation.x += (0.06 - this.scarfTail.rotation.x) * smooth;
      } else {
        this.bodyPivot.position.y += (Math.sin(this.animClock * 2.1) * 0.012 - this.bodyPivot.position.y) * smooth;
        this.bodyPivot.rotation.x += (0 - this.bodyPivot.rotation.x) * smooth;
        this.bodyPivot.rotation.z += (0 - this.bodyPivot.rotation.z) * smooth;
        this.scarfTail.rotation.x += (0.08 + Math.sin(this.animClock * 1.6) * 0.045 - this.scarfTail.rotation.x) * smooth;
        this.headGroup.rotation.y += (Math.sin(this.animClock * 0.75) * 0.08 - this.headGroup.rotation.y) * smooth;
        this.headGroup.rotation.z += (Math.sin(this.animClock * 0.55) * 0.025 - this.headGroup.rotation.z) * smooth;
        this.headGroup.rotation.x += (Math.sin(this.animClock * 1.1) * 0.02 - this.headGroup.rotation.x) * smooth;
      }
    }
  }

  getAnimationDiagnostics(): {
    leftLegX: number;
    rightLegX: number;
    leftArmX: number;
    rightArmX: number;
    strideBlend: number;
    bodyY: number;
  } {
    return {
      leftLegX: Math.round(this.leftLeg.rotation.x * 1000) / 1000,
      rightLegX: Math.round(this.rightLeg.rotation.x * 1000) / 1000,
      leftArmX: Math.round(this.leftArm.rotation.x * 1000) / 1000,
      rightArmX: Math.round(this.rightArm.rotation.x * 1000) / 1000,
      strideBlend: Math.round(this.strideBlend * 1000) / 1000,
      bodyY: Math.round(this.bodyPivot.position.y * 1000) / 1000,
    };
  }

  /**
   * Instantly swaps coat, trim, knit hat/scarf, mittens, and boots in-place
   * without allocating new geometries, materials, or draw calls.
   */
  applyOutfitTheme(theme: AvatarOutfitTheme): void {
    const palette = AVATAR_OUTFIT_PALETTES[theme] ?? AVATAR_OUTFIT_PALETTES.evergreen;
    this.outfitTheme = palette.id;
    this.coatMat.color.setHex(palette.coat);
    this.coatMat.sheenColor.setHex(palette.coatSheen);
    this.furTrimMat.color.setHex(palette.trim);
    this.knitMat.color.setHex(palette.knit);
    this.knitMat.sheenColor.setHex(palette.knitSheen);
    this.accentMat.color.setHex(palette.accent);
    this.accentMat.emissive.setHex(palette.accentEmissive);
    this.bootMat.color.setHex(palette.boot);
  }

  getOutfitTheme(): AvatarOutfitTheme {
    return this.outfitTheme;
  }

  getOutfitColorHex(): { coat: string; knit: string; accent: string } {
    return {
      coat: `#${this.coatMat.color.getHexString()}`,
      knit: `#${this.knitMat.color.getHexString()}`,
      accent: `#${this.accentMat.color.getHexString()}`,
    };
  }

  dispose(): void {
    this.root.clear();
    this.tracker.disposeAll();
  }
}
