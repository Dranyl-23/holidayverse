---
name: holidayverse-engineering
description: Senior-level engineering skill for designing, developing, testing, securing, optimizing, and deploying HolidayVerse 2026, an explorable 3D Christmas and New Year digital world built with Vue 3, TypeScript, Three.js, GSAP, Rapier, Laravel, and MySQL.
---

# HolidayVerse 2026 — Complete Engineering Skill

Version: 1.0.0  
Engineering level: Senior / Production Engineering  
Product type: Public, explorable 3D web application

## Purpose

This is the mandatory engineering standard for every agent working on HolidayVerse 2026. Agents must inspect before changing, plan before implementing, verify before reporting completion, and preserve working functionality.

HolidayVerse is not a conventional seasonal landing page. It is a public interactive digital world where visitors explore a magical Christmas village, open heartfelt letters, discover surprises, leave wishes, share kindness, preserve memories, and celebrate the New Year.

Product principles:
- Emotion first; make every major feature meaningful.
- Public exploration without mandatory registration.
- Mobile and desktop are first-class platforms.
- Immersive visuals must not compromise performance, accessibility, privacy, or reliability.
- Curated content must be sincere, reviewed, and maintainable.
- No feature is complete merely because its interface looks finished.

## Approved technology baseline

Frontend:
- Vue 3, TypeScript, Vite, Pinia, Vue Router
- Three.js for 3D rendering
- GSAP for cinematic and interface animation
- Rapier 3D for physics where needed

Backend:
- Laravel, PHP, MySQL, REST API
- Redis only where justified for caching, queues, or rate limiting

Assets and infrastructure:
- GLB/glTF models, optimized textures, Draco/Meshopt and KTX2 where appropriate
- HTTPS, Nginx, VPS deployment, backups, logging, monitoring

Do not replace the approved stack or introduce another major framework without documenting the reason and receiving project-lead approval. Vue is the application framework; do not use React Three Fiber in this Vue project.

## Product scope

Eight destinations:
1. Christmas Village — central plaza and navigation hub.
2. The Letter House — Letters You Needed.
3. Mystery Gift Workshop — random curated surprises.
4. The Wishing Garden — private and public wishes.
5. Kindness Square — gratitude wall and kindness messages.
6. The Cozy Cabin — fireplace, ambience, and relaxation.
7. Memory Lane — 2026 memories and time capsule.
8. New Year's Observatory — Philippine-time countdown and celebration.

The initial playable release must include a complete central village, a fully functional Letter House, and working entry points or meaningful initial interactions for the other destinations. Do not misrepresent unfinished interiors as complete.

## Non-negotiable engineering principles

1. Inspect the repository, dependencies, existing behavior, and tests before changing code.
2. Define module boundaries and interfaces before parallel work.
3. Separate 3D rendering, world state, player state, application state, business logic, API access, and UI.
4. Use strict TypeScript types and validate API responses.
5. Prefer small, reusable, understandable modules.
6. Preserve existing working behavior; avoid destructive rewrites.
7. Use server-side validation and authorization for all persistent or privileged operations.
8. Dispose Three.js resources and event listeners correctly.
9. Test real interactions, not only screenshots or static builds.
10. Report blockers, assumptions, limitations, and unverified behavior honestly.

## 3D world requirements

Build a third-person explorable environment with:
- Central plaza, eight destination landmarks, connected paths, boundaries, and signposts.
- Third-person follow camera with controlled rotation and collision-aware placement.
- Character movement, acceleration/deceleration, rotation, ground detection, collision, and idle/walk/run/interaction animations.
- Desktop keyboard and mouse controls.
- Mobile virtual joystick, touch camera control, and contextual interaction button.
- Snow, lighting, fog, ambient effects, and audio as modular systems.
- Loading, pause, resume, scene entry, scene exit, and disposal lifecycle.

Desktop controls baseline:
- WASD / arrow keys: movement
- Mouse: camera rotation
- E: interact
- Space: jump, if enabled
- Escape: pause/settings

Movement must be frame-rate independent. Prevent camera clipping, wall traversal, uncontrolled rotation, stuck interactions, and scene-transition state loss.

## World architecture

Keep shared systems centralized:
- WorldManager
- SceneManager
- CameraManager
- AssetManager
- PlayerController
- PhysicsManager
- InteractionManager
- AudioManager
- EnvironmentManager

Scenes must reuse these systems rather than creating duplicate render loops, cameras, or controllers. Lazy-load destination assets. Dispose geometry, materials, textures, render targets, audio, event listeners, and other owned resources when scenes unload.

Use one controlled render loop. Pause or reduce rendering when the page is hidden or the world is inactive.

## Interaction contract

Every interactive object must define:
- Unique interaction ID
- Interaction type
- Interaction radius or detection rule
- Availability state
- Contextual prompt
- Trigger behavior
- Exit/cleanup behavior
- Error recovery

