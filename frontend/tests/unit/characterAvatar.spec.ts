import { describe, expect, it } from 'vitest';
import { CharacterAvatar } from '@/world/player/CharacterAvatar';

describe('CharacterAvatar walking & running animation', () => {
  it('swings legs and arms contralaterally when walking and running in normal mode', () => {
    const avatar = new CharacterAvatar();

    let maxLegSwing = 0;
    let maxArmSwing = 0;
    let sawOppositeLegs = false;

    for (let i = 0; i < 45; i++) {
      avatar.updateAnimation(1 / 60, 'walk', false, 1);
      const d = avatar.getAnimationDiagnostics();
      maxLegSwing = Math.max(maxLegSwing, Math.abs(d.leftLegX), Math.abs(d.rightLegX));
      maxArmSwing = Math.max(maxArmSwing, Math.abs(d.rightArmX));
      if (d.leftLegX * d.rightLegX < -0.02) {
        sawOppositeLegs = true;
      }
    }

    expect(maxLegSwing).toBeGreaterThan(0.4);
    expect(maxArmSwing).toBeGreaterThan(0.3);
    expect(sawOppositeLegs).toBe(true);

    let maxRunSwing = 0;
    for (let i = 0; i < 45; i++) {
      avatar.updateAnimation(1 / 60, 'run', false, 1.35);
      const d = avatar.getAnimationDiagnostics();
      maxRunSwing = Math.max(maxRunSwing, Math.abs(d.leftLegX), Math.abs(d.rightLegX));
    }
    expect(maxRunSwing).toBeGreaterThan(maxLegSwing);

    avatar.dispose();
  });

  it('continues smooth walking & running leg/arm stride under reducedMotion while suppressing vertical bounce', () => {
    const avatar = new CharacterAvatar();

    let maxReducedLegSwing = 0;
    let maxReducedArmSwing = 0;
    let maxBodyY = 0;

    for (let i = 0; i < 60; i++) {
      avatar.updateAnimation(1 / 60, 'walk', true, 1);
      const d = avatar.getAnimationDiagnostics();
      maxReducedLegSwing = Math.max(maxReducedLegSwing, Math.abs(d.leftLegX), Math.abs(d.rightLegX));
      maxReducedArmSwing = Math.max(maxReducedArmSwing, Math.abs(d.rightArmX));
      maxBodyY = Math.max(maxBodyY, Math.abs(d.bodyY));
    }

    expect(maxReducedLegSwing).toBeGreaterThan(0.32);
    expect(maxReducedArmSwing).toBeGreaterThan(0.25);
    expect(maxBodyY).toBe(0);

    // Smoothly returns legs to neutral when stopping back to idle
    for (let i = 0; i < 90; i++) {
      avatar.updateAnimation(1 / 60, 'idle', true, 0);
    }
    const idle = avatar.getAnimationDiagnostics();
    expect(Math.abs(idle.leftLegX)).toBeLessThan(0.02);
    expect(Math.abs(idle.rightLegX)).toBeLessThan(0.02);

    // Sitting bends both legs forward cleanly
    for (let i = 0; i < 60; i++) {
      avatar.updateAnimation(1 / 60, 'sit', true, 0);
    }
    const sit = avatar.getAnimationDiagnostics();
    expect(sit.leftLegX).toBeLessThan(-1.35);
    expect(sit.rightLegX).toBeLessThan(-1.35);

    avatar.dispose();
  });
});
