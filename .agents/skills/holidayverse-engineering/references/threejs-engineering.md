# Three.js Engineering Reference

## Renderer lifecycle

Create one renderer for the active world. Configure pixel ratio with a sensible cap, resize handling, color space, tone mapping, and output settings consistently. Avoid creating renderers per component.

## Render loop

Use one controlled animation loop. Update input, physics, world systems, animation mixers, and rendering in a predictable order. Use delta time and clamp unusually large deltas after tab suspension. Pause or reduce work when the document is hidden.

## Resource ownership

Every loaded geometry, material, texture, render target, audio node, event listener, and GPU resource needs a clear owner and disposal path. Scene unload must not leave retained references.

## Assets

- Prefer optimized GLB/glTF.
- Compress geometry and textures appropriately.
- Reuse materials and geometries.
- Use instancing for repeated props.
- Use LOD for distant details where beneficial.
- Avoid loading every destination at startup.
- Track asset loading and report failures.
- Validate asset licensing and attribution requirements.

## Lighting

Use baked lighting for static environments where possible. Reserve real-time shadows for important objects. Profile shadow map sizes, light counts, transparency, and overdraw.

## Scene organization

Separate environment, interactive objects, collision proxies, audio emitters, and decorative effects. Do not use detailed render meshes as expensive physics colliders when simple proxies suffice.

## Performance review

Measure:
- Frame time
- Draw calls
- Triangle count
- Texture memory
- JS heap growth
- GPU memory symptoms
- Scene load time
- Interaction latency

Do not optimize based only on visual intuition.
