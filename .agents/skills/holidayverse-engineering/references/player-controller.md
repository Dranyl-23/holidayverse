# Player Controller Reference

## Responsibilities

The controller translates keyboard or touch input into desired movement. Physics resolves movement and collision. Animation reflects the resulting movement state. Camera follows the player independently.

## Input abstraction

Normalize desktop and mobile inputs into a common input structure, for example:
- moveX
- moveY
- lookX
- lookY
- jumpPressed
- interactPressed
- pausePressed

Do not let scene-specific code directly inspect raw keyboard events.

## Movement

- Use delta-time-aware movement.
- Define walk and optional run speeds.
- Apply acceleration and deceleration.
- Rotate toward movement direction smoothly.
- Prevent movement while modal or cinematic interaction locks control.
- Handle focus loss and key release to avoid stuck movement.

## Camera

- Follow a target offset.
- Smooth position and rotation.
- Use collision checks or camera obstruction handling.
- Clamp pitch and rotation.
- Restore a known camera state after transitions.
- Do not let camera movement conflict with UI gestures on mobile.

## Physics

Use stable collision shapes and a fixed or controlled physics timestep. Keep visual transforms synchronized with physics results. Test slopes, stairs, boundaries, and narrow paths.

## Acceptance tests

- Character stops when input ends.
- Movement speed is consistent at different frame rates.
- Character cannot pass through buildings.
- Camera does not enter walls.
- Focus loss does not leave movement stuck.
- Mobile joystick and camera gestures work without blocking UI controls.
