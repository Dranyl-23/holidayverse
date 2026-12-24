import type { DestinationId, InteractableContract, InteractionContext } from '@/contracts';
import type { CameraFocusPose } from '@/world/core/CameraManager';
import { VILLAGE_LANDMARKS } from './villageTopology';

export interface ActiveInspectionCard {
  readonly id: string;
  readonly kind: 'landmark' | 'signpost';
  readonly destinationId?: DestinationId;
  readonly title: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly phaseNote: string;
  readonly directions?: readonly string[];
}

export interface VillageInteractableHooks {
  readonly focusCamera: (pose: CameraFocusPose) => Promise<void>;
  readonly restoreCamera: () => Promise<void>;
  readonly openInspectionCard: (card: ActiveInspectionCard, onDismiss: () => void) => void;
  readonly closeInspectionCard: () => void;
  readonly enterLetterHouse: () => Promise<void>;
}

const SIGNPOST_SPOTS: ReadonlyArray<{
  id: string;
  label: string;
  position: { x: number; y: number; z: number };
  directions: readonly string[];
}> = [
  {
    id: 'signpost-north',
    label: 'North Village Signpost',
    position: { x: 0, y: 0, z: -10.5 },
    directions: [
      'Straight Ahead (North): The Letter House — Letters You Needed',
      'North-East Ridge: New Year’s Observatory (Asia/Manila Countdown)',
      'West Path: The Cozy Cabin · East Path: Mystery Gift Workshop',
    ],
  },
  {
    id: 'signpost-east',
    label: 'East Village Signpost',
    position: { x: 9.5, y: 0, z: -5.5 },
    directions: [
      'East: Mystery Gift Workshop — Curated Seasonal Surprises',
      'North-East: New Year’s Observatory · South-East: Kindness Square',
    ],
  },
  {
    id: 'signpost-west',
    label: 'West Village Signpost',
    position: { x: -9.5, y: 0, z: -5.5 },
    directions: [
      'West: The Cozy Cabin — Hearth & Winter Soundscape',
      'North: The Letter House · South-West: The Wishing Garden',
    ],
  },
  {
    id: 'signpost-south',
    label: 'South Village Signpost',
    position: { x: 0, y: 0, z: 10.5 },
    directions: [
      'South: Memory Lane — 2026 Recap & Private Time Capsules',
      'South-West: The Wishing Garden · South-East: Kindness Square',
      'North: Central Christmas Tree & The Letter House',
    ],
  },
];

function getPhaseNote(id: DestinationId): string {
  switch (id) {
    case 'christmas-village':
      return 'Central Christmas Village Plaza is live for third-person exploration across desktop and mobile.';
    case 'letter-house':
      return 'Step inside The Letter House to unseal a curated letter from Letters You Needed.';
    case 'new-years-observatory':
      return 'Authoritative Philippine-time (Asia/Manila) countdown, fireworks, and resolutions arrive in Phase 5A.';
    case 'cozy-cabin':
      return 'Hearth interior and customizable ambient audio mixer arrive in Phase 5B.';
    case 'gift-workshop':
      return 'Curated mystery gift draws and reveal animations arrive in Phase 5C.';
    case 'wishing-garden':
      return 'Private/public wish submission, moderation queue, and glowing stars arrive in Phase 5D.';
    case 'kindness-square':
      return 'Gratitude wall, kindness chains, reporting, and pagination arrive in Phase 5E.';
    case 'memory-lane':
      return '2026 recap gallery, sanitized photo uploads, and private time capsules arrive in Phase 5F.';
  }
}

function runCardInteraction(
  ctx: InteractionContext,
  pose: CameraFocusPose,
  card: ActiveInspectionCard,
  hooks: VillageInteractableHooks,
): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      hooks.closeInspectionCard();
      void hooks.restoreCamera().finally(resolve);
    };

    ctx.signal.addEventListener('abort', finish, { once: true });

    void hooks
      .focusCamera(pose)
      .then(() => {
        if (ctx.signal.aborted || settled) {
          finish();
          return;
        }
        hooks.openInspectionCard(card, finish);
      })
      .catch(() => {
        finish();
      });
  });
}

