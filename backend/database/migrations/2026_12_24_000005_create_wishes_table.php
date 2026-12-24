<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wishes', function (Blueprint $table): void {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->text('content');
            $table->string('display_alias', 40)->nullable();
            $table->string('visibility', 16)->default('private');
            $table->string('moderation_status', 16)->default('pending');
            $table->unsignedSmallInteger('report_count')->default(0);
            $table->char('access_token_hash', 64)->nullable();
            $table->char('submitter_hash', 64);
            $table->timestamp('moderated_at')->nullable();
            $table->foreignId('moderated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['visibility', 'moderation_status', 'created_at'], 'wishes_public_feed_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wishes');
    }
};
