<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\QuotationResource;
use App\Models\Quotation;
use App\Services\Customer\CustomerRecordAccess;
use App\Services\QuotationSignatureService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerQuotationSignatureController extends Controller
{
    public function __construct(
        private readonly CustomerRecordAccess $recordAccess,
        private readonly QuotationSignatureService $signatureService,
    ) {}

    public function store(Request $request, Quotation $quotation): JsonResponse
    {
        $quotation->load(['appointment', 'quotation_items.options']);

        abort_unless(
            $quotation->appointment && $this->recordAccess->canAccessAppointment($request->user(), $quotation->appointment),
            404
        );

        $validated = $request->validate([
            'signature' => ['required', 'string', 'max:2800000'],
            'privacy_acknowledged' => ['accepted'],
            'signer_name' => ['required', 'string', 'max:255'],
        ]);

        $quotation = $this->signatureService->sign($quotation, $validated, $request, $request->user());

        return response()->json([
            'message' => 'Quotation signed.',
            'data' => new QuotationResource($quotation),
        ]);
    }
}
