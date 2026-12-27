<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Models\CabinMessage;
use App\Models\CabinPresence;
use App\Services\ContentSafetyService;
use App\Services\SubmitterHashService;
use App\Services\WorldConfigService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CabinLoungeController extends Controller
{
    private const REACTION_COPY = [
        'fire' => 'stoked the cozy fireplace',
        'cocoa' => 'poured warm hot cocoa for the cabin',
        'wave' => 'waved hello to everyone by the fire',
        'snow' => 'shared a snowy holiday cheer',
        'sparkle' => 'lit a warm festive lantern glow',
    ];

    public function index(Request $request): JsonResponse
    {
        // Prune stale presences older than 2 minutes cleanly
        CabinPresence::query()->where('last_seen_at', '<', now()->subSeconds(120))->delete();

        $callerToken = trim((string) $request->query('session_token', ''));

        $guests = CabinPresence::query()
            ->active()
            ->orderByDesc('last_seen_at')
            ->limit(40)
            ->get()
            ->map(fn (CabinPresence $p): array => [
                'display_name' => $p->display_name,
                'mood' => $p->mood,
                'seat' => $p->seat,
                'is_self' => $callerToken !== '' && hash_equals($p->session_token, $callerToken),
            ])
            ->values()
            ->all();

        $messages = CabinMessage::query()
            ->approved()
            ->latest('created_at')
            ->limit(40)
            ->get()
            ->reverse()
            ->map(fn (CabinMessage $m): array => [
                'public_id' => $m->public_id,
                'display_name' => $m->display_name,
                'kind' => $m->kind,
                'body' => $m->body,
                'reaction_key' => $m->reaction_key,
                'created_at' => $m->created_at?->toIso8601String() ?? '',
            ])
            ->values()
            ->all();

        $response = ApiResponse::success([
            'active_count' => count($guests),
            'guests' => $guests,
            'messages' => $messages,
        ]);
        $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate');

        return $response;
    }

    public function heartbeat(Request $request, SubmitterHashService $hasher): JsonResponse
    {
        $validated = $request->validate([
            'session_token' => ['required', 'string', 'min:12', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            'display_name' => ['required', 'string', 'min:1', 'max:32'],
            'mood' => ['required', 'in:fireplace,cocoa,snow,music,reading'],
            'seat' => ['required', 'in:hearth,sofa,window,bookshelf'],
        ]);

        $cleanName = $hasher->sanitizePlainText((string) $validated['display_name']);
        if ($cleanName === '') {
            $cleanName = 'Cozy Traveler';
        }

        $presence = CabinPresence::query()->updateOrCreate(
            ['session_token' => (string) $validated['session_token']],
            [
                'display_name' => mb_substr($cleanName, 0, 32),
                'mood' => (string) $validated['mood'],
                'seat' => (string) $validated['seat'],
                'last_seen_at' => now(),
            ],
        );

        $activeCount = CabinPresence::query()->active()->count();

        return ApiResponse::success([
            'active_count' => $activeCount,
            'display_name' => $presence->display_name,
            'mood' => $presence->mood,
            'seat' => $presence->seat,
        ]);
    }

    public function leave(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'session_token' => ['required', 'string', 'min:12', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
        ]);

        CabinPresence::query()->where('session_token', (string) $validated['session_token'])->delete();

        return ApiResponse::success(['left' => true]);
    }

    public function storeMessage(
        Request $request,
        SubmitterHashService $hasher,
        ContentSafetyService $safety,
        WorldConfigService $worldConfigService,
    ): JsonResponse {
        $config = $worldConfigService->getPublicConfig();
        if (! (bool) ($config['features']['submissions_enabled'] ?? true)) {
            return ApiResponse::error('SUBMISSIONS_PAUSED', 'Cabin hangout chat is temporarily paused.', 503);
        }

        $validated = $request->validate([
            'session_token' => ['required', 'string', 'min:12', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            'display_name' => ['required', 'string', 'min:1', 'max:32'],
            'kind' => ['required', 'in:chat,reaction'],
            'body' => ['nullable', 'string', 'max:240'],
            'reaction_key' => ['nullable', 'in:fire,cocoa,wave,snow,sparkle'],
        ]);

        $rawName = (string) $validated['display_name'];
        $cleanName = $hasher->sanitizePlainText($rawName);
        if ($cleanName === '') {
            $cleanName = 'Cozy Traveler';
        }
        $cleanName = mb_substr($cleanName, 0, 32);

        $kind = (string) $validated['kind'];
        $reactionKey = isset($validated['reaction_key']) && is_string($validated['reaction_key'])
            ? $validated['reaction_key']
            : null;

        if ($kind === 'reaction') {
            if ($reactionKey === null || ! isset(self::REACTION_COPY[$reactionKey])) {
                return ApiResponse::error('VALIDATION_ERROR', 'Choose a valid fireplace reaction.', 422);
            }
            $rawBody = self::REACTION_COPY[$reactionKey];
            $cleanBody = $rawBody;
        } else {
            $rawBody = isset($validated['body']) && is_string($validated['body']) ? $validated['body'] : '';
            $cleanBody = $hasher->sanitizePlainText($rawBody);
            if (mb_strlen($cleanBody) < 1) {
                return ApiResponse::error('VALIDATION_ERROR', 'Please type a message to share with the cabin.', 422);
            }
        }

        $autoApprove = $safety->isSafeForAutoPublish($rawBody, $rawName);
        $status = $autoApprove ? ModerationStatus::Approved : ModerationStatus::Pending;

        // Refresh guest presence smoothly whenever they chat or react
        CabinPresence::query()->updateOrCreate(
            ['session_token' => (string) $validated['session_token']],
            [
                'display_name' => $cleanName,
                'last_seen_at' => now(),
            ],
        );

        $msg = CabinMessage::query()->create([
            'session_token' => (string) $validated['session_token'],
            'display_name' => $cleanName,
            'kind' => $kind,
            'body' => $cleanBody,
            'reaction_key' => $reactionKey,
            'moderation_status' => $status->value,
            'moderated_at' => $autoApprove ? now() : null,
            'submitter_hash' => $hasher->hashForRequest($request),
        ]);

        return ApiResponse::success([
            'public_id' => $msg->public_id,
            'display_name' => $msg->display_name,
            'kind' => $msg->kind,
            'body' => $msg->body,
            'reaction_key' => $msg->reaction_key,
            'moderation_status' => $status->value,
            'created_at' => $msg->created_at?->toIso8601String() ?? '',
        ], [], 201);
    }
}
