<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('appointment_slot_locks', function (Blueprint $table) {
            $table->date('slot_date');
            $table->string('slot_time', 16);
            $table->primary(['slot_date', 'slot_time']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('appointment_slot_locks');
    }
};
