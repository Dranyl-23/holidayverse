<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\ModerationStatus;
use App\Models\AnalyticsEvent;
use App\Models\CelebrationResolution;
use App\Models\ContentReport;
use App\Models\KindnessMessage;
use App\Models\MediaAsset;
use App\Models\Memory;
use App\Models\Wish;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PruneRetentionDataCommand extends Command
{
    protected $signature = 'holidayverse:prune-retention
        {--rejected-days=30 : Days to retain rejected UGC before permanent deletion}
        {--reports-days=90 : Days to retain resolved abuse reports}
        {--analytics-days=180 : Days to retain aggregate daily analytics}';

    protected $description = 'Prunes expired rejected UGC, resolved reports, old analytics, and orphaned private media.';

    public function handle(): int
    {
        $rejectedCutoff = CarbonImmutable::now()->subDays(max(1, (int) $this->option('rejected-days')));
        $reportsCutoff = CarbonImmutable::now()->subDays(max(1, (int) $this->option('reports-days')));
        $analyticsCutoff = CarbonImmutable::now()->subDays(max(1, (int) $this->option('analytics-days')));

        $prunedWishes = Wish::query()
            ->where('moderation_status', ModerationStatus::Rejected->value)
            ->where('updated_at', '<', $rejectedCutoff)
            ->delete();

        $prunedKindness = KindnessMessage::query()
            ->where('moderation_status', ModerationStatus::Rejected->value)
            ->where('updated_at', '<', $rejectedCutoff)
            ->delete();

        $prunedMemories = Memory::query()
            ->where('moderation_status', ModerationStatus::Rejected->value)
            ->where('updated_at', '<', $rejectedCutoff)
            ->delete();

        $prunedResolutions = CelebrationResolution::query()
            ->where('moderation_status', ModerationStatus::Rejected->value)
            ->where('updated_at', '<', $rejectedCutoff)
            ->delete();

        $prunedReports = ContentReport::query()
            ->where('status', 'resolved')
            ->where('updated_at', '<', $reportsCutoff)
            ->delete();

        $prunedAnalytics = AnalyticsEvent::query()
            ->whereDate('event_date', '<', $analyticsCutoff->toDateString())
            ->delete();

        // Remove orphaned media records not referenced by any memory
        $orphanedMedia = MediaAsset::query()
            ->where('created_at', '<', $rejectedCutoff)
            ->whereNotIn('id', Memory::query()->whereNotNull('media_asset_id')->select('media_asset_id'))
            ->get();

        $prunedMediaCount = 0;
        foreach ($orphanedMedia as $asset) {
            Storage::disk($asset->disk)->delete($asset->storage_path);
            $asset->delete();
            $prunedMediaCount++;
        }

        $this->info(sprintf(
            'Retention prune complete: wishes=%d, kindness=%d, memories=%d, resolutions=%d, reports=%d, analytics=%d, media=%d',
            $prunedWishes,
            $prunedKindness,
            $prunedMemories,
            $prunedResolutions,
            $prunedReports,
            $prunedAnalytics,
            $prunedMediaCount,
        ));

        return self::SUCCESS;
    }
}