Flow:
1. Detect nearby eligible object.
2. Select the nearest valid interaction.
3. Show a contextual prompt.
4. Receive keyboard or touch input.
5. Validate availability.
6. Execute the action once.
7. Handle success, failure, and cancellation.
8. Restore a valid world state.

Prevent duplicate triggers and simultaneous conflicting interactions.

## Letters You Needed — centerpiece

This feature has the highest product and quality priority.

The Letter House is a real destination in the 3D village. Visitors approach a letter table; the camera transitions to a readable close-up; the envelope opens; a carefully designed 2D overlay presents the letter. Do not render long text directly onto a 3D surface.

Categories:
- For the Tired
- For the Lonely
- For the Dreamers
- For the Overthinkers
- For the Strong Ones
- New Beginnings
- Christmas Greetings
- Love and Appreciation

Messages must be curated, edited, and reviewed. Do not generate arbitrary emotional or psychological claims at runtime.

Letter state machine:
IDLE → SELECTED → OPENING → REVEALING → READING → ACTIONS → CLOSING → IDLE

Every state must support safe exit or recovery. Progressive text reveal must use natural pacing, avoid clipping, support immediate full-text reading, and respect reduced-motion preferences.

Actions:
- Save locally
- Copy
- Share a public letter card/link
- Read another
- Close

Random selection must use published content, support category filters, avoid immediate repeats, and provide a fallback when a category has no eligible messages. Do not rely solely on client-side random selection for content eligibility.

## Other destination requirements

### Mystery Gift Workshop
Curated gift categories, reveal animations, availability controls, and sensible duplicate avoidance.

### Wishing Garden
Anonymous submissions, explicit public/private visibility, server-side validation, moderation before public display, rate limiting, and glowing-star visualization for approved public wishes.

### Kindness Square
Gratitude wall, appreciation messages, kindness chain, reporting, moderation, spam protection, and pagination.

### Cozy Cabin
Fireplace animation, optional ambient audio, explicit sound controls, and reduced-motion support. Never autoplay sound unexpectedly.

### Memory Lane
2026 recap, photo experiences, digital scrapbook, and time capsule. Validate uploads and keep private content private.

### New Year's Observatory
Countdown to January 1, 2027 using an authoritative timestamp and Philippine time (Asia/Manila / UTC+8). Include fireworks, welcome experience, and resolutions. Do not trust the visitor's device clock as the sole time source.

## Frontend architecture

Recommended organization:
- app/: router, stores, app bootstrap
- world/core/: world, scene, camera, asset lifecycle
- world/player/: controller, physics, animation
- world/interaction/: interaction contracts and prompts
- world/environment/: snow, lighting, weather, audio
- world/scenes/: destination scenes
- world/controls/: desktop and mobile controls
- features/: letters, gifts, wishes, kindness, memories, celebrations
- components/: reusable UI
- services/: API clients and adapters
- styles/: tokens and global styles

Keep business rules out of Three.js scene classes. Keep rendering concerns out of Laravel service logic. Define typed interfaces between modules.

## Backend architecture

Laravel owns durable content, business rules, moderation, and administrative operations. Suggested domains:
- World configuration
- Letters and categories
- Gifts
- Wishes
- Gratitude and kindness
- Memories and time capsules
- Celebrations
- Moderation and reports
- Analytics
- Administration

Use request validation, authorization policies, service classes where useful, transactions for multi-step operations, pagination, appropriate indexes, consistent API responses, and structured logging.

Never trust client-submitted approval flags, roles, ownership, or privacy settings without server-side authorization and validation.

## Data and privacy

Public access does not mean unrestricted submissions.

Required protections:
- No mandatory visitor registration for exploration.
- Minimize personal data collection.
- Use random anonymous visitor identifiers only where needed.
- Rate-limit public submissions.
- Detect spam and repeated abuse.
- Moderate public user-generated content.
- Validate uploads by type, size, and content; store outside executable paths.
- Keep private wishes and time capsules private at the server authorization layer.
- Avoid exposing sequential identifiers or private records.
- Define retention and deletion policies.
- Record administrative actions in audit logs.

## Security

Follow current OWASP guidance for access control, injection prevention, authentication, file uploads, security configuration, sensitive data, and API protection.

Requirements:
- Admin authentication and role-based authorization.
- Protected administrative API routes.
- CSRF/session protections appropriate to the chosen auth design.
- Secure password hashing.
- Server-side validation and output escaping.
- Rate limiting and abuse controls.
- Secure headers and HTTPS.
- Secrets only in server-side environment configuration.
- Dependency and vulnerability review.
- Backups and tested recovery procedures.

## Performance and accessibility

