<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\ContentVisibility;
use App\Enums\ModerationStatus;
use App\Models\CelebrationResolution;
use App\Models\Gift;
use App\Models\KindnessMessage;
use App\Models\Memory;
use App\Models\Wish;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * Curated initial seeders for Phase 5 destinations (Mystery Gift Workshop, Wishing Garden,
 * Kindness Square, Memory Lane, and New Year's Observatory).
 */
final class Phase5DestinationsSeeder extends Seeder
{
    public function run(): void
    {
        $now = CarbonImmutable::parse('2026-12-20T00:00:00+08:00')->setTimezone('UTC');
        $editorialHash = hash('sha256', 'holidayverse-2026-editorial-seed');

        // 1. Mystery Gift Workshop (12 curated gifts across 4 categories)
        $gifts = [
            ['01JFV2026GFT01000000000001', 'keepsakes', 'The Brass Pocket Lantern', 'A gentle reminder that even a small flame pushes back a long winter night.', 'keepsake', ['motif' => 'lantern', 'message' => 'Carry one steady light into every room you enter in 2027.'], 12],
            ['01JFV2026GFT01000000000002', 'keepsakes', 'Evergreen Pine Sprig', 'Fresh cedar and pine wrapped in vermilion ribbon—resilient through every frost.', 'keepsake', ['motif' => 'pine', 'message' => 'Stay rooted in what matters, even when the calendar speeds up.'], 10],
            ['01JFV2026GFT01000000000003', 'keepsakes', 'Frosted Glass Snowglobe', 'Shake softly and watch quiet cream snow settle over the central Christmas tree.', 'keepsake', ['motif' => 'snowglobe', 'message' => 'When thoughts swirl fast, pause and let the snow settle before deciding.'], 10],
            ['01JFV2026GFT02000000000001', 'prompts', 'The Unsent Thank-You', 'A warm holiday prompt to brighten someone else’s evening.', 'prompt', ['action' => 'Send a two-sentence message tonight to someone who made your 2026 lighter without knowing it.'], 12],
            ['01JFV2026GFT02000000000002', 'prompts', 'Ten-Minute Unplugged Pause', 'Gift yourself ten unhurried minutes away from every notification.', 'prompt', ['action' => 'Make a warm mug of tea, coffee, or hot cocoa and look out a window for ten quiet minutes.'], 10],
            ['01JFV2026GFT02000000000003', 'prompts', 'Three Small Wins of 2026', 'Name three quiet victories that never appeared on a resume.', 'prompt', ['action' => 'Write down three ordinary days you handled with grace this year.'], 10],
            ['01JFV2026GFT03000000000001', 'greetings', 'Warm Manila Midnight Toast', 'A cheerful seasonal card from the Philippine-time Observatory.', 'greeting', ['quote' => 'Maligayang Pasko at Manigong Bagong Taon — may your table stay warm and your heart unhurried!'], 12],
            ['01JFV2026GFT03000000000002', 'greetings', 'Peace Across Every Timezone', 'A postcard sent across oceans to friends near and far.', 'greeting', ['quote' => 'No matter how many miles lie between us, we share the same bright December sky.'], 10],
            ['01JFV2026GFT03000000000003', 'greetings', 'The Hearthside Welcome', 'A simple toast to old friendships and new arrivals.', 'greeting', ['quote' => 'May 2027 bring you work you respect, rest you enjoy, and laughter that arrives unexpectedly.'], 10],
            ['01JFV2026GFT04000000000001', 'reflections', 'Leave the Heavy Stones Behind', 'A pocket note for closing the final chapter of 2026.', 'reflection', ['quote' => 'You do not owe the new year perfection—only curiosity, honesty, and kindness toward yourself.'], 11],
            ['01JFV2026GFT04000000000002', 'reflections', 'The Quiet Strength of Showing Up', 'An appreciation token for steady everyday effort.', 'reflection', ['quote' => 'Most good things are built gently, one ordinary afternoon at a time.'], 10],
            ['01JFV2026GFT04000000000003', 'reflections', 'Open Windows for 2027', 'A blessing for unexpected opportunities ahead.', 'reflection', ['quote' => 'Leave a little room in your plans for a good surprise you have not imagined yet.'], 10],
        ];

        foreach ($gifts as [$publicId, $category, $title, $description, $type, $payload, $weight]) {
            Gift::query()->updateOrCreate(
                ['public_id' => $publicId],
                [
                    'category' => $category,
                    'title' => $title,
                    'description' => $description,
                    'payload_type' => $type,
                    'payload' => $payload,
                    'weight' => $weight,
                    'is_active' => true,
                ],
            );
        }

        // 2. Approved Public Starter Wishes (Wishing Garden glowing stars)
        $wishes = [
            ['01JFV2026WSH00000000000001', 'Wishing good health, calm mornings, and long dinners with my family in 2027.', 'Lantern Keeper'],
            ['01JFV2026WSH00000000000002', 'May every quiet dreamer who doubted themselves this year find the courage to start again.', 'Stargazer'],
            ['01JFV2026WSH00000000000003', 'Peace and safe travels home for everyone working far away from the people they love.', 'From Manila'],
            ['01JFV2026WSH00000000000004', 'I wish for slower weekends, honest friendships, and a gentler pace next year.', null],
            ['01JFV2026WSH00000000000005', 'May every tired caregiver receive the same warmth they gave away all year.', 'Winter Friend'],
            ['01JFV2026WSH00000000000006', 'Hoping 2027 brings healing, laughter, and unexpectedly bright mornings.', 'Pine Walker'],
        ];

        foreach ($wishes as [$publicId, $content, $alias]) {
            Wish::query()->updateOrCreate(
                ['public_id' => $publicId],
                [
                    'content' => $content,
                    'display_alias' => $alias,
                    'visibility' => ContentVisibility::Public->value,
                    'moderation_status' => ModerationStatus::Approved->value,
                    'submitter_hash' => $editorialHash,
                    'moderated_at' => $now,
                ],
            );
        }

        // 3. Approved Kindness Square Messages + Kindness Chain
        $rootKindness = KindnessMessage::query()->updateOrCreate(
            ['public_id' => '01JFV2026KND00000000000001'],
            [
                'message_type' => 'gratitude',
                'content' => 'Grateful for the friend who checked in with a short message during my hardest week of 2026—it changed my entire month.',
                'display_alias' => 'Grateful Neighbor',
                'moderation_status' => ModerationStatus::Approved->value,
                'submitter_hash' => $editorialHash,
                'moderated_at' => $now,
            ],
        );

        KindnessMessage::query()->updateOrCreate(
            ['public_id' => '01JFV2026KND00000000000002'],
            [
                'parent_id' => $rootKindness->id,
                'message_type' => 'chain',
                'content' => 'Passing that kindness forward tonight—sending an appreciative text to my mentor before midnight.',
                'display_alias' => 'Chain Link #2',
                'moderation_status' => ModerationStatus::Approved->value,
                'submitter_hash' => $editorialHash,
                'moderated_at' => $now,
            ],
        );

        $moreKindness = [
            ['01JFV2026KND00000000000003', 'appreciation', 'Thank you to every night-shift nurse, driver, baker, and service worker keeping the holidays warm for the rest of us.', 'Night Owl'],
            ['01JFV2026KND00000000000004', 'gratitude', 'Appreciating my quiet desk, warm coffee, and the chance to keep learning new things every single year.', null],
            ['01JFV2026KND00000000000005', 'appreciation', 'To anyone reading this wall: thank you for bringing gentleness into a loud world.', 'HolidayVerse'],
        ];

        foreach ($moreKindness as [$publicId, $type, $content, $alias]) {
            KindnessMessage::query()->updateOrCreate(
                ['public_id' => $publicId],
                [
                    'message_type' => $type,
                    'content' => $content,
                    'display_alias' => $alias,
                    'moderation_status' => ModerationStatus::Approved->value,
                    'submitter_hash' => $editorialHash,
                    'moderated_at' => $now,
                ],
            );
        }

        // 4. Approved Public 2026 Memory Lane Highlights
        $memories = [
            ['01JFV2026MEM00000000000001', 'recap', 'First Rainy Evening Walk in July', 'Sometimes the best memories of a year are completely unplanned—sharing street food under an awning while waiting out a summer downpour.'],
            ['01JFV2026MEM00000000000002', 'scrapbook', 'Finishing a Project I Almost Quit', 'In October I nearly archived a craft I cared deeply about. Showing up for twenty minutes a day carried it across the finish line.'],
            ['01JFV2026MEM00000000000003', 'recap', 'December Lanterns Going Up', 'The exact evening the neighborhood hung up its parols and warm string lights—everything slowed down just enough to breathe.'],
            ['01JFV2026MEM00000000000004', 'scrapbook', 'A Table Full of Old Stories', 'Sitting with family after dinner telling the same stories we have told for ten years and laughing just as hard as the first time.'],
        ];

        foreach ($memories as [$publicId, $type, $title, $body]) {
            Memory::query()->updateOrCreate(
                ['public_id' => $publicId],
                [
                    'entry_type' => $type,
                    'title' => $title,
                    'body' => $body,
                    'visibility' => ContentVisibility::Public->value,
                    'moderation_status' => ModerationStatus::Approved->value,
                    'submitter_hash' => $editorialHash,
                    'moderated_at' => $now,
                ],
            );
        }

        // 5. Approved 2027 Observatory Resolutions
        $resolutions = [
            ['01JFV2026RES00000000000001', 'Call my parents every Sunday evening without multitasking.', 'Sunday Voice'],
            ['01JFV2026RES00000000000002', 'Read twelve physical books and keep my phone out of the bedroom.', 'Quiet Reader'],
            ['01JFV2026RES00000000000003', 'Build meaningful things patiently and celebrate small milestones.', 'Maker 2027'],
            ['01JFV2026RES00000000000004', 'Take more unhurried evening walks and say thank you out loud.', null],
        ];

        foreach ($resolutions as [$publicId, $content, $alias]) {
            CelebrationResolution::query()->updateOrCreate(
                ['public_id' => $publicId],
                [
                    'content' => $content,
                    'display_alias' => $alias,
                    'visibility' => ContentVisibility::Public->value,
                    'moderation_status' => ModerationStatus::Approved->value,
                    'submitter_hash' => $editorialHash,
                    'moderated_at' => $now,
                ],
            );
        }
    }
}
