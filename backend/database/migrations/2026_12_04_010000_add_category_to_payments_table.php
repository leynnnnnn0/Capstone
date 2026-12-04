<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->string('category')->nullable()->after('type')->index();
        });

        DB::table('payments')->orderBy('id')->chunkById(500, function ($payments) {
            foreach ($payments as $payment) {
                $category = $payment->type;

                if (in_array($category, ['full_payment', 'final_payment'], true)) {
                    $metadata = json_decode((string) $payment->metadata, true) ?: [];
                    $summary = $metadata['summary_at_creation'] ?? $metadata['summary_at_recording'] ?? [];
                    $amount = (int) round((float) $payment->amount * 100);
                    $remaining = isset($summary['remaining_amount'])
                        ? (int) round((float) $summary['remaining_amount'] * 100)
                        : null;

                    if ($remaining !== null && $amount < $remaining) {
                        $category = 'partial_payment';
                    } elseif ($remaining !== null && ($category === 'final_payment' || (float) ($summary['paid_amount'] ?? 0) > 0)) {
                        $category = 'final_payment';
                    }
                }

                DB::table('payments')->where('id', $payment->id)->update(['category' => $category]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['category']);
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn('category');
        });
    }
};
