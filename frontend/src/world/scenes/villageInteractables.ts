import type { DestinationId, InteractableContract, InteractionContext } from '@/contracts';
import type { CameraFocusPose } from '@/world/core/CameraManager';
import { PLAZA_BENCHES, VILLAGE_LANDMARKS, type PlazaBenchSpec } from './villageTopology';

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
  readonly openDestinationExperience: (id: DestinationId, onDismiss: () => void) => void;
  readonly closeDestinationExperience: () => void;
  readonly sitOnBench: (bench: PlazaBenchSpec) => void;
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
    position: { x: -3.3, y: 0, z: -10.0 },
    directions: [
      'Straight Ahead (North): The Letter House — Letters You Needed',
      'North-East Ridge: New Year’s Observatory (Asia/Manila Countdown)',
      'West Path: The Cozy Cabin · East Path: Mystery Gift Workshop',
    ],
  },
  {
    id: 'signpost-east',
    label: 'East Village Signpost',
    position: { x: 9.8, y: 0, z: -3.4 },
    directions: [
      'East: Mystery Gift Workshop — Curated Seasonal Surprises',
      'North-East: New Year’s Observatory · South-East: Kindness Square',
    ],
  },
  {
    id: 'signpost-west',
    label: 'West Village Signpost',
    position: { x: -9.8, y: 0, z: -3.4 },
    directions: [
      'West: The Cozy Cabin — Hearth & Winter Soundscape',
      'North: The Letter House · South-West: The Wishing Garden',
    ],
  },
  {
    id: 'signpost-south',
    label: 'South Village Signpost',
    position: { x: 3.3, y: 0, z: 10.0 },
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
      return 'Central Christmas Village Plaza connects all eight interactive holiday destinations across desktop and mobile.';
    case 'letter-house':
      return 'Step inside The Letter House to unseal a comforting letter or write a custom letter for someone who needs it.';
    case 'new-years-observatory':
      return 'Authoritative Philippine-time (Asia/Manila) countdown to 2027, celebration fireworks, and New Year resolutions.';
    case 'cozy-cabin':
      return 'Live fireside hangout lounge to gather with other visitors, share cozy reactions, chat, and mix winter sounds.';
    case 'gift-workshop':
      return 'Draw curated seasonal surprises across themed gift categories with smart repeat avoidance.';
    case 'wishing-garden':
      return 'Share anonymous wishes with private vault access tokens or moderated public stars.';
    case 'kindness-square':
      return 'Read and share gratitude notes, extend kindness chains, and report unsafe content.';
    case 'memory-lane':
      return 'Explore the 2026 recap gallery and seal private time-locked New Year time capsules.';
  }
}

const DESTINATION_ACTION_HINTS: Partial<Record<DestinationId, string>> = {
  'new-years-observatory': 'Open New Year’s Observatory',
  'cozy-cabin': 'Hang Out in Cozy Cabin',
  'gift-workshop': 'Unwrap a Mystery Gift',
  'wishing-garden': 'Enter The Wishing Garden',
  'kindness-square': 'Visit Kindness Square',
  'memory-lane': 'Walk Memory Lane',
};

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

function runDestinationExperience(
  ctx: InteractionContext,
  pose: CameraFocusPose,
  destinationId: DestinationId,
  hooks: VillageInteractableHooks,
): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      hooks.closeDestinationExperience();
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
        hooks.openDestinationExperience(destinationId, finish);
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
              eyebrow: 'CENTRAL HUB · ALL 8 DESTINATIONS OPEN',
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
      actionHint: DESTINATION_ACTION_HINTS[landmark.id] ?? `Enter ${landmark.shortLabel}`,
      isAvailable: () => true,
      onActivate: (ctx) =>
        runDestinationExperience(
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
          landmark.id,
          hooks,
        ),
      onCleanup: () => {
        hooks.closeDestinationExperience();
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

  for (const bench of PLAZA_BENCHES) {
    items.push({
      id: bench.id,
      type: 'bench',
      position: bench.standPosition,
      enterRadius: 2.2,
      exitRadius: 2.8,
      priority: 2,
      promptLabel: bench.label,
      actionHint: 'Sit on Bench',
      isAvailable: () => true,
      onActivate: async () => {
        hooks.sitOnBench(bench);
      },
    });
  }

  return items;
}
