<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('analytics_events', function (Blueprint $table): void {
            $table->id();
            $table->string('event_type', 48);
            $table->string('destination_id', 48)->default('global');
            $table->date('event_date');
            $table->unsignedInteger('event_count')->default(0);
            $table->timestamps();

            $table->unique(['event_type', 'destination_id', 'event_date'], 'analytics_daily_unique');
            $table->index(['event_date', 'event_type'], 'analytics_date_type_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('analytics_events');
    }
};
