<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cabin_presences', function (Blueprint $table): void {
            $table->id();
            $table->string('session_token', 64)->unique();
            $table->string('display_name', 40);
            $table->string('mood', 24)->default('fireplace');
            $table->string('seat', 24)->default('hearth');
            $table->timestamp('last_seen_at')->index('cabin_presences_last_seen_idx');
            $table->timestamps();
        });

        Schema::create('cabin_messages', function (Blueprint $table): void {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->string('session_token', 64)->index();
            $table->string('display_name', 40);
            $table->string('kind', 16)->default('chat');
            $table->string('body', 280);
            $table->string('reaction_key', 24)->nullable();
            $table->string('moderation_status', 20)->default('approved');
            $table->unsignedTinyInteger('report_count')->default(0);
            $table->char('submitter_hash', 64);
            $table->timestamp('moderated_at')->nullable();
            $table->timestamps();

            $table->index(['moderation_status', 'created_at'], 'cabin_messages_feed_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cabin_messages');
        Schema::dropIfExists('cabin_presences');
    }
};
