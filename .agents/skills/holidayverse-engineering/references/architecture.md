# System Architecture Reference

## Runtime boundaries

- Vue owns application routing, overlays, settings, and UI state.
- Three.js owns rendering, scene graph, camera, and visual world state.
- Rapier owns physical simulation when needed.
- Laravel owns durable business rules, published content, submissions, moderation, and admin operations.
- MySQL owns persistent records.
- Browser storage may hold non-sensitive preferences and anonymous local favorites.

## Suggested frontend layout

```text
src/
  app/
    router/
    stores/
  world/
    core/
    player/
    physics/
    interaction/
    environment/
    scenes/
    controls/
  features/
    letters/
    gifts/
    wishes/
    kindness/
    memories/
    celebrations/
  components/
  services/
  styles/
```

## Suggested backend domains

```text
app/
  Http/
    Controllers/Api/
    Requests/
    Resources/
  Models/
  Policies/
  Services/
  Jobs/
  Actions/
```

Organize by domain where the existing Laravel project supports it. Avoid introducing a modularity package solely for folder aesthetics.

## Key contracts

Define TypeScript interfaces for:
- Scene lifecycle
- Interactable objects
- Player input
- World configuration
- API response envelopes
- Published letter data
- Public submissions

Keep contracts in shared, version-controlled locations. API changes must be coordinated with frontend consumers.

## Architectural decisions

Before adopting a dependency, document:
- Problem being solved
- Alternatives considered
- Bundle/runtime impact
- Maintenance status
- Security implications
- Why the existing stack is insufficient