export function createVillageInteractables(
  hooks: VillageInteractableHooks,
): InteractableContract[] {
  const items: InteractableContract[] = [];

  for (const landmark of VILLAGE_LANDMARKS) {
    if (landmark.id === 'christmas-village') {
      items.push({
        id: 'interactable-central-tree',
        type: 'destination-portal',
        position: { x: 0, y: 0, z: 4.5 },
        enterRadius: 3.6,
        exitRadius: 4.4,
        priority: 1,
        promptLabel: 'Christmas Village Tree',
        actionHint: 'Admire Central Tree',
        isAvailable: () => true,
        onActivate: (ctx) =>
          runCardInteraction(
            ctx,
            {
              position: { x: 8.5, y: 5.5, z: 12.5 },
              lookAt: { x: 0, y: 5.2, z: 0 },
            },
            {
              id: 'interactable-central-tree',
              kind: 'landmark',
              destinationId: landmark.id,
              title: landmark.name,
              eyebrow: 'CENTRAL HUB · LIVE IN PHASE 3',
              description: landmark.tagline,
              phaseNote: getPhaseNote(landmark.id),
            },
            hooks,
          ),
        onCleanup: () => {
          hooks.closeInspectionCard();
        },
      });
      continue;
    }

    const portalId = `portal-${landmark.id}`;
    if (landmark.id === 'letter-house') {
      items.push({
        id: portalId,
        type: 'destination-portal',
        position: landmark.entrancePosition,
        enterRadius: 3.8,
        exitRadius: 4.6,
        priority: 3,
        promptLabel: landmark.name,
        actionHint: 'Enter The Letter House',
        isAvailable: () => true,
        onActivate: async () => {
          await hooks.enterLetterHouse();
        },
      });
      continue;
    }

    items.push({
      id: portalId,
      type: 'destination-portal',
      position: landmark.entrancePosition,
      enterRadius: 3.8,
      exitRadius: 4.6,
      priority: 2,
      promptLabel: landmark.name,
      actionHint: `Inspect ${landmark.shortLabel}`,
      isAvailable: () => true,
      onActivate: (ctx) =>
        runCardInteraction(
          ctx,
          {
            position: {
              x: landmark.position.x + landmark.cameraFocusOffset.x * 0.72,
              y: landmark.position.y + landmark.cameraFocusOffset.y * 0.75,
              z: landmark.position.z + landmark.cameraFocusOffset.z * 0.72,
            },
            lookAt: {
              x: landmark.position.x,
              y: landmark.position.y + 2.4,
              z: landmark.position.z,
            },
          },
          {
            id: portalId,
            kind: 'landmark',
            destinationId: landmark.id,
            title: landmark.name,
            eyebrow: 'VILLAGE DESTINATION · UPCOMING INTERIOR',
            description: landmark.tagline,
            phaseNote: getPhaseNote(landmark.id),
          },
          hooks,
        ),
      onCleanup: () => {
        hooks.closeInspectionCard();
      },
    });
  }

  for (const sign of SIGNPOST_SPOTS) {
    items.push({
      id: sign.id,
      type: 'signpost',
      position: sign.position,
      enterRadius: 2.8,
      exitRadius: 3.4,
      priority: 1,
      promptLabel: sign.label,
      actionHint: 'Read Directions',
      isAvailable: () => true,
      onActivate: (ctx) =>
        runCardInteraction(
          ctx,
          {
            position: {
              x: sign.position.x + 2.4,
              y: 2.3,
              z: sign.position.z + 3.4,
            },
            lookAt: {
              x: sign.position.x,
              y: 1.9,
              z: sign.position.z,
            },
          },
          {
            id: sign.id,
            kind: 'signpost',
            title: sign.label,
            eyebrow: 'VILLAGE WAYFINDING',
            description: 'Follow the lantern-lit cobblestone paths from the central plaza:',
            phaseNote: 'Tip: You can walk manually with WASD/joystick or jump to any landmark entrance from the bottom bar.',
            directions: sign.directions,
          },
          hooks,
        ),
      onCleanup: () => {
        hooks.closeInspectionCard();
      },
    });
  }

  return items;
}
