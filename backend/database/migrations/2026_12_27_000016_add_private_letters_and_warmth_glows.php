<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('letters', function (Blueprint $table): void {
            $table->string('recipient_name', 60)->nullable()->after('title');
            $table->boolean('is_private')->default(false)->after('status');
            $table->char('private_token_hash', 64)->nullable()->after('is_private');
            $table->index(
                ['status', 'is_private', 'category_id', 'published_at'],
                'letters_public_discovery_idx',
            );
        });

        Schema::table('wishes', function (Blueprint $table): void {
            $table->unsignedInteger('warmth_count')->default(0)->after('report_count');
        });

        Schema::table('kindness_messages', function (Blueprint $table): void {
            $table->unsignedInteger('warmth_count')->default(0)->after('report_count');
        });

        Schema::create('warmth_reactions', function (Blueprint $table): void {
            $table->id();
            $table->string('target_type', 16);
            $table->unsignedBigInteger('target_id');
            $table->char('reactor_hash', 64);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(
                ['target_type', 'target_id', 'reactor_hash'],
                'warmth_reactions_unique_visitor',
            );
            $table->index(['target_type', 'target_id'], 'warmth_reactions_target_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('warmth_reactions');

        Schema::table('kindness_messages', function (Blueprint $table): void {
            $table->dropColumn('warmth_count');
        });

        Schema::table('wishes', function (Blueprint $table): void {
            $table->dropColumn('warmth_count');
        });

        Schema::table('letters', function (Blueprint $table): void {
            $table->dropIndex('letters_public_discovery_idx');
            $table->dropColumn(['recipient_name', 'is_private', 'private_token_hash']);
        });
    }
};