Targets are engineering goals to validate on real devices:
- Aim for 60 FPS on capable desktop hardware.
- Aim for at least 30 FPS on supported mobile devices.
- Avoid unbounded memory growth.
- Optimize initial load with compressed assets and lazy loading.
- Use instancing for repeated objects, LOD where useful, baked lighting for static geometry, and bounded particle counts.
- Provide Low, Medium, and High graphics presets.
- Provide a usable fallback if WebGL is unavailable.
- Respect prefers-reduced-motion.
- Provide keyboard-accessible controls and readable UI.
- Ensure sufficient contrast, visible focus, clear labels, and touch targets.

Do not claim performance targets are met without profiling evidence.

## UI/UX standards

Visual direction: cinematic, magical, warm, premium, atmospheric, and cohesive.

Avoid generic AI-generated dashboard aesthetics, random gradients, excessive glassmorphism, unnecessary cards, oversized decorative icons, visual clutter, and animation without purpose.

Every screen needs:
- Clear hierarchy
- Responsive layout
- Loading state
- Empty state
- Error state
- Recovery path
- Keyboard/touch support
- Reduced-motion behavior where relevant

A beautiful screenshot is not proof of functional completion.

## Testing requirements

Unit tests:
- Letter selection and exclusions
- Validation and business rules
- State transitions
- Data transformations

Integration tests:
- Frontend/API contracts
- Database operations
- Submission and moderation workflows
- Authorization and privacy

End-to-end tests:
- First visit and world entry
- Player movement and collisions
- Destination navigation
- Letter opening and actions
- Wish submission and moderation
- Mobile controls
- Admin content management

3D verification:
- Camera clipping
- Collision
- Frame-rate-independent movement
- Scene loading and unloading
- Resource disposal
- Interaction detection

Before release, run type checks, linting, automated tests, production builds, browser checks, responsive checks, and security review. Do not delete failing tests to obtain a passing result.

## Agent coordination

Roles:
- Architect: system design, shared contracts, integration decisions
- 3D Engineer: world, camera, player, physics, interaction engine
- Environment Engineer: buildings, models, lighting, weather, animation
- Experience Engineer: letters, gifts, wishes, kindness, UI
- Backend Engineer: Laravel, MySQL, API, moderation, security
- QA/Security Engineer: functional, performance, security, regression testing

Rules:
1. Assign file and module ownership.
2. Agree on interfaces before parallel implementation.
3. Do not edit another agent's owned files without coordination.
4. Communicate dependency and contract changes.
5. Integrate through reviewed interfaces.
6. Record blockers and decisions.
7. Verify the integrated system, not just isolated modules.

## Mandatory task workflow

### A. Investigation
Inspect files, dependencies, existing behavior, tests, and related modules.

### B. Planning
Define scope, affected files, dependencies, risks, acceptance criteria, and tests.

### C. Implementation
Write modular typed code, preserve behavior, handle errors, and document non-obvious decisions.

### D. Verification
Run tests, type checks, lint, builds, browser interactions, mobile checks, and inspect logs.

### E. Reporting
Report files changed, behavior implemented, commands/tests run, results, limitations, remaining tasks, and security/performance concerns.

## Definition of done

A task is complete only when:
- Requirements are implemented.
- Real behavior is verified.
- Required API integration works.
- Error states are handled.
- Existing functionality remains intact.
- Responsive behavior is checked.
- Tests pass or failures are explicitly documented.
- Documentation is updated.

Mock data is not a substitute for required production integration. A successful build alone does not prove production readiness.

## Deployment

Before deployment:
- Configure production environment and secrets.
- Configure HTTPS and server routing.
- Run migrations safely.
- Build frontend assets.
- Verify storage permissions.
- Configure backups, logs, and monitoring.
- Verify admin access and public workflows.
- Document rollback procedures.

After deployment, test real visitor interactions, APIs, assets, administration, logs, and backup recovery.

## Required documentation

Maintain:
- README.md
- PRODUCT_REQUIREMENTS.md
- SYSTEM_ARCHITECTURE.md
- WORLD_DESIGN_SPECIFICATION.md
- 3D_ENGINEERING_GUIDE.md
- PLAYER_CONTROLLER_SPEC.md
- INTERACTION_SYSTEM_SPEC.md
- LETTERS_ENGINE_SPEC.md
- DATABASE_DESIGN.md
- API_SPECIFICATION.md
- SECURITY_REQUIREMENTS.md
- UI_UX_GUIDELINES.md
- PERFORMANCE_GUIDELINES.md
- TESTING_STRATEGY.md
- DEPLOYMENT_GUIDE.md
- AGENT_COORDINATION.md
- CHANGELOG.md

Documentation must distinguish implemented functionality from planned functionality.

## Final directive

Build HolidayVerse 2026 as a cohesive, fully explorable, immersive, production-quality digital world.

Every destination must have a purpose. Every interaction must work. Every message must feel sincere. Every system must be maintainable. Every visitor must feel welcome.

Prioritize correctness, reliability, security, maintainability, performance, accessibility, and then visual polish.

Build an experience people will remember, not just a website people will visit.
