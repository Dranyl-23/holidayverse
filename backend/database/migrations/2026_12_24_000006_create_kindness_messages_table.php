<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kindness_messages', function (Blueprint $table): void {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->foreignId('parent_id')->nullable()->constrained('kindness_messages')->nullOnDelete();
            $table->string('message_type', 24)->default('gratitude');
            $table->text('content');
            $table->string('display_alias', 40)->nullable();
            $table->string('moderation_status', 16)->default('pending');
            $table->unsignedSmallInteger('report_count')->default(0);
            $table->char('submitter_hash', 64);
            $table->timestamp('moderated_at')->nullable();
            $table->foreignId('moderated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['moderation_status', 'parent_id', 'created_at'], 'kindness_wall_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kindness_messages');
    }
};
