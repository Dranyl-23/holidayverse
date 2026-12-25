<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('memories', function (Blueprint $table): void {
            $table->index(['visibility', 'moderation_status', 'created_at'], 'memories_public_feed_idx');
        });

        Schema::table('content_reports', function (Blueprint $table): void {
            $table->index(['status', 'created_at'], 'reports_open_created_idx');
        });
    }

    public function down(): void
    {
        Schema::table('memories', function (Blueprint $table): void {
            $table->dropIndex('memories_public_feed_idx');
        });

        Schema::table('content_reports', function (Blueprint $table): void {
            $table->dropIndex('reports_open_created_idx');
        });
    }
};
