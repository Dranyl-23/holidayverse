<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('letters', function (Blueprint $table): void {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->foreignId('category_id')->constrained('letter_categories')->restrictOnDelete();
            $table->string('title', 160);
            $table->text('body');
            $table->string('attribution', 120)->nullable();
            $table->json('tags');
            $table->string('status', 20)->default('draft');
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'category_id', 'published_at'], 'letters_eligibility_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('letters');
    }
};
