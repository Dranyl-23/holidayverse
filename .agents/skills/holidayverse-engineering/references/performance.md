# Performance Engineering Reference

## Asset pipeline

- Compress GLB geometry.
- Use texture compression where supported.
- Reuse materials.
- Instance repeated props.
- Lazy-load destination scenes.
- Preload only assets needed for the next likely interaction.
- Provide loading progress and recoverable asset errors.

## Runtime

- One controlled render loop.
- Pause/reduce work when hidden.
- Cap device pixel ratio.
- Bound particle counts.
- Limit real-time lights and shadows.
- Use baked lighting for static content.
- Dispose resources on unload.
- Avoid unnecessary Vue reactivity around high-frequency 3D transforms.

## Quality settings

Provide Low, Medium, and High presets. Adapt resolution, shadows, particles, view distance, and post-processing. Let visitors change settings.

## Measurement

Record and compare frame time, asset load time, draw calls, memory trends, and interaction responsiveness on representative desktop and mobile devices. Targets are not claims until measured.
