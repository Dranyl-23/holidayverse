<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('memories', function (Blueprint $table): void {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->string('entry_type', 24)->default('recap');
            $table->string('title', 140);
            $table->text('body');
            $table->foreignId('media_asset_id')->nullable()->constrained('media_assets')->nullOnDelete();
            $table->string('visibility', 16)->default('private');
            $table->string('moderation_status', 16)->default('pending');
            $table->unsignedSmallInteger('report_count')->default(0);
            $table->char('access_token_hash', 64)->nullable();
            $table->timestamp('unlock_at')->nullable();
            $table->char('submitter_hash', 64);
            $table->timestamp('moderated_at')->nullable();
            $table->foreignId('moderated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['entry_type', 'visibility', 'moderation_status', 'unlock_at'], 'memories_query_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('memories');
    }
};
