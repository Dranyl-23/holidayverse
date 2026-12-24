<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('content_reports', function (Blueprint $table): void {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->string('reportable_type', 24);
            $table->unsignedBigInteger('reportable_id');
            $table->string('reason_code', 32);
            $table->string('details', 300)->nullable();
            $table->string('status', 16)->default('open');
            $table->char('reporter_hash', 64);
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'reportable_type', 'reportable_id'], 'reports_triage_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('content_reports');
    }
};
