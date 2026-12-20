<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_job_warranties', function (Blueprint $table) {
            $table->json('items')->nullable();
            $table->unsignedSmallInteger('duration_months')->default(1)->change();
        });
        Schema::table('product_warranties', function (Blueprint $table) {
            $table->unsignedSmallInteger('duration_months')->default(1)->change();
        });
    }

    public function down(): void
    {
        Schema::table('work_job_warranties', function (Blueprint $table) {
            $table->dropColumn('items');
            $table->unsignedSmallInteger('duration_months')->default(12)->change();
        });
        Schema::table('product_warranties', function (Blueprint $table) {
            $table->unsignedSmallInteger('duration_months')->default(12)->change();
        });
    }
};
