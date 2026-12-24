# Interaction System Reference

## Interactable contract

Each object should expose a stable ID, type, eligibility state, detection radius or target rule, prompt metadata, activation handler, and cleanup behavior.

## Detection

Use proximity, raycasting, or a deliberate combination. Select the nearest eligible object and avoid prompt flicker with small enter/exit hysteresis where necessary.

## Activation

- Debounce input.
- Prevent duplicate activation.
- Check object availability.
- Lock conflicting interactions.
- Provide a cancellation path.
- Restore player control after completion.
- Log actionable failures without exposing sensitive details.

## UI

Prompts must work with keyboard, mouse, and touch. Provide a clear interaction label and accessible equivalent. Do not make tiny 3D hotspots the only way to activate an experience.

## Testing

Test overlapping interaction radii, unavailable objects, rapid repeated input, scene unload during interaction, failed API requests, and cancellation.
