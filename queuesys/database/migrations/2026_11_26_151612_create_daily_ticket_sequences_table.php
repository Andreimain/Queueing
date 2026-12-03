<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_ticket_sequences', function (Blueprint $table) {
            $table->id();

            $table->foreignId('office_id')
                ->constrained('offices')
                ->cascadeOnDelete();

            $table->string('ticket_prefix', 20);
            $table->date('ticket_date');
            $table->unsignedInteger('last_number')->default(0);

            $table->timestamps();

            $table->unique(
                ['office_id', 'ticket_prefix', 'ticket_date'],
                'daily_ticket_sequences_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_ticket_sequences');
    }
};
