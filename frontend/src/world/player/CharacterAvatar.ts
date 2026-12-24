import * as THREE from 'three';
import type { PlayerAnimationState } from '@/contracts';
import { ResourceTracker } from '@/world/core/ResourceTracker';

/**
 * Stylized winter traveler avatar matching HolidayVerse's Editorial Evergreen palette:
 * warm cream wool coat (#F5EFE4), forest evergreen cap & scarf (#006034),
 * and electric holly-vermilion mittens/pompom (#FF4310).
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

  private animClock = 0;

  constructor() {
    this.root.name = 'PlayerAvatar';

    const coatMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xf5efe4, roughness: 0.82 }),
    );
    const evergreenMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x006034, roughness: 0.72 }),
    );
    const vermilionMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xff4310,
        emissive: 0x450d00,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      }),
    );
    const bootMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.88 }),
    );
    const skinMat = this.tracker.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xf0cbb0, roughness: 0.75 }),
    );

    // Legs (pivoted at hip y = 0.62)
    const legGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.11, 0.36, 4, 8));
    const bootGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.22, 0.16, 0.32));

    const makeLeg = (x: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.62, 0);
      const leg = new THREE.Mesh(legGeo, evergreenMat);
      leg.position.y = -0.24;
      leg.castShadow = true;
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(0, -0.52, 0.04);
      boot.castShadow = true;
      pivot.add(leg, boot);
      return pivot;
    };

    this.leftLeg = makeLeg(-0.15);
    this.rightLeg = makeLeg(0.15);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Torso coat (flared winter coat)
    const torso = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.CylinderGeometry(0.24, 0.36, 0.74, 12)),
      coatMat,
    );
    torso.position.y = 0.96;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Evergreen scarf ring + trailing tail
    const scarfRing = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.TorusGeometry(0.23, 0.08, 8, 16)),
      evergreenMat,
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 1.32;
    this.bodyPivot.add(scarfRing);

    this.scarfTail = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.BoxGeometry(0.14, 0.38, 0.06)),
      evergreenMat,
    );
    this.scarfTail.position.set(0.14, 1.12, -0.24);
    this.bodyPivot.add(this.scarfTail);

    // Head + winter knit beanie with vermilion pompom
    const head = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.23, 14, 12)),
      skinMat,
    );
    head.position.y = 1.56;
    head.castShadow = true;
    this.bodyPivot.add(head);

    const hat = new THREE.Mesh(
      this.tracker.trackGeometry(
        new THREE.SphereGeometry(0.245, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      ),
      evergreenMat,
    );
    hat.position.y = 1.59;
    hat.castShadow = true;
    this.bodyPivot.add(hat);

    const pom = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(0.08, 10, 8)),
      vermilionMat,
    );
    pom.position.y = 1.86;
    this.bodyPivot.add(pom);

    // Arms + vermilion mittens (pivoted at shoulder y = 1.24)
    const armGeo = this.tracker.trackGeometry(new THREE.CapsuleGeometry(0.085, 0.34, 4, 8));
    const mittenGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(0.1, 8, 8));

    const makeArm = (x: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.24, 0);
      const arm = new THREE.Mesh(armGeo, coatMat);
      arm.position.y = -0.22;
      arm.castShadow = true;
      const mitten = new THREE.Mesh(mittenGeo, vermilionMat);
      mitten.position.y = -0.44;
      pivot.add(arm, mitten);
      return pivot;
    };

    this.leftArm = makeArm(-0.34);
    this.rightArm = makeArm(0.34);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    this.root.add(this.bodyPivot);
    this.tracker.trackObject(this.root);
  }

  updateAnimation(dt: number, state: PlayerAnimationState, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.x = 0;
      this.rightArm.rotation.x = state === 'interact' ? -0.6 : 0;
      this.bodyPivot.position.y = 0;
      return;
    }

    this.animClock += dt;

    if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 11.5 : 7.8;
      const swing = state === 'run' ? 0.68 : 0.44;
      const phase = this.animClock * freq;

      this.leftLeg.rotation.x = Math.sin(phase) * swing;
      this.rightLeg.rotation.x = -Math.sin(phase) * swing;
      this.leftArm.rotation.x = -Math.sin(phase) * swing * 0.85;
      this.rightArm.rotation.x = Math.sin(phase) * swing * 0.85;
      this.bodyPivot.position.y = Math.abs(Math.sin(phase)) * (state === 'run' ? 0.08 : 0.045);
      this.scarfTail.rotation.x = 0.28 + Math.sin(phase * 0.5) * 0.14;
    } else if (state === 'interact') {
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftArm.rotation.x *= 0.85;
      this.rightArm.rotation.x = -0.85 + Math.sin(this.animClock * 4.5) * 0.14;
      this.bodyPivot.position.y = Math.sin(this.animClock * 2.2) * 0.015;
    } else {
      // Calm breathing idle
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftArm.rotation.x *= 0.82;
      this.rightArm.rotation.x *= 0.82;
      this.bodyPivot.position.y = Math.sin(this.animClock * 2.2) * 0.018;
      this.scarfTail.rotation.x = 0.08 + Math.sin(this.animClock * 1.6) * 0.05;
    }
  }

  dispose(): void {
    this.root.clear();
    this.tracker.disposeAll();
  }
}
