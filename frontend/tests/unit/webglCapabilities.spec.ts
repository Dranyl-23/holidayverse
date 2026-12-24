import { describe, expect, it, vi } from 'vitest';
import { probeWebGLCapabilities } from '@/world/core/webglCapabilities';

describe('probeWebGLCapabilities', () => {
  it('gracefully reports fallback mode when WebGL context is unavailable', () => {
    const fakeDoc = {
      createElement: vi.fn(() => ({
        getContext: vi.fn(() => null),
      })),
    } as unknown as Document;

    const report = probeWebGLCapabilities(fakeDoc);
    expect(report.supported).toBe(false);
    expect(report.version).toBe('none');
    expect(report.recommendedPreset).toBe('low');
    expect(report.reason).toBeTruthy();
  });

  it('detects WebGL2 capability and cleans up the probe context', () => {
    const loseContext = vi.fn();
    const fakeGl = {
      MAX_TEXTURE_SIZE: 0x0d33,
      RENDERER: 0x1f01,
      getParameter: vi.fn((param: number) => (param === 0x0d33 ? 8192 : 'ANGLE Metal Renderer')),
      getExtension: vi.fn((name: string) => {
        if (name === 'WEBGL_lose_context') return { loseContext };
        return null;
      }),
    };

    const fakeDoc = {
      createElement: vi.fn(() => ({
        getContext: vi.fn((ctxType: string) => (ctxType === 'webgl2' ? fakeGl : null)),
      })),
    } as unknown as Document;

    const report = probeWebGLCapabilities(fakeDoc);
    expect(report.supported).toBe(true);
    expect(report.version).toBe('webgl2');
    expect(report.maxTextureSize).toBe(8192);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });
});
