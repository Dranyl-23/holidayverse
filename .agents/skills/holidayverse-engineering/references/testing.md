# Testing Strategy Reference

## Test pyramid

1. Unit tests for pure business rules and utilities.
2. Integration tests for API, database, authorization, and workflows.
3. End-to-end tests for visitor journeys.
4. Manual device testing for 3D controls, visual quality, and performance.

## Required journeys

- First visit → enter world → explore plaza.
- Walk to Letter House → open envelope → read → save/copy/share → close.
- Submit a wish → moderation → public display only after approval.
- Submit gratitude → report content → moderator action.
- Mobile movement and camera control.
- Admin login → manage letter → publish → verify public result.

## Regression

Run type checks, lint, unit/integration tests, production build, browser console review, API checks, and responsive checks before release.

Do not delete or weaken tests simply to make a build pass. Record known failures and their impact.
