import * as THREE from 'three';
import type { PlayerAnimationState } from '@/contracts';
import { ResourceTracker } from '@/world/core/ResourceTracker';

/**
 * Storybook-detailed winter traveler avatar aligned with HolidayVerse's Editorial Evergreen palette:
 * tailored cream wool coat with shearling trim & belted brass buckle, forest evergreen knit cap &
 * flowing scarf, sculpted leather winter boots, holly-vermilion mittens, and a warm handheld brass lantern.
 */
export class CharacterAvatar {
  readonly root = new THREE.Group();

  private readonly tracker = new ResourceTracker();
  private readonly bodyPivot = new THREE.Group();
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly scarfTail: THREE.Mesh;
  private readonly handLanternLight: THREE.PointLight;

  private animClock = 0;

  constructor() {
    this.root.name = 'PlayerAvatar';

    const coatMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4eee3,
        roughness: 0.85,
        sheen: 0.55,
        sheenRoughness: 0.6,
        sheenColor: new THREE.Color(0xfff9f0),
      }),
    );
    const furTrimMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xeae1d2, roughness: 0.94 }),
    );
    const evergreenMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x005c31,
        roughness: 0.78,
        sheen: 0.45,
        sheenColor: new THREE.Color(0x289962),
      }),
    );
    const vermilionMat = this.tracker.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xff4310,
        emissive: 0x4a0f00,
        emissiveIntensity: 0.28,
        roughness: 0.36,
        clearcoat: 0.4,
      }),
    );
    const bootMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x3b2519, roughness: 0.65, metalness: 0.08 }),
    );
    const brassMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe3b966, roughness: 0.26, metalness: 0.86 }),
    );
    const lanternGlassMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfff5d4,
        emissive: 0xffb84d,
        emissiveIntensity: 2.35,
        roughness: 0.15,
      }),
    );
    const skinMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xefc9ae, roughness: 0.72 }),
    );
    const hairMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x2c1e16, roughness: 0.82 }),
    );

    // Sculpted legs + rounded leather winter boots with shearling cuffs
    const legGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.105, 0.34, 8, 14));
    const cuffGeo = this.tracker.trackGeometry(new THREE.TorusGeometry(0.115, 0.038, 10, 18));
    const bootUpperGeo = this.tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.125, 0.18, 14));
    const bootToeGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.09, 0.11, 6, 12));

    const makeLeg = (x: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.62, 0);

      const leg = new THREE.Mesh(legGeo, evergreenMat);
      leg.position.y = -0.22;
      leg.castShadow = true;

      const cuff = new THREE.Mesh(cuffGeo, furTrimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.41;

      const bootUpper = new THREE.Mesh(bootUpperGeo, bootMat);
      bootUpper.position.y = -0.51;
      bootUpper.castShadow = true;

      const bootToe = new THREE.Mesh(bootToeGeo, bootMat);
      bootToe.rotation.x = Math.PI / 2;
      bootToe.position.set(0, -0.55, 0.08);
      bootToe.castShadow = true;

      pivot.add(leg, cuff, bootUpper, bootToe);
      return pivot;
    };

    this.leftLeg = makeLeg(-0.145);
    this.rightLeg = makeLeg(0.145);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Tailored flared winter wool coat + belt & brass buckle + plush hem trim
    const torso = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.23, 0.37, 0.78, 22)),
      coatMat,
    );
    torso.position.y = 0.97;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const coatHem = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.365, 0.042, 10, 28)),
      furTrimMat,
    );
    coatHem.rotation.x = Math.PI / 2;
    coatHem.position.y = 0.6;
    this.bodyPivot.add(coatHem);

    const belt = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.295, 0.036, 10, 24)),
      bootMat,
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.94;
    this.bodyPivot.add(belt);

    const buckle = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.1, 0.09, 0.06)),
      brassMat,
    );
    buckle.position.set(0, 0.94, 0.305);
    this.bodyPivot.add(buckle);

    // Cozy layered evergreen knit scarf + draped trailing end
    const scarfRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.225, 0.082, 12, 24)),
      evergreenMat,
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 1.34;
    this.bodyPivot.add(scarfRing);

    this.scarfTail = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.068, 0.3, 6, 10)),
      evergreenMat,
    );
    this.scarfTail.position.set(0.13, 1.12, -0.23);
    this.scarfTail.scale.set(1.15, 1, 0.5);
    this.bodyPivot.add(this.scarfTail);

    // Head, warm hair under-layer, folded knit beanie brim & plush vermilion pom-pom
    const head = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.225, 20, 18)),
      skinMat,
    );
    head.position.y = 1.56;
    head.castShadow = true;
    this.bodyPivot.add(head);

    const hairBack = new THREE.Mesh(
      this.tracker.trackGeometry(
        new THREE.SphereGeometry(0.23, 16, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.38),
      ),
      hairMat,
    );
    hairBack.position.set(0, 1.55, -0.02);
    this.bodyPivot.add(hairBack);

    const hatDome = new THREE.Mesh(
      this.tracker.trackGeometry(
        new THREE.SphereGeometry(0.242, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      ),
      evergreenMat,
    );
    hatDome.position.y = 1.6;
    hatDome.castShadow = true;
    this.bodyPivot.add(hatDome);

    const hatBrim = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.232, 0.048, 10, 24)),
      evergreenMat,
    );
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 1.61;
    this.bodyPivot.add(hatBrim);

    const pom = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.078, 14, 12)),
      vermilionMat,
    );
    pom.position.y = 1.88;
    this.bodyPivot.add(pom);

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

    // Warm handheld brass pocket lantern carried in the left hand casting soft golden snow glow
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-0.02, -0.58, 0.06);

    const lanternCap = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.ConeGeometry(0.085, 0.08, 6)),
      brassMat,
    );
    lanternCap.position.y = 0.095;

    const lanternBulb = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.068, 0.055, 0.14, 6)),
      lanternGlassMat,
    );

    const lanternBase = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.072, 0.082, 0.035, 6)),
      brassMat,
    );
    lanternBase.position.y = -0.085;

    this.handLanternLight = new THREE.PointLight(0xffbe63, 4.8, 7.5, 1.7);
    this.handLanternLight.position.set(0, 0, 0.05);

    lanternGroup.add(lanternCap, lanternBulb, lanternBase, this.handLanternLight);
    this.leftArm.add(lanternGroup);

    this.bodyPivot.add(this.leftArm, this.rightArm);
    this.root.add(this.bodyPivot);
    this.tracker.trackObject(this.root);
  }

  updateAnimation(dt: number, state: PlayerAnimationState, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.x = -0.18;
      this.rightArm.rotation.x = state === 'interact' ? -0.6 : 0;
      this.bodyPivot.position.y = 0;
      this.handLanternLight.intensity = 4.8;
      return;
    }

    this.animClock += dt;
    this.handLanternLight.intensity = 4.8 + Math.sin(this.animClock * 4.2) * 0.45;

    if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 11.5 : 7.8;
      const swing = state === 'run' ? 0.65 : 0.42;
      const phase = this.animClock * freq;

      this.leftLeg.rotation.x = Math.sin(phase) * swing;
      this.rightLeg.rotation.x = -Math.sin(phase) * swing;
      // Keep lantern hand slightly steadier while striding
      this.leftArm.rotation.x = -0.22 - Math.sin(phase) * swing * 0.42;
      this.rightArm.rotation.x = Math.sin(phase) * swing * 0.85;
      this.bodyPivot.position.y = Math.abs(Math.sin(phase)) * (state === 'run' ? 0.075 : 0.042);
      this.scarfTail.rotation.x = 0.28 + Math.sin(phase * 0.5) * 0.14;
    } else if (state === 'interact') {
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftArm.rotation.x = -0.22;
      this.rightArm.rotation.x = -0.85 + Math.sin(this.animClock * 4.5) * 0.14;
      this.bodyPivot.position.y = Math.sin(this.animClock * 2.2) * 0.015;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftArm.rotation.x += (-0.18 - this.leftArm.rotation.x) * 0.18;
      this.rightArm.rotation.x *= 0.82;
      this.bodyPivot.position.y = Math.sin(this.animClock * 2.2) * 0.016;
      this.scarfTail.rotation.x = 0.08 + Math.sin(this.animClock * 1.6) * 0.05;
    }
  }

  dispose(): void {
    this.root.clear();
    this.tracker.disposeAll();
  }
}
