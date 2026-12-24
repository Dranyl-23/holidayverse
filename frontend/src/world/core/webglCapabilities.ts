import type { QualityPreset } from '@/contracts';

export interface WebGLCapabilityReport {
  supported: boolean;
  version: 'webgl2' | 'webgl1' | 'none';
  renderer: string | null;
  maxTextureSize: number;
  recommendedPreset: QualityPreset;
  reason?: string;
}

export function probeWebGLCapabilities(doc: Document = document): WebGLCapabilityReport {
  try {
    const canvas = doc.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'default',
    });

    const gl: WebGLRenderingContext | WebGL2RenderingContext | null =
      gl2 ??
      canvas.getContext('webgl', {
        failIfMajorPerformanceCaveat: false,
      });

    if (!gl) {
      return {
        supported: false,
        version: 'none',
        renderer: null,
        maxTextureSize: 0,
        recommendedPreset: 'low',
        reason: 'WebGL context could not be initialized on this browser or device.',
      };
    }

    const version: 'webgl2' | 'webgl1' = gl2 ? 'webgl2' : 'webgl1';
    const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER) ?? '');

    const loseContext = gl.getExtension('WEBGL_lose_context');
    loseContext?.loseContext();

    const isMobileLike =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);

    const isSoftwareRenderer = /swiftshader|llvmpipe|software|microsoft basic render/i.test(
      renderer,
    );

    let recommendedPreset: QualityPreset = 'high';
    if (isSoftwareRenderer || maxTextureSize < 4096 || version === 'webgl1') {
      recommendedPreset = 'low';
    } else if (isMobileLike) {
      recommendedPreset = 'medium';
    }

    return {
      supported: true,
      version,
      renderer: renderer || null,
      maxTextureSize,
      recommendedPreset,
    };
  } catch (err) {
    return {
      supported: false,
      version: 'none',
      renderer: null,
      maxTextureSize: 0,
      recommendedPreset: 'low',
      reason: err instanceof Error ? err.message : 'Unexpected error probing WebGL.',
    };
  }
}
